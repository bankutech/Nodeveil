import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { StatusBadge } from "../components/StatusBadge";
import { apiFetch, ApiError } from "../lib/api";
import { formatUtcShort, humanize } from "../lib/format";
import type { EvidenceItem, ExplanationResult } from "../lib/types";

export function FindingDetailPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const { findingId } = useParams<{ findingId: string }>();
  const qc = useQueryClient();
  const [action, setAction] = useState("acknowledge");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["finding", findingId],
    queryFn: () =>
      apiFetch<{
        id: string;
        subject_alias: string | null;
        lane: string;
        hypothesis: string;
        score_type: string;
        score: number | null;
        recommended_priority: string;
        cached_review_state: string;
        detector_id: string;
        version: number;
        evidence: EvidenceItem[];
        limitations: string[];
        reviews: Array<{ id: string; action: string; reason: string; username: string; created_at: string }>;
        explanations: Array<{ id: string; mode: string; reason_code: string; elapsed_ms: number; explanation: ExplanationResult }>;
      }>(`/findings/${findingId}`),
    enabled: Boolean(findingId),
  });

  const handleExplain = async () => {
    setErrMsg(null);
    try {
      await apiFetch(`/findings/${findingId}/explain`, { method: "POST" });
      setMsg("Evidence explanation generated via deterministic template fallback.");
      qc.invalidateQueries({ queryKey: ["finding", findingId] });
    } catch (e) {
      setErrMsg(e instanceof ApiError ? e.message : "Failed to explain finding.");
    }
  };

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.data) return;
    setErrMsg(null);
    setMsg(null);
    try {
      await apiFetch(`/findings/${findingId}/review`, {
        method: "POST",
        body: JSON.stringify({ action, reason, expectedVersion: q.data.version }),
      });
      setReason("");
      setMsg("Review recorded and appended to audit history.");
      qc.invalidateQueries({ queryKey: ["finding", findingId] });
      qc.invalidateQueries({ queryKey: ["findings"] });
    } catch (e) {
      setErrMsg(e instanceof ApiError ? e.message : "Review failed.");
    }
  };

  const f = q.data;
  const latestExp = f?.explanations[0]?.explanation;

  return (
    <AppShell title={f ? `Finding · ${f.subject_alias || "Unknown device"}` : "Finding detail"} theme={theme} onToggleTheme={onToggleTheme}>
      {msg && <div className="notice" style={{ marginBottom: "16px" }}>{msg}</div>}
      {errMsg && <div className="notice notice-coral" style={{ marginBottom: "16px" }} role="alert">{errMsg}</div>}

      {f && (
        <div className="workbench-grid">
          <div style={{ display: "grid", gap: "16px", minWidth: 0 }}>
            <div className="panel">
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "12px" }}>
                <div>
                  <h2 style={{ margin: "0 0 6px", fontSize: "20px" }}>{humanize(f.hypothesis)}</h2>
                  <div className="mono subtle">Lane: {f.lane} · Detector: {f.detector_id}</div>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <StatusBadge
                    tone={f.score == null ? "slate" : f.recommended_priority === "high_review" ? "amber" : "blue"}
                    symbol={f.score == null ? "unknown" : "warn"}
                    label={f.score == null ? "Insufficient evidence" : `${f.score_type}: ${f.score.toFixed(4)}`}
                  />
                  <StatusBadge tone="teal" label={humanize(f.cached_review_state)} />
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Feature</th><th>Observed value</th><th>Reference median</th><th>Robust z</th><th>Evidence ID</th></tr>
                  </thead>
                  <tbody>
                    {f.evidence.map((ev) => (
                      <tr key={ev.id}>
                        <td className="mono">{ev.feature}</td>
                        <td className="mono tabular">{ev.value == null ? "unknown" : `${ev.value} ${ev.unit}`}</td>
                        <td className="mono tabular">{ev.referenceMedian == null ? "—" : `${ev.referenceMedian} ${ev.unit}`}</td>
                        <td className="mono tabular">{ev.robustZ == null ? "—" : ev.robustZ.toFixed(2)}</td>
                        <td className="mono subtle">{ev.id}</td>
                      </tr>
                    ))}
                    {f.evidence.length === 0 && (
                      <tr><td colSpan={5} className="muted">No complete numeric evidence items available. Missing fields remain explicitly unknown.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2 className="panel-title">Evidence-bound explanation</h2>
                <button type="button" className="btn btn-sm" onClick={handleExplain}>
                  Generate explanation
                </button>
              </div>
              {latestExp ? (
                <div style={{ display: "grid", gap: "10px", fontSize: "14px" }}>
                  <div className="mono subtle">Mode: {latestExp.mode} · Reason: {latestExp.reason_code} · Abstain: {String(latestExp.abstain)}</div>
                  <p style={{ margin: 0 }}>{latestExp.summary}</p>
                  {latestExp.observations.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: "18px", color: "var(--text-secondary)" }}>
                      {latestExp.observations.map((o, i) => (
                        <li key={i}>
                          {o.claim} <span className="mono subtle">[{o.evidence_ids.join(", ")}]</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="subtle">Recommended action: <span className="mono">{latestExp.recommended_action_enum}</span></div>
                </div>
              ) : (
                <p className="muted" style={{ margin: 0, fontSize: "13.5px" }}>
                  No explanation generated yet. Explanations cite structured evidence IDs and fall back safely to the deterministic template.
                </p>
              )}
            </div>
          </div>

          <aside className="panel" style={{ display: "grid", gap: "16px" }}>
            <form onSubmit={handleReview} style={{ display: "grid", gap: "12px" }}>
              <h2 className="panel-title">Analyst disposition</h2>
              <div className="field">
                <label htmlFor="rev-action">Action</label>
                <select id="rev-action" className="select" value={action} onChange={(e) => setAction(e.target.value)}>
                  <option value="acknowledge">Acknowledge</option>
                  <option value="investigate">Investigate</option>
                  <option value="dismiss">Dismiss</option>
                  <option value="close">Close</option>
                  <option value="reopen">Reopen</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="rev-reason">Reason (required, audited)</label>
                <textarea id="rev-reason" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} minLength={4} required placeholder="Document why this finding is acknowledged or dismissed." />
              </div>
              <button type="submit" className="btn btn-primary">Record review (v{f.version})</button>
            </form>

            <div style={{ borderTop: "1px solid var(--divider-subtle)", paddingTop: "12px" }}>
              <div className="mono subtle" style={{ marginBottom: "8px" }}>AUDIT HISTORY</div>
              <div style={{ display: "grid", gap: "8px", fontSize: "13px" }}>
                {f.reviews.map((r) => (
                  <div key={r.id} style={{ paddingBottom: "8px", borderBottom: "1px solid var(--divider-subtle)" }}>
                    <div><strong>{humanize(r.action)}</strong> by {r.username}</div>
                    <div className="muted">{r.reason}</div>
                    <div className="mono subtle">{formatUtcShort(r.created_at)}</div>
                  </div>
                ))}
                {f.reviews.length === 0 && <div className="subtle">No analyst reviews yet.</div>}
              </div>
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
