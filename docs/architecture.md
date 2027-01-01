# Nodeveil Architecture & Threat Model

## System overview

```text
PUBLIC STATIC DEMO (dist-demo)            PRIVATE LOCAL RUNTIME (127.0.0.1:8000)
Bundled synthetic fixtures (Lane S)       Authorized CSV / JSONL metadata
React + TS read-only replay               FastAPI /api/v1 (loopback only)
Zero API calls / zero uploads                    |
                                          Validate + HMAC pseudonymize
                                                 |
                                          SQLite WAL (foreign keys ON)
                                                 |
                                  Lane O (Median/MAD + IsolationForest)
                                  Lane B (Group-disjoint B0/B1/B2 harness)
                                                 |
                                  Evidence-bound template narrator
                                  (optional local SLM deferred)
                                                 |
                                  Human review, cases, audit & redacted export
```

## Entity-relationship diagram

```mermaid
erDiagram
    WORKSPACES ||--o{ USERS : contains
    WORKSPACES ||--o{ SOURCES : owns
    WORKSPACES ||--o{ MODEL_ARTIFACTS : registers
    WORKSPACES ||--o{ CASES : tracks
    WORKSPACES ||--o{ AUDIT_EVENTS : records
    SOURCES ||--o{ IMPORTS : tracks
    SOURCES ||--o{ DEVICE_ALIASES : derives
    SOURCES ||--o{ RECORDS : stores
    SOURCES ||--o{ PLAYBACK_SESSIONS : replays
    SOURCES ||--o{ FINDINGS : produces
    FINDINGS ||--o{ EXPLANATIONS : narrates
    FINDINGS ||--o{ REVIEWS : audits
    CASES ||--o{ CASE_FINDINGS : links
    FINDINGS ||--o{ CASE_FINDINGS : grouped_in
    CASES ||--o{ REPORTS : exports
```

## Key architecture decisions (ADR 001–004)

- **ADR-001 (Separate static demo & private local API):** Vite compiles two targets (`dist` and `dist-demo`). `dist-demo` defines `__NODEVEIL_DEMO_ONLY__ = true` and bundles only authored synthetic JSON fixtures; `scripts/verify_demo_bundle.mjs` scans output to verify zero private endpoints or secrets.
- **ADR-002 (SQLite WAL on single workstation):** Zero external database or Redis dependency. Foreign keys enforced, optimistic version guards (`expectedVersion` -> `409 Conflict`) on replay controls, imports, findings, and cases.
- **ADR-003 (Strict lane separation):** Synthetic (Lane S), operational reference novelty (Lane O), and benchmark classification (Lane B) never share scores or imply equivalence.
- **ADR-004 (Template-first explainer):** Deterministic cited narration is the default offline path. Optional local GGUF SLM (`Qwen2.5-1.5B-Instruct-GGUF Q4_K_M` via `llama.cpp`) is deferred until RAM/disk headroom permits, never faked.

## Threat model summary

| Risk | Mitigation | Verification |
|---|---|---|
| Unauthorized probing | No packet capture, scanning, or outbound requests | Static code review + offline API health flag |
| Hostile uploads | Allowlist `.csv`/`.jsonl`/`.json`, reject archives, 200 MiB cap, finite/non-negative checks, consent gate | `tests/test_ingest_worker.py` |
| CSRF / DNS rebinding | Loopback host allowlist, Origin check on mutations, SameSite HttpOnly cookie + double-submit CSRF header | `tests/test_api_security.py` |
| Password compromise | Argon2id hashing + single-use hashed bootstrap token | `services/api/security.py` |
| XSS from metadata | React text escaping + strict CSP + escaped HTML report renderer | `services/api/main.py` + `services/worker/reports.py` |
| Prompt injection / hallucination | Typed evidence whitelist, ID/number validator, allowed-action enum, fail-closed template | `tests/test_ml_pipeline.py` |
| Raw data retention | Staged files deleted on commit by default; token-guarded dry-run retention purge | `tests/test_reports_retention.py` |
