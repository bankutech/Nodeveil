# Nodeveil

**Product architecture and implementation blueprint | Portfolio edition | January 2027**

Local intelligence. Traceable decisions. A defensive IoT security observatory designed for a campus gateway, not a cloud-dependent chatbot.

**Challenge alignment:** SCETATHON 2.0, SC-07, Small Language Models for Edge-Level AI Security Threat Modelling in IoT Systems. [Official challenge board][1].

**Status:** Design specification, not completed software. Proposed stack, metrics and acceptance gates require actual implementation and testing. No competition entry, live security assessment, operational incident response or deployment is implied.

**Build constraint:** 16 GB Windows ARM64 laptop with WSL2 ARM64, CPU-first, offline-capable after initial dependencies and optional model download. A software-only replay lab must work without any physical device, paid API, cloud dependency or elevated network privileges.

## 1. Product vision

Nodeveil helps a small network administrator answer four questions: What changed? Which local device is affected? Why is the observation suspicious? What evidence supports a safe next step? The application imports authorized connection metadata or an original synthetic fixture, derives threat scores with compact ML and enriches notable records with an evidence-bound small language model (SLM). The user explicitly decides whether to acknowledge, dismiss, investigate or export a finding. No program touches the observed network.

A successful demonstration begins with a calm network map. The operator opens a labelled synthetic campus session and starts its deterministic replay. Connection activity builds on a real time axis. One device exhibits a noteworthy deviation. The map highlights only the device and supporting connections; the triage drawer exposes the detection score, contributing observed features and provenance. The local SLM converts a structured evidence packet into readable reasons, or admits that the evidence is insufficient. The operator reviews a benign alternative, marks the observation for follow-up, and downloads a redacted case report. Network unavailable? The same workflow functions locally, and the deterministic explanation remains available without the SLM.

The differentiator is **a defensible finding**, not another security dashboard that reports a large alert count. Network observation, statistical inference, language explanation and analyst disposition are separate records, independently auditable. A model cannot upgrade severity, claim compromise, modify network configuration, run tools, contact a third party or fabricate evidence. The UI distinguishes classification scores, anomalous behaviour, operational priority and analyst verdict. Impressive presentation must be a by-product of clear investigative interactions.

### Product promise and evidence boundary

- Local-first: metadata analysis, model inference, state and audit records remain within the local workstation. No background outbound requests.
- Read-only analysis: authorized existing logs and synthetic replay only. No active network discovery, probing, packet transmission, malware execution, or credential collection.
- Measurable: training splits, thresholds, false alerts, latency, memory and rejected language-model output are documented.
- Evidence-linked: each claim cites immutable local references and deterministic computations. A missing field is unknown, never silently zero.
- Honest: a detection is a hypothesis. Absence of findings does not mean the network is safe. This is a portfolio decision-support tool, not an enterprise SOC, certified compliance product or substitute for security staff.

## 2. Problem statement and positioning

The official SC-07 challenge concerns compact language models near IoT devices, reducing exposure and cost associated with remote processing. [1] The proposed software-only delivery reasonably approximates the gateway with a local replay service. This is a testable subset: it performs local analysis of already authorized logs and offers a compact explanation model. It does **not** claim to benchmark on a physical embedded board or implement actual cloud escalation.

| Challenge need | Product response | Evidence to present |
|---|---|---|
| Local signals near devices | Import sanitized flow records and process in a local worker | Offline test; no external calls |
| Identify threats | Separate anomaly and calibrated classification lanes | Held-out evaluation with PR curves |
| Explain observations | Quantized SLM over a whitelist of structured evidence | Citation and abstention tests |
| Limited compute | CPU workloads, chunked import, capped worker memory | Measured peak RSS and latency |
| Escalate selectively | Human-reviewed redacted evidence export | Preview, consent and audit record |

### Competitive research and original angle

Zeek already supplies rich connection metadata and event analysis; its connection log explicitly represents transport activity, not guaranteed semantics of an application transaction. [5] Nodeveil does not reinvent collection or pretend to outperform Zeek as a complete monitor. It provides an accessible end-to-end investigation surface consuming normalized records. Similarly, common streaming IDS tools already detect security patterns; the new contribution examined in this repository is a resource-budgeted hybrid detection and traceable explanation layer, evaluated against simple baselines. Existing projects are not proof of uniqueness; a reproducible comparison and the finished design are what establish a meaningful portfolio contribution.

We will not copy another tool’s interface, proprietary icons, screenshots or branding. Use Zeek-compatible metadata with a verified adapter, not its logo. Where open-source libraries are used, retain license notices, citations, dependency versions and any applicable redistribution terms.

### Users and research hypotheses

| Persona | Core job | Success measure |
|---|---|---|
| Campus IT technician | Review unusual traffic from existing exported logs | Locate affected device, reason, source and status without terminal use |
| Security analyst | Separate false alarms from observations requiring review | Complete action path without losing evidence or overriding previous verdict silently |
| Lab instructor | Demonstrate how detection and uncertainty work | Switch between known synthetic cases and inspect real metrics |
| Research reviewer | Reproduce results independently | Follow one pinned environment, dataset manifest and experiment command sequence |
| Portfolio visitor | Understand the problem rapidly | Explore a safe labelled scenario in two minutes, with no upload or login required |

Initial usability test: five consenting peers unfamiliar with the app; ask each to import an example, identify the affected device, locate one source record, record a disposition and export a case. Record task completion, time to evidence, confusion points, accessibility issues, and a short interview. This is formative evidence, not statistical representation of the industry.

## 3. Scope, release levels and feature contract

Release levels distinguish the complete target from what is built at a specific stage. Core (P0) must function for every demo. Production candidate (P1) includes all release blockers and workflows; no 'coming soon' controls. Research extensions (P2) are explicit optional work and must never masquerade as completed features.

| Feature | Priority | Acceptance criteria |
|---|---|---|
| First-run local setup | P0 | Create owner, select mode, set storage path; no network or external account required |
| Safe synthetic replay library | P0 | Three deterministic benign/deviation/missing-data fixtures; all labeled synthetic |
| CIC benchmark importer | P0 | Validates exact benchmark schema, samples within budget, tracks labels separately |
| Normalized connection importer | P0 | Whitelisted JSONL and CSV adapter, clear row errors, no packet payload |
| Import status & cancellation | P0 | Progress from counts, cancel safely, no partially committed active session |
| Network overview | P0 | Derived inventory from observed source records; unknown devices explicit |
| Replay controls & timeline | P0 | Play/pause/resume/speed/seek; stable ordering, accurate end state |
| Classification evaluation | P0 | Grouped splits, saved metrics, separate unseen test report |
| Operational anomaly lane | P0 | Fit on operator-designated benign reference; score unseen records; no identity leakage |
| Evidence inspector | P0 | Findings retain feature values, source IDs, model version, and absent fields |
| Analyst case workflow | P0 | Acknowledge, investigate, dismiss, close with reasons and audit history |
| Local SLM explainer | P1 | Validated bounded structured explanation; timeout and safe fallback |
| Review queue | P1 | Stable deduplicated grouping, filtering, sorting, keyboard actions; no destructive bulk close |
| Device profile | P1 | Session-relative observation history and baseline coverage, no inferred vendor claims |
| Model registry | P1 | Version, split and calibration details, active artifact swap only after validation |
| Benchmark explorer | P1 | True per-class, precision-recall, calibration and resource metrics; absent data not zero |
| Report/export | P1 | Preview redacted fields, deterministic JSON/CSV/PDF report, authorized local download |
| Retention & privacy | P1 | Configurable deletion, explicit preview, transactional purge and audit metadata |
| Settings & health | P1 | Storage quota, local runtime state, worker health and version information |
| Multi-user local RBAC | P1 | Owner manages analyst/viewer roles; session and object permission tests |
| Public demo | P1 | Static first-party synthetic replay only, no upload, no external SLM or live traffic |
| Additional source adapters | P2 | Explicit feature schema, compatibility and independent fixture validation |
| Real approved gateway evaluation | P2 | Separate written approval, isolated non-invasive integration and validation plan |
| Human-reviewed remote sharing | P2 | Separate policy/authorization and privacy impact assessment; disabled by default |

