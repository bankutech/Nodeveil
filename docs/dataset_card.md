# Nodeveil Dataset & Model Card

## Data lanes

| Lane | Source | Purpose | Redistribution / Rights | Field accuracy claim? |
|---|---|---|---|---|
| **Lane S (Synthetic)** | `scripts/generate_fixtures.py` (`campus_routine`, `campus_deviation`, `campus_sparse`) | Deterministic UI replay, sparse abstention checks, public demo | Project-authored (MIT) | **No** |
| **Lane O (Operational)** | User-supplied authorized CSV/JSONL (Zeek-compatible metadata) | Local reference-relative novelty scoring | User's own authorized data; never committed to Git | Requires local benign reference |
| **Lane B (Benchmark)** | CICIoT2023 precomputed CSV features (UNB CIC, DOI `10.3390/s23135941`) | Group-disjoint classification evaluation | **Not bundled / not auto-downloaded.** Upstream terms must be checked before placing authorized CSVs under `datasets/ciciot2023/`. | **Not evaluated** in this release |

## Model artifacts

1. **Operational Hybrid O1+O2 (`ml/lane_o.py`)**: Robust median/MAD z-scores paired with bounded scikit-learn `IsolationForest` (`n_estimators=100`, `seed=2027`) fit strictly on benign reference windows. Outputs novelty percentiles, **never** attack probabilities.
2. **Benchmark Harness (`ml/lane_b.py`)**: B0 majority baseline, B1 balanced logistic regression, B2 `HistGradientBoostingClassifier` with group-disjoint 60/20/20 split, global duplicate-fingerprint removal, and validation-only sigmoid calibration (`FrozenEstimator`).
3. **Evidence Explainer (`ml/explainer.py`)**: Deterministic template narrator with strict citation ID, numeric-value, allowed-action enum, and prompt-injection validation. Optional local SLM (`Qwen2.5-1.5B-Instruct-GGUF Q4_K_M`, Apache-2.0) deferred due to 16 GB host RAM/disk headroom.

## Limitations

- Metadata only: no packet payload inspection or endpoint attribution.
- Novelty deviations are review hypotheses, not confirmed compromises.
- Absence of findings does not guarantee safety.
- Not benchmarked on physical embedded IoT hardware in this release.
