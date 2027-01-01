import { PublicChrome } from "./LandingPage";

export function MethodPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  return (
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <div className="container prose" style={{ paddingTop: "48px", paddingBottom: "48px" }}>
        <h1 style={{ fontSize: "34px", marginBottom: "12px" }}>Methodology & Evidence Boundaries</h1>
        <p>
          Nodeveil separates data lanes explicitly so benchmark research scores are never blended with operational monitoring or synthetic demonstrations.
        </p>

        <h2>Three distinct data lanes</h2>
        <ul>
          <li>
            <strong>Lane S (Synthetic fixtures):</strong> Seeded deterministic scenarios authored for offline UI verification and public demonstration (<code>campus_routine</code>, <code>campus_deviation</code>, <code>campus_sparse</code>). They are never evidence of field detection accuracy.
          </li>
          <li>
            <strong>Lane O (Operational metadata):</strong> Normalized connection records (Zeek-compatible fields) scored against an explicit benign reference profile using robust median/MAD statistics (O1) and a bounded Isolation Forest (O2). Output is a <em>reference-relative novelty percentile</em>, not an attack probability.
          </li>
          <li>
            <strong>Lane B (Benchmark harness):</strong> Group-disjoint 60/20/20 split with global duplicate-fingerprint checking and validation-only sigmoid calibration (B0 majority baseline, B1 balanced logistic regression, B2 HistGradientBoosting). Real CICIoT2023 metrics are reported as <em>Not evaluated</em> unless an authorized local CSV subset is supplied.
          </li>
        </ul>

        <h2>Optional small language model boundary</h2>
        <p>
          The narration layer is strictly downstream of evidence. By default Nodeveil uses a deterministic template narrator with zero hallucination risk. Any structured explanation output (including a future local GGUF model such as Qwen2.5-1.5B-Instruct under Apache-2.0) must pass citation ID verification, numeric-value matching, allowed-action enum checks, and prompt-injection filtering — failing closed to the template on any violation.
        </p>

        <h2>Known limitations</h2>
        <ul>
          <li>No packet payload inspection, credential handling, or active scanning.</li>
          <li>A statistical deviation is a hypothesis for human review, not confirmed compromise.</li>
          <li>Absence of findings does not guarantee safety.</li>
          <li>Not evaluated on a physical embedded gateway board in this release.</li>
        </ul>
      </div>
    </PublicChrome>
  );
}
