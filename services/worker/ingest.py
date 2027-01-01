"""Streaming bounded CSV/JSONL validator, HMAC pseudonymizer, and SQLite committer."""

from __future__ import annotations

import csv
import hashlib
import io
import json
import math
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from services.api.config import MAX_IMPORT_ROWS, MAX_LINE_BYTES
from services.api.security import pseudonymize_endpoint, utc_now_iso

ALLOWED_PROTOCOLS = {"tcp", "udp", "icmp", "other"}
ALLOWED_SERVICES = {"mqtt", "ntp", "dns", "tls", "http", "coap", "other", ""}
ALLOWED_STATES = {"SF", "S0", "REJ", "RSTO", "RSTR", "SH", "SHR", "OTH", ""}

REQUIRED_COLS = {"originAlias", "responderAlias", "protocol"}


def _parse_optional_iso(val: str | None) -> str | None:
    if not val or not val.strip():
        return None
    raw = val.strip()
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt.isoformat().replace("+00:00", "Z")
    except ValueError as exc:
        raise ValueError("invalid_timestamp") from exc


def _parse_optional_float(val: Any) -> float | None:
    if val is None or (isinstance(val, str) and not val.strip()):
        return None
    num = float(val)
    if not math.isfinite(num) or num < 0 or num > 1e9:
        raise ValueError("non_finite_or_negative_float")
    return round(num, 4)


def _parse_optional_int(val: Any) -> int | None:
    if val is None or (isinstance(val, str) and not val.strip()):
        return None
    raw = str(val).strip()
    if "." in raw:
        f = float(raw)
        if not math.isfinite(f) or not f.is_integer():
            raise ValueError("invalid_int")
        num = int(f)
    else:
        num = int(raw)
    if num < 0 or num > 10**12:
        raise ValueError("out_of_range_int")
    return num


def _normalize_row(
    row: dict[str, Any],
    row_index: int,
    hmac_secret: str,
    scope: str,
    seen_ids: set[str],
    base_epoch: float | None,
) -> tuple[dict[str, Any], float | None]:
    orig_raw = str(row.get("originAlias", row.get("id.orig_h", "")) or "").strip()
    resp_raw = str(row.get("responderAlias", row.get("id.resp_h", "")) or "").strip()
    proto = str(row.get("protocol", row.get("proto", "")) or "").strip().lower()
    if not orig_raw or not resp_raw:
        raise ValueError("missing_endpoint")
    if proto not in ALLOWED_PROTOCOLS:
        raise ValueError("invalid_protocol")

    rec_id = str(row.get("recordId", row.get("uid", f"row-{row_index:06d}")) or "").strip()
    if not rec_id or len(rec_id) > 80:
        raise ValueError("invalid_record_id")
    if rec_id in seen_ids:
        raise ValueError("duplicate_record_id")
    seen_ids.add(rec_id)

    ts_raw = row.get("eventTimeUtc", row.get("ts"))
    ts_iso = _parse_optional_iso(str(ts_raw) if ts_raw is not None else None)
    offset_s = None
    if ts_iso is not None:
        epoch = datetime.fromisoformat(ts_iso.replace("Z", "+00:00")).timestamp()
        if base_epoch is None:
            base_epoch = epoch
        offset_s = max(0, int(round(epoch - base_epoch)))

    service = str(row.get("serviceCategory", row.get("service", "other")) or "other").strip().lower()
    if service not in ALLOWED_SERVICES:
        service = "other"
    state = str(row.get("connectionState", row.get("conn_state", "")) or "").strip().upper()
    if state not in ALLOWED_STATES:
        state = "OTH"

    orig_alias = orig_raw if orig_raw.startswith("dev-") else pseudonymize_endpoint(orig_raw, hmac_secret, scope)
    resp_alias = resp_raw if resp_raw.startswith("dev-") else pseudonymize_endpoint(resp_raw, hmac_secret, scope)

    normalized = {
        "recordId": rec_id,
        "rowIndex": row_index,
        "eventTimeUtc": ts_iso,
        "offsetSeconds": offset_s,
        "originAlias": orig_alias[:48],
        "responderAlias": resp_alias[:48],
        "protocol": proto,
        "serviceCategory": service or "other",
        "durationSeconds": _parse_optional_float(row.get("durationSeconds", row.get("duration"))),
        "origBytes": _parse_optional_int(row.get("origBytes", row.get("orig_bytes"))),
        "respBytes": _parse_optional_int(row.get("respBytes", row.get("resp_bytes"))),
        "origPackets": _parse_optional_int(row.get("origPackets", row.get("orig_pkts"))),
        "respPackets": _parse_optional_int(row.get("respPackets", row.get("resp_pkts"))),
        "connectionState": state or None,
    }
    return normalized, base_epoch