Not in scope: payload decoding, credentials, device exploitation, remote command execution, EDR, packet injection, real-time network intervention, autonomous blocking, automated attribution, advertising collection, attack simulation, training on unauthorized traffic, or cross-tenant cloud management. No claim of 'zero-day' detection without a suitable defined test.

## 4. Experience architecture and frontend art direction

### Design identity: Instrument panel with editorial clarity

The site should feel like a serious product from a small independent engineering studio. The marketing experience and working application share tokens but not arbitrary layouts. Use one prominent concept per section and an actual recorded demonstration. Avoid stock hacker imagery, scattered glowing cards, decorative code rain, neon gradients, meaningless particles, redundant labels, duplicated section subtitles and oversized text paragraphs.

**Brand:** Nodeveil wordmark with a simple open-corner line mark resembling a protected boundary, not a shield cliché. The mark is SVG, has a single monochrome form, a compact icon and an accessible text alternative. The tagline appears once on the landing page: “Know what changed. Know why.”

**Palette:** base #0C1318, nested surface #121F27, neutral panel #172831, text #E9F0F2, secondary #A5B7BF, divider #30434C. Signal accent #65D1C3, secondary calm accent #88A9DB. Use amber #F3C36B and coral #F2998E sparingly for analyst-reviewed risk and confirmed high priority; unreviewed observations use cool blue, and unknown uses cool slate #B7C2CF. Validate real contrast combinations rather than assuming these values pass. A pale print/read mode provides high-contrast dark text on #FAFAF8. Red and green are never the sole state distinctions.

Typography: choose a locally bundled OFL-licensed neutral sans such as IBM Plex Sans with tabular numerals, supported by IBM Plex Mono for timestamps, IDs and compact technical labels; preserve attribution and test fallback fonts. Marketing headlines use restrained 52–68 px desktop and 34–40 px mobile, semibold; app headings 26–32 px; body 14–16 px. Line lengths 55–72 characters for prose. Avoid all-caps paragraphs, maximum one compact uppercase label in the app header. Spacing 4, 8, 12, 16, 24, 32, 48, 64 px with a consistent 4 px radius on dense tables and 8 px on focused surfaces, not cards inside cards.

**Signature interaction:** The evidence spine. A reusable horizontal time ruler aligns network event ticks, observations, model scores, and analyst notes. Selecting a tick updates topology focus and scrolls the evidence inspector to the matching source. Every node click can be replicated by keyboard via an adjacent numbered device list. The topology is a force-free grouped SVG map with predictable anchors; animate opacity and stroke width only when a real replay event arrives. Connections represent aggregate observed communication, not inferred physical cables or a live attack. No 3D or Blender.

On the landing page, the first screen features a wide cinematic diagram, 60% visual versus 40% copy on desktop. An original, lightweight SVG loops a five-second *synthetic* observation sequence once, then pauses. “Run the demo” opens a zero-setup public demo at a fixed first scene. “Read methodology” jumps to the evidence protocol. Below, a two-column flow sequence shows trace, hypothesis, evidence and review with actual app screenshots after implementation, not fabricated renders presented as software. Typography and whitespace are the visual focus. One analog-style evidence strip extends across the width as a visual anchor. Footer: documentation, source code, model and dataset credits, privacy statement, limitations, accessibility and contact method if actually supplied.

Motion principles: 120–220 ms transitions for focus and drawer changes; one 300 ms panel entrance; no constant moving backdrop or pinned scroll hijack. Marketing scroll reveal can be CSS transform/opacity with IntersectionObserver, once only; disable all non-essential motion for prefers-reduced-motion. Replay speed control remains functional without animation. Diagrams, charts and tables render equivalent plain data and support reduced-motion instantly.

### Screen inventory and route map

Routes for public preview are separate from authenticated local mode. A breadcrumb is used only on nested pages. Do not surface route codes or hackathon labels inside customer workflows.

| Route | Page and behaviour |
|---|---|
| / | Landing; hero, problem, evidence workflow, methodology preview and safe demo link |
| /demo | Public static replay; read-only, 3 scenarios, no sensitive imports, reset button |
| /method | Methodology, official dataset references, model versions, benchmark status and limitations |
| /docs | Installation, file schema, example data, commands and troubleshooting |
| /privacy | What is stored, local permissions, retention, deletion, redaction and public mode |
| /setup | First-run local owner, data directory, runtime capability check; finish or resume |
| /signin | Local auth; password/username; error-safe states; no Google button |
| /app | Overview with session status, key real observations, grouped topology and queue |
| /app/imports | Import history, schema validator, row reject report and retry/cancel |
| /app/imports/new | Wizard: profile, authorized provenance, file, mapping preview, validate and commit |
| /app/replay/:sessionId | Timeline, topology, controls, evidence inspector and session log |
| /app/devices | Device table, observed counts, site tags, last observation, baseline coverage |
| /app/devices/:deviceId | Device profile, history, observed neighbours, contextual findings and notes |
| /app/findings | Filterable review queue with severity, confidence, case state and source |
| /app/findings/:findingId | Evidence, classifier/anomaly details, explanation, review and history |
| /app/cases | Analyst case list; search, triage, no arbitrary hidden filters |
| /app/cases/:caseId | Linked findings, notes, evidence export, state and timeline |
| /app/research | Experiment list, dataset manifest, actual metrics and baseline comparison |
| /app/research/:runId | Fold support, PR/error plots, confusion matrix, resource profile and config hash |
| /app/models | Detector and explainer registry, compatibility checks and activation history |
| /app/reports | Export history, privacy options, status and local file availability |
| /app/settings | Local mode, user roles, appearance, retention and diagnostic export |
| /app/status | Worker queue, runtime unavailable state, DB/storage checks and no secrets |
| * | Context-aware not found page with safe return link |

### The key screens

**Desktop evidence review at 1440 x 900.** The app shell uses a 224 px rail, a flexible content region (minimum 640 px) and a 360 px optional inspector. Global top bar 64 px with workspace, session status, time range and keyboard shortcuts; bottom status strip indicates local mode, last processed timestamp and worker health.

```text
┌ Nodeveil ────────────────────────────────────── Local replay • paused ─┐
│ Overview         Session / Campus demo             [Choose session] [Run] │
│ Imports          ┌─────────────────────────┐ ┌──── Evidence ────────────┐ │
│ Replay           │ Grouped device topology │ │ Observation 042          │ │
│ Devices          │ Focused node, link list │ │ Classification / unknown │ │
│ Findings         │                         │ │ Observed features        │ │
│ Cases            └─────────────────────────┘ │ Source records           │ │
│ Research         ──■───●─────────?────▲────── │ Explanation / uncertainty│ │
│ Models           Replay ruler + activity    │ [Acknowledge] [Review]    │ │
│ Reports          Compact finding queue     └───────────────────────────┘ │
│ Settings         ─── local storage · worker idle · data retention ─────── │
└───────────────────────────────────────────────────────────────────────────┘
```

At 768–1100 px, the rail becomes narrow icon-plus-tooltip (text accessible), inspector is a side drawer with focus trap; topology and timeline remain wide. Below 768 px, app shell uses a top header and four frequent destinations with “More” drawer. Network view is a compact grouped list first, optional SVG second; timeline can pan with explicit keyboard buttons; all pages preserve evidence access. Use sticky actions only inside the viewport, not over content.

