import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { ConfusionHeatmap, PrCurvePlot, ReliabilityPlot } from "../components/MetricPlots";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch } from "../lib/api";

export function ResearchRunPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const { runId } = useParams<{ runId: string }>();
  const q = useQuery({
    queryKey: ["research-run", runId],
    queryFn: () => apiFetch<Record<string, unknown>>(`/research/runs/${runId}`),
    enabled: Boolean(runId),
  });

  const data = q.data as
    | {
        runId: string;
        lane: string;
        datasetKind?: string;
        limitations?: string[];
        syntheticRecall?: number;
        syntheticFpr?: number;
        sparseAbstentionRate?: number;
        msPer1000Windows?: number;
        confusionMatrix?: { tn: number; fp: number; fn: number; tp: number };
        candidates?: Array<{
          modelId: string;
          calibrated: boolean;
          precision: number;
          recall: number;
          f1: number;
          fpr: number;
          prAuc: number | null;
          brierScore: number;
          ece: number;
          confusionMatrix: { tn: number; fp: number; fn: number; tp: number };
          prCurve: Array<{ recall: number; precision: number }>;
          reliabilityCurve: Array<{ binCenter: number; confidence: number; accuracy: number; count: number }>;
        }>;
        cases?: Array<{ case: string; accepted: boolean; errors: string[] }>;
      }
    | undefined;

  return (
    <AppShell title={`Research run / ${runId || ""}`} theme={theme} onToggleTheme={onToggleTheme}>
      {data?.limitations && (
        <div className="notice notice-amber" style={{ marginBottom: "16px" }}>
          {data.limitations.join(" ")}
        </div>
      )}

      {data?.lane === "operational" && data.confusionMatrix && (
        <div style={{ display: "grid", gap: "16px" }}>
          <div className="kpi-row">
            <div className="kpi-cell"><div className="kpi-label">Synthetic recall</div><div className="kpi-value">{data.syntheticRecall}</div></div>
            <div className="kpi-cell"><div className="kpi-label">Synthetic FPR</div><div className="kpi-value">{data.syntheticFpr}</div></div>
            <div className="kpi-cell"><div className="kpi-label">Sparse abstention</div><div className="kpi-value">{data.sparseAbstentionRate}</div></div>
            <div className="kpi-cell"><div className="kpi-label">ms / 1k windows</div><div className="kpi-value">{data.msPer1000Windows}</div></div>
          </div>
          <ConfusionHeatmap title="Lane O synthetic confusion matrix" cm={data.confusionMatrix} />
        </div>
      )}

      {data?.lane === "benchmark" && data.candidates && (
        <div style={{ display: "grid", gap: "16px" }}>
          <div className="panel">
            <h2 className="panel-title" style={{ marginBottom: "12px" }}>Candidate comparison (group-disjoint wiring check)</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Model</th><th>Calibrated</th><th>Precision</th><th>Recall</th><th>F1</th><th>FPR</th><th>PR-AUC</th><th>Brier</th><th>ECE</th></tr>
                </thead>
                <tbody>
                  {data.candidates.map((c) => (
                    <tr key={c.modelId} className="mono tabular">
                      <td>{c.modelId}</td>
                      <td>{c.calibrated ? "sigmoid" : "none"}</td>
                      <td>{c.precision.toFixed(3)}</td>
                      <td>{c.recall.toFixed(3)}</td>
                      <td>{c.f1.toFixed(3)}</td>
                      <td>{c.fpr.toFixed(3)}</td>
                      <td>{c.prAuc == null ? "—" : c.prAuc.toFixed(3)}</td>
                      <td>{c.brierScore.toFixed(4)}</td>
                      <td>{c.ece.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {data.candidates[2] && (
            <div className="split-2">
              <PrCurvePlot title={`${data.candidates[2].modelId} · PR curve`} points={data.candidates[2].prCurve} />
              <ReliabilityPlot title={`${data.candidates[2].modelId} · Reliability`} points={data.candidates[2].reliabilityCurve} />
            </div>
          )}
        </div>
      )}

      {data?.cases && (
        <div className="panel">
          <h2 className="panel-title" style={{ marginBottom: "12px" }}>Explainer grounding & safety checks</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Case</th><th>Result</th><th>Rejected reasons</th></tr>
              </thead>
              <tbody>
                {data.cases.map((tc) => (
                  <tr key={tc.case}>
                    <td className="mono">{tc.case}</td>
                    <td><StatusBadge tone={tc.accepted ? "teal" : "coral"} symbol={tc.accepted ? "check" : "warn"} label={tc.accepted ? "PASS" : "FAIL"} /></td>
                    <td className="mono subtle">{tc.errors.join(", ") || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
