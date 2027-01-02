# Nodeveil

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)

**Follow a local IoT security observation from device event to reviewable finding.**

Nodeveil is a defensive offline research workbench for local event analysis, device context, synthetic replay and traceable evidence.

### The problem

Security alerts are difficult to trust when the underlying device, observation and evidence disappear into a single score. Nodeveil makes the path from an authorized local event to an analyst-reviewed finding visible, without performing scans or capturing traffic.

### Inside the workspace

**Local imports and device context.** Work with authorized CSV or JSONL metadata through validation and pseudonymization. Imported records remain associated with their source and derived device alias.

**Replay.** Use synthetic authored fixture playback to explore timeline behavior, sparse observations and cases without accessing a real network.

**Separate observation and benchmark lanes.** Operational novelty uses reference-pattern scoring, while benchmark classification follows separate group-disjoint evaluation. Synthetic replay scores are never presented as field accuracy.

**Evidence-linked findings.** Inspect device-specific observations, evidence-bound explanations and human review states. Group findings into cases rather than treating every alert as a verdict.

**Review and redacted export.** SQLite stores imports, findings, reviews, cases and audit events. Reporting and provenance remain tied to the local source; the public static demo was retired.

### System Architecture

![System architecture diagram](docs/portfolio-architecture.svg)

```mermaid
flowchart TD
    A["Authorized metadata or synthetic replay"] --> B
    B["React workspace"] --> C
    C["Local FastAPI"] --> D
    D["Validation and pseudonymization"] --> E
    E["SQLite event store"] --> F
    F["Separated scoring lanes"] --> G
    G["Evidence explanation and case review"]
```

React interface → loopback FastAPI → input validation → SQLite event store → separate novelty/classification lanes → deterministic evidence narration → review and case export. The static synthetic build and private runtime are separate targets.

**A typical workflow:** Select an authorized source → import and validate → inspect device or replay context → review a finding and evidence → group it into a case.

### Engineering decisions

- The synthetic static replay and the private runtime are separate Vite build targets. The synthetic target bundles authored fixture data rather than connecting to the local API.
- The local runtime uses SQLite and explicit relationships among sources, imports, device aliases, records, findings, cases, reviews and reports. Version guards help detect stale concurrent changes in the local workspace.
- The operational novelty lane combines robust median/MAD features with an Isolation Forest. The benchmark lane keeps majority, logistic-regression and histogram-gradient-boosting candidates separate, with group-disjoint splits.
- Explanations default to deterministic evidence-bound templates; the optional local model is deferred rather than silently requiring an external AI service.

The intended input is authorized metadata already available to the operator. No active network acquisition is needed to use the demonstration.

### Research evidence and trade-offs

The [local release evidence](docs/release_evidence.md) reports 165 evaluated authored synthetic windows and explicit sparse-fixture abstention. The actual CICIoT2023 benchmark is marked not evaluated, with optional local language-model benchmarking deferred. No network activity or real detection guarantee is claimed.

### Explore the implementation

- [`docs/architecture.md`](docs/architecture.md)
- [`docs/dataset_card.md`](docs/dataset_card.md)
- [`docs/release_evidence.md`](docs/release_evidence.md)

**Scope:** Defensive simulation and observation only; do not scan or access networks without authorization.

[LICENSE](LICENSE)
