import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch, ApiError } from "../lib/api";
import { formatUtcShort, humanize } from "../lib/format";

export function CasesPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["cases"],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; title: string; state: string; finding_count: number; assigned_username: string | null; opened_at: string }> }>("/cases"),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await apiFetch("/cases", { method: "POST", body: JSON.stringify({ title, summary, findingIds: [] }) });
      setTitle("");
      setSummary("");
      qc.invalidateQueries({ queryKey: ["cases"] });
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : "Failed to create case.");
    }
  };

  return (
    <AppShell title="Analyst cases" theme={theme} onToggleTheme={onToggleTheme}>
      <div className="workbench-grid">
        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: "12px" }}>Case list</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Title</th><th>State</th><th>Findings</th><th>Opened</th></tr>
              </thead>
              <tbody>
                {(q.data?.items || []).map((c) => (
                  <tr key={c.id}>
                    <td><Link to={`/app/cases/${c.id}`}>{c.title}</Link></td>
                    <td><StatusBadge tone={c.state === "closed" ? "slate" : "teal"} label={humanize(c.state)} /></td>
                    <td className="mono tabular">{c.finding_count}</td>
                    <td className="mono subtle">{formatUtcShort(c.opened_at)}</td>
                  </tr>
                ))}
                {(q.data?.items || []).length === 0 && (
                  <tr><td colSpan={4} className="muted">No cases opened yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleCreate} className="panel" style={{ display: "grid", gap: "12px" }}>
          <h2 className="panel-title">Open new case</h2>
          {err && <div className="notice notice-coral" role="alert">{err}</div>}
          <div className="field">
            <label htmlFor="case-title">Title</label>
            <input id="case-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} required />
          </div>
          <div className="field">
            <label htmlFor="case-summary">Summary</label>
            <textarea id="case-summary" className="textarea" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Create case</button>
        </form>
      </div>
    </AppShell>
  );
}