**Import wizard:** Step 1 chooses benchmark CSV or normalized JSONL/CSV, describes the compatibility rules; Step 2 has file choose/paste metadata input, authorization checkbox and provenance note; Step 3 shows recognized rows, rejected row counts, field mapping and units with sample 20 rows; Step 4 previews privacy redaction/storage and permits explicit confirmation. A side panel explains “This does not connect to a network.” Validate at each stage and persist recoverable draft metadata without storing raw data in the browser. Uploaded bytes are temporary on the local API, not in frontend local storage.

**Replay page:** timeline scrubber, play/pause, speed 0.5x/1x/2x/4x/10x, step one event, jump to beginning and end. Show replay-relative time and original time only when actually supplied. For benchmark files with no temporal provenance, show records-by-index; never invent real event timestamps or topology. Browser visibility change pauses animation updates, not backend state unless operator explicitly pauses. Refresh restores session cursor. Last event leaves controls in “completed”, not looping indefinitely.

**Finding detail:** top block shows “Requires review”, “Insufficient evidence”, or “Dismissed”; source lane (operational or benchmark), score and exact model name; a facts table lists observed units and baseline comparison; source records have anchors into timeline; analyst explanation appears after evidence, not before. Model confidence is conditional on its evaluation distribution; operational anomaly percentile is not a probability of attack. Severity changes require analyst justification and create a new audit event, not overwrite. Notes are plain text, no model prompt submission.

**Research page:** use one full-width metric comparison table; support count and data split are always visible. A per-class confusion heatmap is keyboard-accessible and has table fallback. PR curves, calibration and latency histograms are interactive, with export of actual predictions and fold metadata if authorized. An unrun experiment displays “Not evaluated” and how to evaluate, not empty lines that imply zero. Metric claims cannot be manually edited from UI.

**Reports and settings:** report preview displays data included/excluded with optional “redact device aliases” and “include timestamps rounded to minute”; export button requires authorisation and a local account. Owner identity, retention, storage, offline settings and local model download are explicit controls. Demo mode prohibits owner actions rather than rendering confusing disabled controls; never expose a feature that public preview cannot execute.

### Interaction and accessibility acceptance

Adopt WCAG 2.2 AA as a test target [9], not an unverified claim. Focus visible, skip link, focus restore after modal, input labels, aria-live progress updates throttled to avoid spam, no reliance on colour; 44 px target interactive size where feasible; 320 px minimum viewport no accidental overflow, explicit horizontal scroll for tables. Keyboard-only route transitions preserve context. Charts use accessible text summary, data view and tab-compatible tooltips. Loading skeletons reserve actual layout geometry. Error messages include next action and do not expose local paths, tokens, stack traces or raw logs. Theme cannot hide state.

Test 320, 390, 768, 1024, 1366, 1440 and 1920 px; test 200% zoom and high-contrast mode. Browser smoke tests on Chromium, Firefox and WebKit when available, actual Windows ARM64 validation at release. Use original SVG or data visualizations, not commercial imagery. Brand motion and colour may establish quality; reliable interactions and accessible dense controls establish substance.

## 5. System architecture

Use a monorepo with clear boundaries. The runtime remains local, hardware-agnostic, and deliberately has no sensor-control API.

```text
PUBLIC STATIC BUILD                       PRIVATE LOCAL BUILD
Synthetic fixture JSON                   Authorized CSV / JSONL
React + TS read-only replay              Import API (loopback only)
          |                                        |
          |                         Validate + normalize + redact
          |                                        |
          |                             SQLite + Parquet partitions
          |                                        |
          |                           Bounded detection job worker
          |                              /                      \
          |                  Benchmark classifier           Anomaly scorer
          |                              \                      /
          |                                 Evidence builder
          |                             /                   \
          |                      Template report     Local SLM (no tools)
          |                             \                   /
          |                         Validate output, persist finding
          |                                        |
          +---------- Same reusable UI components / typed API client
                                                   |
                                          Analyst case & export
```

A typed API drives local UI. The public static application uses compatible read models from bundled synthetic fixtures and never calls the private API. No local server must accept requests from the public page. Local frontend static assets can be served from FastAPI for same-origin single-port mode. During development Vite proxies the local API. Bind to loopback (127.0.0.1), not a LAN or all interfaces. To use on a different trusted machine, install independently; remote deployment is out of scope. No local packet capture or administrative privileges are required.

### Planned stack and technology decisions

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | React, TypeScript, Vite, React Router | Typed routes and separate static/local builds |
| Styling | CSS modules + token stylesheet | Distinct art direction and low runtime overhead |
| Charts | SVG + small charting library for trends | Accessible data tables and capped rendering |
| State | TanStack Query + local component state | Route cache, cancellation and server truth |
| Backend | Python 3.12 or compatible tested version, FastAPI, Pydantic | OpenAPI contracts; validation; runs on WSL |
| Jobs | Separate local worker polling SQLite job queue | CPU and memory budgets, no Redis required |
| DB | SQLite WAL, foreign keys enabled, migration scripts | Single-workstation simplicity and transactional cases |
| Large data | Arrow/Parquet or bounded CSV chunks | Streaming imports and immutable feature partitions |
| ML | scikit-learn, NumPy, pandas/Polars if ARM64 wheels available | Reproducible CPU baseline, compact inference |
| SLM | Qwen2.5-1.5B-Instruct-GGUF Q4_K_M, llama.cpp | Optional local inference; validate actual hardware and licenses |
| Test | pytest, Vitest, Playwright, axe-core | API, state, visual and accessibility regression |
| Packaging | Native WSL setup; static demo build | No compulsory container or paid hosting |

The cited model release is published with Apache-2.0 terms [3]; the llama.cpp implementation is MIT [4]. License metadata is verified from upstream at research time; pin exact model revision and binary digest before release, include notices, and check all transitive dependencies. Never infer that a code license grants rights to datasets, fonts, model weights or generated outputs. Use supported Python/Node versions after ARM64 installation testing; do not blindly use the newest releases.

The repository layout:

```text
nodeveil/
  apps/web/          routes, components, tokens, demo public entry
  services/api/      routers, auth, db, schema, contracts, retention
  services/worker/   ingest, normalize, replay, detection, evidence, reports
  ml/                manifest, split, train, evaluate, calibration, cards
  fixtures/          original seeded synthetic events and expected evidence
  tests/             security, integration, browser, performance, ML
  docs/              install, decisions, data cards, risk register, operations
  scripts/           setup, verify, benchmark runner, package demo
  artifacts/         local-only model/output workspace (gitignored)
  README.md          truthful quickstart and architecture
  LICENSE            project-owned code; separate third-party notices
```

No uploaded logs, training datasets, downloaded weights, real IP addresses, or credentials enter Git. Include small authored fixtures, expected output contract, environment template without secrets, and reproducible instructions. A clean clone must start the safe demo and template-only mode without weights.

### Processing and runtime states

1. Import request creates job and stores bytes in a restricted staging location; compute SHA-256, format and size validation before parsing.
2. Stream rows/chunks and validate schema, type, units, finite values, maximum field length, duplicate ID; reject unsupported structures. Build manifest and reject summary. Do not follow URLs or embedded filenames.
3. Normalize to lane-specific feature schema, derive aliases and coarse time values, preserve source ID/provenance. Raw input retention defaults off after successful authorized import.
4. Push bounded job batch to worker. Benchmark records use only their compatible model feature vector. Operational records use separately fitted reference statistics. If incompatible, score unavailable, show explanation with no speculation.
5. Evidence builder resolves only case-scoped records. The optional narrator returns bounded observations and evidence references; deterministic validation checks citations, finite bounded values and action vocabulary. Fail closed to template.
6. Persist findings transactionally with model version, input hash, evidence snapshot and event. UI retrieves through cursor-paginated API.
7. Analyst actions append audit events; report export preview and permission checks bind to immutable snapshot ID.

