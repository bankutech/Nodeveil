import { useState } from "react";

interface PRPoint {
  recall: number;
  precision: number;
}

interface RelPoint {
  binCenter: number;
  confidence: number;
  accuracy: number;
  count: number;
}

interface ConfusionMatrix {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
}

export function PrCurvePlot({ title, points }: { title: string; points: PRPoint[] }) {
  const [showTable, setShowTable] = useState(false);
  const W = 320;
  const H = 200;
  const p = 32;
  const pw = W - p * 2;
  const ph = H - p * 2;
  const path = points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${(p + pt.recall * pw).toFixed(1)} ${(p + (1 - pt.precision) * ph).toFixed(1)}`)
    .join(" ");

  return (
    <div className="panel">
      <div className="panel-header">
        <h3 className="panel-title">{title}</h3>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShowTable((v) => !v)}>
          {showTable ? "Chart view" : "Table view"}
        </button>
      </div>
      {showTable ? (
        <div className="table-wrap">
          <table className="data-table" style={{ minWidth: "240px" }}>
            <thead>
              <tr><th>Recall</th><th>Precision</th></tr>
            </thead>
            <tbody>
              {points.slice(0, 12).map((pt, i) => (
                <tr key={i} className="tabular mono">
                  <td>{pt.recall.toFixed(3)}</td>
                  <td>{pt.precision.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} role="img" aria-label={title}>
          <rect x={p} y={p} width={pw} height={ph} fill="var(--bg-base)" stroke="var(--divider-subtle)" />
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
          <text x={W / 2} y={H - 8} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="var(--font-mono)">
            Recall
          </text>
          <text x={12} y={H / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="var(--font-mono)" transform={`rotate(-90 12 ${H / 2})`}>
            Precision
          </text>
        </svg>
      )}
    </div>
  );
}

export function ReliabilityPlot({ title, points }: { title: string; points: RelPoint[] }) {
  const W = 320;
  const H = 200;
  const p = 32;
  const pw = W - p * 2;
  const ph = H - p * 2;
  return (
    <div className="panel">
      <div className="panel-header">
        <h3 className="panel-title">{title}</h3>
        <span className="subtle">Ideal diagonal dashed</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }} role="img" aria-label={title}>
        <rect x={p} y={p} width={pw} height={ph} fill="var(--bg-base)" stroke="var(--divider-subtle)" />
        <line x1={p} y1={p + ph} x2={p + pw} y2={p} stroke="var(--divider)" strokeDasharray="4 4" />
        {points.map((pt, i) => (
          <circle
            key={i}
            cx={p + pt.confidence * pw}
            cy={p + (1 - pt.accuracy) * ph}
            r={Math.min(8, 3 + pt.count / 12)}
            fill="var(--calm)"
            stroke="var(--bg-base)"
            strokeWidth="1.5"
          />
        ))}
        <text x={W / 2} y={H - 8} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="var(--font-mono)">
          Predicted probability
        </text>
        <text x={12} y={H / 2} textAnchor="middle" fill="var(--text-muted)" fontSize="11" fontFamily="var(--font-mono)" transform={`rotate(-90 12 ${H / 2})`}>
          Observed rate
        </text>
      </svg>
    </div>
  );
}

export function ConfusionHeatmap({ title, cm }: { title: string; cm: ConfusionMatrix }) {
  const maxVal = Math.max(1, cm.tn, cm.fp, cm.fn, cm.tp);
  const bg = (v: number, isGood: boolean) => {
    const a = 0.14 + (v / maxVal) * 0.4;
    return isGood ? `rgba(101, 209, 195, ${a.toFixed(2)})` : `rgba(243, 195, 107, ${a.toFixed(2)})`;
  };
  return (
    <div className="panel">
      <div className="panel-header">
        <h3 className="panel-title">{title}</h3>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "90px 1fr 1fr", gap: "6px", fontSize: "13px" }}>
        <div />
        <div className="subtle mono" style={{ textAlign: "center" }}>Pred 0</div>
        <div className="subtle mono" style={{ textAlign: "center" }}>Pred 1</div>

        <div className="subtle mono" style={{ alignSelf: "center" }}>Actual 0</div>
        <div className="tabular mono" style={{ padding: "16px", textAlign: "center", borderRadius: "4px", background: bg(cm.tn, true) }}>
          TN {cm.tn}
        </div>
        <div className="tabular mono" style={{ padding: "16px", textAlign: "center", borderRadius: "4px", background: bg(cm.fp, false) }}>
          FP {cm.fp}
        </div>

        <div className="subtle mono" style={{ alignSelf: "center" }}>Actual 1</div>
        <div className="tabular mono" style={{ padding: "16px", textAlign: "center", borderRadius: "4px", background: bg(cm.fn, false) }}>
          FN {cm.fn}
        </div>
        <div className="tabular mono" style={{ padding: "16px", textAlign: "center", borderRadius: "4px", background: bg(cm.tp, true) }}>
          TP {cm.tp}
        </div>
      </div>
    </div>
  );
}
