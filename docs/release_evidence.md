# Nodeveil Release Evidence (Local Verification)

**Date:** 2027-01-01  
**Host:** Windows 11 Home ARM64 (`aarch64`), 15.61 GB RAM, Python `3.12.10`, Node `v26.15.0`, `pnpm 12.29.0`  
**Status:** Local portfolio/demo release verified; **not** certified as an enterprise SOC or deployed publicly.

## Gate Results

| Gate | Command / Check | Result | Notes |
|---|---|---|---|
| Backend unit, API, security, ingest, ML & retention tests | `.venv\Scripts\python.exe -m pytest -v` | **PASS** | `11 passed, 1 warning in 6.03s` (Starlette `httpx2` deprecation warning only) |
| Python lint | `.venv\Scripts\python.exe -m ruff check ml services tests scripts` | **PASS** | `All checks passed!` |
| Offline ML evaluation | `.venv\Scripts\python.exe -m ml.evaluate` | **PASS** | Generated `ml/artifacts/evaluation_report.json` (vectorized Lane O batch scoring) |
| TypeScript strict check | `pnpm build` (`tsc --noEmit`) | **PASS** | 0 errors across `apps/web/src` |
| Local production build | `pnpm build` (`vite build`) | **PASS** | `dist/` built in `3.99s` (`139.93 kB` JS gzip, `5.12 kB` CSS gzip) |
| Public static demo build & isolation scan | `pnpm build:demo && node scripts/verify_demo_bundle.mjs` | **PASS** | `dist-demo/` built in `2.62s` (`139.52 kB` JS gzip, `5.12 kB` CSS gzip), **0 violations** |
| CI workflow | `.github/workflows/ci.yml` | **ADDED** | Runs `ruff`, `pytest`, `ml.evaluate`, `tsc`/Vite local & demo builds, and bundle isolation scan |
| Live browser QA (`1440×900`, `1280×800`, `390×844`) | Built-in browser verifier on `http://127.0.0.1:4179` | **PASS** | All routes (`/`, `/demo`, `/method`), theme toggle, sparse abstention, Play/Pause, mobile responsive fixes verified; 0 console/page/network errors |
| Real CICIoT2023 benchmark | `ml/lane_b.py` | **NOT RUN (honest)** | Authorized CSV subset not present locally; reported as `not_evaluated` |
| Optional local SLM (`Qwen2.5-1.5B-Instruct-GGUF`) | `ml/explainer.py` | **DEFERRED** | Deferred to preserve RAM/disk headroom (16 GB host); deterministic template active |
| Active network probing / cloud deploy | Policy gate | **N/A (prohibited)** | Zero outbound calls, zero credentials, zero public deployment |

## Measured ML Evaluation Summary (`ml/artifacts/evaluation_report.json`)

- **Lane O (authored synthetic fixtures only — NOT field accuracy):**
  - Reference windows: `178`, Evaluated windows: `165`
  - Confusion matrix: `TN=155, FP=5, FN=0, TP=5` (`syntheticRecall=1.0`, `syntheticFpr=0.0312`)
  - Sparse fixture abstention: `27/75` windows (`0.36`) explicitly abstained due to missing fields
  - CPU timing (vectorized batch `score_windows`): `fitTimeMs=135.54`, `scoreTimeMs=11.49` (`69.64 ms / 1,000 windows`, down from `9715.82 ms` unbatched)
- **Lane B (synthetic wiring check only — real CICIoT2023 `not_evaluated`):**
  - Group-disjoint split (`splitDigest=3ab20d3f563c6897`): train `720` (12 groups), val `240` (4 groups), test `240` (4 groups)
  - `B0_majority`: `F1=0.0`, `PR-AUC=0.1958`, `Brier=0.19583`, `ECE=0.19583`
  - `B1_logreg_balanced` (sigmoid calibrated): `P=0.878`, `R=0.766`, `F1=0.8182`, `FPR=0.0259`, `PR-AUC=0.934`, `Brier=0.04683`, `ECE=0.03761`
  - `B2_hist_gb` (sigmoid calibrated): `P=0.7907`, `R=0.7234`, `F1=0.7556`, `FPR=0.0466`, `PR-AUC=0.8818`, `Brier=0.05865`, `ECE=0.0479`
- **Explainer grounding & safety checks:** `5/5 passed` (`template_complete`, `template_sparse_abstain`, `reject_unknown_citation`, `reject_hallucinated_number`, `reject_prompt_injection`)

## Known Unresolved Items / Next Steps

1. Batch `OperationalScorer.score_window` into a single matrix `decision_function` call to cut Lane O latency from ~58 ms/window to <1 ms/window.
2. When authorized CICIoT2023 CSV files are placed under `datasets/ciciot2023/`, run Lane B training and populate real benchmark cards.
3. Optional local SLM benchmarking (`llama.cpp` + `Qwen2.5-1.5B-Instruct-GGUF Q4_K_M`) once RAM/disk headroom exceeds 6 GB free.
4. No external deployment, push, or live network connection was performed.
