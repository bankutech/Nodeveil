import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { humanize } from "../lib/format";

export function ModelsPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const q = useQuery({
    queryKey: ["models"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          lane: string;
          name: string;
          semantic_version: string;
          checksum: string;
          license_note: string;
          status: string;
          metricsSummary: Record<string, string>;
        }>;
      }>("/models"),
  });

  return (
    <AppShell title="Model registry" theme={theme} onToggleTheme={onToggleTheme}>
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Registered detectors & narrators</h2>
          <span className="subtle">Untrained or unavailable artifacts remain explicitly labeled</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Artifact</th><th>Lane</th><th>Version</th><th>License</th><th>Status</th></tr>
            </thead>
            <tbody>
              {(q.data?.items || []).map((m) => (
                <tr key={m.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{m.name}</div>
                    <div className="subtle">{m.metricsSummary?.note || m.metricsSummary?.reason || ""}</div>
                  </td>
                  <td className="mono">{m.lane}</td>
                  <td className="mono">{m.semantic_version}</td>
                  <td className="subtle">{m.license_note}</td>
                  <td>
                    <StatusBadge
                      tone={m.status === "active" ? "teal" : m.status === "unavailable" ? "slate" : "blue"}
                      symbol={m.status === "active" ? "check" : m.status === "unavailable" ? "unknown" : "dot"}
                      label={humanize(m.status)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
