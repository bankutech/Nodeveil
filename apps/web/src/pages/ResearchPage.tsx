import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";

export function ResearchPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const q = useQuery({
    queryKey: ["research-runs"],
    queryFn: () =>
      apiFetch<{
        available: boolean;
        generatedAtUtc?: string;
        items: Array<{
          runId: string;
          lane: string;
          datasetKind: string;
          realDatasetStatus?: string;
          passedCases?: number;
          totalCases?: number;
        }>;
        message?: string;
      }>("/research/runs"),
  });

  return (
    <AppShell title="Research & evaluation" theme={theme} onToggleTheme={onToggleTheme}>
      {!q.data?.available && (
        <div className="notice notice-amber" style={{ marginBottom: "16px" }}>
          {q.data?.message || "No evaluation artifacts generated yet. Run `python -m ml.evaluate`."}
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Measured experiment runs</h2>
          <span className="mono subtle">{q.data?.generatedAtUtc || "Not evaluated"}</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Run ID</th><th>Lane</th><th>Dataset scope</th><th>Status</th></tr>
            </thead>
            <tbody>
              {(q.data?.items || []).map((r) => (
                <tr key={r.runId}>
                  <td className="mono"><Link to={`/app/research/${r.runId}`}>{r.runId}</Link></td>
                  <td className="mono">{r.lane}</td>
                  <td className="muted">{r.datasetKind.replace(/_/g, " ")}</td>
                  <td>
                    {r.realDatasetStatus === "not_evaluated" ? (
                      <StatusBadge tone="slate" symbol="unknown" label="Real CICIoT2023 not evaluated" />
                    ) : r.passedCases != null ? (
                      <StatusBadge tone="teal" symbol="check" label={`${r.passedCases}/${r.totalCases} passed`} />
                    ) : (
                      <StatusBadge tone="blue" symbol="dot" label="Wiring / synthetic evaluated" />
                    )}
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
