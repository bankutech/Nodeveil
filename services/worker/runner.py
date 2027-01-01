"""Fixture-to-DB replay seeding and deterministic Lane O finding builder."""

from __future__ import annotations

import json
import uuid
from typing import Any

from ml.lane_o import OperationalScorer, aggregate_windows

from services.api.config import FIXTURES_DIR
from services.api.db import record_audit
from services.api.security import utc_now_iso
from services.worker.ingest import seed_source_and_records


def load_fixture_json(fixture_id: str) -> dict[str, Any]:
    path = (FIXTURES_DIR / f"{fixture_id}.json").resolve()
    if path.parent != FIXTURES_DIR.resolve() or not path.exists():
        raise FileNotFoundError(f"Fixture not found: {fixture_id}")
    return json.loads(path.read_text(encoding="utf-8"))


def score_operational_records(
    conn,
    workspace_id: str,
    source_id: str,
    records: list[dict[str, Any]],
    has_timestamps: bool,
    lane: str = "operational",
) -> int:
    """Fit Lane O on the routine baseline fixture (reference profile) and persist findings."""
    created = 0
    if not has_timestamps:
        # Explicit abstention finding when timestamps are missing.
        dedupe = f"{source_id}:insufficient_timestamps"
        conn.execute(
            """
            INSERT OR IGNORE INTO findings (
                id, workspace_id, source_id, detector_id, subject_alias, lane,
                hypothesis, score_type, score, recommended_priority, cached_review_state,
                event_offset_seconds, dedupe_key, evidence_json, limitations_json, version, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                str(uuid.uuid4()),
                workspace_id,
                source_id,
                "lane-o-coverage-gate",
                None,
                lane,
                "insufficient_timestamp_coverage",
                "novelty_percentile",
                None,
                "unknown",
                "unreviewed",
                None,
                dedupe,
                json.dumps([]),
                json.dumps([
                    "Missing timestamps prevent reliable fixed-window anomaly scoring.",
                    "Missing values remain explicitly unknown and are never silently coerced to zero.",
                ]),
                utc_now_iso(),
            ),
        )
        return 1

    routine = load_fixture_json("campus_routine")
    ref_windows = aggregate_windows(routine["events"])
    scorer = OperationalScorer(min_reference_windows=30, seed=2027, n_estimators=100)
    profile = scorer.fit(ref_windows)

    eval_windows = aggregate_windows(records)
    # Keep top notable windows so review queue stays concise and deduplicated per device/window.
    scored = scorer.score_windows(eval_windows)
    flagged = [s for s in scored if s["status"] in ("requires_review", "insufficient_evidence")]
    flagged.sort(key=lambda s: (s.get("o2NoveltyPercentile") or 0.0), reverse=True)

    for item in flagged[:12]:
        dedupe = f"{source_id}:{item['windowKey']}"
        hyp = "insufficient_evidence" if item["status"] == "insufficient_evidence" else f"unusual_{item.get('topFeature', 'activity')}"
        cur = conn.execute(
            """
            INSERT OR IGNORE INTO findings (
                id, workspace_id, source_id, detector_id, subject_alias, lane,
                hypothesis, score_type, score, recommended_priority, cached_review_state,
                event_offset_seconds, dedupe_key, evidence_json, limitations_json, version, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                str(uuid.uuid4()),
                workspace_id,
                source_id,
                profile["artifactId"],
                item["deviceId"],
                lane,
                hyp,
                "novelty_percentile",
                item.get("o2NoveltyPercentile"),
                item["recommendedPriority"],
                "unreviewed",
                item.get("startOffsetSeconds"),
                dedupe,
                json.dumps(item.get("evidence", [])),
                json.dumps(item.get("limitations", [])),
                utc_now_iso(),
            ),
        )
        if cur.rowcount:
            created += 1
    return created


