"""Nodeveil loopback FastAPI entrypoint."""

from __future__ import annotations

import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from services.api.config import ALLOWED_LOOPBACK_HOSTS, WEB_DIST_DIR
from services.api.db import init_db
from services.api.routers import auth, cases, entities, fixtures, imports, reports, sessions
from services.api.security import sanitize_host


@asynccontextmanager
async def lifespan(_app: FastAPI):
    info = init_db()
    if info.get("bootstrapTokenCreated"):
        print(f"[Nodeveil] First-run bootstrap token (single-use): {info['bootstrapToken']}")
    yield


def create_app() -> FastAPI:
    app = FastAPI(
        title="Nodeveil Local API",
        version="0.1.0",
        description="Defensive offline IoT-security observation and evidence-bound triage API (loopback only).",
        lifespan=lifespan,
    )

    @app.middleware("http")
    async def security_headers_and_host_guard(request: Request, call_next):
        rid = str(uuid.uuid4())
        request.state.request_id = rid
        host = sanitize_host(request.headers.get("host"))
        if host and host not in ALLOWED_LOOPBACK_HOSTS:
            return JSONResponse(
                status_code=403,
                content={"code": "host_forbidden", "message": "Only loopback hosts are accepted.", "requestId": rid},
            )
        origin = request.headers.get("origin")
        if origin and request.method in ("POST", "PUT", "PATCH", "DELETE"):
            origin_host = sanitize_host(origin.replace("https://", "").replace("http://", "").split("/", 1)[0])
            if origin_host and origin_host not in ALLOWED_LOOPBACK_HOSTS:
                return JSONResponse(
                    status_code=403,
                    content={"code": "origin_forbidden", "message": "Cross-origin mutation rejected.", "requestId": rid},
                )
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Request-Id"] = rid
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'"
        )
        return response

    @app.exception_handler(HTTPException)
    async def http_exc_handler(request: Request, exc: HTTPException):
        rid = getattr(request.state, "request_id", str(uuid.uuid4()))
        if isinstance(exc.detail, dict):
            body = {"code": exc.detail.get("code", "http_error"), "message": exc.detail.get("message", "Request error"), "requestId": rid}
        else:
            body = {"code": "http_error", "message": str(exc.detail), "requestId": rid}
        return JSONResponse(status_code=exc.status_code, content=body)

    @app.exception_handler(RequestValidationError)
    async def validation_exc_handler(request: Request, exc: RequestValidationError):
        rid = getattr(request.state, "request_id", str(uuid.uuid4()))
        return JSONResponse(
            status_code=422,
            content={"code": "validation_error", "message": "Request validation failed.", "requestId": rid, "fieldErrors": len(exc.errors())},
        )

    for r in (auth.router, fixtures.router, imports.router, sessions.router, entities.router, cases.router, reports.router):
        app.include_router(r, prefix="/api/v1")

    if WEB_DIST_DIR.exists():
        assets_dir = WEB_DIST_DIR / "assets"
        if assets_dir.exists():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}")
        def serve_spa(full_path: str):
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail={"code": "not_found", "message": "API route not found."})
            target = (WEB_DIST_DIR / full_path).resolve()
            if full_path and target.is_file() and str(target).startswith(str(WEB_DIST_DIR.resolve())):
                return FileResponse(target)
            return FileResponse(WEB_DIST_DIR / "index.html")

    return app


app = create_app()
