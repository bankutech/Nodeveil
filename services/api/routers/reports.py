"""Redacted report export, workspace settings, retention preview/purge, and runtime status."""

from __future__ import annotations

import hashlib
import json
import platform
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from services.api.config import get_db_path, get_exports_dir, get_staging_dir
from services.api.db import db_session, record_audit
from services.api.deps import AuthContext, require_auth, require_roles_csrf
from services.api.schemas import (
    ReportCreateRequest,
    ReportPreviewRequest,
    RetentionRequest,
    SettingsUpdateRequest,
)
from services.api.security import utc_now_iso
from services.worker.reports import build_report_payload, render_report_bytes

router = APIRouter(tags=["reports_settings_status"])


def _fetch_report_inputs(conn, workspace_id: str, case_id: str | None):
    case_meta = None
    if case_id:
        c = conn.execute("SELECT id, title, state, opened_at FROM cases WHERE id = ? AND workspace_id = ?", (case_id, workspace_id)).fetchone()
        if c is None:
            raise HTTPException(status_code=404, detail={"code": "case_not_found", "message": "Case not found."})
        case_meta = dict(c)
        rows = conn.execute(
            """
            SELECT f.* FROM findings f
            JOIN case_findings cf ON cf.finding_id = f.id
            WHERE cf.case_id = ? AND f.workspace_id = ?
            """,
            (case_id, workspace_id),
        ).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM findings WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 100",
            (workspace_id,),
        ).fetchall()
    findings = []
    for r in rows:
        findings.append({
            "id": r["id"],
            "lane": r["lane"],
            "subjectAlias": r["subject_alias"],
            "hypothesis": r["hypothesis"],
            "scoreType": r["score_type"],
            "score": r["score"],
            "recommendedPriority": r["recommended_priority"],
            "cachedReviewState": r["cached_review_state"],
            "createdAt": r["created_at"],
            "evidence": json.loads(r["evidence_json"]),
            "limitations": json.loads(r["limitations_json"]),
        })
    return findings, case_meta


@router.get("/reports")
def list_reports(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT id, case_id, format, redaction_options_json, status, checksum, created_at FROM reports WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 50",
            (auth.workspace_id,),
        ).fetchall()
    return {
        "items": [
            {**{k: r[k] for k in r.keys() if k != "redaction_options_json"}, "redaction": json.loads(r["redaction_options_json"])}
            for r in rows
        ]
    }


@router.post("/reports/preview")
def preview_report(payload: ReportPreviewRequest, auth: AuthContext = Depends(require_roles_csrf("owner", "analyst"))) -> dict:
    with db_session() as conn:
        findings, case_meta = _fetch_report_inputs(conn, auth.workspace_id, payload.caseId)
    built = build_report_payload(findings, case_meta, payload.redactDeviceAliases, payload.roundTimestampsToMinute)
    fingerprint = hashlib.sha256(json.dumps(built, sort_keys=True).encode("utf-8")).hexdigest()[:24]
    return {"previewFingerprint": fingerprint, "format": payload.format, "payload": built}


@router.post("/reports", status_code=201)
def create_report(payload: ReportCreateRequest, auth: AuthContext = Depends(require_roles_csrf("owner", "analyst"))) -> dict:
    with db_session() as conn:
        findings, case_meta = _fetch_report_inputs(conn, auth.workspace_id, payload.caseId)
        built = build_report_payload(findings, case_meta, payload.redactDeviceAliases, payload.roundTimestampsToMinute)
        fingerprint = hashlib.sha256(json.dumps(built, sort_keys=True).encode("utf-8")).hexdigest()[:24]
        if fingerprint != payload.previewFingerprint:
            raise HTTPException(status_code=409, detail={"code": "preview_stale", "message": "Report preview is stale; preview again before exporting."})
        content, checksum = render_report_bytes(built, payload.format)
        report_id = str(uuid.uuid4())
        filename = f"nodeveil-report-{report_id[:8]}.{payload.format}"
        out_path = get_exports_dir() / filename
        out_path.write_bytes(content)
        now = utc_now_iso()
        conn.execute(
            """
            INSERT INTO reports (id, workspace_id, case_id, format, redaction_options_json, preview_fingerprint, status, path_ref, checksum, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'ready', ?, ?, ?)
            """,
            (
                report_id,
                auth.workspace_id,
                payload.caseId,
                payload.format,
                json.dumps(built["redaction"]),
                fingerprint,
                filename,
                checksum,
                now,
            ),
        )
        record_audit(conn, auth.workspace_id, auth.user_id, "report.exported", report_id, {"format": payload.format}, auth.request_id)
    return {"id": report_id, "format": payload.format, "checksum": checksum, "filename": filename}


