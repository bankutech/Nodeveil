"""Replay session lifecycle, cursor control, event slices, and aggregated topology."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from services.api.db import db_session
from services.api.deps import AuthContext, require_auth, require_roles_csrf
from services.api.schemas import CreateSessionFromFixtureRequest, SessionControlRequest
from services.api.security import utc_now_iso
from services.worker.runner import create_session_from_fixture

router = APIRouter(tags=["sessions"])


@router.get("/sessions")
def list_sessions(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT p.*, s.alias AS source_alias, s.profile AS source_profile, s.provenance
            FROM playback_sessions p
            JOIN sources s ON s.id = p.source_id
            WHERE p.workspace_id = ?
            ORDER BY p.created_at DESC
            """,
            (auth.workspace_id,),
        ).fetchall()
    return {"items": [dict(r) for r in rows]}


@router.post("/sessions", status_code=201)
def create_session(
    payload: CreateSessionFromFixtureRequest,
    auth: AuthContext = Depends(require_roles_csrf("owner", "analyst")),
) -> dict:
    with db_session() as conn:
        created = create_session_from_fixture(
            conn, auth.workspace_id, auth.user_id, payload.fixtureId, payload.name, auth.request_id
        )
        row = conn.execute("SELECT * FROM playback_sessions WHERE id = ?", (created["sessionId"],)).fetchone()
    return {**dict(row), "findingsCreated": created["findingsCreated"]}


@router.get("/sessions/{session_id}")
def get_session(session_id: str, auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT p.*, s.alias AS source_alias, s.profile AS source_profile, s.provenance, s.sha256
            FROM playback_sessions p
            JOIN sources s ON s.id = p.source_id
            WHERE p.id = ? AND p.workspace_id = ?
            """,
            (session_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Replay session not found."})
        findings = conn.execute(
            """
            SELECT id, subject_alias, lane, hypothesis, score_type, score, recommended_priority,
                   cached_review_state, event_offset_seconds, version
            FROM findings
            WHERE source_id = ? AND workspace_id = ?
            ORDER BY COALESCE(score, 0) DESC, created_at DESC
            """,
            (row["source_id"], auth.workspace_id),
        ).fetchall()
    return {**dict(row), "findings": [dict(f) for f in findings]}


@router.post("/sessions/{session_id}/control")
def control_session(
    session_id: str,
    payload: SessionControlRequest,
    auth: AuthContext = Depends(require_roles_csrf("owner", "analyst")),
) -> dict:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM playback_sessions WHERE id = ? AND workspace_id = ?",
            (session_id, auth.workspace_id),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Replay session not found."})
        if row["version"] != payload.expectedVersion:
            raise HTTPException(status_code=409, detail={"code": "version_conflict", "message": "Session version conflict."})

        total = int(row["total_events"])
        cursor = int(row["cursor_index"])
        state = row["state"]
        speed = float(row["speed"])

        if payload.action == "play":
            state = "playing" if cursor < max(0, total - 1) else "completed"
        elif payload.action == "pause":
            state = "paused"
        elif payload.action == "reset":
            cursor = 0
            state = "ready"
        elif payload.action == "step":
            cursor = min(max(0, total - 1), cursor + 1)
            state = "completed" if cursor >= max(0, total - 1) else "paused"
        elif payload.action == "seek":
            if payload.cursorIndex is None:
                raise HTTPException(status_code=422, detail={"code": "cursor_required", "message": "cursorIndex required for seek."})
            cursor = min(max(0, total - 1), payload.cursorIndex)
            state = "completed" if cursor >= max(0, total - 1) else "paused"
        elif payload.action == "speed":
            if payload.speed is None:
                raise HTTPException(status_code=422, detail={"code": "speed_required", "message": "speed required."})
            speed = payload.speed

        rec = conn.execute(
            "SELECT event_time_utc FROM records WHERE source_id = ? AND row_index = ?",
            (row["source_id"], cursor),
        ).fetchone()
        vtime = rec["event_time_utc"] if rec else None

        conn.execute(
            """
            UPDATE playback_sessions
            SET state = ?, cursor_index = ?, speed = ?, last_virtual_time = ?, version = version + 1, updated_at = ?
            WHERE id = ?
            """,
            (state, cursor, speed, vtime, utc_now_iso(), session_id),
        )
        updated = conn.execute("SELECT * FROM playback_sessions WHERE id = ?", (session_id,)).fetchone()
    return dict(updated)


@router.get("/sessions/{session_id}/events")
def get_session_events(
    session_id: str,
    startIndex: int = Query(default=0, ge=0),
    limit: int = Query(default=200, ge=1, le=500),
    auth: AuthContext = Depends(require_auth),
) -> dict:
    with db_session() as conn:
        sess = conn.execute(
            "SELECT source_id, total_events FROM playback_sessions WHERE id = ? AND workspace_id = ?",
            (session_id, auth.workspace_id),
        ).fetchone()
        if sess is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Session not found."})
        rows = conn.execute(
            """
            SELECT id, row_index, event_time_utc, offset_seconds, origin_alias, responder_alias,
                   protocol, service_category, duration_seconds, orig_bytes, resp_bytes,
                   orig_packets, resp_packets, connection_state, synthetic_label
            FROM records
            WHERE source_id = ? AND row_index >= ?
            ORDER BY row_index ASC
            LIMIT ?
            """,
            (sess["source_id"], startIndex, limit),
        ).fetchall()
    return {"items": [dict(r) for r in rows], "totalEvents": sess["total_events"]}


@router.get("/sessions/{session_id}/topology")
def get_session_topology(
    session_id: str,
    upToIndex: int | None = Query(default=None, ge=0),
    auth: AuthContext = Depends(require_auth),
) -> dict:
    with db_session() as conn:
        sess = conn.execute(
            "SELECT source_id, cursor_index FROM playback_sessions WHERE id = ? AND workspace_id = ?",
            (session_id, auth.workspace_id),
        ).fetchone()
        if sess is None:
            raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Session not found."})
        max_idx = sess["cursor_index"] if upToIndex is None else upToIndex
        devices = conn.execute(
            """
            SELECT pseudonym AS id, display_label AS label, group_name AS groupName, role_tag AS role,
                   anchor_x AS anchorX, anchor_y AS anchorY, event_count AS eventCount
            FROM device_aliases
            WHERE source_id = ?
            ORDER BY pseudonym ASC
            """,
            (sess["source_id"],),
        ).fetchall()
        edges = conn.execute(
            """
            SELECT origin_alias AS source, responder_alias AS target, COUNT(*) AS count,
                   SUM(COALESCE(orig_bytes, 0) + COALESCE(resp_bytes, 0)) AS totalBytes
            FROM records
            WHERE source_id = ? AND row_index <= ?
            GROUP BY origin_alias, responder_alias
            ORDER BY count DESC
            LIMIT 80
            """,
            (sess["source_id"], max_idx),
        ).fetchall()
    return {"devices": [dict(d) for d in devices], "edges": [dict(e) for e in edges], "upToIndex": max_idx}
