"""Shared authentication, CSRF, and workspace-scoped dependencies."""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass

from fastapi import Cookie, Depends, Header, HTTPException, Request

from services.api.config import COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME
from services.api.db import db_session
from services.api.security import constant_time_equal, hash_token, utc_now_iso


@dataclass
class AuthContext:
    user_id: str
    workspace_id: str
    username: str
    role: str
    session_id: str
    csrf_token: str
    request_id: str


def get_request_id(request: Request) -> str:
    rid = getattr(request.state, "request_id", None)
    if not rid:
        rid = str(uuid.uuid4())
        request.state.request_id = rid
    return rid


def require_auth(
    request: Request,
    nodeveil_session: str | None = Cookie(default=None, alias=COOKIE_NAME),
) -> AuthContext:
    if not nodeveil_session:
        raise HTTPException(status_code=401, detail={"code": "unauthenticated", "message": "Authentication required."})
    tok_hash = hash_token(nodeveil_session)
    now = utc_now_iso()
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT s.id AS session_id, s.user_id, s.workspace_id, s.csrf_token, s.expires_at, s.revoked_at,
                   u.username, u.role
            FROM sessions_auth s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
            """,
            (tok_hash,),
        ).fetchone()
    if row is None or row["revoked_at"] is not None or row["expires_at"] < now:
        raise HTTPException(status_code=401, detail={"code": "session_expired", "message": "Session is invalid or expired."})
    return AuthContext(
        user_id=row["user_id"],
        workspace_id=row["workspace_id"],
        username=row["username"],
        role=row["role"],
        session_id=row["session_id"],
        csrf_token=row["csrf_token"],
        request_id=get_request_id(request),
    )


def require_csrf(
    auth: AuthContext = Depends(require_auth),
    csrf_header: str | None = Header(default=None, alias=CSRF_HEADER_NAME),
    csrf_cookie: str | None = Cookie(default=None, alias=CSRF_COOKIE_NAME),
) -> AuthContext:
    if not csrf_header or not csrf_cookie:
        raise HTTPException(status_code=403, detail={"code": "csrf_missing", "message": "Missing CSRF verification token."})
    if not (constant_time_equal(csrf_header, auth.csrf_token) and constant_time_equal(csrf_cookie, auth.csrf_token)):
        raise HTTPException(status_code=403, detail={"code": "csrf_invalid", "message": "Invalid CSRF token."})
    return auth


def require_roles(*roles: str) -> Callable[..., AuthContext]:
    def _dep(auth: AuthContext = Depends(require_auth)) -> AuthContext:
        if auth.role not in roles:
            raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Insufficient role permissions."})
        return auth
    return _dep


def require_roles_csrf(*roles: str) -> Callable[..., AuthContext]:
    def _dep(auth: AuthContext = Depends(require_csrf)) -> AuthContext:
        if auth.role not in roles:
            raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Insufficient role permissions."})
        return auth
    return _dep