def validate_and_preview_file(
    file_path: Path,
    fmt: str,
    hmac_secret: str,
    scope: str,
    max_rows: int = MAX_IMPORT_ROWS,
) -> dict[str, Any]:
    """Validate uploaded CSV or JSONL/JSON metadata strictly without storing raw endpoints in preview."""
    accepted: list[dict[str, Any]] = []
    errors: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    sha = hashlib.sha256()
    base_epoch: float | None = None
    has_timestamps = False

    with file_path.open("rb") as raw_fh:
        for chunk in iter(lambda: raw_fh.read(65536), b""):
            sha.update(chunk)

    text_content = file_path.read_text(encoding="utf-8", errors="replace")
    if fmt == "csv":
        reader = csv.DictReader(io.StringIO(text_content))
        if not reader.fieldnames:
            raise ValueError("Empty CSV header")
        raw_iter = enumerate(reader)
    elif fmt == "jsonl":
        lines = text_content.splitlines()
        def _iter_jsonl():
            for i, line in enumerate(lines):
                if len(line.encode("utf-8")) > MAX_LINE_BYTES:
                    raise ValueError(f"Line {i+1} exceeds max line size")
                if not line.strip():
                    continue
                yield i, json.loads(line)
        raw_iter = _iter_jsonl()
    else:
        parsed = json.loads(text_content)
        if not isinstance(parsed, list):
            raise ValueError("JSON upload must be a top-level array of metadata objects")
        raw_iter = enumerate(parsed)

    for idx, row in raw_iter:
        if idx >= max_rows:
            errors.append({"row": idx + 1, "code": "max_rows_exceeded"})
            break
        if not isinstance(row, dict):
            errors.append({"row": idx + 1, "code": "row_not_object"})
            continue
        try:
            norm, base_epoch = _normalize_row(row, idx, hmac_secret, scope, seen_ids, base_epoch)
            if norm["eventTimeUtc"] is not None:
                has_timestamps = True
            accepted.append(norm)
        except Exception as exc:
            errors.append({"row": idx + 1, "code": str(exc)[:64]})

    return {
        "sha256": sha.hexdigest(),
        "acceptedRows": len(accepted),
        "rejectedRows": len(errors),
        "hasTimestamps": has_timestamps,
        "previewRows": accepted[:20],
        "errorSample": errors[:25],
        "records": accepted,
    }


def seed_source_and_records(
    conn,
    workspace_id: str,
    source_id: str,
    records: list[dict[str, Any]],
    device_defs: list[dict[str, Any]] | None = None,
) -> dict[str, int]:
    """Commit normalized records and derived device aliases into SQLite."""
    known_defs = {d["id"]: d for d in (device_defs or [])}
    device_stats: dict[str, dict[str, Any]] = {}

    for rec in records:
        conn.execute(
            """
            INSERT INTO records (
                id, workspace_id, source_id, row_index, event_time_utc, offset_seconds,
                origin_alias, responder_alias, protocol, service_category,
                duration_seconds, orig_bytes, resp_bytes, orig_packets, resp_packets,
                connection_state, synthetic_label
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid.uuid4()),
                workspace_id,
                source_id,
                int(rec["rowIndex"]),
                rec.get("eventTimeUtc"),
                rec.get("offsetSeconds"),
                rec["originAlias"],
                rec["responderAlias"],
                rec["protocol"],
                rec.get("serviceCategory"),
                rec.get("durationSeconds"),
                rec.get("origBytes"),
                rec.get("respBytes"),
                rec.get("origPackets"),
                rec.get("respPackets"),
                rec.get("connectionState"),
                rec.get("syntheticLabel"),
            ),
        )
        for role_key in ("originAlias", "responderAlias"):
            alias = rec[role_key]
            st = device_stats.setdefault(alias, {"count": 0, "first": None, "last": None})
            st["count"] += 1
            ts = rec.get("eventTimeUtc")
            if ts:
                if st["first"] is None or ts < st["first"]:
                    st["first"] = ts
                if st["last"] is None or ts > st["last"]:
                    st["last"] = ts

    aliases = sorted(device_stats.keys())
    for i, alias in enumerate(aliases):
        meta = known_defs.get(alias)
        col = i % 4
        row = i // 4
        label = meta["label"] if meta else alias
        group = meta["group"] if meta else "observed"
        role_tag = meta["role"] if meta else "unknown"
        ax = float(meta["anchorX"]) if meta else (16 + col * 22)
        ay = float(meta["anchorY"]) if meta else (24 + row * 24)
        st = device_stats[alias]
        conn.execute(
            """
            INSERT OR REPLACE INTO device_aliases (
                id, workspace_id, source_id, pseudonym, display_label, group_name,
                role_tag, anchor_x, anchor_y, first_seen, last_seen, event_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid.uuid4()),
                workspace_id,
                source_id,
                alias,
                label,
                group,
                role_tag,
                ax,
                ay,
                st["first"],
                st["last"],
                st["count"],
            ),
        )
    return {"recordsInserted": len(records), "devicesDerived": len(aliases), "committedAt": utc_now_iso()}
