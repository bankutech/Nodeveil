# Nodeveil

**Live public demo:** [https://nodeveil-three.vercel.app](https://nodeveil-three.vercel.app)

Offline synthetic replay; full analysis runtime runs locally.

**Local intelligence. Traceable decisions.** A defensive, offline-first IoT-security observation and evidence-bound triage workbench built for Windows ARM64 (CPU-first, zero cloud telemetry).

> **Scope notice:** Nodeveil performs read-only analysis of **authored synthetic fixtures** and **previously authorized connection metadata** (normalized CSV/JSONL or Zeek-compatible schema). It does **not** perform active scanning, packet capture, payload inspection, offensive actions, or remote network intervention.

## Architecture at a glance

- **Public static demo (`apps/web/dist-demo`)**: Zero-setup interactive replay lab with three seeded synthetic fixtures (`campus_routine`, `campus_deviation`, `campus_sparse`), evidence spine timeline, grouped SVG topology, and zero API calls.
- **Private local runtime (`services/api` + `services/worker`)**: Loopback-only (`127.0.0.1`) FastAPI + SQLite WAL workspace with Argon2id auth, single-use bootstrap setup, CSRF/Origin/Host guards, bounded metadata import wizard, replay session controls, finding review audit history, analyst cases, redacted JSON/CSV/HTML report exports, and dry-run retention purge.
- **ML & explainer (`ml/`)**:
  - **Lane O** (`ml/lane_o.py`): Robust median/MAD + bounded Isolation Forest novelty scorer (never framed as attack probability).
  - **Lane B** (`ml/lane_b.py`): Group-disjoint 60/20/20 split, duplicate-fingerprint removal, B0/B1/B2 candidates, and sigmoid calibration. Real CICIoT2023 metrics are reported honestly as `not_evaluated` unless an authorized local CSV subset is supplied.
  - **Explainer** (`ml/explainer.py`): Deterministic evidence-cited template narrator with strict citation, numeric, enum, and prompt-injection validation. Optional local SLM (`Qwen2.5-1.5B-Instruct-GGUF Q4_K_M`) is deferred to preserve RAM/disk headroom on 16 GB hosts.

## Quick start (Windows PowerShell)

```powershell
# 1. Start local loopback observatory (builds web app on first run)
.\scripts\start_local.ps1

# 2. Run offline ML evaluation
.\.venv\Scripts\python.exe -m ml.evaluate

# 3. Run backend tests and lint
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m ruff check ml services tests scripts

# 4. Build static public demo and scan bundle for private leakage
Set-Location apps\web
pnpm build:demo
Set-Location ..\..
node scripts\verify_demo_bundle.mjs
```

On first launch of the local server, a **single-use bootstrap token** is printed to the terminal. Open `http://127.0.0.1:8000/setup` to create the local owner account (automatically seeds the synthetic `campus_deviation` fixture for immediate inspection).

## Documentation

- [Architecture & threat model](docs/architecture.md)
- [Dataset & model card](docs/dataset_card.md)
- [Release evidence](docs/release_evidence.md)

## Known limitations

- Real CICIoT2023 CSV data is not bundled or auto-downloaded; Lane B metrics in `ml/artifacts/evaluation_report.json` reflect a synthetic pipeline-wiring check only.
- Optional local SLM inference is deferred; the deterministic citation-checked template narrator is active by default.
- Plain SQLite is not automatically encrypted at rest; rely on OS full-disk encryption for local backups.
- This is a portfolio decision-support tool, not an enterprise SOC or certified compliance product.

## License

Project-authored source code is licensed under the [MIT License](LICENSE). Third-party libraries retain their upstream licenses (FastAPI, Pydantic, scikit-learn, NumPy, React, Vite, IBM Plex fonts via OFL `@fontsource`).
