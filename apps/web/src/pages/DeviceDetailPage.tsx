import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { humanize } from "../lib/format";

export function DeviceDetailPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const { deviceId } = useParams<{ deviceId: string }>();
  const q = useQuery({
    queryKey: ["device", deviceId],
    queryFn: () =>
      apiFetch<{
        display_label: string;
        pseudonym: string;
        group_name: string;
        role_tag: string;
        event_count: number;
        neighbors: Array<{ peer: string; connections: number; protocol: string }>;
        findings: Array<{ id: string; hypothesis: string; score: number | null; cached_review_state: string }>;
      }>(`/devices/${deviceId}`),
    enabled: Boolean(deviceId),
  });

  return (
    <AppShell title={q.data ? q.data.display_label : "Device profile"} theme={theme} onToggleTheme={onToggleTheme}>
      {q.data && (
        <div className="split-2">
          <div className="panel">
            <h2 className="panel-title" style={{ marginBottom: "12px" }}>Observed neighbours</h2>
            <div className="table-wrap">
              <table className="data-table" style={{ minWidth: "300px" }}>
                <thead>
                  <tr><th>Peer alias</th><th>Protocol</th><th>Connections</th></tr>
                </thead>
                <tbody>
                  {q.data.neighbors.map((n, i) => (
                    <tr key={i}>
                      <td className="mono">{n.peer}</td>
                      <td className="mono">{n.protocol}</td>
                      <td className="mono tabular">{n.connections}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel">
            <h2 className="panel-title" style={{ marginBottom: "12px" }}>Linked findings</h2>
            <div style={{ display: "grid", gap: "8px" }}>
              {q.data.findings.map((f) => (
                <Link key={f.id} to={`/app/findings/${f.id}`} className="panel" style={{ background: "var(--bg-base)", color: "var(--text-primary)", textDecoration: "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>{humanize(f.hypothesis)}</span>
                    <StatusBadge tone={f.score == null ? "slate" : "amber"} label={f.score == null ? "unknown" : f.score.toFixed(3)} />
                  </div>
                </Link>
              ))}
              {q.data.findings.length === 0 && <p className="muted" style={{ margin: 0 }}>No findings linked to this device.</p>}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
