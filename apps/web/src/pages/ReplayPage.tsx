import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { EvidenceSpine } from "../components/EvidenceSpine";
import { StatusBadge } from "../components/StatusBadge";
import { TopologyMap } from "../components/TopologyMap";
import { apiFetch } from "../lib/api";
import { computeTimelineBuckets } from "../lib/demoData";
import { formatBytes, formatClock, humanize } from "../lib/format";
import type { TopologyEdge, TopologyNode } from "../lib/types";

export function ReplayPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const { sessionId } = useParams<{ sessionId: string }>();
  const qc = useQueryClient();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const sessQ = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () =>
      apiFetch<{
        id: string;
        name: string;
        mode: string;
        state: string;
        cursor_index: number;
        total_events: number;
        speed: number;
        has_timestamps: number;
        version: number;
        findings: Array<{ id: string; subject_alias: string | null; hypothesis: string; score: number | null; recommended_priority: string; cached_review_state: string }>;
      }>(`/sessions/${sessionId}`),
    enabled: Boolean(sessionId),
  });

  const eventsQ = useQuery({
    queryKey: ["session-events", sessionId],
    queryFn: () =>
      apiFetch<{
        items: Array<{
          id: string;
          row_index: number;
          event_time_utc: string | null;
          offset_seconds: number | null;
          origin_alias: string;
          responder_alias: string;
          protocol: string;
          orig_bytes: number | null;
          resp_bytes: number | null;
          synthetic_label: string | null;
        }>;
      }>(`/sessions/${sessionId}/events?startIndex=0&limit=400`),
    enabled: Boolean(sessionId),
  });

  const topoQ = useQuery({
    queryKey: ["session-topology", sessionId, sessQ.data?.cursor_index],
    queryFn: () => apiFetch<{ devices: TopologyNode[]; edges: TopologyEdge[] }>(`/sessions/${sessionId}/topology?upToIndex=${sessQ.data?.total_events ?? 300}`),
    enabled: Boolean(sessQ.data),
  });

  const mappedEvents = useMemo(
    () =>
      (eventsQ.data?.items || []).map((e) => ({
        recordId: e.id,
        rowIndex: e.row_index,
        eventTimeUtc: e.event_time_utc,
        offsetSeconds: e.offset_seconds ?? e.row_index * 60,
        originAlias: e.origin_alias,
        responderAlias: e.responder_alias,
        protocol: e.protocol,
        serviceCategory: null,
        durationSeconds: null,
        origBytes: e.orig_bytes,
        respBytes: e.resp_bytes,
        origPackets: null,
        respPackets: null,
        connectionState: null,
        syntheticLabel: e.synthetic_label,
      })),
    [eventsQ.data?.items],
  );

  const buckets = useMemo(() => (mappedEvents.length ? computeTimelineBuckets(mappedEvents, 36) : []), [mappedEvents]);
  const [bucketIdx, setBucketIdx] = useState(18);

  const control = async (action: "play" | "pause" | "step" | "reset" | "seek", cursorIndex?: number) => {
    if (!sessQ.data) return;
    await apiFetch(`/sessions/${sessionId}/control`, {
      method: "POST",
      body: JSON.stringify({ action, cursorIndex, expectedVersion: sessQ.data.version }),
    });
    qc.invalidateQueries({ queryKey: ["session", sessionId] });
  };

  const flagged = useMemo(
    () => new Set((sessQ.data?.findings || []).map((f) => f.subject_alias).filter((x): x is string => Boolean(x))),
    [sessQ.data?.findings],
  );

  return (
    <AppShell
      title={sessQ.data ? `Replay / ${sessQ.data.name}` : "Replay session"}
      theme={theme}
      onToggleTheme={onToggleTheme}
      rightSlot={
        <div style={{ display: "flex", gap: "6px" }}>
          <button type="button" className="btn btn-sm" onClick={() => control("reset")}>Reset</button>
          <button type="button" className="btn btn-sm" onClick={() => control("step")}>Step ▶</button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => control(sessQ.data?.state === "playing" ? "pause" : "play")}>
            {sessQ.data?.state === "playing" ? "Pause" : "Play"}
          </button>
        </div>
      }
    >
      <div className="workbench-grid">
        <div style={{ display: "grid", gap: "16px", minWidth: 0 }}>
          {buckets.length > 0 && (
            <EvidenceSpine
              buckets={buckets}
              activeBucketIndex={Math.min(bucketIdx, buckets.length - 1)}
              onSelectBucket={(i) => {
                setBucketIdx(i);
                const off = buckets[i]?.offsetSeconds ?? 0;
                const idx = mappedEvents.findIndex((e) => e.offsetSeconds >= off);
                if (idx >= 0) control("seek", idx);
              }}
              hasTimestamps={Boolean(sessQ.data?.has_timestamps)}
            />
          )}

          <TopologyMap
            nodes={topoQ.data?.devices || []}
            edges={topoQ.data?.edges || []}
            selectedNodeId={selectedNodeId}
            flaggedNodeIds={flagged}
            onSelectNode={setSelectedNodeId}
          />

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Normalized event slice</h2>
              <span className="mono subtle tabular">Cursor {sessQ.data?.cursor_index ?? 0} / {sessQ.data?.total_events ?? 0}</span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Time / Index</th><th>Origin</th><th>Responder</th><th>Proto</th><th>Bytes</th></tr>
                </thead>
                <tbody>
                  {mappedEvents.slice(0, 20).map((ev) => (
                    <tr key={ev.recordId}>
                      <td className="mono tabular">{sessQ.data?.has_timestamps ? formatClock(ev.offsetSeconds) : `#${ev.rowIndex}`}</td>
                      <td className="mono">{ev.originAlias}</td>
                      <td className="mono">{ev.responderAlias}</td>
                      <td className="mono">{ev.protocol}</td>
                      <td className="mono tabular">{formatBytes(ev.origBytes)} / {formatBytes(ev.respBytes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="panel" aria-label="Linked session findings">
          <div className="mono subtle" style={{ marginBottom: "8px" }}>SESSION FINDINGS</div>
          <div style={{ display: "grid", gap: "10px" }}>
            {(sessQ.data?.findings || []).map((f) => (
              <Link
                key={f.id}
                to={`/app/findings/${f.id}`}
                style={{
                  display: "block",
                  padding: "10px 12px",
                  borderRadius: "6px",
                  border: "1px solid var(--divider-subtle)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  textDecoration: "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <strong className="mono">{f.subject_alias || "unknown"}</strong>
                  <StatusBadge
                    tone={f.recommended_priority === "high_review" ? "amber" : f.score == null ? "slate" : "blue"}
                    symbol={f.score == null ? "unknown" : "warn"}
                    label={f.score == null ? "Abstain" : f.score.toFixed(2)}
                  />
                </div>
                <div className="subtle" style={{ marginTop: "4px" }}>{humanize(f.hypothesis)}</div>
              </Link>
            ))}
            {(sessQ.data?.findings || []).length === 0 && (
              <p className="muted" style={{ margin: 0, fontSize: "13.5px" }}>No flagged findings in this session.</p>
            )}
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