Jobs states: queued, running, cancel_requested, succeeded, failed, cancelled. Heartbeat every five seconds while running; if worker misses configured timeout, recover on restart after validating lease and staging. Staging directories isolated by job ID, never operator-supplied names. Atomic rename only after full validation. Cancel checks before each batch; if crash mid-transaction, durable checkpoints ensure idempotent re-run rather than duplicate findings.

Replay states: ready, playing, paused, completed, cancelled, failed. Persist cursor, virtual time, speed, revision. Start/seek uses version guard. Seeking recomputes UI summary from indexed immutable event records; review actions are not rewound. Seeking never re-runs expensive inference. The visible replay is not a live system, and no network output occurs.

## 6. Backend API and database specification

Versioned endpoints under /api/v1. Scope IDs are opaque UUIDs (UUIDv7 or securely generated UUIDv4). JSON UTF-8 with UTC timestamps ISO 8601; presentation local timezone selectable. Numeric units explicit. Use OpenAPI schema and generated frontend TypeScript types; validate contracts in CI. API requests use authenticated secure HttpOnly session cookies, CSRF token for mutations, same-origin controls, no credentials in query strings. Bootstrap token printed once locally, stored hashed with expiry and single-use semantics.

Success responses contain typed data and resource version; list responses contain items, nextCursor and count where cheap, not arbitrary offsets. Error response follows a consistent problem structure: code, safe message, requestId, optional fieldErrors. HTTP 400 malformed, 401 no session, 403 forbidden, 404 missing or outside workspace, 409 state/version conflict, 413 upload limit, 422 schema validation, 429 rate limit, 503 unavailable worker/model. Logs contain only redacted request IDs and error codes.

| Endpoint | Contract and semantics |
|---|---|
| POST /setup | owner name/password, bootstrap token; local single use |
| POST /auth/session | credentials; returns role/session metadata, rate limited |
| DELETE /auth/session | invalidate session and browser cookie |
| GET /me | identity, role and allowed capabilities |
| GET /health | public minimal health; extended local metrics require owner |
| GET /fixtures | authored demo manifest only |
| POST /imports | multipart file, profile, provenance, consent, idempotency key; 202 job |
| GET /imports/:id | manifest, bytes, validation counts, state, progress, version |
| POST /imports/:id/confirm | confirmed preview revision, retention policy; commits sanitized data |
| POST /jobs/:id/cancel | request graceful cancel; idempotent |
| GET /jobs/:id | safe job state, stage, counts, failure code |
| POST /sessions | import ID, explicit mode and name; create replay |
| GET /sessions/:id | state, cursors, summary, model compatibility, timestamps |
| POST /sessions/:id/control | action play/pause/seek/speed/reset, expectedVersion; validate bounds |
| GET /sessions/:id/events | cursor, time/index bounds, source IDs, limit max 500 |
| GET /sessions/:id/topology | selected range, grouped pseudonyms and observed counts only |
| GET /devices and /devices/:id | scoped device registry profile, filters, linked findings |
| GET /findings | scoped list, status/severity/lane/range, cursor |
| GET /findings/:id | immutable observation + evidence ID; latest review separately |
| POST /findings/:id/explain | owner/analyst scoped job; no user-supplied prompts |
| POST /findings/:id/review | action, reason, expectedVersion; 409 on conflict |
| POST /cases | linked finding IDs inside one workspace; create case |
| PATCH /cases/:id | allowed state/owner revisions only, audit event |
| GET /models | installed compatible artifact descriptors and fingerprint |
| POST /models/:id/activate | owner, confirm compatibility; atomic activation and audit |
| GET /research/runs/:id | sanitized metrics, splits, model artifact hashes |
| POST /reports/preview | scope, permitted columns, redaction options; previewId |
| POST /reports | previewId, expectedVersion, idempotency key; 202 |
| GET /reports/:id/download | scoped authorized blob, attachment headers |
| GET/PATCH /settings | owner; typed allowlist + revision |
| POST /retention/preview | explicit deletion scope; dry run count |
| POST /retention/confirm | confirm token, owner, matching revision; transactional purge |

No route accepts arbitrary shell commands, packets to send, destination URLs, unrestricted SQL, raw model prompts, arbitrary filesystem paths or model binary uploads. Model download is a documented optional development action, not an unreviewed URL fetch in API. Allowlist content types and exact parser limits; never trust filename extensions.

Illustrative finding response (synthetic content; values not measured):

```json
{
  "id":"<uuid>", "lane":"operational", "status":"unreviewed",
  "hypothesis":"unusual_connection_volume",
  "anomalyPercentile":0.96, "classProbability":null,
  "evidence":[{"id":"<uuid>","feature":"connections_per_window",
    "value":42,"unit":"count","referenceMedian":5,
    "sourceRecordIds":["<uuid>"]}],
  "confidenceBasis":"reference_profile",
  "modelArtifactId":"<uuid>","explanationStatus":"not_requested",
  "limitations":["No payload inspection","Observation requires review"],
  "version":1
}
```

### Persistence and relationships

All tables have workspaceId where appropriate; foreign keys and deletion semantics explicit. One workspace initially, schema still scopes all authorization. Timestamps server-generated, stored UTC. Model and evidence rows immutable once referenced; new versions appended.

| Entity | Important fields / constraints |
|---|---|
| workspaces | id PK, name, retentionDays, creation timestamp |
| users | id, workspaceId FK, username unique per workspace, role, passwordHash |
| sessions_auth | id, userId FK, tokenHash, expiry, revokedAt |
| sources | id, workspaceId, profile, alias, provenance, consentAt, sha256, schemaVersion |
| imports | id, sourceId FK, stagedPathRef, sanitizedManifest, rowCounts, state, idempotencyKey |
| feature_partitions | id, sourceId, schemaVersion, fileDigest, rowCount, min/max time if known |
| playback_sessions | id, sourceId, cursor, state, speed, version, lastVirtualTime |
| device_aliases | id, sourceId, pseudonym, roleTag optional, firstSeen/lastSeen |
| records | id, sourceId, partitionId, rowIndex, timestamp nullable, deviceAliasIds, normalized fields |
| baseline_profiles | id, workspaceId, source/schema version, sampleCount, fitConfig, artifactDigest |
| model_artifacts | id, lane, semanticVersion, checksum, schemaFingerprint, licenseManifest, evaluationRunId |
| experiment_runs | id, datasetManifestDigest, splitDigest, configDigest, metricsFile, hardwareSummary |
| findings | id, sourceId, detectorId, subjectAliasId nullable, hypothesis, scoreType, score, recommendedPriority, cachedReviewState, dedupeKey, evidenceVersion |
| evidence_items | id, findingId FK, featureKey, value, unit, reference, recordIds, computedAt |
| explanations | id, findingId, evidenceHash, modelArtifactId, outcome, validatedJson, elapsedMs |
| cases | id, workspaceId, title, assignedUserId, state, version, openedAt/closedAt |
| case_findings | caseId + findingId composite PK; enforce workspace membership |
| reviews | id, findingId, actorId, action, reason, previousVersion, createdAt |
| audit_events | id, actorId nullable, type, targetId, safeDiff, timestamp, requestId |
| jobs | id, kind, ownerId, workspaceId, state, progress, leaseUntil, heartbeatAt, idemKey |
| reports | id, caseId, previewFingerprint, redactionVersion, snapshotVersion, status, pathRef, checksum |

A source contains multiple normalized records, one or more imports only by explicit version, and device aliases only when endpoints exist. Findings link a detector and source; evidence links exact immutable records. A case groups multiple findings via bridge table. Reviews and explanations are append-only; querying a derived current state is efficient using cached status and version. Use indexes on (workspaceId, createdAt, id), (sourceId, timestamp, id), (sourceId, rowIndex), (workspaceId, cachedReviewState, recommendedPriority), (findingId, createdAt), job state/lease and unique dedupe keys. Persist finite decimals; invalid values cannot be scored. Maintain schema migration up/down instructions and backup before destructive migrations. Test restoration of audit-linked records; integrity is as important as row count.

