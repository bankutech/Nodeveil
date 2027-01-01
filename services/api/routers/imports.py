"""Bounded metadata import, validation preview, commit, and job lifecycle endpoints."""

from __future__ import annotations

import json
import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from services.api.config import (
    ALLOWED_UPLOAD_EXTENSIONS,
    MAX_UPLOAD_BYTES,
    REJECTED_ARCHIVE_EXTENSIONS,
    get_staging_dir,
)
from services.api.db import db_session, record_audit
from services.api.deps import AuthContext, require_auth, require_roles_csrf
from services.api.schemas import ConfirmImportRequest
from services.api.security import utc_now_iso
from services.worker.ingest import seed_source_and_records, validate_and_preview_file
from services.worker.runner import score_operational_records

router = APIRouter(tags=["imports"])


def _safe_filename(name: str | None) -> str:
    raw = Path(name or "upload.csv").name
    cleaned = re.sub(r"[^A-Za-z0-9_.-]+", "_", raw)
    return cleaned[:80] or "upload.csv"


@router.get("/imports")
def list_imports(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT i.id, i.source_id, i.filename_safe, i.bytes_size, i.accepted_rows, i.rejected_rows,
                   i.state, i.version, i.created_at, i.updated_at, s.alias, s.profile, s.provenance, s.sha256
            FROM imports i
            JOIN sources s ON s.id = i.source_id
            WHERE i.workspace_id = ?
            ORDER BY i.created_at DESC
            LIMIT 100
            """,
            (auth.workspace_id,),
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.post("/imports", status_code=202)
async def upload_import(
    file: UploadFile = File(...),
    profile: str = Form("normalized_v1"),
    alias: str = Form("Imported session"),
    provenance: str = Form(...),
    consent: bool = Form(False),
    idempotency_key: str | None = Header(default=None, alias="idempotency-key"),
    auth: AuthContext = Depends(require_roles_csrf("owner", "analyst")),
) -> dict:
    if not consent:
        raise HTTPException(status_code=422, detail={"code": "consent_required", "message": "Authorization confirmation is required before importing logs."})
    if profile not in ("normalized_v1", "zeek_conn"):
        raise HTTPException(status_code=422, detail={"code": "unsupported_profile", "message": "Unsupported import profile."})
    if len(provenance.strip()) < 4:
        raise HTTPException(status_code=422, detail={"code": "provenance_required", "message": "Provide a brief provenance description."})

    safe_name = _safe_filename(file.filename)
    ext = Path(safe_name).suffix.lower()
    if ext in REJECTED_ARCHIVE_EXTENSIONS:
        raise HTTPException(status_code=422, detail={"code": "archive_rejected", "message": "Compressed archive uploads are rejected for safety."})
    if ext not in ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(status_code=422, detail={"code": "unsupported_format", "message": "Only .csv, .jsonl, and .json files are supported."})

    with db_session() as conn:
        if idempotency_key:
            existing = conn.execute(
                "SELECT id, state, version FROM imports WHERE workspace_id = ? AND idempotency_key = ?",
                (auth.workspace_id, idempotency_key),
            ).fetchone()
            if existing:
                return {"id": existing["id"], "state": existing["state"], "version": existing["version"], "deduplicated": True}
        ws = conn.execute("SELECT hmac_secret, max_upload_mb FROM workspaces WHERE id = ?", (auth.workspace_id,)).fetchone()
        limit_bytes = min(MAX_UPLOAD_BYTES, int(ws["max_upload_mb"]) * 1024 * 1024)
        hmac_secret = ws["hmac_secret"]

    import_id = str(uuid.uuid4())
    source_id = str(uuid.uuid4())
    staged_path = get_staging_dir() / f"{import_id}{ext}"
    total_bytes = 0
    try:
        with staged_path.open("wb") as out_fh:
            while True:
                chunk = await file.read(65536)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > limit_bytes:
                    raise HTTPException(status_code=413, detail={"code": "upload_too_large", "message": f"File exceeds {limit_bytes // (1024 * 1024)} MiB limit."})
                out_fh.write(chunk)
        if total_bytes == 0:
            raise HTTPException(status_code=422, detail={"code": "empty_file", "message": "Uploaded file is empty."})

        fmt = "csv" if ext == ".csv" else ("jsonl" if ext == ".jsonl" else "json")
        preview = validate_and_preview_file(staged_path, fmt, hmac_secret, source_id)
    except HTTPException:
        if staged_path.exists():
            staged_path.unlink(missing_ok=True)
        raise
    except Exception as exc:
        if staged_path.exists():
            staged_path.unlink(missing_ok=True)
        raise HTTPException(status_code=422, detail={"code": "parse_failed", "message": f"File validation failed: {str(exc)[:120]}"}) from exc

    now = utc_now_iso()
    manifest = {
        "filename": safe_name,
        "format": fmt,
        "profile": profile,
        "hasTimestamps": preview["hasTimestamps"],
        "sha256": preview["sha256"],
        "errorSample": preview["errorSample"],
    }
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO sources (id, workspace_id, profile, alias, provenance, consent_at, sha256, schema_version, has_timestamps, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, '1.0', ?, ?)
            """,
            (source_id, auth.workspace_id, profile, alias.strip()[:80], provenance.strip()[:200], now, preview["sha256"], 1 if preview["hasTimestamps"] else 0, now),
        )
        conn.execute(
            """
            INSERT INTO imports (
                id, workspace_id, source_id, filename_safe, bytes_size, staged_path_ref,
                manifest_json, preview_json, accepted_rows, rejected_rows, state,
                idempotency_key, version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'preview_ready', ?, 1, ?, ?)
            """,
            (
                import_id,
                auth.workspace_id,
                source_id,
                safe_name,
                total_bytes,
                staged_path.name,
                json.dumps(manifest),
                json.dumps(preview["previewRows"]),
                preview["acceptedRows"],
                preview["rejectedRows"],
                idempotency_key,
                now,
                now,
            ),
        )
        record_audit(
            conn,
            auth.workspace_id,
            auth.user_id,
            "import.preview_created",
            import_id,
            {"accepted": preview["acceptedRows"], "rejected": preview["rejectedRows"]},
            auth.request_id,
        )

    return {
        "id": import_id,
        "sourceId": source_id,
        "state": "preview_ready",
        "version": 1,
        "acceptedRows": preview["acceptedRows"],
        "rejectedRows": preview["rejectedRows"],
        "hasTimestamps": preview["hasTimestamps"],
        "previewRows": preview["previewRows"],
        "errorSample": preview["errorSample"],
        "sha256": preview["sha256"],
    }


