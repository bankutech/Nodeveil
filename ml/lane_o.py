"""Operational Lane (O): benign-reference statistical and Isolation Forest novelty scoring.

All scores are reference-relative novelty percentiles, never attack probabilities.
Missing fields remain explicitly unknown and are never silently coerced to zero.
"""

from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass
from typing import Any

import numpy as np
from sklearn.ensemble import IsolationForest

WINDOW_SECONDS = 600
NUMERIC_FEATURES = (
    "connections_per_window",
    "total_orig_bytes",
    "total_resp_bytes",
    "total_packets",
    "median_duration_seconds",
    "unique_peers",
)


def aggregate_windows(events: list[dict[str, Any]], window_seconds: int = WINDOW_SECONDS) -> list[dict[str, Any]]:
    """Aggregate normalized events with valid timestamps into fixed (device, window) buckets."""
    buckets: dict[tuple[str, int], list[dict[str, Any]]] = {}
    for ev in events:
        offset = ev.get("offsetSeconds")
        orig = ev.get("originAlias")
        if offset is None or orig is None:
            continue
        win_idx = int(offset) // window_seconds
        buckets.setdefault((str(orig), win_idx), []).append(ev)

    windows: list[dict[str, Any]] = []
    for (device_id, win_idx), rows in sorted(buckets.items(), key=lambda kv: (kv[0][1], kv[0][0])):
        durs = [float(r["durationSeconds"]) for r in rows if _finite_num(r.get("durationSeconds"))]
        obs = [float(r["origBytes"]) for r in rows if _finite_num(r.get("origBytes"))]
        rbs = [float(r["respBytes"]) for r in rows if _finite_num(r.get("respBytes"))]
        opkts = [float(r["origPackets"]) for r in rows if _finite_num(r.get("origPackets"))]
        rpkts = [float(r["respPackets"]) for r in rows if _finite_num(r.get("respPackets"))]
        peers = {str(r["responderAlias"]) for r in rows if r.get("responderAlias")}
        missing_count = sum(
            1
            for r in rows
            for k in ("durationSeconds", "origBytes", "respBytes", "origPackets", "respPackets")
            if r.get(k) is None
        )
        total_slots = len(rows) * 5
        missing_frac = missing_count / total_slots if total_slots else 1.0
        has_dev_tag = any(
            str(r.get("syntheticLabel", "")).startswith("synthetic_deviation")
            or str(r.get("syntheticLabel", "")) == "synthetic_timing_shift"
            for r in rows
        )
        windows.append({
            "windowKey": f"{device_id}@{win_idx}",
            "deviceId": device_id,
            "windowIndex": win_idx,
            "startOffsetSeconds": win_idx * window_seconds,
            "endOffsetSeconds": (win_idx + 1) * window_seconds,
            "connections_per_window": float(len(rows)),
            "total_orig_bytes": float(sum(obs)) if obs else None,
            "total_resp_bytes": float(sum(rbs)) if rbs else None,
            "total_packets": float(sum(opkts) + sum(rpkts)) if (opkts or rpkts) else None,
            "median_duration_seconds": float(np.median(durs)) if durs else None,
            "unique_peers": float(len(peers)),
            "missingFraction": round(missing_frac, 4),
            "sourceRecordIds": [str(r["recordId"]) for r in rows],
            "syntheticLabel": "deviation" if has_dev_tag else "routine",
        })
    return windows


def _finite_num(val: Any) -> bool:
    return isinstance(val, (int, float)) and not isinstance(val, bool) and math.isfinite(float(val))


def _robust_stats(values: list[float]) -> dict[str, float]:
    arr = np.asarray(values, dtype=float)
    median = float(np.median(arr))
    mad = float(np.median(np.abs(arr - median)))
    scale = max(mad * 1.4826, float(np.std(arr)) * 0.25, 1e-6)
    return {
        "median": round(median, 4),
        "mad": round(mad, 4),
        "scale": round(scale, 4),
        "p90": round(float(np.percentile(arr, 90)), 4),
        "p95": round(float(np.percentile(arr, 95)), 4),
        "p99": round(float(np.percentile(arr, 99)), 4),
    }


