"""Benchmark Lane (B): group-disjoint split, duplicate checks, B0/B1/B2, calibration.

Enforces leakage prevention:
- Groups assigned strictly before any sampling
- Exact feature fingerprints checked globally for cross-split duplicates
- Preprocessing and calibration fit solely on training / validation splits
- Untouched test split evaluated once after frozen threshold selection
"""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
from typing import Any

import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.frozen import FrozenEstimator
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    average_precision_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


def _fingerprint_row(row: np.ndarray) -> str:
    rounded = ",".join(f"{float(v):.6f}" for v in row)
    return hashlib.sha256(rounded.encode("utf-8")).hexdigest()[:16]


def deduplicate_and_check(X: np.ndarray, y: np.ndarray, groups: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict[str, Any]]:
    """Remove duplicate feature fingerprints; drop conflicting-label duplicates."""
    seen: dict[str, tuple[int, int]] = {}
    conflicting: set[str] = set()
    keep_idx: list[int] = []
    dupes_removed = 0

    for i in range(len(X)):
        fp = _fingerprint_row(X[i])
        if fp in seen:
            prev_y, _ = seen[fp]
            if prev_y != int(y[i]):
                conflicting.add(fp)
            dupes_removed += 1
        else:
            seen[fp] = (int(y[i]), i)
            keep_idx.append(i)

    final_idx = [i for i in keep_idx if _fingerprint_row(X[i]) not in conflicting]
    report = {
        "inputRows": int(len(X)),
        "keptRows": int(len(final_idx)),
        "duplicatesRemoved": dupes_removed,
        "conflictingLabelFingerprints": len(conflicting),
    }
    arr = np.asarray(final_idx, dtype=int)
    return X[arr], y[arr], groups[arr], report


def group_disjoint_split(
    X: np.ndarray,
    y: np.ndarray,
    groups: np.ndarray,
    seed: int = 2027,
) -> dict[str, Any]:
    """60/20/20 group-disjoint split (train / val+calibration / untouched test)."""
    gss_test = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=seed)
    dev_idx, test_idx = next(gss_test.split(X, y, groups))

    gss_val = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed + 1)
    tr_rel, val_rel = next(gss_val.split(X[dev_idx], y[dev_idx], groups[dev_idx]))
    train_idx = dev_idx[tr_rel]
    val_idx = dev_idx[val_rel]

    g_train, g_val, g_test = set(groups[train_idx]), set(groups[val_idx]), set(groups[test_idx])
    assert g_train.isdisjoint(g_val), "Group leakage between train and val"
    assert g_train.isdisjoint(g_test), "Group leakage between train and test"
    assert g_val.isdisjoint(g_test), "Group leakage between val and test"

    fp_train = {_fingerprint_row(X[i]) for i in train_idx}
    fp_val = {_fingerprint_row(X[i]) for i in val_idx}
    fp_test = {_fingerprint_row(X[i]) for i in test_idx}
    assert fp_train.isdisjoint(fp_val), "Duplicate feature leakage between train and val"
    assert fp_train.isdisjoint(fp_test), "Duplicate feature leakage between train and test"
    assert fp_val.isdisjoint(fp_test), "Duplicate feature leakage between val and test"

    split_digest = hashlib.sha256(
        json.dumps(
            {"train": sorted(map(str, g_train)), "val": sorted(map(str, g_val)), "test": sorted(map(str, g_test))},
            sort_keys=True,
        ).encode("utf-8")
    ).hexdigest()[:16]

    return {
        "train_idx": train_idx,
        "val_idx": val_idx,
        "test_idx": test_idx,
        "splitDigest": split_digest,
        "counts": {
            "train": {"rows": int(len(train_idx)), "groups": len(g_train), "positives": int(y[train_idx].sum())},
            "val": {"rows": int(len(val_idx)), "groups": len(g_val), "positives": int(y[val_idx].sum())},
            "test": {"rows": int(len(test_idx)), "groups": len(g_test), "positives": int(y[test_idx].sum())},
        },
    }