### Capacity, storage and resilience

Proposed defaults: 200 MiB per single imported file; configurable owner override after free-space and memory check. Preview first 20 sanitized rows; process batches 10,000–50,000 based on measured memory, a single heavy job and one explanation concurrently. Indexed window summaries avoid shipping every record. File upload streaming enforces its separate 200 MiB threshold while non-file JSON is at most 1 MiB. Reject compressed archive imports (decompression and path traversal risks). Default raw retention zero after successful import, rejected originals removed after cancel/expiry; sanitized evidence 30 days adjustable. Exports have short retention and explicit download. Do not claim retention beyond actually tested behaviour.

SQLite handles modest local workload, not a large multi-node cluster. WAL writes stay short; worker can stage large partitions outside DB then atomically register. If temporary disk quota reached, fail import with recovery message, no silent truncation. Backup local sanitized store to operator-selected path via SQLite backup API; no remote persistence. Keep migration/checksum metadata. Demonstrate dry-run restore with matching app version and manifest verification.

## 7. Data science and machine learning research design

### Two data lanes, not a misleading single classifier

**Benchmark lane B:** CICIoT2023 is a real research dataset with 105 devices and 33 labelled attack scenarios across seven categories, plus benign examples, released through the University of New Brunswick's Canadian Institute for Cybersecurity. [2] Use the precomputed CSV features authorized by the upstream provider for classification evaluation. No downloading or running any attack scripts, live offensive experiments, packet transmission or raw packet payloads. The aggregate feature columns and labels differ from Zeek connection fields; do not pretend they are interchangeable.

**Operational lane O:** ingest sanitized Zeek-style connection logs or an explicitly defined normalized metadata CSV/JSONL schema, only from previously authorized sources. The Zeek documentation describes fields for duration, originator/responder counters, protocol and connection state. [5] Map documented metadata to local reference profiles, then apply transparent statistical and unsupervised novelty scorers. No assumption that CIC benchmark labels apply to a new gateway. If an input lacks endpoint identities or timestamps, device view or window evidence is unavailable rather than inferred.

**Synthetic demo lane S:** authored seeded fixtures simulate benign activity, an outlying observation and sparse/missing data; they are not actual network captures, not real attacks, not evidence of detector accuracy and contain no executable payloads. Make labels available only for deterministic UI checks. Use fictional aliases, no real institutional name or IP address. Store seed, generator version and expected outputs. The safe site loads only this lane.

### Dataset card, legal and scientific requirements

The CIC dataset paper is published in Sensors (2023), DOI 10.3390/s23135941, with CC BY article license; [2b] that is not automatically a verified license for redistributing CSVs or trained artifacts. The UNB dataset page provides a download link and citation; obtain actual download terms before use, store a dated copy in private manifest, ask rights holder if ambiguous, and do not commit or redistribute third-party raw data. Publish only authored fixtures and permissible aggregate evaluation results after review. Download only necessary CSV subsets via the official source, not random Kaggle or Hugging Face repacks with uncertain provenance. If required terms unavailable, benchmark lane remains untrained until authorized access; demonstrate research harness on synthetic fixtures but explicitly label it as wiring test.

CIC research data is laboratory-generated, imbalanced and may contain acquisition artifacts. It does not establish field performance, device generalization, compatibility with real campus traffic, unknown-threat detection, or current adversarial robustness. Track feature definitions, schema changes, acquisition grouping and conditions. Cite source and article in README, model card and result reports.

Manifest keys: source URI, provider, download date, terms/license status, original file digests, allowed-use summary, original rows by label/file, chosen subset strategy, sample seed, feature schema digest, column type map, unit metadata, missing/invalid counts, dedupe report, split assignment digest, access requirements, excluded columns, preprocessing version and model configuration. Never represent a subset as the full dataset. Preserve source labels separately from prediction inputs and audit the split independently.

### Feature contracts and normalization

For B, inspect actual CSV headers; allow the documented numeric measurements corresponding to duration, traffic rates, packet size aggregates, protocol indicators and aggregate counts only after unit validation against source. Normalize safe column names but preserve original-to-canonical mapping. In particular don't silently correct spelling, infer missing units or assign arbitrary semantics. Remove labels, filename identifiers, acquisition sequence ID, direct addresses, row index, split markers and any fields unavailable at inference. Runtime only accepts the exact fingerprint of the trained model feature schema. If changed, reject or train a new artifact.

For O, canonical schema v1: recordId, eventTimeUtc nullable, originAlias, responderAlias, protocol enum, serviceCategory optional, durationSeconds nullable, origBytes, respBytes, origPackets, respPackets, connectionState optional, missedBytes optional. Each numeric value finite, nonnegative and bounded by sensible parser constraints. Do not copy URLs, headers, cookies, DNS names, credentials or payload. Normalize pseudonyms using a workspace-generated secret HMAC of canonical endpoint identifier and scope; discard originals after this operation. Hash without a secret is insufficient for small IP spaces. Round timestamps only for export by policy; use actual times privately when authorized.

Window features when sufficient data: count, total bytes, unique observed peers, protocol proportions, median connection duration, missing-value fraction and relative deviation from a benign reference; compute within 60-second fixed windows with explicit support and boundaries. Record percentiles or robust z-scores relative to per-profile baseline; do not attach real identities. The benchmark lane does not create operational windows if temporal ordering is absent. The topology uses only observed alias pairs.

### Split, leakage and evaluation protocol

1. Establish immutable manifest, label taxonomy and grouping. Prefer original acquisition/run groups (capture session ID, non-overlapping source files confirmed by metadata) and device groups only when reliably available. File grouping is not automatically session grouping if upstream files were merged.
2. Build group-disjoint folds, approximately 60% development groups, 20% validation/calibration groups, 20% untouched test groups where label coverage allows. Assign groups first, then sample rows within the folds. Do not randomly split adjacent rows from the same acquisition run.
3. Detect duplicate feature fingerprints globally, then remove or assign all matching records to one split to avoid leakage. Report conflicting labels and exclude from scored evaluation with rationale; do not alter labels to improve score. Assert no duplicate groups/fingerprints across sets.
4. If provenance is insufficient to prove group or time isolation, report results as file-disjoint or exploratory, explicitly state unresolved leakage, and do not claim real-world generalization. A reproducible row-random split may be shown solely as a leakage-prone comparison, never primary performance.
5. Fit imputation, scaling, feature selection, sampling, class weighting, normalization and calibration solely on training/validation; use a sklearn pipeline and grouped CV, respecting group boundaries at all hyperparameter stages. Test is accessed once after frozen model/threshold. If later revised, create a new held-out protocol, not repeated test tuning.
6. Use chunked ingest and fixed sample budgets suitable for 16 GB. Start with up to 150,000 train, 30,000 validation, 50,000 test rows after group selection and data rights; maintain class support and source IDs. Scale based on memory traces, not assumed full training. Class weights from training only; no synthetic oversampling for test. Report actual counts per fold, prevalence and rejected rows.
7. Study B binary benign/not benign and, where groups support labels, family-level multiclass. Report “insufficient support” per rare class rather than a misleading aggregate. Classifier probabilities are estimates under observed conditions, not proof of compromise.
8. For O, establish explicit known-benign reference periods in authored fixture or an authorized administrator-supplied dataset; reject references under minimum coverage, default at least 100 complete windows over at least three independent observed sessions, adjustable after validation. Score non-overlapping held-out reference and declared anomaly windows; synthetic test validates behaviours, not field efficacy. Never train automatically on all newly observed traffic or recorded analyst dismissals.

