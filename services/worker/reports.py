"""Deterministic redacted report generator (JSON, CSV, printable HTML) with SHA-256 checksum."""

from __future__ import annotations

import csv
import hashlib
import html
import io
import json
from typing import Any


def _round_ts(ts: str | None) -> str | None:
    if not ts or len(ts) < 16:
        return ts
    return ts[:16] + ":00Z"


def _alias_map(items: list[str], redact: bool) -> dict[str, str]:
    if not redact:
        return {a: a for a in items}
    return {a: f"node-{idx + 1:02d}" for idx, a in enumerate(sorted(set(items)))}


def build_report_payload(
    findings: list[dict[str, Any]],
    case_meta: dict[str, Any] | None,
    redact_aliases: bool = True,
    round_timestamps: bool = True,
) -> dict[str, Any]:
    raw_aliases = [str(f.get("subjectAlias") or "unknown") for f in findings]
    amap = _alias_map(raw_aliases, redact_aliases)
    sanitized = []
    for f in findings:
        alias = str(f.get("subjectAlias") or "unknown")
        sanitized.append({
            "id": f["id"],
            "lane": f["lane"],
            "subject": amap.get(alias, "node-00"),
            "hypothesis": f["hypothesis"],
            "scoreType": f["scoreType"],
            "score": f["score"],
            "priority": f["recommendedPriority"],
            "reviewState": f["cachedReviewState"],
            "createdAt": _round_ts(f["createdAt"]) if round_timestamps else f["createdAt"],
            "evidenceCount": len(f.get("evidence", [])),
            "limitations": f.get("limitations", []),
        })
    return {
        "schemaVersion": "1.0",
        "product": "Nodeveil",
        "redaction": {
            "deviceAliasesRedacted": redact_aliases,
            "timestampsRoundedToMinute": round_timestamps,
            "rawPayloadIncluded": False,
        },
        "case": case_meta,
        "findings": sanitized,
        "disclaimer": (
            "Observations are statistical hypotheses requiring human review, not definitive proof of compromise."
        ),
    }


def render_report_bytes(payload: dict[str, Any], fmt: str) -> tuple[bytes, str]:
    if fmt == "json":
        content = json.dumps(payload, indent=2).encode("utf-8")
        return content, hashlib.sha256(content).hexdigest()
    if fmt == "csv":
        buf = io.StringIO()
        cols = ["id", "lane", "subject", "hypothesis", "scoreType", "score", "priority", "reviewState", "createdAt", "evidenceCount"]
        writer = csv.DictWriter(buf, fieldnames=cols)
        writer.writeheader()
        for f in payload["findings"]:
            writer.writerow({k: f.get(k, "") for k in cols})
        content = buf.getvalue().encode("utf-8")
        return content, hashlib.sha256(content).hexdigest()

    # Printable HTML report (escaped strictly, no scripts or external assets)
    rows_html = "\n".join(
        f"<tr><td>{html.escape(str(f['id']))}</td><td>{html.escape(str(f['subject']))}</td>"
        f"<td>{html.escape(str(f['hypothesis']))}</td><td>{html.escape(str(f['score']))}</td>"
        f"<td>{html.escape(str(f['priority']))}</td><td>{html.escape(str(f['reviewState']))}</td></tr>"
        for f in payload["findings"]
    )
    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Nodeveil Evidence Report</title>
<style>
  body {{ font-family: system-ui, sans-serif; color: #11181c; background: #fafaf8; max-width: 960px; margin: 40px auto; padding: 0 24px; }}
  h1 {{ font-size: 24px; margin-bottom: 4px; }}
  .meta {{ color: #475569; font-size: 13px; margin-bottom: 24px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
  th, td {{ text-align: left; padding: 10px 8px; border-bottom: 1px solid #cbd5e1; }}
  th {{ background: #eef2f3; }}
  .note {{ margin-top: 24px; padding: 12px 16px; border-left: 3px solid #0f766e; background: #f1f5f9; font-size: 13px; }}
</style>
</head>
<body>
  <h1>Nodeveil Evidence Report</h1>
  <p class="meta">Aliases redacted: {payload['redaction']['deviceAliasesRedacted']} &middot; Timestamps rounded: {payload['redaction']['timestampsRoundedToMinute']} &middot; Raw payload: excluded</p>
  <table>
    <thead><tr><th>Finding ID</th><th>Subject</th><th>Hypothesis</th><th>Score</th><th>Priority</th><th>Review State</th></tr></thead>
    <tbody>{rows_html}</tbody>
  </table>
  <p class="note">{html.escape(payload['disclaimer'])}</p>
</body>
</html>"""
    content = doc.encode("utf-8")
    return content, hashlib.sha256(content).hexdigest()
