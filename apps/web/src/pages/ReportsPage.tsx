import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "../components/AppShell";
import { apiFetch, ApiError } from "../lib/api";
import { formatUtcShort } from "../lib/format";

export function ReportsPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const qc = useQueryClient();
  const [format, setFormat] = useState<"json" | "csv" | "html">("json");
  const [redactAliases, setRedactAliases] = useState(true);
  const [roundTs, setRoundTs] = useState(true);
  const [preview, setPreview] = useState<{ previewFingerprint: string; payload: unknown } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["reports"],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; format: string; checksum: string; created_at: string }> }>("/reports"),
  });

  const handlePreview = async () => {
    setErr(null);
    setMsg(null);
    try {
      const res = await apiFetch<{ previewFingerprint: string; payload: unknown }>("/reports/preview", {
        method: "POST",
        body: JSON.stringify({ format, redactDeviceAliases: redactAliases, roundTimestampsToMinute: roundTs }),
      });
      setPreview(res);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Preview failed.");
    }
  };

  const handleExport = async () => {
    if (!preview) return;
    setErr(null);
    try {
      const res = await apiFetch<{ id: string; filename: string }>("/reports", {
        method: "POST",
        body: JSON.stringify({
          format,
          redactDeviceAliases: redactAliases,
          roundTimestampsToMinute: roundTs,
          previewFingerprint: preview.previewFingerprint,
        }),
      });
      setMsg(`Exported ${res.filename}. Use the download link below.`);
      setPreview(null);
      qc.invalidateQueries({ queryKey: ["reports"] });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Export failed.");
    }
  };

  return (
    <AppShell title="Reports & exports" theme={theme} onToggleTheme={onToggleTheme}>
      {err && <div className="notice notice-coral" style={{ marginBottom: "16px" }} role="alert">{err}</div>}
      {msg && <div className="notice" style={{ marginBottom: "16px" }}>{msg}</div>}

      <div className="split-2" style={{ alignItems: "start" }}>
        <div className="panel" style={{ display: "grid", gap: "12px" }}>
          <h2 className="panel-title">Redacted export preview</h2>
          <div className="field">
            <label htmlFor="rep-fmt">Format</label>
            <select id="rep-fmt" className="select" value={format} onChange={(e) => setFormat(e.target.value as "json" | "csv" | "html")}>
              <option value="json">JSON evidence bundle</option>
              <option value="csv">CSV findings table</option>
              <option value="html">Printable HTML report</option>
            </select>
          </div>
          <label style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13.5px" }}>
            <input type="checkbox" checked={redactAliases} onChange={(e) => setRedactAliases(e.target.checked)} />
            <span>Redact device aliases (node-01, node-02…)</span>
          </label>
          <label style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13.5px" }}>
            <input type="checkbox" checked={roundTs} onChange={(e) => setRoundTs(e.target.checked)} />
            <span>Round timestamps to minute</span>
          </label>
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="button" className="btn" onClick={handlePreview}>Preview redaction</button>
            <button type="button" className="btn btn-primary" disabled={!preview} onClick={handleExport}>Confirm & export</button>
          </div>
          {preview && (
            <pre style={{ margin: 0, maxHeight: "220px", overflow: "auto", background: "var(--bg-base)", padding: "12px", borderRadius: "6px", border: "1px solid var(--divider-subtle)", fontSize: "12px", fontFamily: "var(--font-mono)" }}>
              {JSON.stringify(preview.payload, null, 2)}
            </pre>
          )}
        </div>

        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: "12px" }}>Export history</h2>
          <div className="table-wrap">
            <table className="data-table" style={{ minWidth: "360px" }}>
              <thead>
                <tr><th>Format</th><th>Checksum</th><th>Created</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(q.data?.items || []).map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.format}</td>
                    <td className="mono subtle">{r.checksum.slice(0, 12)}…</td>
                    <td className="mono subtle">{formatUtcShort(r.created_at)}</td>
                    <td><a className="btn btn-sm" href={`/api/v1/reports/${r.id}/download`}>Download</a></td>
                  </tr>
                ))}
                {(q.data?.items || []).length === 0 && (
                  <tr><td colSpan={4} className="muted">No reports exported yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