def create_session_from_fixture(
    conn,
    workspace_id: str,
    actor_id: str,
    fixture_id: str,
    session_name: str | None,
    request_id: str,
) -> dict[str, Any]:
    fx = load_fixture_json(fixture_id)
    now = utc_now_iso()
    source_id = str(uuid.uuid4())
    session_id = str(uuid.uuid4())
    sha = f"synthetic-{fx['seed']}-{fx['generatorVersion']}"

    conn.execute(
        """
        INSERT INTO sources (id, workspace_id, profile, alias, provenance, consent_at, sha256, schema_version, has_timestamps, created_at)
        VALUES (?, ?, 'synthetic_lane_s', ?, 'Authored synthetic fixture', ?, ?, '1.0', ?, ?)
        """,
        (source_id, workspace_id, fx["title"], now, sha, 1 if fx["hasTimestamps"] else 0, now),
    )
    seed_source_and_records(conn, workspace_id, source_id, fx["events"], fx["devices"])
    findings_created = score_operational_records(
        conn, workspace_id, source_id, fx["events"], fx["hasTimestamps"], lane="synthetic"
    )
    conn.execute(
        """
        INSERT INTO playback_sessions (
            id, workspace_id, source_id, name, mode, state, cursor_index, total_events,
            speed, has_timestamps, last_virtual_time, version, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'synthetic', 'ready', 0, ?, 1.0, ?, ?, 1, ?, ?)
        """,
        (
            session_id,
            workspace_id,
            source_id,
            session_name or fx["title"],
            len(fx["events"]),
            1 if fx["hasTimestamps"] else 0,
            fx["events"][0]["eventTimeUtc"] if fx["events"] else None,
            now,
            now,
        ),
    )
    record_audit(
        conn,
        workspace_id,
        actor_id,
        "session.created_from_fixture",
        session_id,
        {"fixtureId": fixture_id, "events": len(fx["events"]), "findings": findings_created},
        request_id,
    )
    return {"sessionId": session_id, "sourceId": source_id, "findingsCreated": findings_created, "totalEvents": len(fx["events"])}


def ensure_default_models(conn, workspace_id: str) -> None:
    existing = conn.execute("SELECT COUNT(*) FROM model_artifacts WHERE workspace_id = ?", (workspace_id,)).fetchone()[0]
    if existing > 0:
        return
    now = utc_now_iso()
    rows = [
        (
            str(uuid.uuid4()),
            workspace_id,
            "operational",
            "Nodeveil Hybrid O1+O2 (Median/MAD + IsolationForest)",
            "1.0.0",
            "sha256:lane-o-ref-v1",
            "nodeveil-operational-v1",
            "Project MIT + scikit-learn BSD-3-Clause",
            "active",
            json.dumps({"note": "Fit strictly on benign reference windows; outputs novelty percentile."}),
            now,
        ),
        (
            str(uuid.uuid4()),
            workspace_id,
            "explainer",
            "Deterministic Evidence Template Narrator",
            "1.0.0",
            "sha256:tmpl-narrator-v1",
            "nodeveil-explanation-v1",
            "Project MIT",
            "active",
            json.dumps({"note": "Zero hallucinations, strict citation check, default offline path."}),
            now,
        ),
        (
            str(uuid.uuid4()),
            workspace_id,
            "explainer",
            "Qwen2.5-1.5B-Instruct-GGUF (Q4_K_M, optional local SLM)",
            "0.0.0-deferred",
            "sha256:not-downloaded",
            "nodeveil-explanation-v1",
            "Apache-2.0 (model card) / llama.cpp MIT",
            "unavailable",
            json.dumps({"reason": "Optional local weights not downloaded to preserve RAM/disk headroom (16 GB host)."}),
            now,
        ),
        (
            str(uuid.uuid4()),
            workspace_id,
            "benchmark",
            "CICIoT2023 Lane B Classifier (B1/B2)",
            "0.0.0-untrained",
            "sha256:dataset-absent",
            "ciciot2023-schema",
            "Upstream dataset terms required before download",
            "unavailable",
            json.dumps({"reason": "Authorized CICIoT2023 CSV subset not present locally."}),
            now,
        ),
    ]
    conn.executemany(
        """
        INSERT INTO model_artifacts (
            id, workspace_id, lane, name, semantic_version, checksum,
            schema_fingerprint, license_note, status, metrics_summary_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        rows,
    )
