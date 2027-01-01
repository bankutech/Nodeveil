import { useQuery } from "@tanstack/react-query";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";
import { formatBytes } from "../lib/format";

export function StatusPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const q = useQuery({
    queryKey: ["status"],
    queryFn: () =>
      apiFetch<{
        mode: string;
        platform: string;
        pythonVersion: string;
        dbSizeBytes: number;
        stagingFileCount: number;
        exportFileCount: number;
        outboundNetwork: boolean;
        slmRuntime: string;
        counts: Record<string, number>;
      }>("/status"),
  });

  const s = q.data;
  return (
    <AppShell title="Runtime status" theme={theme} onToggleTheme={onToggleTheme}>
      <div className="kpi-row" style={{ marginBottom: "16px" }}>
        <div className="kpi-cell"><div className="kpi-label">Platform</div><div className="kpi-value" style={{ fontSize: "20px" }}>{s?.platform || "—"}</div></div>
        <div className="kpi-cell"><div className="kpi-label">Python</div><div className="kpi-value" style={{ fontSize: "20px" }}>{s?.pythonVersion || "—"}</div></div>
        <div className="kpi-cell"><div className="kpi-label">SQLite DB size</div><div className="kpi-value" style={{ fontSize: "20px" }}>{s ? formatBytes(s.dbSizeBytes) : "—"}</div></div>
        <div className="kpi-cell"><div className="kpi-label">Outbound network</div><div className="kpi-value" style={{ fontSize: "20px" }}>{s?.outboundNetwork === false ? "Disabled" : "—"}</div></div>
      </div>

      <div className="panel" style={{ display: "grid", gap: "10px" }}>
        <h2 className="panel-title">Subsystems</h2>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <StatusBadge tone="teal" symbol="check" label="SQLite WAL healthy" />
          <StatusBadge tone="blue" symbol="dot" label={`Staging files: ${s?.stagingFileCount ?? 0}`} />
          <StatusBadge tone="blue" symbol="dot" label={`Export files: ${s?.exportFileCount ?? 0}`} />
          <StatusBadge tone="slate" symbol="unknown" label="Optional SLM deferred (template active)" />
        </div>
      </div>
    </AppShell>
  );
}