@router.get("/imports/{import_id}")
def get_import(import_id: str, auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT i.*, s.alias, s.profile, s.provenance, s.sha256, s.has_timestamps
            FROM imports i
            JOIN sources s ON s.id = i.source_id
            WHERE i.id = ? AND i.workspace_id = ?
            """,
            (import_id, auth.workspace_id),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Import not found."})
    data = dict(row)
    data["manifest"] = json.loads(data.pop("manifest_json"))
    data["previewRows"] = json.loads(data.pop("preview_json"))
    data.pop("staged_path_ref", None)
    return data


@router.post("/imports/{import_id}/confirm")
def confirm_import(
    import_id: str,
    payload: ConfirmImportRequest,
    auth: AuthContext = Depends(require_roles_csrf("owner", "analyst")),
) -> dict:
    now = utc_now_iso()
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM imports WHERE id = ? AND workspace_id = ?",
            (import_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Import not found."})
        if row["version"] != payload.expectedVersion:
            raise HTTPException(status_code=409, detail={"code": "version_conflict", "message": "Import state changed; refresh and retry."})
        if row["state"] != "preview_ready":
            raise HTTPException(status_code=409, detail={"code": "invalid_state", "message": f"Cannot confirm import in state {row['state']}."})
        if row["accepted_rows"] == 0:
            raise HTTPException(status_code=422, detail={"code": "no_valid_rows", "message": "Import has zero valid rows to commit."})

        ws = conn.execute("SELECT hmac_secret FROM workspaces WHERE id = ?", (auth.workspace_id,)).fetchone()
        staged_ref = row["staged_path_ref"]
        staged_path = (get_staging_dir() / staged_ref).resolve()
        if staged_path.parent != get_staging_dir().resolve() or not staged_path.exists():
            raise HTTPException(status_code=409, detail={"code": "staging_missing", "message": "Staged file is no longer available."})

        manifest = json.loads(row["manifest_json"])
        validated = validate_and_preview_file(staged_path, manifest["format"], ws["hmac_secret"], row["source_id"])
        seed_source_and_records(conn, auth.workspace_id, row["source_id"], validated["records"])
        findings_count = score_operational_records(
            conn,
            auth.workspace_id,
            row["source_id"],
            validated["records"],
            validated["hasTimestamps"],
            lane="operational",
        )

        session_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO playback_sessions (
                id, workspace_id, source_id, name, mode, state, cursor_index, total_events,
                speed, has_timestamps, last_virtual_time, version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 'operational', 'ready', 0, ?, 1.0, ?, ?, 1, ?, ?)
            """,
            (
                session_id,
                auth.workspace_id,
                row["source_id"],
                manifest["filename"],
                len(validated["records"]),
                1 if validated["hasTimestamps"] else 0,
                validated["records"][0]["eventTimeUtc"] if validated["records"] else None,
                now,
                now,
            ),
        )
        conn.execute(
            "UPDATE imports SET state = 'committed', version = version + 1, updated_at = ?, staged_path_ref = ? WHERE id = ?",
            (now, None if payload.deleteStagedRaw else staged_ref, import_id),
        )
        job_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO jobs (id, workspace_id, kind, payload_json, state, progress, stage, heartbeat_at, created_at, updated_at)
            VALUES (?, ?, 'import_commit', ?, 'succeeded', 1.0, 'completed', ?, ?, ?)
            """,
            (job_id, auth.workspace_id, json.dumps({"importId": import_id, "sessionId": session_id}), now, now, now),
        )
        record_audit(
            conn,
            auth.workspace_id,
            auth.user_id,
            "import.committed",
            import_id,
            {"records": len(validated["records"]), "findings": findings_count, "rawDeleted": payload.deleteStagedRaw},
            auth.request_id,
        )

    if payload.deleteStagedRaw and staged_path.exists():
        staged_path.unlink(missing_ok=True)

    return {
        "importId": import_id,
        "sessionId": session_id,
        "jobId": job_id,
        "recordsCommitted": len(validated["records"]),
        "findingsCreated": findings_count,
        "state": "committed",
        "rawDeleted": payload.deleteStagedRaw,
    }


@router.get("/jobs/{job_id}")
def get_job(job_id: str, auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        row = conn.execute("SELECT * FROM jobs WHERE id = ? AND workspace_id = ?", (job_id, auth.workspace_id)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Job not found."})
    data = dict(row)
    data["payload"] = json.loads(data.pop("payload_json"))
    return data


@router.post("/jobs/{job_id}/cancel")
def cancel_job(job_id: str, auth: AuthContext = Depends(require_roles_csrf("owner", "analyst"))) -> dict:
    with db_session() as conn:
        row = conn.execute("SELECT state FROM jobs WHERE id = ? AND workspace_id = ?", (job_id, auth.workspace_id)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Job not found."})
        if row["state"] in ("succeeded", "failed", "cancelled"):
            return {"id": job_id, "state": row["state"], "changed": False}
        conn.execute(
            "UPDATE jobs SET state = 'cancelled', stage = 'cancelled', updated_at = ? WHERE id = ?",
            (utc_now_iso(), job_id),
        )
        record_audit(conn, auth.workspace_id, auth.user_id, "job.cancelled", job_id, {}, auth.request_id)
    return {"id": job_id, "state": "cancelled", "changed": True}
