"""SQLite WAL persistence layer with explicit schema migrations and foreign keys."""

from __future__ import annotations

import json
import secrets
import sqlite3
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from services.api.config import get_db_path
from services.api.security import hash_token, utc_now_iso

SCHEMA_VERSION = 1

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    hmac_secret TEXT NOT NULL,
    retention_days INTEGER NOT NULL DEFAULT 30,
    max_upload_mb INTEGER NOT NULL DEFAULT 200,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bootstrap_tokens (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'analyst', 'viewer')),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (workspace_id, username)
);

CREATE TABLE IF NOT EXISTS sessions_auth (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    csrf_token TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sources (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    profile TEXT NOT NULL,
    alias TEXT NOT NULL,
    provenance TEXT NOT NULL,
    consent_at TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    schema_version TEXT NOT NULL DEFAULT '1.0',
    has_timestamps INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS imports (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    filename_safe TEXT NOT NULL,
    bytes_size INTEGER NOT NULL,
    staged_path_ref TEXT,
    manifest_json TEXT NOT NULL,
    preview_json TEXT NOT NULL,
    accepted_rows INTEGER NOT NULL DEFAULT 0,
    rejected_rows INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL CHECK (state IN ('preview_ready', 'queued', 'running', 'cancel_requested', 'committed', 'failed', 'cancelled')),
    idempotency_key TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (workspace_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS device_aliases (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    pseudonym TEXT NOT NULL,
    display_label TEXT NOT NULL,
    group_name TEXT NOT NULL DEFAULT 'endpoints',
    role_tag TEXT NOT NULL DEFAULT 'unknown',
    anchor_x REAL NOT NULL DEFAULT 50,
    anchor_y REAL NOT NULL DEFAULT 50,
    first_seen TEXT,
    last_seen TEXT,
    event_count INTEGER NOT NULL DEFAULT 0,
    UNIQUE (source_id, pseudonym)
);

CREATE TABLE IF NOT EXISTS records (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    row_index INTEGER NOT NULL,
    event_time_utc TEXT,
    offset_seconds INTEGER,
    origin_alias TEXT NOT NULL,
    responder_alias TEXT NOT NULL,
    protocol TEXT NOT NULL,
    service_category TEXT,
    duration_seconds REAL,
    orig_bytes INTEGER,
    resp_bytes INTEGER,
    orig_packets INTEGER,
    resp_packets INTEGER,
    connection_state TEXT,
    synthetic_label TEXT
);

CREATE TABLE IF NOT EXISTS playback_sessions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('synthetic', 'operational', 'benchmark')),
    state TEXT NOT NULL CHECK (state IN ('ready', 'playing', 'paused', 'completed', 'cancelled', 'failed')),
    cursor_index INTEGER NOT NULL DEFAULT 0,
    total_events INTEGER NOT NULL DEFAULT 0,
    speed REAL NOT NULL DEFAULT 1.0,
    has_timestamps INTEGER NOT NULL DEFAULT 1,
    last_virtual_time TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS model_artifacts (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    lane TEXT NOT NULL,
    name TEXT NOT NULL,
    semantic_version TEXT NOT NULL,
    checksum TEXT NOT NULL,
    schema_fingerprint TEXT NOT NULL,
    license_note TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'available', 'unavailable', 'retired')),
    metrics_summary_json TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS findings (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    source_id TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    detector_id TEXT NOT NULL,
    subject_alias TEXT,
    lane TEXT NOT NULL CHECK (lane IN ('operational', 'benchmark', 'synthetic')),
    hypothesis TEXT NOT NULL,
    score_type TEXT NOT NULL,
    score REAL,
    recommended_priority TEXT NOT NULL,
    cached_review_state TEXT NOT NULL DEFAULT 'unreviewed',
    event_offset_seconds INTEGER,
    dedupe_key TEXT NOT NULL,
    evidence_json TEXT NOT NULL,
    limitations_json TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE (workspace_id, dedupe_key)
);

CREATE TABLE IF NOT EXISTS explanations (
    id TEXT PRIMARY KEY,
    finding_id TEXT NOT NULL REFERENCES findings(id) ON DELETE CASCADE,
    model_artifact_id TEXT,
    mode TEXT NOT NULL,
    reason_code TEXT NOT NULL,
    validated_json TEXT NOT NULL,
    elapsed_ms REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    finding_id TEXT NOT NULL REFERENCES findings(id) ON DELETE CASCADE,
    actor_id TEXT NOT NULL REFERENCES users(id),
    action TEXT NOT NULL CHECK (action IN ('acknowledge', 'investigate', 'dismiss', 'close', 'reopen')),
    reason TEXT NOT NULL,
    previous_version INTEGER NOT NULL,
    new_version INTEGER NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cases (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    assigned_user_id TEXT REFERENCES users(id),
    state TEXT NOT NULL CHECK (state IN ('open', 'investigating', 'resolved', 'closed')),
    version INTEGER NOT NULL DEFAULT 1,
    opened_at TEXT NOT NULL,
    closed_at TEXT
);

CREATE TABLE IF NOT EXISTS case_findings (
    case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
    finding_id TEXT NOT NULL REFERENCES findings(id) ON DELETE CASCADE,
    PRIMARY KEY (case_id, finding_id)
);

CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    state TEXT NOT NULL CHECK (state IN ('queued', 'running', 'cancel_requested', 'succeeded', 'failed', 'cancelled')),
    progress REAL NOT NULL DEFAULT 0.0,
    stage TEXT NOT NULL DEFAULT 'queued',
    failure_code TEXT,
    idempotency_key TEXT,
    heartbeat_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    case_id TEXT REFERENCES cases(id) ON DELETE SET NULL,
    format TEXT NOT NULL CHECK (format IN ('json', 'csv', 'html')),
    redaction_options_json TEXT NOT NULL,
    preview_fingerprint TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('ready', 'failed')),
    path_ref TEXT NOT NULL,
    checksum TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    actor_id TEXT,
    event_type TEXT NOT NULL,
    target_id TEXT,
    safe_diff_json TEXT NOT NULL,
    request_id TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_records_source_idx ON records (source_id, row_index);
CREATE INDEX IF NOT EXISTS idx_records_source_offset ON records (source_id, offset_seconds);
CREATE INDEX IF NOT EXISTS idx_findings_ws_state ON findings (workspace_id, cached_review_state, recommended_priority);
CREATE INDEX IF NOT EXISTS idx_jobs_state ON jobs (state, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_ws_created ON audit_events (workspace_id, created_at);
"""


def connect_db(db_path: Path | None = None) -> sqlite3.Connection:
    path = db_path or get_db_path()
    conn = sqlite3.connect(str(path), timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


@contextmanager
def db_session(db_path: Path | None = None) -> Iterator[sqlite3.Connection]:
    conn = connect_db(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db(db_path: Path | None = None) -> dict[str, str | bool]:
    """Run idempotent schema creation and ensure a default bootstrap token exists if no owner is configured."""
    result: dict[str, str | bool] = {"initialized": True, "bootstrapTokenCreated": False}
    with db_session(db_path) as conn:
        conn.executescript(SCHEMA_SQL)
        conn.execute(
            "INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', ?)",
            (str(SCHEMA_VERSION),),
        )
        owner_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'owner'").fetchone()[0]
        if owner_count == 0:
            ws = conn.execute("SELECT id FROM workspaces LIMIT 1").fetchone()
            if ws is None:
                ws_id = str(uuid.uuid4())
                conn.execute(
                    "INSERT INTO workspaces (id, name, hmac_secret, retention_days, max_upload_mb, created_at) VALUES (?, ?, ?, 30, 200, ?)",
                    (ws_id, "Local Observatory", secrets.token_hex(32), utc_now_iso()),
                )
            active_tok = conn.execute(
                "SELECT id FROM bootstrap_tokens WHERE used_at IS NULL LIMIT 1"
            ).fetchone()
            if active_tok is None:
                raw_token = secrets.token_urlsafe(18)
                conn.execute(
                    "INSERT INTO bootstrap_tokens (id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)",
                    (str(uuid.uuid4()), hash_token(raw_token), "2099-01-01T00:00:00Z", utc_now_iso()),
                )
                result["bootstrapTokenCreated"] = True
                result["bootstrapToken"] = raw_token
    return result


def record_audit(
    conn: sqlite3.Connection,
    workspace_id: str,
    actor_id: str | None,
    event_type: str,
    target_id: str | None,
    safe_diff: dict,
    request_id: str,
) -> None:
    conn.execute(
        """
        INSERT INTO audit_events (id, workspace_id, actor_id, event_type, target_id, safe_diff_json, request_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (str(uuid.uuid4()), workspace_id, actor_id, event_type, target_id, json.dumps(safe_diff), request_id, utc_now_iso()),
    )
