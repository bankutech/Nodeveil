import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { formatBytes, formatUtcShort, humanize } from "../lib/format";

export function ImportsPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const q = useQuery({
    queryKey: ["imports"],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          filename_safe: string;
          alias: string;
          profile: string;
          bytes_size: number;
          accepted_rows: number;
          rejected_rows: number;
          state: string;
          created_at: string;
        }>;
      }>("/imports"),
  });

  return (
    <AppShell
      title="Imports"
      theme={theme}
      onToggleTheme={onToggleTheme}
      rightSlot={
        <Link to="/app/imports/new" className="btn btn-sm btn-primary">
          + New import
        </Link>
      }
    >
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Import history</h2>
          <span className="subtle">Authorized metadata only · archives rejected</span>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>File</th><th>Profile</th><th>Size</th><th>Accepted / Rejected</th><th>State</th><th>Created</th></tr>
            </thead>
            <tbody>
              {(q.data?.items || []).map((imp) => (
                <tr key={imp.id}>
                  <td className="mono">{imp.filename_safe}</td>
                  <td className="mono">{imp.profile}</td>
                  <td className="mono tabular">{formatBytes(imp.bytes_size)}</td>
                  <td className="mono tabular">{imp.accepted_rows} / {imp.rejected_rows}</td>
                  <td>
                    <StatusBadge
                      tone={imp.state === "committed" ? "teal" : imp.state === "failed" ? "coral" : "blue"}
                      label={humanize(imp.state)}
                    />
                  </td>
                  <td className="mono subtle">{formatUtcShort(imp.created_at)}</td>
                </tr>
              ))}
              {(q.data?.items || []).length === 0 && (
                <tr><td colSpan={6} className="muted">No files imported yet. Use the wizard to validate a normalized CSV or JSONL log.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