@dataclass
class OperationalScorer:
    """Fits O1 (robust median/MAD) and O2 (Isolation Forest) on benign reference windows only."""

    min_reference_windows: int = 30
    seed: int = 2027
    n_estimators: int = 100
    profile: dict[str, Any] | None = None
    _iso: IsolationForest | None = None
    _ref_scores: np.ndarray | None = None

    def fit(self, reference_windows: list[dict[str, Any]]) -> dict[str, Any]:
        complete = [
            w for w in reference_windows
            if w.get("missingFraction", 1.0) <= 0.25 and all(_finite_num(w.get(f)) for f in NUMERIC_FEATURES)
        ]
        if len(complete) < self.min_reference_windows:
            raise ValueError(
                f"Insufficient benign reference windows: got {len(complete)}, require {self.min_reference_windows}"
            )
        feature_stats = {
            f: _robust_stats([float(w[f]) for w in complete])
            for f in NUMERIC_FEATURES
        }
        matrix = np.asarray([[float(w[f]) for f in NUMERIC_FEATURES] for w in complete], dtype=float)
        # Standardize using reference median/scale to avoid scale dominance.
        medians = np.asarray([feature_stats[f]["median"] for f in NUMERIC_FEATURES], dtype=float)
        scales = np.asarray([feature_stats[f]["scale"] for f in NUMERIC_FEATURES], dtype=float)
        z_mat = (matrix - medians) / scales

        iso = IsolationForest(
            n_estimators=self.n_estimators,
            contamination="auto",
            random_state=self.seed,
            n_jobs=1,
        )
        iso.fit(z_mat)
        # Negate decision_function so higher = more novel.
        self._ref_scores = np.sort(-iso.decision_function(z_mat))
        self._iso = iso

        digest = hashlib.sha256(
            json.dumps(
                {"features": NUMERIC_FEATURES, "stats": feature_stats, "seed": self.seed, "n": len(complete)},
                sort_keys=True,
            ).encode("utf-8")
        ).hexdigest()
        self.profile = {
            "artifactId": f"lane-o-hybrid-{digest[:12]}",
            "lane": "operational",
            "version": "1.0.0",
            "sampleCount": len(complete),
            "rejectedCount": len(reference_windows) - len(complete),
            "features": list(NUMERIC_FEATURES),
            "featureStats": feature_stats,
            "seed": self.seed,
            "nEstimators": self.n_estimators,
            "artifactDigest": digest,
        }
        return self.profile

    def score_windows(self, windows: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Score a batch of windows with a single vectorized IsolationForest call."""
        if self.profile is None or self._iso is None or self._ref_scores is None:
            raise RuntimeError("OperationalScorer must be fit before scoring")

        stats = self.profile["featureStats"]
        results: list[dict[str, Any] | None] = [None] * len(windows)
        complete_indices: list[int] = []
        z_rows: list[list[float]] = []
        z_maps: list[dict[str, float]] = []

        for idx, window in enumerate(windows):
            missing_features = [f for f in NUMERIC_FEATURES if not _finite_num(window.get(f))]
            if missing_features or window.get("missingFraction", 1.0) > 0.35:
                results[idx] = {
                    "windowKey": window["windowKey"],
                    "deviceId": window["deviceId"],
                    "status": "insufficient_evidence",
                    "o1RobustZMax": None,
                    "o2NoveltyPercentile": None,
                    "combinedPercentile": None,
                    "recommendedPriority": "unknown",
                    "missingFeatures": missing_features,
                    "evidence": [],
                    "reason": "Missing required numeric features or excessive incomplete records.",
                }
                continue
            z_scores: dict[str, float] = {}
            z_vec: list[float] = []
            for f in NUMERIC_FEATURES:
                z = (float(window[f]) - stats[f]["median"]) / stats[f]["scale"]
                z_scores[f] = round(z, 3)
                z_vec.append(z)
            complete_indices.append(idx)
            z_rows.append(z_vec)
            z_maps.append(z_scores)

        if z_rows:
            raw_scores = -self._iso.decision_function(np.asarray(z_rows, dtype=float))
            percentiles = np.searchsorted(self._ref_scores, raw_scores, side="right") / len(self._ref_scores)
            unit_map = {
                "connections_per_window": "count",
                "total_orig_bytes": "bytes",
                "total_resp_bytes": "bytes",
                "total_packets": "packets",
                "median_duration_seconds": "seconds",
                "unique_peers": "count",
            }
            for pos, idx in enumerate(complete_indices):
                window = windows[idx]
                z_scores = z_maps[pos]
                percentile = round(min(1.0, max(0.0, float(percentiles[pos]))), 4)
                max_feature, max_z = max(z_scores.items(), key=lambda kv: abs(kv[1]))
                o0_rule_hit = any(float(window[f]) > stats[f]["p99"] for f in NUMERIC_FEATURES)

                if percentile >= 0.97 and abs(max_z) >= 3.0:
                    priority = "high_review"
                    status = "requires_review"
                elif percentile >= 0.92 or (o0_rule_hit and abs(max_z) >= 2.2):
                    priority = "moderate_review"
                    status = "requires_review"
                else:
                    priority = "low"
                    status = "routine"

                evidence = [
                    {
                        "id": f"ev-{window['windowKey']}-{f}".replace("@", "-"),
                        "feature": f,
                        "value": round(float(window[f]), 3),
                        "unit": unit_map[f],
                        "referenceMedian": stats[f]["median"],
                        "referenceP95": stats[f]["p95"],
                        "robustZ": z_scores[f],
                        "sourceRecordIds": window["sourceRecordIds"][:12],
                    }
                    for f in sorted(NUMERIC_FEATURES, key=lambda k: abs(z_scores[k]), reverse=True)[:4]
                ]
                results[idx] = {
                    "windowKey": window["windowKey"],
                    "deviceId": window["deviceId"],
                    "windowIndex": window["windowIndex"],
                    "startOffsetSeconds": window["startOffsetSeconds"],
                    "status": status,
                    "o0RuleHit": bool(o0_rule_hit),
                    "o1RobustZMax": round(abs(max_z), 3),
                    "topFeature": max_feature,
                    "o2NoveltyPercentile": percentile,
                    "combinedPercentile": percentile,
                    "recommendedPriority": priority,
                    "missingFeatures": [],
                    "evidence": evidence,
                    "confidenceBasis": "reference_profile",
                    "artifactId": self.profile["artifactId"],
                    "limitations": [
                        "Novelty percentile measures distance from the local reference profile, not probability of attack.",
                        "No packet payload inspection performed.",
                    ],
                }
        return [r for r in results if r is not None]

    def score_window(self, window: dict[str, Any]) -> dict[str, Any]:
        return self.score_windows([window])[0]
