import { PublicChrome } from "./LandingPage";

export function DocsPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  return (
    <PublicChrome theme={theme} onToggleTheme={onToggleTheme}>
      <div className="container prose" style={{ paddingTop: "48px", paddingBottom: "48px" }}>
        <h1 style={{ fontSize: "34px", marginBottom: "12px" }}>Documentation</h1>
        <p>Run Nodeveil entirely offline on Windows ARM64 or WSL using Python 3.12 and Node 20+.</p>

        <h2>Quick start (local loopback)</h2>
        <pre style={{ background: "var(--bg-surface)", border: "1px solid var(--divider-subtle)", padding: "14px", borderRadius: "6px", overflowX: "auto", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
{`# 1. Start local API + built UI on 127.0.0.1:8000
.\\scripts\\start_local.ps1

# 2. Run offline ML evaluation (Lane O synthetic + Lane B wiring + explainer checks)
.\\.venv\\Scripts\\python.exe -m ml.evaluate

# 3. Run backend tests
.\\.venv\\Scripts\\python.exe -m pytest`}
        </pre>

        <h2>Supported normalized CSV/JSONL schema (v1)</h2>
        <div className="table-wrap" style={{ marginTop: "12px" }}>
          <table className="data-table">
            <thead>
              <tr><th>Column</th><th>Type</th><th>Notes</th></tr>
            </thead>
            <tbody>
              <tr><td className="mono">recordId</td><td>string</td><td>Optional unique row identifier (duplicate IDs rejected)</td></tr>
              <tr><td className="mono">eventTimeUtc</td><td>ISO-8601 / null</td><td>Nullable; missing timestamps remain explicitly unknown</td></tr>
              <tr><td className="mono">originAlias</td><td>string</td><td>Required; HMAC-pseudonymized on ingest unless already <code>dev-*</code></td></tr>
              <tr><td className="mono">responderAlias</td><td>string</td><td>Required; HMAC-pseudonymized on ingest</td></tr>
              <tr><td className="mono">protocol</td><td>enum</td><td><code>tcp</code>, <code>udp</code>, <code>icmp</code>, or <code>other</code></td></tr>
              <tr><td className="mono">durationSeconds</td><td>float / null</td><td>Finite, non-negative; NaN/Infinity rejected</td></tr>
              <tr><td className="mono">origBytes / respBytes</td><td>int / null</td><td>Non-negative counters</td></tr>
              <tr><td className="mono">origPackets / respPackets</td><td>int / null</td><td>Non-negative counters</td></tr>
              <tr><td className="mono">connectionState</td><td>enum / null</td><td>Zeek-compatible (<code>SF</code>, <code>S0</code>, <code>REJ</code>, <code>RSTO</code>, etc.)</td></tr>
            </tbody>
          </table>
        </div>

        <h2>Rejected uploads</h2>
        <p>Compressed archives (<code>.zip</code>, <code>.gz</code>, <code>.tar</code>), files exceeding 200 MiB, rows with non-finite floats, negative counts, or missing consent confirmations are rejected with clear error codes.</p>
      </div>
    </PublicChrome>
  );
}
