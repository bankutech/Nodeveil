"""Devices, findings, evidence-bound explanations, and analyst review workflows."""

from __future__ import annotations

import json
import time
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from ml.explainer import explain_with_fallback
from services.api.db import db_session, record_audit
from services.api.deps import AuthContext, require_auth, require_roles_csrf
from services.api.schemas import ReviewFindingRequest
from services.api.security import utc_now_iso

router = APIRouter(tags=["entities"])


@router.get("/devices")
def list_devices(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT d.*, s.alias AS source_alias,
                   (SELECT COUNT(*) FROM findings f WHERE f.subject_alias = d.pseudonym AND f.source_id = d.source_id) AS finding_count
            FROM device_aliases d
            JOIN sources s ON s.id = d.source_id
            WHERE d.workspace_id = ?
            ORDER BY finding_count DESC, d.event_count DESC
            LIMIT 200
            """,
            (auth.workspace_id,),
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.get("/devices/{device_id}")
def get_device(device_id: str, auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        dev = conn.execute(
            """
            SELECT d.*, s.alias AS source_alias, s.profile AS source_profile
            FROM device_aliases d
            JOIN sources s ON s.id = d.source_id
            WHERE (d.id = ? OR d.pseudonym = ?) AND d.workspace_id = ?
            ORDER BY d.event_count DESC
            LIMIT 1
            """,
            (device_id, device_id, auth.workspace_id),
        ).fetchone()
        if dev is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Device not found."})
        neighbors = conn.execute(
            """
            SELECT responder_alias AS peer, COUNT(*) AS connections, protocol
            FROM records
            WHERE source_id = ? AND origin_alias = ?
            GROUP BY responder_alias, protocol
            ORDER BY connections DESC
            LIMIT 20
            """,
            (dev["source_id"], dev["pseudonym"]),
        ).fetchall()
        findings = conn.execute(
            """
            SELECT id, lane, hypothesis, score_type, score, recommended_priority, cached_review_state, created_at
            FROM findings
            WHERE source_id = ? AND subject_alias = ? AND workspace_id = ?
            ORDER BY created_at DESC
            """,
            (dev["source_id"], dev["pseudonym"], auth.workspace_id),
        ).fetchall()
    return {**dict(dev), "neighbors": [dict(n) for n in neighbors], "findings": [dict(f) for f in findings]}


@router.get("/findings")
def list_findings(
    status: str | None = Query(default=None),
    priority: str | None = Query(default=None),
    lane: str | None = Query(default=None),
    auth: AuthContext = Depends(require_auth),
) -> dict:
    clauses = ["workspace_id = ?"]
    params: list = [auth.workspace_id]
    if status:
        clauses.append("cached_review_state = ?")
        params.append(status)
    if priority:
        clauses.append("recommended_priority = ?")
        params.append(priority)
    if lane:
        clauses.append("lane = ?")
        params.append(lane)
    sql = f"""
        SELECT id, source_id, detector_id, subject_alias, lane, hypothesis, score_type, score,
               recommended_priority, cached_review_state, event_offset_seconds, version, created_at
        FROM findings
        WHERE {' AND '.join(clauses)}
        ORDER BY COALESCE(score, -1) DESC, created_at DESC
        LIMIT 200
    """
    with db_session() as conn:
        rows = conn.execute(sql, tuple(params)).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.get("/findings/{finding_id}")
def get_finding(finding_id: str, auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM findings WHERE id = ? AND workspace_id = ?",
            (finding_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Finding not found."})
        reviews = conn.execute(
            """
            SELECT r.id, r.action, r.reason, r.previous_version, r.new_version, r.created_at, u.username
            FROM reviews r
            JOIN users u ON u.id = r.actor_id
            WHERE r.finding_id = ?
            ORDER BY r.created_at DESC
            """,
            (finding_id,),
        ).fetchall()
        explanations = conn.execute(
            "SELECT id, mode, reason_code, validated_json, elapsed_ms, created_at FROM explanations WHERE finding_id = ? ORDER BY created_at DESC LIMIT 5",
            (finding_id,),
        ).fetchall()
    data = dict(row)
    data["evidence"] = json.loads(data.pop("evidence_json"))
    data["limitations"] = json.loads(data.pop("limitations_json"))
    data["reviews"] = [dict(r) for r in reviews]
    data["explanations"] = [
        {**dict(e), "explanation": json.loads(e["validated_json"])}
        for e in explanations
    ]
    return data


@router.post("/findings/{finding_id}/explain")
def explain_finding(finding_id: str, auth: AuthContext = Depends(require_roles_csrf("owner", "analyst"))) -> dict:
    t0 = time.perf_counter()
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM findings WHERE id = ? AND workspace_id = ?",
            (finding_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Finding not found."})
        finding_obj = {
            "id": row["id"],
            "lane": row["lane"],
            "status": "insufficient_evidence" if row["score"] is None else "requires_review",
            "hypothesis": row["hypothesis"],
            "scoreType": row["score_type"],
            "score": row["score"],
            "evidence": json.loads(row["evidence_json"]),
            "limitations": json.loads(row["limitations_json"]),
        }
        result = explain_with_fallback(finding_obj, slm_candidate=None)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        exp_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO explanations (id, finding_id, model_artifact_id, mode, reason_code, validated_json, elapsed_ms, created_at)
            VALUES (?, ?, 'deterministic-template-v1', ?, ?, ?, ?, ?)
            """,
            (exp_id, finding_id, result["mode"], result["reason_code"], json.dumps(result), elapsed_ms, utc_now_iso()),
        )
        record_audit(conn, auth.workspace_id, auth.user_id, "finding.explained", finding_id, {"mode": result["mode"]}, auth.request_id)
    return {"id": exp_id, "elapsedMs": elapsed_ms, "explanation": result}


@router.post("/findings/{finding_id}/review")
def review_finding(
    finding_id: str,
    payload: ReviewFindingRequest,
    auth: AuthContext = Depends(require_roles_csrf("owner", "analyst")),
) -> dict:
    state_map = {
        "acknowledge": "acknowledged",
        "investigate": "investigating",
        "dismiss": "dismissed",
        "close": "closed",
        "reopen": "unreviewed",
    }
    new_state = state_map[payload.action]
    with db_session() as conn:
        row = conn.execute(
            "SELECT version, cached_review_state FROM findings WHERE id = ? AND workspace_id = ?",
            (finding_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Finding not found."})
        if row["version"] != payload.expectedVersion:
            raise HTTPException(status_code=409, detail={"code": "version_conflict", "message": "Finding was updated concurrently; refresh and retry."})
        new_ver = int(row["version"]) + 1
        conn.execute(
            "UPDATE findings SET cached_review_state = ?, version = ? WHERE id = ?",
            (new_state, new_ver, finding_id),
        )
        conn.execute(
            """
            INSERT INTO reviews (id, finding_id, actor_id, action, reason, previous_version, new_version, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (str(uuid.uuid4()), finding_id, auth.user_id, payload.action, payload.reason.strip(), row["version"], new_ver, utc_now_iso()),
        )
        record_audit(
            conn,
            auth.workspace_id,
            auth.user_id,
            "finding.reviewed",
            finding_id,
            {"action": payload.action, "from": row["cached_review_state"], "to": new_state},
            auth.request_id,
        )
    return {"id": finding_id, "reviewState": new_state, "version": new_ver}