def compute_ece(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> tuple[float, list[dict[str, float]]]:
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    curve = []
    n = len(y_true)
    for b in range(n_bins):
        lo, hi = bins[b], bins[b + 1]
        mask = (y_prob >= lo) & (y_prob <= hi if b == n_bins - 1 else y_prob < hi)
        if not np.any(mask):
            continue
        conf = float(np.mean(y_prob[mask]))
        acc = float(np.mean(y_true[mask]))
        weight = float(np.sum(mask)) / n
        ece += weight * abs(acc - conf)
        curve.append({"binCenter": round((lo + hi) / 2, 3), "confidence": round(conf, 4), "accuracy": round(acc, 4), "count": int(np.sum(mask))})
    return round(float(ece), 5), curve


def select_threshold_for_fpr(y_val: np.ndarray, prob_val: np.ndarray, max_fpr: float = 0.05) -> float:
    """Choose operating threshold on validation set under a fixed false-positive budget."""
    candidates = np.unique(np.concatenate(([0.0], prob_val, [1.0])))
    best_thresh = 0.5
    best_recall = -1.0
    for t in candidates:
        pred = (prob_val >= t).astype(int)
        tn, fp, fn, tp = confusion_matrix(y_val, pred, labels=[0, 1]).ravel()
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        if fpr <= max_fpr and rec >= best_recall:
            best_recall = rec
            best_thresh = float(t)
    return round(best_thresh, 4)


def run_benchmark_candidates(
    X: np.ndarray,
    y: np.ndarray,
    groups: np.ndarray,
    feature_names: list[str],
    seed: int = 2027,
    max_fpr: float = 0.05,
) -> dict[str, Any]:
    """Run B0 (dummy), B1 (logistic regression), B2 (HistGradientBoosting) with sigmoid calibration."""
    Xc, yc, gc, dedupe = deduplicate_and_check(X, y, groups)
    split = group_disjoint_split(Xc, yc, gc, seed=seed)
    tr, va, te = split["train_idx"], split["val_idx"], split["test_idx"]

    candidates = {
        "B0_majority": DummyClassifier(strategy="most_frequent"),
        "B1_logreg_balanced": Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(class_weight="balanced", max_iter=500, random_state=seed)),
        ]),
        "B2_hist_gb": HistGradientBoostingClassifier(
            max_depth=4,
            max_iter=120,
            learning_rate=0.08,
            random_state=seed,
        ),
    }

    results = []
    for name, est in candidates.items():
        est.fit(Xc[tr], yc[tr])
        # Calibrate B1/B2 on validation split using frozen estimator.
        if name != "B0_majority" and len(np.unique(yc[va])) == 2:
            cal = CalibratedClassifierCV(FrozenEstimator(est), method="sigmoid")
            cal.fit(Xc[va], yc[va])
            prob_val = cal.predict_proba(Xc[va])[:, 1]
            prob_test = cal.predict_proba(Xc[te])[:, 1]
            calibrated = True
        else:
            prob_val = est.predict_proba(Xc[va])[:, 1] if hasattr(est, "predict_proba") else est.predict(Xc[va]).astype(float)
            prob_test = est.predict_proba(Xc[te])[:, 1] if hasattr(est, "predict_proba") else est.predict(Xc[te]).astype(float)
            calibrated = False

        thresh = 0.5 if name == "B0_majority" else select_threshold_for_fpr(yc[va], prob_val, max_fpr=max_fpr)
        pred_test = (prob_test >= thresh).astype(int)
        tn, fp, fn, tp = confusion_matrix(yc[te], pred_test, labels=[0, 1]).ravel()
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
        pr_auc = float(average_precision_score(yc[te], prob_test)) if len(np.unique(yc[te])) == 2 else None
        roc_auc = float(roc_auc_score(yc[te], prob_test)) if len(np.unique(yc[te])) == 2 else None
        brier = float(brier_score_loss(yc[te], prob_test))
        ece, rel_curve = compute_ece(yc[te], prob_test, n_bins=8)

        p_curve, r_curve, _ = precision_recall_curve(yc[te], prob_test)
        step = max(1, len(p_curve) // 24)
        pr_points = [
            {"recall": round(float(r_curve[i]), 4), "precision": round(float(p_curve[i]), 4)}
            for i in range(0, len(p_curve), step)
        ]

        results.append({
            "modelId": name,
            "calibrated": calibrated,
            "threshold": thresh,
            "precision": round(float(precision_score(yc[te], pred_test, zero_division=0)), 4),
            "recall": round(float(recall_score(yc[te], pred_test, zero_division=0)), 4),
            "f1": round(float(f1_score(yc[te], pred_test, zero_division=0)), 4),
            "balancedAccuracy": round(float(balanced_accuracy_score(yc[te], pred_test)), 4),
            "fpr": round(float(fpr), 4),
            "prAuc": None if pr_auc is None or math.isnan(pr_auc) else round(pr_auc, 4),
            "rocAuc": None if roc_auc is None or math.isnan(roc_auc) else round(roc_auc, 4),
            "brierScore": round(brier, 5),
            "ece": ece,
            "confusionMatrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
            "alertsPer1000Benign": round(fpr * 1000, 1),
            "prCurve": pr_points,
            "reliabilityCurve": rel_curve,
        })

    return {
        "featureNames": feature_names,
        "seed": seed,
        "dedupeReport": dedupe,
        "split": {"splitDigest": split["splitDigest"], "counts": split["counts"]},
        "maxValidationFpr": max_fpr,
        "candidates": results,
    }


def check_ciciot_availability(data_dir: Path) -> dict[str, Any]:
    """Verify whether an authorized local CICIoT2023 CSV subset is present."""
    csv_files = sorted(data_dir.glob("*.csv")) if data_dir.exists() else []
    if not csv_files:
        return {
            "available": False,
            "status": "not_evaluated",
            "reason": (
                "No authorized CICIoT2023 CSV subset found in datasets/ciciot2023/. "
                "Per blueprint §7, Nodeveil does not auto-download or fabricate benchmark metrics."
            ),
            "files": [],
        }
    return {
        "available": True,
        "status": "ready",
        "files": [f.name for f in csv_files],
    }
