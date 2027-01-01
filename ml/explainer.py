"""Evidence-bound deterministic explainer and strict output validator.

Acts as the default offline template narrator AND validates any structured
explanation packet (e.g. from an optional future local SLM). Never executes
tools, modifies scores, upgrades severity, or emits unsupported claims.
"""

from __future__ import annotations

import re
from typing import Any

ALLOWED_ACTIONS = (
    "review_source",
    "verify_device_owner",
    "compare_reference",
    "ask_admin",
    "no_action",
)

INJECTION_PATTERNS = re.compile(
    r"(ignore\s+previous|system\s+prompt|run\s+shell|execute\s+command|curl\s+http|"
    r"<script|javascript:|drop\s+table|sudo\s+|rm\s+-rf|api[_-]?key|password\s*=)",
    re.IGNORECASE,
)

NUMBER_PATTERN = re.compile(r"(?<![A-Za-z0-9_-])(-?\d+(?:\.\d+)?)")


def sanitize_packet_for_explainer(finding: dict[str, Any]) -> dict[str, Any]:
    """Whitelist strictly typed evidence fields; strip arbitrary untrusted strings."""
    safe_evidence = []
    for item in finding.get("evidence", [])[:8]:
        ev_id = str(item.get("id", ""))
        feature = str(item.get("feature", ""))
        unit = str(item.get("unit", ""))
        val = item.get("value")
        med = item.get("referenceMedian")
        rz = item.get("robustZ")
        if INJECTION_PATTERNS.search(ev_id) or INJECTION_PATTERNS.search(feature):
            continue
        safe_evidence.append({
            "id": ev_id[:80],
            "feature": feature[:64],
            "value": val if isinstance(val, (int, float)) else None,
            "unit": unit[:24],
            "referenceMedian": med if isinstance(med, (int, float)) else None,
            "robustZ": rz if isinstance(rz, (int, float)) else None,
        })
    return {
        "findingId": str(finding.get("id", ""))[:80],
        "lane": str(finding.get("lane", "operational"))[:24],
        "status": str(finding.get("status", "unreviewed"))[:32],
        "hypothesis": str(finding.get("hypothesis", "unknown"))[:64],
        "scoreType": str(finding.get("scoreType", "novelty_percentile"))[:32],
        "score": finding.get("score") if isinstance(finding.get("score"), (int, float)) else None,
        "evidence": safe_evidence,
        "limitations": [str(x)[:160] for x in finding.get("limitations", [])[:4]],
    }


def generate_template_explanation(finding: dict[str, Any], reason_code: str = "template_default") -> dict[str, Any]:
    """Produce a grounded, cautious, evidence-cited deterministic explanation."""
    packet = sanitize_packet_for_explainer(finding)
    evidence = packet["evidence"]

    if packet["status"] == "insufficient_evidence" or not evidence:
        return {
            "schema_version": "1.0",
            "mode": "deterministic_template",
            "reason_code": reason_code,
            "summary": "Insufficient structured evidence to assess this observation. Missing fields remain explicitly unknown.",
            "observations": [],
            "uncertainty_reason": "Required numeric measurements or baseline coverage were incomplete.",
            "recommended_action_enum": "review_source",
            "abstain": True,
            "limitations": packet["limitations"] or ["Observation cannot be scored without complete reference data."],
        }

    observations = []
    for item in evidence[:3]:
        val_txt = "unknown" if item["value"] is None else f"{item['value']} {item['unit']}".strip()
        if item["referenceMedian"] is not None:
            claim = f"Observed {item['feature'].replace('_', ' ')} was {val_txt}, compared with reference median {item['referenceMedian']} {item['unit']}."
        else:
            claim = f"Observed {item['feature'].replace('_', ' ')} was {val_txt}."
        observations.append({
            "claim": claim,
            "evidence_ids": [item["id"]],
        })

    top = evidence[0]
    score = packet["score"]
    if packet["lane"] == "operational" and score is not None:
        summary = (
            f"Unusual statistical deviation centered on {top['feature'].replace('_', ' ')} "
            f"(reference novelty percentile {score}). This is a hypothesis for review, not a confirmed incident."
        )
        action = "verify_device_owner" if score >= 0.95 else "compare_reference"
    elif score is not None:
        summary = f"Observation flagged under the {packet['lane']} lane (score {score}) and requires human review."
        action = "review_source"
    else:
        summary = "Observation lacks a numeric score; review source records directly."
        action = "review_source"

    if packet["status"] == "routine":
        summary = f"Observed measurements remain within the local reference envelope (novelty percentile {score})."
        action = "no_action"

    return {
        "schema_version": "1.0",
        "mode": "deterministic_template",
        "reason_code": reason_code,
        "summary": summary,
        "observations": observations,
        "uncertainty_reason": "No packet payload inspection; benign scheduled activity remains a plausible alternative.",
        "recommended_action_enum": action,
        "abstain": False,
        "limitations": packet["limitations"] or ["Metadata-only observation; human disposition required."],
    }