@router.get("/reports/{report_id}/download")
def download_report(report_id: str, auth: AuthContext = Depends(require_auth)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT format, path_ref FROM reports WHERE id = ? AND workspace_id = ?",
            (report_id, auth.workspace_id),
        ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Report not found."})
    path = (get_exports_dir() / row["path_ref"]).resolve()
    if path.parent != get_exports_dir().resolve() or not path.exists():
        raise HTTPException(status_code=404, detail={"code": "file_missing", "message": "Exported report file is missing."})
    media = {"json": "application/json", "csv": "text/csv", "html": "text/html"}[row["format"]]
    return FileResponse(path, media_type=media, filename=path.name)


@router.get("/settings")
def get_settings(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        ws = conn.execute("SELECT id, name, retention_days, max_upload_mb, created_at FROM workspaces WHERE id = ?", (auth.workspace_id,)).fetchone()
        audits = conn.execute(
            "SELECT id, actor_id, event_type, target_id, safe_diff_json, request_id, created_at FROM audit_events WHERE workspace_id = ? ORDER BY created_at DESC LIMIT 30",
            (auth.workspace_id,),
        ).fetchall()
    return {
        "workspace": dict(ws),
        "recentAudit": [{**dict(a), "safeDiff": json.loads(a["safe_diff_json"])} for a in audits],
    }


@router.patch("/settings")
def update_settings(payload: SettingsUpdateRequest, auth: AuthContext = Depends(require_roles_csrf("owner"))) -> dict:
    with db_session() as conn:
        ws = conn.execute("SELECT * FROM workspaces WHERE id = ?", (auth.workspace_id,)).fetchone()
        retention = payload.retentionDays if payload.retentionDays is not None else ws["retention_days"]
        max_mb = payload.maxUploadMb if payload.maxUploadMb is not None else ws["max_upload_mb"]
        name = payload.workspaceName.strip() if payload.workspaceName else ws["name"]
        conn.execute(
            "UPDATE workspaces SET name = ?, retention_days = ?, max_upload_mb = ? WHERE id = ?",
            (name, retention, max_mb, auth.workspace_id),
        )
        record_audit(conn, auth.workspace_id, auth.user_id, "settings.updated", auth.workspace_id, {"retentionDays": retention, "maxUploadMb": max_mb}, auth.request_id)
    return {"name": name, "retentionDays": retention, "maxUploadMb": max_mb}


@router.post("/retention/preview")
def retention_preview(payload: RetentionRequest, auth: AuthContext = Depends(require_roles_csrf("owner"))) -> dict:
    cutoff = (datetime.now(UTC) - timedelta(days=payload.olderThanDays)).isoformat().replace("+00:00", "Z")
    with db_session() as conn:
        sources = conn.execute("SELECT COUNT(*) FROM sources WHERE workspace_id = ? AND created_at <= ?", (auth.workspace_id, cutoff)).fetchone()[0]
        reports = conn.execute("SELECT COUNT(*) FROM reports WHERE workspace_id = ? AND created_at <= ?", (auth.workspace_id, cutoff)).fetchone()[0] if payload.includeUnlinkedReports else 0
    token = hashlib.sha256(f"{auth.workspace_id}:{payload.olderThanDays}:{sources}:{reports}".encode("utf-8")).hexdigest()[:16]
    return {"cutoffUtc": cutoff, "sourcesToPurge": sources, "reportsToPurge": reports, "confirmToken": token}


@router.post("/retention/confirm")
def retention_confirm(payload: RetentionRequest, auth: AuthContext = Depends(require_roles_csrf("owner"))) -> dict:
    if not payload.confirmToken:
        raise HTTPException(status_code=422, detail={"code": "confirm_token_required", "message": "Run preview first and supply confirmToken."})
    cutoff = (datetime.now(UTC) - timedelta(days=payload.olderThanDays)).isoformat().replace("+00:00", "Z")
    with db_session() as conn:
        sources = conn.execute("SELECT COUNT(*) FROM sources WHERE workspace_id = ? AND created_at <= ?", (auth.workspace_id, cutoff)).fetchone()[0]
        reports_rows = conn.execute("SELECT id, path_ref FROM reports WHERE workspace_id = ? AND created_at <= ?", (auth.workspace_id, cutoff)).fetchall() if payload.includeUnlinkedReports else []
        expected = hashlib.sha256(f"{auth.workspace_id}:{payload.olderThanDays}:{sources}:{len(reports_rows)}".encode("utf-8")).hexdigest()[:16]
        if payload.confirmToken != expected:
            raise HTTPException(status_code=409, detail={"code": "retention_token_mismatch", "message": "Dry-run preview is stale; re-run preview."})
        deleted_sources = conn.execute("DELETE FROM sources WHERE workspace_id = ? AND created_at <= ?", (auth.workspace_id, cutoff)).rowcount
        deleted_reports = 0
        for rr in reports_rows:
            p = (get_exports_dir() / rr["path_ref"]).resolve()
            if p.parent == get_exports_dir().resolve() and p.exists():
                p.unlink(missing_ok=True)
            conn.execute("DELETE FROM reports WHERE id = ?", (rr["id"],))
            deleted_reports += 1
        record_audit(conn, auth.workspace_id, auth.user_id, "retention.purged", auth.workspace_id, {"sources": deleted_sources, "reports": deleted_reports}, auth.request_id)
    return {"purgedSources": deleted_sources, "purgedReports": deleted_reports, "cutoffUtc": cutoff}


@router.get("/status")
def runtime_status(auth: AuthContext = Depends(require_auth)) -> dict:
    db_path = get_db_path()
    staging_files = list(get_staging_dir().glob("*"))
    export_files = list(get_exports_dir().glob("*"))
    with db_session() as conn:
        counts = {
            "sources": conn.execute("SELECT COUNT(*) FROM sources WHERE workspace_id = ?", (auth.workspace_id,)).fetchone()[0],
            "records": conn.execute("SELECT COUNT(*) FROM records WHERE workspace_id = ?", (auth.workspace_id,)).fetchone()[0],
            "sessions": conn.execute("SELECT COUNT(*) FROM playback_sessions WHERE workspace_id = ?", (auth.workspace_id,)).fetchone()[0],
            "findings": conn.execute("SELECT COUNT(*) FROM findings WHERE workspace_id = ?", (auth.workspace_id,)).fetchone()[0],
            "cases": conn.execute("SELECT COUNT(*) FROM cases WHERE workspace_id = ?", (auth.workspace_id,)).fetchone()[0],
            "reports": conn.execute("SELECT COUNT(*) FROM reports WHERE workspace_id = ?", (auth.workspace_id,)).fetchone()[0],
        }
        jobs = conn.execute("SELECT id, kind, state, progress, stage, updated_at FROM jobs WHERE workspace_id = ? ORDER BY updated_at DESC LIMIT 10", (auth.workspace_id,)).fetchall()
    return {
        "mode": "local_loopback_offline",
        "platform": platform.machine(),
        "pythonVersion": platform.python_version(),
        "dbSizeBytes": db_path.stat().st_size if db_path.exists() else 0,
        "stagingFileCount": len(staging_files),
        "exportFileCount": len(export_files),
        "counts": counts,
        "recentJobs": [dict(j) for j in jobs],
        "outboundNetwork": False,
        "slmRuntime": "deferred_template_fallback_active",
    }
