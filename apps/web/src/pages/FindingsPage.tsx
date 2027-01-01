import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { humanize } from "../lib/format";

export function FindingsPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const [statusFilter, setStatusFilter] = useState("");
  const q = useQuery({
    queryKey: ["findings", statusFilter],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          subject_alias: string | null;
          lane: string;
          hypothesis: string;
          score_type: string;
          score: number | null;
          recommended_priority: string;
          cached_review_state: string;
        }>;
      }>(`/findings${statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ""}`),
  });

  return (
    <AppShell
      title="Findings queue"
      theme={theme}
      onToggleTheme={onToggleTheme}
      rightSlot={
        <select
          aria-label="Filter by review state"
          className="select"
          style={{ width: "auto", minHeight: "34px", padding: "4px 10px" }}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All states</option>
          <option value="unreviewed">Unreviewed</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="investigating">Investigating</option>
          <option value="dismissed">Dismissed</option>
          <option value="closed">Closed</option>
        </select>
      }
    >
      <div className="panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Subject</th><th>Lane</th><th>Hypothesis</th><th>Score</th><th>Priority</th><th>Review state</th></tr>
            </thead>
            <tbody>
              {(q.data?.items || []).map((f) => (
                <tr key={f.id}>
                  <td className="mono"><Link to={`/app/findings/${f.id}`}>{f.subject_alias || "unknown"}</Link></td>
                  <td className="mono">{f.lane}</td>
                  <td>{humanize(f.hypothesis)}</td>
                  <td className="mono tabular">{f.score == null ? "unknown" : f.score.toFixed(4)}</td>
                  <td>
                    <StatusBadge
                      tone={f.recommended_priority === "high_review" ? "amber" : f.recommended_priority === "unknown" ? "slate" : "blue"}
                      symbol={f.score == null ? "unknown" : "warn"}
                      label={humanize(f.recommended_priority)}
                    />
                  </td>
                  <td><StatusBadge tone={f.cached_review_state === "unreviewed" ? "blue" : "teal"} label={humanize(f.cached_review_state)} /></td>
                </tr>
              ))}
              {(q.data?.items || []).length === 0 && (
                <tr><td colSpan={6} className="muted">No matching findings.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
