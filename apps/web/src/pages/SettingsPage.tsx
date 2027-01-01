import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "../components/AppShell";
import { apiFetch, ApiError } from "../lib/api";
import { formatUtcShort } from "../lib/format";

export function SettingsPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const qc = useQueryClient();
  const [olderThanDays, setOlderThanDays] = useState(30);
  const [preview, setPreview] = useState<{ sourcesToPurge: number; reportsToPurge: number; confirmToken: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["settings"],
    queryFn: () =>
      apiFetch<{
        workspace: { name: string; retention_days: number; max_upload_mb: number };
        recentAudit: Array<{ id: string; event_type: string; request_id: string; created_at: string }>;
      }>("/settings"),
  });

  const handlePreviewPurge = async () => {
    setErr(null);
    setMsg(null);
    try {
      const res = await apiFetch<{ sourcesToPurge: number; reportsToPurge: number; confirmToken: string }>("/retention/preview", {
        method: "POST",
        body: JSON.stringify({ olderThanDays, includeUnlinkedReports: true }),
      });
      setPreview(res);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Preview failed.");
    }
  };

  const handleConfirmPurge = async () => {
    if (!preview) return;
    setErr(null);
    try {
      const res = await apiFetch<{ purgedSources: number; purgedReports: number }>("/retention/confirm", {
        method: "POST",
        body: JSON.stringify({ olderThanDays, includeUnlinkedReports: true, confirmToken: preview.confirmToken }),
      });
      setMsg(`Purged ${res.purgedSources} sources and ${res.purgedReports} reports.`);
      setPreview(null);
      qc.invalidateQueries({ queryKey: ["settings"] });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Purge failed.");
    }
  };

  return (
    <AppShell title="Settings & retention" theme={theme} onToggleTheme={onToggleTheme}>
      {err && <div className="notice notice-coral" style={{ marginBottom: "16px" }} role="alert">{err}</div>}
      {msg && <div className="notice" style={{ marginBottom: "16px" }}>{msg}</div>}

      <div className="split-2" style={{ alignItems: "start" }}>
        <div className="panel" style={{ display: "grid", gap: "14px" }}>
          <h2 className="panel-title">Retention dry-run & purge</h2>
          <div className="subtle">
            Workspace: <strong>{q.data?.workspace?.name || "—"}</strong> · Upload cap: {q.data?.workspace?.max_upload_mb ?? 200} MiB
          </div>
          <div className="field">
            <label htmlFor="ret-days">Purge records older than (days)</label>
            <input id="ret-days" type="number" min={0} max={365} className="input mono" value={olderThanDays} onChange={(e) => setOlderThanDays(Number(e.target.value))} />
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <button type="button" className="btn" onClick={handlePreviewPurge}>Dry-run preview</button>
            <button type="button" className="btn btn-danger" disabled={!preview} onClick={handleConfirmPurge}>Confirm purge</button>
          </div>
          {preview && (
            <div className="notice notice-amber">
              Would delete <strong>{preview.sourcesToPurge}</strong> sources and <strong>{preview.reportsToPurge}</strong> reports. Token: <span className="mono">{preview.confirmToken}</span>
            </div>
          )}
        </div>

        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: "12px" }}>Recent audit events</h2>
          <div className="table-wrap">
            <table className="data-table" style={{ minWidth: "360px" }}>
              <thead>
                <tr><th>Event</th><th>Request ID</th><th>Timestamp</th></tr>
              </thead>
              <tbody>
                {(q.data?.recentAudit || []).map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{a.event_type}</td>
                    <td className="mono subtle">{a.request_id.slice(0, 8)}…</td>
                    <td className="mono subtle">{formatUtcShort(a.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