GroupShuffleSplit and sklearn probability calibration documentation support grouped evaluation and probability reliability methods. [6][7]

### Candidate models, selection and ablation

**B0:** majority-class/constant baseline; establish class imbalance and false alert tradeoff. **B1:** logistic regression with standardized continuous features and class weighting. **B2:** HistGradientBoosting or constrained random forest (bounded depth and trees, benchmark on same split). **B3:** small MLP only if CPU timing and scientific gain justify it. No dependence on GPU framework for core. Calibrate best model with a held-out group-disjoint calibration set using sigmoid; isotonic only if enough independent data. Maintain probability versus reliability curves, Brier score and calibration selection report.

**O0:** static user-readable reference percentile rule; **O1:** robust median/MAD per feature with missing-data gates; **O2:** Isolation Forest trained only on reference windows using bounded tree count, feature schema and fixed random seed. Use a reference-based percentile rather than treating the isolation score as an attack likelihood. Compare rule-only and hybrid. A categorical cause is a cautious hypothesis tied to actual measured features, not a named attacker or device compromise.

Hybrid scoring: for B, calibrated binary probability and threshold determine “review suggested” under the benchmark distribution; for O, percentile score above a validation-selected threshold indicates novelty. Never blend scores from different semantic lanes. Finding priority is a deterministic severity recommendation based on score type, evidence completeness and analyst policy. Missing support or out-of-distribution coverage is “insufficient evidence”. A later human action can change review priority with recorded rationale. Do not auto-block.

Feature contributions for logistic regression may use standardized coefficient × feature relative to reference; for trees, use held-out permutation importance as global explanatory context and actual measured row comparison for local explanation. If SHAP/tooling is added, explicitly check compatibility and explain it is an association, not causality. Never fabricate local attributions from global feature rankings.

Ablations: feature reducers versus full approved feature set, class weights versus no class weights, grouped versus exploratory row split (flag limitation), probability calibration versus raw score, O1 vs O2 vs combined evidence, template-only versus local SLM, and quantized modes on the exact same evidence prompts. Freeze seeds and thresholds before test. Record all runs, even poor outcomes.

### Metrics, thresholds and honest gates

Select operating threshold from validation under a realistic false-alert budget, rather than accuracy maximization. Report binary precision, recall, F1, false-positive rate FP/(FP+TN), PR-AUC, ROC-AUC secondary, balanced accuracy and confusion matrix with support. Family classification reports macro-F1 and per-class recall with support. Calibration reports Brier score, reliability plot, ECE with documented bins and coverage. Report alerts per 1,000 benign windows (or per hour only where valid timestamps exist), event-group bootstrap intervals, and uncertain/abstention rates. Never use test data to choose threshold. A promised target such as 90% recall or 1 false alert per 100 benign windows is a **design target**, not a measured result.

Experiment log includes CPU architecture, RAM, software versions, dataset counts, split hash, seed, model configuration, training time, inference p50/p95, throughput, peak RSS, artifact size and any failures. Evaluate three fixed seeds for comparable candidates, report means and variability; use resampling at group level not individual correlated rows. If class support is too low for robust estimates, state it.

Provisional engineering target for local UI: score batch of 1,000 rows in under 2 sec on documented hardware (excluding initial load), worker peak RSS below 4 GB in benchmark mode, app plus optional SLM peak RSS below 6 GB with other apps closed, steady 30 fps topology on expected fixture size, p95 API under 500 ms for indexed metadata pages. These are targets to profile and revise, not promises. If missed, cap data or disable optional SLM, record limitation. Avoid introducing speculative numerical claims to screenshots or résumé.

## 8. Evidence-grounded small language model

The compact model is an **optional narrator**, never a detector or network actor. Benchmark baseline is deterministic template generated from structured evidence. SLM inputs only small typed facts with IDs, values, units, approved action vocabulary, data completeness, and research model limitations. No original untrusted log strings, analyst notes, device names, URLs, raw network endpoints or secrets. No retrieval from external web. No tools, plugins, shell, browse, user credentials or API authority available to model. No direct write access.

Preferred optional model: Qwen2.5-1.5B-Instruct-GGUF Q4_K_M from the model owner's official repo [3], executed with llama.cpp CPU [4]. Verify file existence, upstream revision, digest and license before installation. Use 2k–4k context if memory permits, maximum 256 output tokens, temperature near zero, one process and one inference at a time. Model is not uploaded to public demo. Initial user-approved download is separate from runtime; offline inference then works. No remote provider or paid token required. Benchmark Q4_K_M against an alternative supported quantization on same device if resources permit. Windows ARM64 path must be tested; WSL ARM64 CPU fallback or template path when binaries unavailable.

The trusted prompt specifies: summarize only structured facts; cite existing evidence item IDs; use cautious phrases (“unusual”, “requires review”, “not enough data”); state limitations; return strict schema. Output fields: schema_version, summary, observations[{claim,evidence_ids}], uncertainty_reason, recommended_action_enum (review_source / verify_device_owner / compare_reference / ask_admin / no_action), and abstain boolean. Deterministic validator enforces known IDs, finite numeric claims copied from evidence, allowed action, maximum lengths and no control instructions or markup. Reject rather than repair hallucinated facts. A JSON grammar and schema validation constrain representation, not factuality; semantic verification must compare to permitted claims. On timeout, invalid schema, unknown citation, unlisted numeric value, unsafe request or unavailable model, return a deterministic template with reason code. User sees “Local model unavailable; evidence summary generated” not fabricated AI response.

Threat modelling here means recognizing and documenting risks indicated by stored evidence, without generating actionable intrusion or evasion guidance. Recommendations are observational and defensive: verify authorized inventory, review local logs, check documented policy, request approved administrator review. Do not instruct on attacking or probing devices. The local explainer never changes scores or grants credibility through confident language. Keep its output visually subordinate to evidence.

Evaluation harness: 60–100 authored evidence packets balanced across complete, missing, ambiguous and benign cases; expected claim tokens/units, allowed IDs and required abstention. Test model output length, schema acceptance, unsupported claims count, attribution correctness, abstention, latency, memory, fallback rate and prompt injection resistance with harmless fixtures and no tool access. Compare two reviewers' ratings of clarity (1–5, qualitative criteria) with rubric for unsupported assertions; report support count and disagreements. This tests grounding and usability, not general cybersecurity expertise. OWASP emphasizes treating model input/output as untrusted and enforcing least privilege [8]; implement boundaries in code rather than relying on prompts alone.

## 9. Risk, security, privacy and operational ethics

Create a threat register with owner, mitigation, verification evidence and residual limitation. The application's own security must be demonstrable.

| Risk | Required protection and test |
|---|---|
| Unauthorized capture or surveillance | Import only files owner has authority to analyze; no live capture or network scanning feature; obvious consent screen |
| Sensitive metadata leakage | Minimize fields; HMAC endpoint aliases; no payload, tokens or real identities; local storage and preview redaction |
| Malformed or hostile file | Strict streaming parser, finite values, max rows/bytes/line length; no archives; fuzz parser; restricted staging |
| Prompt injection via data | Strip arbitrary text before evidence; typed allowlist; no tools; reject output; harmless injection fixtures |
| Privilege escalation | Same-origin local API; role enforcement per endpoint and object; test owner/analyst/viewer boundaries |
| XSS from log data | Render plain escaped text only; no HTML/unsafe markdown; CSP; test benign escaping fixture |
| CSRF or localhost cross-origin abuse | CSRF tokens, Origin/Host checks, SameSite session, same-origin UI, no wildcard CORS |
| Password theft | Argon2id or maintained password hashing library, rate limit, credential reset local documented procedure |
| File/path escape | Server-generated paths, no directory selection from request; no symlink traversal; bounded output paths |
| Malicious model artifact | Never accept arbitrary serialized Python/pickle files; local trusted artifacts only, signature/hash checks and safe format |
| False positive/false negative | Abstention, calibrated lane labels, human review, no automatic operation; report measured error and limitations |
| Resource exhaustion | Limits, worker concurrency, timeouts, progress and cancellation; saturation test |
| Data retention failure | Dry-run, explicit purge, backup/restore retention explanation, verify deleted references and temp files |
| Dependency compromise | Native lockfiles, source license review, SBOM/vulnerability scans, pin release digests; fail on high issues |
| Public demo exposing private mode | Separate build with no upload/network/private endpoint; static fixture only; artifact scan before deploy |

