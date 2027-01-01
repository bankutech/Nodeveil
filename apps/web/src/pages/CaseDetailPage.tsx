import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { humanize } from "../lib/format";

export function CaseDetailPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const { caseId } = useParams<{ caseId: string }>();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["case", caseId],
    queryFn: () =>
      apiFetch<{
        id: string;
        title: string;
        summary: string;
        state: string;
        version: number;
        findings: Array<{ id: string; subject_alias: string | null; hypothesis: string; score: number | null }>;
      }>(`/cases/${caseId}`),
    enabled: Boolean(caseId),
  });

  const updateState = async (state: "open" | "investigating" | "resolved" | "closed") => {
    if (!q.data) return;
    await apiFetch(`/cases/${caseId}`, {
      method: "PATCH",
      body: JSON.stringify({ state, expectedVersion: q.data.version }),
    });
    qc.invalidateQueries({ queryKey: ["case", caseId] });
  };

  return (
    <AppShell
      title={q.data ? q.data.title : "Case detail"}
      theme={theme}
      onToggleTheme={onToggleTheme}
      rightSlot={<Link to="/app/reports" className="btn btn-sm btn-primary">Export report</Link>}
    >
      {q.data && (
        <div className="split-2">
          <div className="panel" style={{ display: "grid", gap: "12px" }}>
            <div className="panel-header">
              <h2 className="panel-title">Case summary</h2>
              <StatusBadge tone="teal" label={humanize(q.data.state)} />
            </div>
            <p className="muted" style={{ margin: 0 }}>{q.data.summary || "No summary recorded."}</p>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {(["open", "investigating", "resolved", "closed"] as const).map((st) => (
                <button key={st} type="button" className={`btn btn-sm ${q.data.state === st ? "btn-primary" : ""}`} onClick={() => updateState(st)}>
                  {humanize(st)}
                </button>
              ))}
            </div>
          </div>

          <div className="panel">
            <h2 className="panel-title" style={{ marginBottom: "12px" }}>Linked findings</h2>
            {q.data.findings.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>No findings linked yet.</p>
            ) : (
              <div style={{ display: "grid", gap: "8px" }}>
                {q.data.findings.map((f) => (
                  <Link key={f.id} to={`/app/findings/${f.id}`} className="panel" style={{ background: "var(--bg-base)", color: "var(--text-primary)", textDecoration: "none" }}>
                    <span className="mono">{f.subject_alias || "unknown"}</span> — {humanize(f.hypothesis)}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
