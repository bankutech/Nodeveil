"""Setup, authentication, identity, and health endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from services.api.config import COOKIE_NAME, CSRF_COOKIE_NAME, SESSION_TTL_HOURS
from services.api.db import db_session, record_audit
from services.api.deps import AuthContext, get_request_id, require_auth, require_csrf
from services.api.schemas import LoginRequest, SetupRequest
from services.api.security import (
    expires_in_hours,
    generate_token,
    hash_password,
    hash_token,
    utc_now_iso,
    verify_password,
)
from services.worker.runner import create_session_from_fixture, ensure_default_models

router = APIRouter(tags=["auth"])


def _set_session_cookies(response: Response, session_token: str, csrf_token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=session_token,
        httponly=True,
        samesite="lax",
        secure=False,  # Loopback HTTP local runtime; documented in blueprint §9.
        max_age=SESSION_TTL_HOURS * 3600,
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=False,
        max_age=SESSION_TTL_HOURS * 3600,
        path="/",
    )


@router.get("/health")
def health() -> dict:
    with db_session() as conn:
        owner_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'owner'").fetchone()[0]
        schema_ver = conn.execute("SELECT value FROM meta WHERE key = 'schema_version'").fetchone()
    return {
        "status": "ok",
        "mode": "local_loopback",
        "setupRequired": owner_count == 0,
        "schemaVersion": int(schema_ver["value"]) if schema_ver else 1,
        "outboundNetwork": False,
    }


@router.post("/setup")
def setup_owner(payload: SetupRequest, request: Request, response: Response) -> dict:
    rid = get_request_id(request)
    tok_hash = hash_token(payload.bootstrapToken.strip())
    now = utc_now_iso()
    with db_session() as conn:
        existing_owners = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'owner'").fetchone()[0]
        if existing_owners > 0:
            raise HTTPException(status_code=409, detail={"code": "already_configured", "message": "Local owner is already configured."})
        bt = conn.execute(
            "SELECT id, expires_at, used_at FROM bootstrap_tokens WHERE token_hash = ?",
            (tok_hash,),
        ).fetchone()
        if bt is None or bt["used_at"] is not None or bt["expires_at"] < now:
            raise HTTPException(status_code=403, detail={"code": "invalid_bootstrap_token", "message": "Bootstrap token is invalid or already used."})

        ws = conn.execute("SELECT id FROM workspaces LIMIT 1").fetchone()
        ws_id = ws["id"]
        conn.execute("UPDATE workspaces SET name = ? WHERE id = ?", (payload.workspaceName, ws_id))
        conn.execute("UPDATE bootstrap_tokens SET used_at = ? WHERE id = ?", (now, bt["id"]))

        user_id = str(uuid.uuid4())
        conn.execute(
            "INSERT INTO users (id, workspace_id, username, role, password_hash, created_at) VALUES (?, ?, ?, 'owner', ?, ?)",
            (user_id, ws_id, payload.username, hash_password(payload.password), now),
        )
        ensure_default_models(conn, ws_id)
        # Seed default campus deviation synthetic fixture so first login is immediately inspectable.
        seeded = create_session_from_fixture(conn, ws_id, user_id, "campus_deviation", "Campus deviation fixture", rid)

        session_token = generate_token(32)
        csrf_token = generate_token(24)
        sess_id = str(uuid.uuid4())
        conn.execute(
            """
            INSERT INTO sessions_auth (id, user_id, workspace_id, token_hash, csrf_token, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (sess_id, user_id, ws_id, hash_token(session_token), csrf_token, expires_in_hours(SESSION_TTL_HOURS), now),
        )
        record_audit(conn, ws_id, user_id, "workspace.setup_completed", ws_id, {"username": payload.username}, rid)

    _set_session_cookies(response, session_token, csrf_token)
    return {
        "user": {"id": user_id, "username": payload.username, "role": "owner", "workspaceId": ws_id},
        "csrfToken": csrf_token,
        "seededSessionId": seeded["sessionId"],
    }


@router.post("/auth/session")
def sign_in(payload: LoginRequest, request: Request, response: Response) -> dict:
    rid = get_request_id(request)
    with db_session() as conn:
        user = conn.execute(
            "SELECT id, workspace_id, username, role, password_hash FROM users WHERE username = ?",
            (payload.username.strip(),),
        ).fetchone()
        if user is None or not verify_password(payload.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail={"code": "invalid_credentials", "message": "Invalid username or password."})

        session_token = generate_token(32)
        csrf_token = generate_token(24)
        now = utc_now_iso()
        conn.execute(
            """
            INSERT INTO sessions_auth (id, user_id, workspace_id, token_hash, csrf_token, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (str(uuid.uuid4()), user["id"], user["workspace_id"], hash_token(session_token), csrf_token, expires_in_hours(SESSION_TTL_HOURS), now),
        )
        record_audit(conn, user["workspace_id"], user["id"], "auth.signed_in", user["id"], {}, rid)

    _set_session_cookies(response, session_token, csrf_token)
    return {
        "user": {"id": user["id"], "username": user["username"], "role": user["role"], "workspaceId": user["workspace_id"]},
        "csrfToken": csrf_token,
    }


@router.delete("/auth/session")
def sign_out(response: Response, auth: AuthContext = Depends(require_csrf)) -> dict:
    with db_session() as conn:
        conn.execute("UPDATE sessions_auth SET revoked_at = ? WHERE id = ?", (utc_now_iso(), auth.session_id))
        record_audit(conn, auth.workspace_id, auth.user_id, "auth.signed_out", auth.user_id, {}, auth.request_id)
    response.delete_cookie(COOKIE_NAME, path="/")
    response.delete_cookie(CSRF_COOKIE_NAME, path="/")
    return {"signedOut": True}


@router.get("/me")
def get_me(auth: AuthContext = Depends(require_auth)) -> dict:
    with db_session() as conn:
        ws = conn.execute("SELECT id, name, retention_days, max_upload_mb FROM workspaces WHERE id = ?", (auth.workspace_id,)).fetchone()
    return {
        "user": {
            "id": auth.user_id,
            "username": auth.username,
            "role": auth.role,
            "workspaceId": auth.workspace_id,
        },
        "workspace": dict(ws) if ws else None,
        "csrfToken": auth.csrf_token,
        "capabilities": {
            "canImport": auth.role in ("owner", "analyst"),
            "canReview": auth.role in ("owner", "analyst"),
            "canManageSettings": auth.role == "owner",
            "canExport": auth.role in ("owner", "analyst"),
        },
    }