Store private data under user-owned directory with restrictive Windows/WSL permissions. Plain SQLite is not encrypted at rest automatically; require OS disk encryption where available and document that backup inherits storage risk. If SQLCipher or other encryption added, verify key management and recovery before claiming “encrypted”. Keep secret HMAC/encryption materials outside repo and model. Local cookie secure flag only under HTTPS; loopback HTTP development has same-origin/CSRF controls and explicit limitations. No remote access by default. Protect against browser DNS rebinding via strict Host/Origin checks and loopback binding. For public static preview, no cross-origin calls into local backend.

Audit event records caller, resource IDs, state change reason, requestId, timestamp. No raw data, passwords or model context. Hash-chain audit records may establish accidental tampering detection but are not immutable if an administrator edits both logs and hashes; explain this limitation. Maintain export checksums and read-only observer permissions.

Safety: users must not treat a detection or report as definitive evidence of misconduct; avoid identifying real persons. Do not show campus names or student information in fixtures. For real authorized use, get data-owner permission, confirm retention, approved network data scope and administrator review. No compliance claims, no hidden access, no automatic contacting security officials. A human decides what to do.

## 10. QA, performance and release engineering

### Test matrix

| Area | Representative scenarios | Required evidence |
|---|---|---|
| Import | Valid schema, changed headers, NaN/Infinity, too large, duplicate IDs, missing fields, cancel | pytest table assertions and error codes |
| API | Unauthenticated role, cross-workspace ID, stale version, missing CSRF, idempotency retries | Integration tests; no data disclosure |
| Jobs | Worker crash, restart, timeout, cancel mid-batch, duplicate execution, disk full | Deterministic state/assertions |
| Replay | Play, speed, pause, seek, refresh, end and reset; benchmark has no invented time | Browser timeline assertions |
| Findings | Correct evidence IDs, score-type semantics, missing coverage abstain, duplicate grouping | Golden authored fixture + model contract test |
| Analyst actions | Dismiss reason required, conflict 409, permissions, case history and export | Full route journey |
| SLM | Model missing, invalid JSON, unknown IDs, unsupported values, blocked tool request, timeout | Mock and actual local test separately |
| ML | Group disjointness, duplicate checks, train-only preprocess, baseline, calibration isolation | Split assertions and experiment artifact |
| Research display | Unrun vs actual, fold support, chart table parity, no arbitrary claimed numbers | Browser checks and fixture snapshots |
| Privacy | Redaction, retention, download permissions, no raw data in bundle or logs | Output inspection |
| Browser/A11y | Keyboard, modal focus, reduced motion, mobile nav/overflow, axe checks | Screenshots and test logs |
| Security | Same-origin, escaping, parser fuzz, quota, dependency scan | CI results; no exploitation against external systems |
| Performance | Bounded import, 1k rows, p95 endpoint, time and RSS across modes | Local measured run manifest |
| Recovery | Backup/restore; corrupted staging; model incompatibility; no dangling evidence | Manual recovery run plus automated integrity checks |
| Public build | Safe fixture only; no private endpoints, no network calls, no secrets | Network-denied test and static bundle scan |

Unit tests for validation, pseudonymization, lane routing, preprocessing and score contracts; integration tests exercise actual DB with migration and rollback; end-to-end tests cover two personas through meaningful journeys, not screenshot-only ping. Regression test for every bug before fix. Run local browser recordings after responsive/keyboard checks, verify report opened and redaction correct. Add strict TypeScript, eslint, formatting, Python lint and pytest. Source tests distinguish deterministic synthetic fixtures, mocked SLM and actual optional-model benchmarks. No tests reported passed until run and recorded.

Performance engineering: use virtual or cursor-paginated dense tables where >200 rows; aggregate visual edges with explicit counts; avoid one React component per record; reduce layout reads, cache immutable summaries; cap chart points with declared aggregation; reserve layout space; on desktop startup local static shell should render promptly from disk. Test target 2.5 s initial content in a defined cold scenario, then report actual measured. No heavy background streaming in inactive tabs. Base demo JS should preferably remain under 250 KB gzip (target only); lazy load benchmark visualizations. Compress static SVG/PNG as needed.

### CI/CD and deployment gates

CI on each PR: lockfile install, lint, typecheck, unit/API tests with clean temporary DB, fixture ML pipeline tests, build local assets and demo, Playwright smoke on Chromium, secret/dependency/license scan, SBOM, artifact checksum. Larger actual dataset and SLM benchmark jobs run on authorized local machine or explicitly approved compute only, not on arbitrary shared CI. Use reusable workflow targets with predictable runtime. Pin actions to reviewed versions/digests. No release credentials in PR jobs from untrusted forks. Pull requests reviewed against acceptance checklist; add docs for migration. Tag semantic version and changelog only after tests and review.

Launch procedure:
- Clean checkout; verify Python/Node and native ARM64 wheels; create isolated venv, install from lock; build local assets.
- Run first-time setup using generated local bootstrap token; create database and use authored demo fixture successfully.
- Optional model acquisition from approved source with hash/License; start local llama.cpp worker on separate loopback port accessible only to supervised backend; check no external calls.
- Run dataset preparation after obtaining approved data terms; reproduce experiment on bounded subsets; activate only compatible artifact with validation report.
- Run full local acceptance and offline tests, record actual hardware/p95/RSS; open exported PDF/CSV as real files and inspect.
- Static public preview may be hosted later if requested, only authored assets; no APIs or user data. Build target named demo; verify static build contains only authored fixtures and no private API credentials or user data. Local release remains a separate machine-specific private runtime. Do not publish or promote without explicit approval and actual test result. If deployment/free tier availability changes, check current terms before relying on it; no paid service required for the local build.

Release gates: (1) complete P0 and P1 route contracts, no decorative fake behaviours or placeholders; (2) honest data and model card, dataset rights recorded; (3) zero unresolved critical/high security findings and no external telemetry; (4) all required unit/integration/E2E and accessibility checks documented, failures repaired not ignored; (5) grouped holdout results and resource measurements produced or benchmark labelled unavailable with reason; (6) no training claims unsupported; (7) safe public demo bundle scan; (8) final manual peer feedback, release notes and rollback; (9) owner approves publish. A gate can result “blocked” rather than a false success.

## 11. Implementation milestones and backlog

Astra or coding agent should execute in small verified batches. Estimate 6–8 weeks for one student integrating, learning and evaluating end-to-end; actual progress depends on data access, hardware and schedule. A two-day visual prototype is not the validated final product. Work local first; no push or publication automatically.

**Phase A, evidence and architecture (3–5 days):** read challenge, source and license terms, freeze scope, create data contract and safe fixtures, design tokens and wireframes, Architecture Decisions 001–004. Verify Python ARM64 and chosen dependencies, decide default template fallback. Deliver diagrams and manual setup; no fake data claims.

**Phase B, working foundation (1 week):** repo, DB migration, typed API, auth roles, setup, import wizard and private/local vs public/demo separation. Implement fixture replay and topology linked to actual records. Deliver tests for import invalid states, permission and no cross-origin leakage. First real UI screenshots.

