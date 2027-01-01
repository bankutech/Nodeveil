"""Configuration and safety boundaries for the local Nodeveil runtime."""

from __future__ import annotations

import os
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
FIXTURES_DIR = ROOT_DIR / "fixtures"
ML_ARTIFACTS_DIR = ROOT_DIR / "ml" / "artifacts"
WEB_DIST_DIR = ROOT_DIR / "apps" / "web" / "dist"


def get_data_dir() -> Path:
    raw = os.environ.get("NODEVEIL_DATA_DIR")
    path = Path(raw).resolve() if raw else (ROOT_DIR / "artifacts" / "local_data")
    path.mkdir(parents=True, exist_ok=True)
    return path


def get_db_path() -> Path:
    raw = os.environ.get("NODEVEIL_DB_PATH")
    if raw:
        p = Path(raw).resolve()
        p.parent.mkdir(parents=True, exist_ok=True)
        return p
    return get_data_dir() / "nodeveil.sqlite"


def get_staging_dir() -> Path:
    d = get_data_dir() / "staging"
    d.mkdir(parents=True, exist_ok=True)
    return d


def get_exports_dir() -> Path:
    d = get_data_dir() / "exports"
    d.mkdir(parents=True, exist_ok=True)
    return d


# Strict local safety bounds (blueprint §6)
MAX_UPLOAD_BYTES = 200 * 1024 * 1024  # 200 MiB
MAX_JSON_BODY_BYTES = 1 * 1024 * 1024  # 1 MiB
MAX_IMPORT_ROWS = 250_000
MAX_LINE_BYTES = 64 * 1024
ALLOWED_UPLOAD_EXTENSIONS = {".csv", ".jsonl", ".json"}
REJECTED_ARCHIVE_EXTENSIONS = {".zip", ".gz", ".tar", ".tgz", ".7z", ".rar", ".bz2", ".xz"}
SESSION_TTL_HOURS = 12
DEFAULT_RETENTION_DAYS = 30
COOKIE_NAME = "nodeveil_session"
CSRF_COOKIE_NAME = "nodeveil_csrf"
CSRF_HEADER_NAME = "x-nodeveil-csrf"
ALLOWED_LOOPBACK_HOSTS = {
    "127.0.0.1",
    "localhost",
    "testserver",
    "[::1]",
}