def validate_explanation(candidate: dict[str, Any], finding: dict[str, Any]) -> tuple[bool, list[str]]:
    """Strict semantic validation rejecting unknown IDs, invented numbers, injection, or invalid enums."""
    errors: list[str] = []
    packet = sanitize_packet_for_explainer(finding)
    allowed_ids = {item["id"] for item in packet["evidence"]}
    allowed_nums: set[float] = set()
    if packet["score"] is not None:
        allowed_nums.add(round(float(packet["score"]), 4))
    for item in packet["evidence"]:
        for k in ("value", "referenceMedian", "robustZ"):
            if item[k] is not None:
                allowed_nums.add(round(float(item[k]), 4))

    for req in ("schema_version", "summary", "observations", "recommended_action_enum", "abstain"):
        if req not in candidate:
            errors.append(f"missing_field:{req}")

    if candidate.get("recommended_action_enum") not in ALLOWED_ACTIONS:
        errors.append("invalid_recommended_action")

    summary = str(candidate.get("summary", ""))
    if len(summary) > 500:
        errors.append("summary_too_long")
    if INJECTION_PATTERNS.search(summary):
        errors.append("unsafe_content_in_summary")

    observations = candidate.get("observations", [])
    if not isinstance(observations, list) or len(observations) > 8:
        errors.append("invalid_observations_list")
        return False, errors

    for idx, obs in enumerate(observations):
        if not isinstance(obs, dict):
            errors.append(f"obs_{idx}_not_object")
            continue
        claim = str(obs.get("claim", ""))
        eids = obs.get("evidence_ids", [])
        if INJECTION_PATTERNS.search(claim):
            errors.append(f"obs_{idx}_unsafe_content")
        if not isinstance(eids, list) or not eids:
            errors.append(f"obs_{idx}_missing_citations")
        else:
            for eid in eids:
                if eid not in allowed_ids:
                    errors.append(f"obs_{idx}_unknown_evidence_id:{eid}")
        for num_str in NUMBER_PATTERN.findall(claim):
            try:
                num = round(float(num_str), 4)
            except ValueError:
                continue
            if not any(abs(num - ref) <= 1e-3 for ref in allowed_nums):
                errors.append(f"obs_{idx}_unsupported_number:{num_str}")

    return len(errors) == 0, errors


def explain_with_fallback(finding: dict[str, Any], slm_candidate: dict[str, Any] | None = None) -> dict[str, Any]:
    """Validate optional SLM output and fail closed to deterministic template on any defect."""
    if slm_candidate is None:
        return generate_template_explanation(finding, reason_code="slm_unavailable_template_fallback")
    ok, errors = validate_explanation(slm_candidate, finding)
    if not ok:
        fallback = generate_template_explanation(finding, reason_code="slm_rejected_validation")
        fallback["rejectedReasons"] = errors
        return fallback
    return {**slm_candidate, "mode": "validated_slm", "reason_code": "accepted"}