**Phase C, detection research (1–2 weeks):** obtain authorized dataset subset and manifests. Create B group split with leakage checks, train baselines, evaluate validation then untouched test, save model cards. O reference profile, novelty scoring and provenance. Connect finding/evidence review. Benchmark resource usage and choose compatible model. Keep actual results even if weak.

**Phase D, language and analyst workbench (1 week):** deterministic evidence summary first, optional local SLM and validated packet/schema, test actual model vs template, add cases, export, privacy controls, job robustness. A secure fallback is a feature, not an excuse to skip optional model validation.

**Phase E, experiential design and reliability (1 week):** polish topology/time ruler, inspector, chart data view, distinct landing page from working screenshots, mobile layout, keyboard/accessibility, reduced motion. Verify alternate screen states and real issue flows. No fake graphics or giant placeholder numbers.

**Phase F, product QA and handoff (1–2 weeks):** run full tests, source/data notices, performance, vulnerability scan, backup/restore, peer usability, release documentation and demo video. Prepare code and model artifact policy. Tag release only if gates pass. Public demo deploy only with user's authorization.

Backlog beyond P1: multi-source adapter benchmarking, configurable benign reference management, localization after clear terminology, bounded queue tuning, independent evaluation on a separate authorized dataset with matching schema, alternate small model comparison, optional developer API clients, safe signed report export. Real gateway validation only under explicit authorization and controlled non-invasive scope. No offensive modules.

### Roles and review checkpoints

Product owner: problem selection, scope acceptance, data permissions. UI/UX lead: journey, contrast and visual hierarchy, mobile, content. ML researcher: dataset manifest, split, baselines, calibration, metrics and limitations. Backend engineer: state machines, DB, API and auth. Security reviewer: ingestion, RBAC, local boundary and SLM isolation. QA lead: test matrix, regression and negative paths. MLOps/release owner: artifact hashes, version compatibility and CI. Documentation owner: benchmark reproduction and demo truthfulness. Student can take all roles sequentially; peer reviews are encouraged but must not be fabricated as external certifications.

## 12. Portfolio, reproducibility and demo handoff

README sections: problem and safe scope; 20-second visual summary; real architecture; screenshots from delivered app, local-first setup; safe demo command; optional model and dataset acquisition prerequisites; benchmark methodology/reproducibility; actual results linked to immutable artifact; limitations; privacy and responsible use; licenses and acknowledgements; contributor guide; test commands and changelog. Include installation troubleshooting for ARM64 (check exact dependency support rather than prescribe an undocumented command). Never check confidential log examples into repo. Include sample sanitized schema, authored fixture readme, reference dataset manifest template, release checklist and issue labels.

Suggested two-minute demo script:

- 0:00–0:15: opening page sets local replay context, explains why small campus networks need transparent evidence. Select original synthetic scenario.
- 0:15–0:40: replay time ruler progresses; switch to device list, highlight one outlying observation. Explain source and difference between anomaly and malicious probability.
- 0:40–1:05: open finding; show evidence values, references and limitations; trigger local explanation and demonstrate safe template fallback by intentionally using a missing-model configuration.
- 1:05–1:25: acknowledge and link to a case, show review history, preview redacted report and download.
- 1:25–1:45: research view; present *actual measured* holdout PR/F1/calibration and latency if available, otherwise show documented unrun state. Explain why benchmark and operational lane are distinct.
- 1:45–2:00: quick offline run, code/reproducibility documentation and responsible-use limits.

Résumé bullet after implementation only: “Built a local-first IoT security research workbench with schema-separated benchmark and operational detection, evidence-linked review, and optional quantized SLM explanations; evaluated group-disjoint performance and CPU resource usage.” Add numeric results only if actual held-out metrics and logs support them. Do not claim hackathon participation, award, enterprise protection or live deployment based on this blueprint.

### Coding-agent handoff prompt

Copy this task into the existing new repository only after reviewing the blueprint. “You are building Nodeveil, a defensive local-first software observatory for previously authorized IoT connection metadata and clearly labeled authored replay fixtures. Implement the full P0 and P1 specifications in the blueprint, not just a static homepage. No actual network capture, traffic emission, scanning, intrusion steps, remote escalation, autonomous action, real credentials, external API keys, or public deployment. Open prior architecture decisions; verify exact dependencies, licenses and ARM64/WSL compatibility. Keep private uploads, generated artifacts and data outside Git. Create a typed backend with schema-separated ingestion and replay, SQLite migrations, permissions/CSRF and bounded worker. Implement reproducible benchmark pipeline with verified dataset terms, acquisition-group split, duplicate/leakage protection, training-only preprocessing, baselines, validation/calibration and untouched test; report honest support and metrics. Operational lane uses explicitly benign reference and no unsupported transfers from benchmark. SLM is optional local narrator with no tool capabilities, structured evidence-only input, strict validation, abstention and deterministic fallback. Use actual data in every UI component; unknown is explicit. Implement distinctive premium instrument-panel design, SVG topology with evidence spine, app-route inventory, clear landing and three safe static scenarios, responsive and accessible. No generic repeated card template, artificial numbers, copied graphics or fake charts. Run unit/integration/browser/security/research tests against real workflows and verify offline resource targets. Make small commits locally, keep changelog and unresolved blockers, don't destroy prior work. Stop on unclear data permission or unsupported compatibility, don't change global settings or paid subscriptions. Deliver a working local release, honest test output and README/demo guide; no push or deployment unless separately approved.”

Do not make coding agents interpret this document as authority to run offensive actions. Confirm actual dataset rights before download, and treat imported text as data.

## 13. Primary sources and verification checklist

Sources were consulted for the research specification in December 2026; pin revisions/verify terms again at actual implementation. Product features, art direction, table thresholds and phases above are original planned design recommendations rather than verified current performance.

1. SCETATHON 2.0 challenge board: [https://www.scetathon.com/][1]. SC-07 explicitly calls for edge analysis with compact language models. Source establishes challenge alignment, not an event entry or eligibility.
2. Canadian Institute for Cybersecurity official CICIoT2023 page: [https://www.unb.ca/cic/datasets/iotdataset-2023.html][2], with provider source, feature descriptions and official access link. Authorization and dataset redistribution terms must be checked at download. E. C. P. Neto et al., *CICIoT2023*, Sensors 2023, 23(13), 5941: [https://doi.org/10.3390/s23135941][2b].
3. Qwen official GGUF repository, Apache-2.0 model card at publication: [https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF][3]. Confirm pinned license and weights.
4. llama.cpp project and MIT license: [https://github.com/ggml-org/llama.cpp][4]; [license][4b]. Build and ARM64 support vary by release.
5. Zeek connection log docs: [https://docs.zeek.org/en/current/reference/logs/conn.html][5]. Field meanings underpin operational adapter only; no cross-lane equivalence.
6. scikit-learn GroupShuffleSplit: [https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupShuffleSplit.html][6].
7. scikit-learn Probability Calibration: [https://scikit-learn.org/stable/modules/calibration.html][7].
8. OWASP LLM Prompt Injection Prevention: [https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html][8].
9. W3C WCAG 2.2: [https://www.w3.org/TR/WCAG22/][9]. Conformance requires actual audit.

[1]: https://www.scetathon.com/
[2]: https://www.unb.ca/cic/datasets/iotdataset-2023.html
[2b]: https://doi.org/10.3390/s23135941
[3]: https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF
[4]: https://github.com/ggml-org/llama.cpp
[4b]: https://github.com/ggml-org/llama.cpp/blob/master/LICENSE
[5]: https://docs.zeek.org/en/current/reference/logs/conn.html
[6]: https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.GroupShuffleSplit.html
[7]: https://scikit-learn.org/stable/modules/calibration.html
[8]: https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html
[9]: https://www.w3.org/TR/WCAG22/
