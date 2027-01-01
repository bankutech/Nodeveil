import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "../components/AppShell";
import { EvidenceSpine } from "../components/EvidenceSpine";
import {
  IconPause,
  IconPlay,
  IconReplay,
  IconSkipEnd,
  IconSkipStart,
  IconStepBack,
  IconStepForward,
} from "../components/Icons";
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
  const [searchParams] = useSearchParams();
  const initialBucketParam = searchParams.get("bucket");
  const [fixtureId, setFixtureId] = useState<SyntheticFixture["fixtureId"]>("campus_deviation");
  const prevFixtureIdRef = useRef(fixtureId);
  const fixture = SYNTHETIC_FIXTURES[fixtureId];
  const buckets = useMemo(() => computeTimelineBuckets(fixture.events, 36), [fixture]);
  const observations = useMemo(() => deriveSyntheticObservations(fixture), [fixture]);

  const [cursorIndex, setCursorIndex] = useState(() => {
    if (initialBucketParam !== null) {
      const parsed = Number(initialBucketParam);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < buckets.length) {
        const targetOffset = buckets[parsed]?.offsetSeconds ?? 0;
        const idx = fixture.events.findIndex((e) => (e.offsetSeconds || 0) >= targetOffset);
        if (idx >= 0) return idx;
      }
    }
    return fixtureId === "campus_deviation"
      ? Math.floor(fixture.events.length * 0.62)
      : Math.floor(fixture.events.length * 0.5);
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(2);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    fixtureId === "campus_deviation" ? "dev-07" : fixture.devices[0]?.id || null,
  );
  const [acknowledgedIds, setAcknowledgedIds] = useState<Record<string, boolean>>({});
  const [highlightedRecordId, setHighlightedRecordId] = useState<string | null>(null);

  useEffect(() => {
    if (prevFixtureIdRef.current === fixtureId) return;
    prevFixtureIdRef.current = fixtureId;
    setCursorIndex(
      fixtureId === "campus_deviation" ? Math.floor(fixture.events.length * 0.62) : Math.floor(fixture.events.length * 0.5),
    );
    setSelectedNodeId(fixtureId === "campus_deviation" ? "dev-07" : fixture.devices[0]?.id || null);
    setHighlightedRecordId(null);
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

  // Observatory keyboard shortcuts (Space play/pause, Left/Right step)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "BUTTON" || target.isContentEditable) {
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        setCursorIndex((prev) => {
          if (prev >= fixture.events.length - 1) return 0;
          return prev;
        });
        setIsPlaying((p) => !p);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setIsPlaying(false);
        setCursorIndex((i) => Math.max(0, i - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setIsPlaying(false);
        setCursorIndex((i) => Math.min(fixture.events.length - 1, i + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fixture.events.length]);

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

  const handleJumpToCitation = (recordId: string) => {
    const idx = fixture.events.findIndex((e) => e.recordId === recordId);
    if (idx < 0) return;
    setIsPlaying(false);
    setCursorIndex(idx);
    setSelectedNodeId(fixture.events[idx].originAlias);
    setHighlightedRecordId(recordId);
    window.requestAnimationFrame(() => {
      const row = document.querySelector(`[data-record-id="${CSS.escape(recordId)}"]`);
      row?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const recentEvents = fixture.events
    .slice(Math.max(0, cursorIndex - 10), cursorIndex + 1)
    .reverse();

  const atEnd = cursorIndex >= fixture.events.length - 1;

  return (
    <AppShell
      title="Replay lab"
      scopeLabel="Public static replay · Synthetic fixtures only · Zero API calls"
      theme={theme}
      onToggleTheme={onToggleTheme}
      demoMode
      rightSlot={
        <button
          type="button"
          className="btn btn-sm btn-primary"
          onClick={() => {
            if (atEnd) setCursorIndex(0);
            setIsPlaying((p) => !p);
          }}
        >
          {isPlaying ? (
            <>
              <IconPause size={12} />
              <span>Pause</span>
            </>
          ) : atEnd ? (
            <>
              <IconReplay size={13} />
              <span>Replay</span>
            </>
          ) : (
            <>
              <IconPlay size={12} />
              <span>Play</span>
            </>
          )}
        </button>
      }
    >
      {/* Unified scenario + transport console header (no nested box soup) */}
      <div className="console-header">
        <div className="console-scenario-row">
          <div className="console-scenario-copy">
            <h2 className="console-scenario-title">{fixture.title}</h2>
            <p className="console-scenario-desc">
              {fixture.summary}{" "}
              <span className="mono subtle">Seed {fixture.seed}</span>
            </p>
          </div>

          <div className="console-scenario-picker">
            <select
              aria-label="Choose synthetic scenario"
              className="select"
              style={{ width: "auto", minWidth: "240px", fontSize: "13.5px" }}
              value={fixtureId}
              onChange={(e) => setFixtureId(e.target.value as SyntheticFixture["fixtureId"])}
            >
              {FIXTURE_LIST.map((fx) => (
                <option key={fx.fixtureId} value={fx.fixtureId}>
                  {fx.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="console-transport-row">
          <div className="transport-group" role="group" aria-label="Replay cursor controls">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setIsPlaying(false);
                setCursorIndex(0);
              }}
              aria-label="Jump to start"
            >
              <IconSkipStart size={12} />
              <span>Start</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setIsPlaying(false);
                setCursorIndex((i) => Math.max(0, i - 1));
              }}
              aria-label="Step backward one event"
            >
              <IconStepBack size={12} />
              <span>Back</span>
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setIsPlaying(false);
                setCursorIndex((i) => Math.min(fixture.events.length - 1, i + 1));
              }}
              aria-label="Step forward one event"
            >
              <span>Next</span>
              <IconStepForward size={12} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setIsPlaying(false);
                setCursorIndex(fixture.events.length - 1);
              }}
              aria-label="Jump to end"
            >
              <span>End</span>
              <IconSkipEnd size={12} />
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span className="subtle">Speed</span>
              <div className="seg-group" role="group" aria-label="Playback speed">
                {[0.5, 1, 2, 4, 10].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    className={`seg-btn mono tabular ${speed === sp ? "is-active" : ""}`}
                    aria-pressed={speed === sp}
                    onClick={() => setSpeed(sp)}
                  >
                    {sp}×
                  </button>
                ))}
              </div>
            </div>

            <span className="cursor-readout">
              Event {cursorIndex + 1} / {fixture.events.length} ·{" "}
              {fixture.hasTimestamps ? `${formatClock(currentEvent?.offsetSeconds)} UTC` : `Index ${currentEvent?.rowIndex ?? 0}`}
            </span>
          </div>
        </div>
      </div>

      <div className="workbench-grid">
        <div className="workbench-main">
          <div className="workbench-section">
            <EvidenceSpine
              buckets={buckets}
              activeBucketIndex={activeBucketIdx}
              onSelectBucket={handleSelectBucket}
              hasTimestamps={fixture.hasTimestamps}
            />
          </div>

          <div className="workbench-section">
            <TopologyMap
              nodes={nodes}
              edges={edges}
              selectedNodeId={selectedNodeId}
              flaggedNodeIds={flaggedNodeIds}
              onSelectNode={setSelectedNodeId}
            />
          </div>

          <section className="workbench-section" aria-label="Recent observations">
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
                    <th>Protocol</th>
                    <th>Bytes (orig / resp)</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {recentEvents.map((ev) => {
                    const isFlag =
                      ev.syntheticLabel &&
                      ev.syntheticLabel !== "routine" &&
                      ev.syntheticLabel !== "synthetic_sparse";
                    const isSelectedRow = selectedNodeId === ev.originAlias;
                    const isCitedMatch = highlightedRecordId === ev.recordId;
                    return (
                      <tr
                        key={ev.recordId}
                        tabIndex={0}
                        data-record-id={ev.recordId}
                        className={`is-clickable ${isFlag ? "is-flagged" : ""} ${isSelectedRow ? "is-selected" : ""} ${isCitedMatch ? "is-cited" : ""}`}
                        onClick={() => {
                          setSelectedNodeId(ev.originAlias);
                          setHighlightedRecordId(ev.recordId);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedNodeId(ev.originAlias);
                            setHighlightedRecordId(ev.recordId);
                          }
                        }}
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
                            <StatusBadge tone="amber" symbol="warn" label="Deviation" variant="inline" />
                          ) : ev.origBytes == null || ev.eventTimeUtc == null ? (
                            <StatusBadge tone="slate" symbol="unknown" label="Incomplete" variant="inline" />
                          ) : (
                            <StatusBadge tone="teal" symbol="dot" label="Routine" variant="inline" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Right Evidence Packet Drawer */}
        <aside className="inspector-pane" aria-label="Evidence packet inspector">
          <div className="inspector-kicker">Evidence packet</div>
          {activeObs ? (
            <>
              <div>
                <h2 className="inspector-title">{activeObs.label}</h2>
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

              <div className="inspector-row">
                <div className="inspector-label">Observed signal</div>
                <div>{activeObs.signal}</div>
              </div>

              <div className="inspector-row">
                <div className="inspector-label">Model output</div>
                <div>{activeObs.modelOutput}</div>
              </div>

              <div className="inspector-row">
                <div className="inspector-label">Benign alternative</div>
                <div>{activeObs.alternative}</div>
              </div>

              <div className="inspector-row">
                <div className="inspector-label">Grounded explanation (template)</div>
                <p style={{ margin: "2px 0 0", color: "var(--text-secondary)" }}>{activeObs.explanation}</p>
              </div>

              <div className="inspector-row">
                <div className="inspector-label">Cited source records</div>
                <div className="citation-inline-list" style={{ marginTop: "4px" }}>
                  {activeObs.citations.map((cid) => {
                    const exists = fixture.events.some((ev) => ev.recordId === cid);
                    if (!exists) {
                      return (
                        <span key={cid} className="citation-code">
                          {cid}
                        </span>
                      );
                    }
                    const isActiveCite = highlightedRecordId === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        className={`citation-code citation-code-btn ${isActiveCite ? "is-active" : ""}`}
                        onClick={() => handleJumpToCitation(cid)}
                        title={`Jump cursor to record ${cid}`}
                        aria-pressed={isActiveCite}
                      >
                        {cid}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                className={`btn ${acknowledgedIds[activeObs.id] ? "" : "btn-primary"}`}
                onClick={() =>
                  setAcknowledgedIds((prev) => ({ ...prev, [activeObs.id]: !prev[activeObs.id] }))
                }
                style={{ width: "100%", marginTop: "4px" }}
              >
                {acknowledgedIds[activeObs.id] ? "Reopen observation" : "Review & acknowledge"}
              </button>
              <div className="subtle inspector-note">
                Acknowledgements stay in browser memory only.
              </div>
            </>
          ) : (
            <>
              <div>
                <h2 className="inspector-title">No flagged deviations</h2>
                <StatusBadge tone="teal" symbol="check" label="Within baseline" />
              </div>
              <p className="muted" style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.58 }}>
                All observations in this routine baseline remain within the expected envelope. Absence of findings does not prove a network is safe.
              </p>
              <div className="inspector-row">
                <div className="inspector-label">Observed window</div>
                <div className="mono tabular">{fixture.events.length} synthetic records · Seed {fixture.seed}</div>
              </div>
            </>
          )}
        </aside>
      </div>
    </AppShell>
  );
}
