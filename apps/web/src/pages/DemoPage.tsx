import { useEffect, useMemo, useState } from "react";
import { AppShell } from "../components/AppShell";
import { EvidenceSpine } from "../components/EvidenceSpine";
import { StatusBadge } from "../components/StatusBadge";
import { TopologyMap } from "../components/TopologyMap";
import {
  computeTimelineBuckets,
  deriveSyntheticObservations,
  deriveTopologyAtCursor,
  FIXTURE_LIST,
  SYNTHETIC_FIXTURES,
} from "../lib/demoData";
import { formatBytes, formatClock } from "../lib/format";
import type { SyntheticFixture } from "../lib/types";

export function DemoPage({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const [fixtureId, setFixtureId] = useState<SyntheticFixture["fixtureId"]>("campus_deviation");
  const fixture = SYNTHETIC_FIXTURES[fixtureId];
  const buckets = useMemo(() => computeTimelineBuckets(fixture.events, 36), [fixture]);
  const observations = useMemo(() => deriveSyntheticObservations(fixture), [fixture]);

  const [cursorIndex, setCursorIndex] = useState(() =>
    fixtureId === "campus_deviation" ? Math.floor(fixture.events.length * 0.62) : Math.floor(fixture.events.length * 0.5),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    fixtureId === "campus_deviation" ? "dev-07" : fixture.devices[0]?.id || null,
  );
  const [acknowledgedIds, setAcknowledgedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setCursorIndex(
      fixtureId === "campus_deviation" ? Math.floor(fixture.events.length * 0.62) : Math.floor(fixture.events.length * 0.5),
    );
    setSelectedNodeId(fixtureId === "campus_deviation" ? "dev-07" : fixture.devices[0]?.id || null);
    setIsPlaying(false);
  }, [fixtureId, fixture.events.length, fixture.devices]);

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.max(80, Math.round(450 / speed));
    const timer = window.setInterval(() => {
      setCursorIndex((prev) => {
        const next = prev + 4;
        if (next >= fixture.events.length - 1) {
          setIsPlaying(false);
          return fixture.events.length - 1;
        }
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, fixture.events.length]);

  const { nodes, edges } = useMemo(() => deriveTopologyAtCursor(fixture, cursorIndex), [fixture, cursorIndex]);
  const currentEvent = fixture.events[Math.min(cursorIndex, fixture.events.length - 1)];
  const flaggedNodeIds = useMemo(
    () => new Set(observations.filter((o) => o.status === "requires_review").map((o) => o.deviceId)),
    [observations],
  );

  const activeBucketIdx = useMemo(() => {
    if (!currentEvent) return 0;
    const maxOff = Math.max(600, ...fixture.events.map((e) => e.offsetSeconds || 0));
    return Math.min(buckets.length - 1, Math.max(0, Math.floor(((currentEvent.offsetSeconds || 0) / maxOff) * buckets.length)));
  }, [currentEvent, fixture.events, buckets.length]);

  const handleSelectBucket = (bi: number) => {
    const targetOffset = buckets[bi]?.offsetSeconds ?? 0;
    const idx = fixture.events.findIndex((e) => (e.offsetSeconds || 0) >= targetOffset);
    setCursorIndex(idx >= 0 ? idx : fixture.events.length - 1);
    setIsPlaying(false);
  };

  const activeObs =
    observations.find((o) => o.deviceId === selectedNodeId) ||
    observations[0] ||
    null;

  const recentEvents = fixture.events
    .slice(Math.max(0, cursorIndex - 10), cursorIndex + 1)
    .reverse();

  return (
    <AppShell
      title={`Replay lab / ${fixture.title}`}
      scopeLabel="Public static replay · Synthetic fixtures only · Zero API calls"
      theme={theme}
      onToggleTheme={onToggleTheme}
      demoMode
      rightSlot={
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              if (cursorIndex >= fixture.events.length - 1) setCursorIndex(0);
              setIsPlaying((p) => !p);
            }}
          >
            {isPlaying ? "Pause ❚❚" : cursorIndex >= fixture.events.length - 1 ? "Replay ↻" : "Play ▶"}
          </button>
        </div>
      }
    >
      <div className="notice" style={{ marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          <strong>Synthetic fixture:</strong> {fixture.summary} Seed <span className="mono">{fixture.seed}</span>.
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <select
            aria-label="Choose synthetic scenario"
            className="select"
            style={{ width: "auto", maxWidth: "100%", height: "36px", minHeight: "36px", padding: "4px 10px", fontSize: "13px" }}
            value={fixtureId}
            onChange={(e) => setFixtureId(e.target.value as SyntheticFixture["fixtureId"])}
          >
            {FIXTURE_LIST.map((fx) => (
              <option key={fx.fixtureId} value={fx.fixtureId}>
                {fx.title}
              </option>
            ))}
          </select>
          <span className="mono subtle tabular" style={{ whiteSpace: "nowrap" }}>
            Event {cursorIndex + 1} / {fixture.events.length} ·{" "}
            {fixture.hasTimestamps ? `${formatClock(currentEvent?.offsetSeconds)} UTC` : `Index ${currentEvent?.rowIndex ?? 0}`}
          </span>
        </div>
      </div>

      {/* Replay controls strip */}
      <div
        className="panel"
        style={{
          marginBottom: "16px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "10px 14px",
        }}
      >
        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-sm" onClick={() => { setIsPlaying(false); setCursorIndex(0); }}>
            |◀ Start
          </button>
          <button type="button" className="btn btn-sm" onClick={() => { setIsPlaying(false); setCursorIndex((i) => Math.max(0, i - 1)); }}>
            ◀ Step
          </button>
          <button type="button" className="btn btn-sm" onClick={() => { setIsPlaying(false); setCursorIndex((i) => Math.min(fixture.events.length - 1, i + 1)); }}>
            Step ▶
          </button>
          <button type="button" className="btn btn-sm" onClick={() => { setIsPlaying(false); setCursorIndex(fixture.events.length - 1); }}>
            End ▶|
          </button>
        </div>

        <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
          <span className="subtle">Speed</span>
          {[0.5, 1, 2, 4, 10].map((sp) => (
            <button
              key={sp}
              type="button"
              className={`btn btn-sm ${speed === sp ? "btn-primary" : ""}`}
              onClick={() => setSpeed(sp)}
            >
              {sp}×
            </button>
          ))}
        </div>
      </div>

      <div className="workbench-grid">
        <div style={{ display: "grid", gap: "16px", minWidth: 0 }}>
          <EvidenceSpine
            buckets={buckets}
            activeBucketIndex={activeBucketIdx}
            onSelectBucket={handleSelectBucket}
            hasTimestamps={fixture.hasTimestamps}
          />

          <TopologyMap
            nodes={nodes}
            edges={edges}
            selectedNodeId={selectedNodeId}
            flaggedNodeIds={flaggedNodeIds}
            onSelectNode={setSelectedNodeId}
          />

          <div className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Recent observations</h2>
              <span className="subtle">Latest 11 records up to cursor</span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Time / Index</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Proto</th>
                    <th>Bytes (orig / resp)</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {recentEvents.map((ev) => {
                    const isFlag = ev.syntheticLabel && ev.syntheticLabel !== "routine" && ev.syntheticLabel !== "synthetic_sparse";
                    return (
                      <tr
                        key={ev.recordId}
                        className={isFlag ? "is-selected" : undefined}
                        onClick={() => setSelectedNodeId(ev.originAlias)}
                        style={{ cursor: "pointer" }}
                      >
                        <td className="mono tabular">
                          {fixture.hasTimestamps && ev.eventTimeUtc ? formatClock(ev.offsetSeconds) : `#${ev.rowIndex}`}
                        </td>
                        <td className="mono">{ev.originAlias}</td>
                        <td className="mono">{ev.responderAlias}</td>
                        <td className="mono">{ev.protocol}</td>
                        <td className="mono tabular">
                          {formatBytes(ev.origBytes)} / {formatBytes(ev.respBytes)}
                        </td>
                        <td>
                          {isFlag ? (
                            <StatusBadge tone="amber" symbol="warn" label="Deviation" />
                          ) : ev.origBytes == null || ev.eventTimeUtc == null ? (
                            <StatusBadge tone="slate" symbol="unknown" label="Incomplete" />
                          ) : (
                            <StatusBadge tone="teal" symbol="dot" label="Routine" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Evidence Packet Drawer */}
        <aside className="panel" aria-label="Evidence packet inspector" style={{ position: "sticky", top: "76px" }}>
          <div className="mono subtle" style={{ marginBottom: "6px" }}>EVIDENCE PACKET</div>
          {activeObs ? (
            <div style={{ display: "grid", gap: "14px" }}>
              <div>
                <h2 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: 600 }}>{activeObs.label}</h2>
                <StatusBadge
                  tone={
                    activeObs.status === "requires_review"
                      ? "amber"
                      : activeObs.status === "insufficient_evidence"
                        ? "slate"
                        : "blue"
                  }
                  symbol={activeObs.status === "insufficient_evidence" ? "unknown" : "warn"}
                  label={acknowledgedIds[activeObs.id] ? "Acknowledged (demo)" : activeObs.title}
                />
              </div>

              <div style={{ borderTop: "1px solid var(--divider-subtle)", paddingTop: "10px", fontSize: "13.5px" }}>
                <div className="subtle">Observed signal</div>
                <div>{activeObs.signal}</div>
              </div>

              <div style={{ fontSize: "13.5px" }}>
                <div className="subtle">Model output</div>
                <div>{activeObs.modelOutput}</div>
              </div>

              <div style={{ fontSize: "13.5px" }}>
                <div className="subtle">Benign alternative</div>
                <div>{activeObs.alternative}</div>
              </div>

              <div style={{ fontSize: "13.5px" }}>
                <div className="subtle">Grounded explanation (template)</div>
                <p style={{ margin: "4px 0 0", color: "var(--text-secondary)" }}>{activeObs.explanation}</p>
              </div>

              <div style={{ fontSize: "12.5px" }}>
                <div className="subtle">Cited source records</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "4px" }}>
                  {activeObs.citations.map((cid) => (
                    <span key={cid} className="mono" style={{ padding: "2px 6px", borderRadius: "4px", background: "var(--bg-base)", border: "1px solid var(--divider-subtle)" }}>
                      {cid}
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setAcknowledgedIds((prev) => ({ ...prev, [activeObs.id]: !prev[activeObs.id] }))}
              >
                {acknowledgedIds[activeObs.id] ? "Reopen observation" : "Review & acknowledge"}
              </button>
              <div className="subtle">Demo acknowledgements stay in browser memory only.</div>
            </div>
          ) : (
            <div style={{ display: "grid", gap: "10px" }}>
              <h2 style={{ margin: 0, fontSize: "18px" }}>No flagged deviations</h2>
              <p className="muted" style={{ margin: 0, fontSize: "13.5px" }}>
                All observations in this routine baseline remain within the expected envelope. Absence of findings does not prove a network is safe.
              </p>
            </div>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
