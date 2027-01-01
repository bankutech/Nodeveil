import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { apiFetch } from "../lib/api";
import { humanize } from "../lib/format";

export function DevicesPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const q = useQuery({
    queryKey: ["devices"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          pseudonym: string;
          display_label: string;
          group_name: string;
          role_tag: string;
          event_count: number;
          finding_count: number;
          source_alias: string;
        }>;
      }>("/devices"),
  });

  return (
    <AppShell title="Devices" theme={theme} onToggleTheme={onToggleTheme}>
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Observed device inventory</h2>
          <span className="subtle">Pseudonymized aliases · no inferred vendor claims</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Device</th><th>Alias</th><th>Group</th><th>Role tag</th><th>Events</th><th>Findings</th><th>Source</th></tr>
            </thead>
            <tbody>
              {(q.data?.items || []).map((d) => (
                <tr key={d.id}>
                  <td><Link to={`/app/devices/${d.id}`}>{d.display_label}</Link></td>
                  <td className="mono">{d.pseudonym}</td>
                  <td>{humanize(d.group_name)}</td>
                  <td className="mono subtle">{d.role_tag}</td>
                  <td className="mono tabular">{d.event_count}</td>
                  <td className="mono tabular" style={{ color: d.finding_count > 0 ? "var(--risk-amber)" : undefined }}>{d.finding_count}</td>
                  <td className="subtle">{d.source_alias}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
