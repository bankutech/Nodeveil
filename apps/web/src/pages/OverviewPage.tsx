import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { humanize } from "../lib/format";

export function OverviewPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const navigate = useNavigate();
  const statusQ = useQuery({
    queryKey: ["status"],
    queryFn: () => apiFetch<{ counts: Record<string, number>; platform: string; outboundNetwork: boolean }>("/status"),
  });
  const sessionsQ = useQuery({
    queryKey: ["sessions"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; name: string; mode: string; state: string; total_events: number }> }>("/sessions"),
  });
  const findingsQ = useQuery({
    queryKey: ["findings"],
    queryFn: () => apiFetch<{ items: Array<{ id: string; subject_alias: string | null; hypothesis: string; score: number | null; recommended_priority: string; cached_review_state: string; lane: string }> }>("/findings"),
  });

  const handleSeed = async (fixtureId: "campus_routine" | "campus_deviation" | "campus_sparse") => {
    const res = await apiFetch<{ id: string }>("/sessions", {
      method: "POST",
      body: JSON.stringify({ fixtureId }),
    });
    navigate(`/app/replay/${res.id}`);
  };

  const counts = statusQ.data?.counts;
  const findings = findingsQ.data?.items || [];
  const unreviewed = findings.filter((f) => f.cached_review_state === "unreviewed").length;

  return (
    <AppShell
      title="Overview"
      theme={theme}
      onToggleTheme={onToggleTheme}
      rightSlot={
        <Link to="/app/imports/new" className="btn btn-sm btn-primary">
          Import metadata
        </Link>
      }
    >
      <div className="kpi-row" style={{ marginBottom: "20px" }}>
        <div className="kpi-cell">
          <div className="kpi-label">Replay sessions</div>
          <div className="kpi-value">{counts?.sessions ?? "—"}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Normalized records</div>
          <div className="kpi-value">{counts?.records ?? "—"}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Unreviewed findings</div>
          <div className="kpi-value" style={{ color: unreviewed > 0 ? "var(--risk-amber)" : "var(--text-primary)" }}>
            {unreviewed}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Analyst cases</div>
          <div className="kpi-value">{counts?.cases ?? "—"}</div>
        </div>
      </div>

      <div className="split-2">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Replay sessions</h2>
            <button type="button" className="btn btn-sm" onClick={() => handleSeed("campus_deviation")}>
              + Load deviation fixture
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table" style={{ minWidth: "380px" }}>
              <thead>
                <tr><th>Session</th><th>Mode</th><th>Events</th><th>State</th></tr>
              </thead>
              <tbody>
                {(sessionsQ.data?.items || []).map((s) => (
                  <tr key={s.id}>
                    <td><Link to={`/app/replay/${s.id}`}>{s.name}</Link></td>
                    <td className="mono">{s.mode}</td>
                    <td className="mono tabular">{s.total_events}</td>
                    <td><StatusBadge tone="teal" label={humanize(s.state)} /></td>
                  </tr>
                ))}
                {(sessionsQ.data?.items || []).length === 0 && (
                  <tr><td colSpan={4} className="muted">No sessions yet. Load a synthetic fixture or import authorized metadata.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Priority review queue</h2>
            <Link to="/app/findings" className="subtle">View all →</Link>
          </div>
          <div className="table-wrap">
            <table className="data-table" style={{ minWidth: "380px" }}>
              <thead>
                <tr><th>Subject</th><th>Hypothesis</th><th>Score</th><th>Status</th></tr>
              </thead>
              <tbody>
                {findings.slice(0, 6).map((f) => (
                  <tr key={f.id}>
                    <td className="mono"><Link to={`/app/findings/${f.id}`}>{f.subject_alias || "unknown"}</Link></td>
                    <td>{humanize(f.hypothesis)}</td>
                    <td className="mono tabular">{f.score == null ? "unknown" : f.score.toFixed(3)}</td>
                    <td>
                      <StatusBadge
                        tone={f.recommended_priority === "high_review" ? "amber" : f.score == null ? "slate" : "blue"}
                        symbol={f.score == null ? "unknown" : "warn"}
                        label={humanize(f.cached_review_state)}
                      />
                    </td>
                  </tr>
                ))}
                {findings.length === 0 && (
                  <tr><td colSpan={4} className="muted">No findings recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
