import { useEffect, useMemo, useRef, useState } from "react";
import { computeTimelineBuckets, deriveTopologyAtCursor, SYNTHETIC_FIXTURES } from "../lib/demoData";
import { formatBytes } from "../lib/format";

type NarrativePhase = "baseline" | "deviation" | "evidence";

const PHASE_ORDER: NarrativePhase[] = ["baseline", "deviation", "evidence"];
const PHASE_DURATION_MS = 5200;

const PHASE_META: Record<
  NarrativePhase,
  {
    index: string;
    label: string;
    title: string;
    detail: string;
    metric: string;
    tone: "teal" | "amber";
    waveLabel: string;
  }
> = {
  baseline: {
    index: "01",
    label: "Baseline",
    title: "Routine campus telemetry",
    detail: "Eleven fictional devices exchange low-volume MQTT, NTP, and TLS metadata within the local reference envelope.",
    metric: "263 synthetic records · steady cadence",
    tone: "teal",
    waveLabel: "00:00–02:50 UTC · routine window",
  },
  deviation: {
    index: "02",
    label: "Deviation",
    title: "Device 07 outbound burst",
    detail: "At 03:18 UTC, Device 07 shifts above baseline volume across links to relay gateways Device 09 and Device 11.",
    metric: "Novelty percentile 0.99 · review hypothesis",
    tone: "amber",
    waveLabel: "02:59–03:35 UTC · elevated burst",
  },
  evidence: {
    index: "03",
    label: "Evidence",
    title: "Grounded packet assembled",
    detail: "Source record citations, reference medians, and a benign alternative are linked before a human analyst decides.",
    metric: "4 cited records · no attack probability claimed",
    tone: "amber",
    waveLabel: "Cited window locked for analyst review",
  },
};

function useOsReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

interface HeroObservatorySculptureProps {
  motionPref?: "auto" | "static";
}

/**
 * Signature layered topological evidence sculpture for the Nodeveil landing observatory.
 * Driven directly by the authored synthetic `campus_deviation` 11-device graph.
 * Cycles automatically through Baseline -> Deviation -> Evidence without player chrome,
 * stops animating when offscreen or hidden, honors reduced-motion and the footer motion
 * preference, and preserves pointer/touch depth plus keyboard device exploration.
 */
export function HeroObservatorySculpture({ motionPref = "auto" }: HeroObservatorySculptureProps) {
  const fixture = SYNTHETIC_FIXTURES.campus_deviation;
  const fullGraph = useMemo(
    () => deriveTopologyAtCursor(fixture, fixture.events.length - 1),
    [fixture],
  );
  const buckets = useMemo(() => computeTimelineBuckets(fixture.events, 36), [fixture.events]);
  const maxBucket = useMemo(() => Math.max(1, ...buckets.map((b) => b.totalEvents)), [buckets]);
  const citedIds = useMemo(
    () =>
      fixture.events
        .filter((e) => e.originAlias === "dev-07" && e.syntheticLabel === "synthetic_deviation")
        .slice(0, 4)
        .map((e) => e.recordId),
    [fixture.events],
  );

  const [phase, setPhase] = useState<NarrativePhase>("baseline");
  const [phaseTick, setPhaseTick] = useState(0);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("dev-07");
  const [depth, setDepth] = useState({ x: 0, y: 0, tracking: false });
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(() =>
    typeof document !== "undefined" ? !document.hidden : true,
  );
  const frameRef = useRef<HTMLDivElement>(null);
  const osReducedMotion = useOsReducedMotion();

  const staticMode = osReducedMotion || motionPref === "static";
  const shouldAnimate = !staticMode && inView && docVisible;
  const autoAdvanceActive = shouldAnimate && !hoveredNodeId;

  // Pause animation cleanly when scrolled offscreen.
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Pause animation when browser tab is backgrounded.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVis = () => setDocVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Natural self-advancing Baseline -> Deviation -> Evidence story loop.
  useEffect(() => {
    if (!autoAdvanceActive) return;
    const id = window.setInterval(() => {
      setPhase((prev) => {
        const nextIdx = (PHASE_ORDER.indexOf(prev) + 1) % PHASE_ORDER.length;
        const next = PHASE_ORDER[nextIdx];
        setSelectedNodeId(next === "baseline" ? "dev-04" : "dev-07");
        return next;
      });
      setPhaseTick((t) => t + 1);
    }, PHASE_DURATION_MS);
    return () => window.clearInterval(id);
  }, [autoAdvanceActive, phaseTick]);

  const W = 720;
  const H = 378;
  const sx = (pct: number) => 44 + (pct / 100) * (W - 88);
  const sy = (pct: number) => 48 + (pct / 100) * (H - 104);

  const nodeById = useMemo(
    () => new Map(fullGraph.nodes.map((n) => [n.id, n])),
    [fullGraph.nodes],
  );

  const focusId = hoveredNodeId || (phase === "baseline" ? null : selectedNodeId);
  const isAmberPhase = phase === "deviation" || phase === "evidence";
  const dev07Bytes = useMemo(
    () =>
      fixture.events
        .filter((e) => e.originAlias === "dev-07" && e.syntheticLabel === "synthetic_deviation")
        .reduce((acc, e) => acc + (e.origBytes || 0), 0),
    [fixture.events],
  );

  const displayEdges = useMemo(() => fullGraph.edges.slice(0, 26), [fullGraph.edges]);
  const maxCount = useMemo(() => Math.max(1, ...displayEdges.map((e) => e.count)), [displayEdges]);

  const makeCurve = (x1: number, y1: number, x2: number, y2: number, idx: number) => {
    const mx = (x1 + x2) / 2;
    const arch = (idx % 2 === 0 ? -1 : 1) * (14 + (idx % 4) * 7);
    const my = (y1 + y2) / 2 + arch;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  const updateDepthFromClient = (clientX: number, clientY: number) => {
    if (staticMode || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
    const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));
    setDepth({ x: nx, y: ny, tracking: true });
  };

  const resetDepth = () => {
    setDepth({ x: 0, y: 0, tracking: false });
    setHoveredNodeId(null);
  };

  const layerTransform = (factor: number) => {
    if (staticMode) return undefined;
    const tx = (depth.x * factor * 14).toFixed(2);
    const ty = (depth.y * factor * 10).toFixed(2);
    return `translate(${tx}px, ${ty}px)`;
  };

  const meta = PHASE_META[phase];
  const activeNode = nodeById.get(focusId || selectedNodeId) || fullGraph.nodes[0];
  const dev07 = nodeById.get("dev-07");

  const groupLabels = [
    { label: "Sensors", pct: 14 },
    { label: "Controllers", pct: 38 },
    { label: "Edge nodes", pct: 64 },
    { label: "Gateways", pct: 86 },
  ];

  // Radial calibration ticks around the outer observatory ellipse
  const radialTicks = useMemo(() => {
    const cx = W * 0.5;
    const cy = H * 0.52;
    const rx = W * 0.445;
    const ry = H * 0.415;
    return Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      const major = i % 6 === 0;
      const inner = major ? 0.96 : 0.98;
      return {
        x1: cx + Math.cos(a) * rx * inner,
        y1: cy + Math.sin(a) * ry * inner,
        x2: cx + Math.cos(a) * rx,
        y2: cy + Math.sin(a) * ry,
        major,
      };
    });
  }, []);

  return (
    <div
      ref={frameRef}
      className={`sculpture-shell ${isAmberPhase ? "is-amber" : ""} ${!shouldAnimate ? "is-paused" : ""}`}
      onPointerMove={(e) => updateDepthFromClient(e.clientX, e.clientY)}
      onPointerLeave={resetDepth}
      onTouchMove={(e) => {
        if (e.touches[0]) updateDepthFromClient(e.touches[0].clientX, e.touches[0].clientY);
      }}
      onTouchEnd={resetDepth}
      aria-label="Layered topological evidence sculpture driven by synthetic campus telemetry"
      data-phase={phase}
      data-animating={shouldAnimate ? "true" : "false"}
    >
      {/* Calm narrative indicator strip — zero player chrome */}
      <div className="sculpture-topbar">
        <div className="sculpture-phases" role="tablist" aria-label="Observation narrative phases">
          {PHASE_ORDER.map((p) => {
            const active = phase === p;
            return (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={active}
                className={`phase-tab ${active ? "is-active" : ""} ${active && p !== "baseline" ? "is-amber" : ""}`}
                onClick={() => {
                  setPhase(p);
                  setPhaseTick((t) => t + 1);
                  setSelectedNodeId(p === "baseline" ? "dev-04" : "dev-07");
                }}
              >
                <span className="phase-index" aria-hidden="true">
                  {PHASE_META[p].index}
                </span>
                <span>{PHASE_META[p].label}</span>
              </button>
            );
          })}
        </div>

        <span className="sculpture-scope-note mono tabular" aria-hidden="true">
          11 devices · 263 records
        </span>

        {autoAdvanceActive && (
          <div
            key={`${phase}-${phaseTick}`}
            className={`sculpture-progress ${isAmberPhase ? "is-amber" : ""}`}
            aria-hidden="true"
          />
        )}
      </div>

      {/* Multi-plane layered SVG observatory sculpture */}
      <div className="sculpture-stage">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="sculpture-svg"
          role="img"
          aria-label={`Interactive topology of ${fullGraph.nodes.length} synthetic devices during the ${meta.label.toLowerCase()} phase.`}
        >
          <defs>
            <radialGradient id="obs-halo-amber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--risk-amber)" stopOpacity="0.28" />
              <stop offset="55%" stopColor="var(--risk-amber)" stopOpacity="0.07" />
              <stop offset="100%" stopColor="var(--risk-amber)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="obs-halo-teal" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Depth Layer 1: Calibrated range rings, ticks, and architectural column rails */}
          <g
            className={`sculpture-layer ${depth.tracking ? "is-tracking" : ""}`}
            style={{ transform: layerTransform(-0.35) }}
          >
            <ellipse
              cx={W * 0.5}
              cy={H * 0.52}
              rx={W * 0.445}
              ry={H * 0.415}
              fill="none"
              stroke="var(--divider-subtle)"
              strokeWidth="1"
            />
            <ellipse
              cx={W * 0.5}
              cy={H * 0.52}
              rx={W * 0.32}
              ry={H * 0.3}
              fill="none"
              stroke="var(--divider-subtle)"
              strokeWidth="1"
              strokeDasharray="3 6"
            />
            <ellipse
              cx={W * 0.5}
              cy={H * 0.52}
              rx={W * 0.185}
              ry={H * 0.175}
              fill="none"
              stroke="var(--divider-subtle)"
              strokeWidth="1"
            />
            {radialTicks.map((tk, i) => (
              <line
                key={i}
                x1={tk.x1.toFixed(1)}
                y1={tk.y1.toFixed(1)}
                x2={tk.x2.toFixed(1)}
                y2={tk.y2.toFixed(1)}
                stroke={tk.major ? "var(--divider)" : "var(--divider-subtle)"}
                strokeWidth={tk.major ? 1.4 : 1}
              />
            ))}
            <line
              x1={W * 0.08}
              y1={H * 0.52}
              x2={W * 0.92}
              y2={H * 0.52}
              stroke="var(--divider-subtle)"
              strokeWidth="1"
              strokeDasharray="2 8"
              opacity="0.5"
            />
            {groupLabels.map((g) => {
              const gx = sx(g.pct);
              return (
                <g key={g.label}>
                  <line
                    x1={gx}
                    y1={36}
                    x2={gx}
                    y2={H - 26}
                    stroke="var(--divider-subtle)"
                    strokeWidth="1"
                    strokeDasharray="2 7"
                    opacity="0.55"
                  />
                  <text
                    x={gx}
                    y={24}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="13"
                    fontFamily="var(--font-sans)"
                    fontWeight="500"
                  >
                    {g.label}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Depth Layer 2: Aggregate curved links + restrained packet-path flow */}
          <g
            className={`sculpture-layer ${depth.tracking ? "is-tracking" : ""}`}
            style={{ transform: layerTransform(0.35) }}
          >
            {displayEdges.map((edge, idx) => {
              const s = nodeById.get(edge.source);
              const t = nodeById.get(edge.target);
              if (!s || !t) return null;
              const x1 = sx(s.anchorX);
              const y1 = sy(s.anchorY);
              const x2 = sx(t.anchorX);
              const y2 = sy(t.anchorY);
              const d = makeCurve(x1, y1, x2, y2, idx);
              const isDev07Burst =
                edge.source === "dev-07" && (edge.target === "dev-09" || edge.target === "dev-11");
              const isConnectedToFocus = focusId === edge.source || focusId === edge.target;
              const highlightAmber = isAmberPhase && isDev07Burst;
              const highlightTeal = !highlightAmber && isConnectedToFocus;
              const strokeW = highlightAmber
                ? 2.1
                : highlightTeal
                  ? 1.6
                  : 0.9 + (edge.count / maxCount) * 0.7;
              const strokeOpacity = highlightAmber
                ? 0.85
                : highlightTeal
                  ? 0.68
                  : focusId
                    ? 0.14
                    : 0.34;
              const showFlowDash =
                shouldAnimate &&
                (highlightAmber || highlightTeal || (phase === "baseline" && idx % 3 === 0));
              const showPacketDot =
                shouldAnimate &&
                (highlightAmber || (phase === "baseline" && idx % 4 === 0));
              const pulseDur = highlightAmber ? 2.6 : 5.2 + (idx % 4) * 1.1;

              return (
                <g key={`${edge.source}-${edge.target}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={highlightAmber ? "var(--risk-amber)" : highlightTeal ? "var(--accent)" : "var(--calm)"}
                    strokeWidth={strokeW}
                    strokeOpacity={strokeOpacity}
                    style={{ transition: "stroke-opacity 420ms ease, stroke-width 420ms ease, stroke 420ms ease" }}
                  />
                  {showFlowDash && (
                    <path
                      d={d}
                      fill="none"
                      className={`packet-flow-dash ${highlightAmber ? "is-amber" : ""}`}
                      stroke={highlightAmber ? "var(--risk-amber)" : "var(--accent)"}
                      strokeWidth={highlightAmber ? 1.5 : 1.05}
                      strokeOpacity={highlightAmber ? 0.65 : 0.42}
                      strokeLinecap="round"
                      style={{
                        animationDuration: `${highlightAmber ? 2.8 : 4.6 + (idx % 3) * 1.2}s`,
                        animationDelay: `${-(idx * 0.35)}s`,
                      }}
                    />
                  )}
                  {showPacketDot && (
                    <circle
                      r={highlightAmber ? 2.6 : 1.8}
                      fill={highlightAmber ? "var(--risk-amber)" : "var(--accent)"}
                      opacity={highlightAmber ? 0.9 : 0.68}
                    >
                      <animateMotion
                        dur={`${pulseDur}s`}
                        begin={`${-(idx * 0.6)}s`}
                        repeatCount="indefinite"
                        path={d}
                      />
                    </circle>
                  )}
                </g>
              );
            })}
          </g>

          {/* Depth Layer 3: Device nodes, focal reticle & legible halos */}
          <g
            className={`sculpture-layer ${depth.tracking ? "is-tracking" : ""}`}
            style={{ transform: layerTransform(0.75) }}
          >
            {isAmberPhase && dev07 && (
              <g pointerEvents="none">
                <circle
                  cx={sx(dev07.anchorX)}
                  cy={sy(dev07.anchorY)}
                  r={phase === "evidence" ? 54 : 44}
                  fill="url(#obs-halo-amber)"
                  style={{ transition: "r 520ms var(--ease-out)" }}
                />
                <circle
                  className={phase === "deviation" && shouldAnimate ? "reticle-ring" : undefined}
                  cx={sx(dev07.anchorX)}
                  cy={sy(dev07.anchorY)}
                  r={phase === "evidence" ? 27 : 22}
                  fill="none"
                  stroke="var(--risk-amber)"
                  strokeWidth={phase === "evidence" ? 1.25 : 1}
                  strokeDasharray={phase === "evidence" ? "4 4" : "2 5"}
                  opacity={phase === "evidence" ? 0.82 : 0.52}
                />
              </g>
            )}

            {fullGraph.nodes.map((node) => {
              const cx = sx(node.anchorX);
              const cy = sy(node.anchorY);
              const isFocus = node.id === focusId;
              const isDev07 = node.id === "dev-07";
              const toneAmber = isAmberPhase && isDev07;
              const ringColor = toneAmber
                ? "var(--risk-amber)"
                : isFocus
                  ? "var(--accent)"
                  : "var(--calm)";
              const nodeR = isDev07 && isAmberPhase ? 10.5 : isFocus ? 9.5 : 7.5;
              const labelY = cy + 25;

              return (
                <g
                  key={node.id}
                  style={{ cursor: "pointer" }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${node.label} (${node.groupName.replace(/_/g, " ")}): ${node.eventCount} synthetic events`}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onFocus={() => setHoveredNodeId(node.id)}
                  onBlur={() => setHoveredNodeId(null)}
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setPhase(node.id === "dev-07" ? "evidence" : "baseline");
                    setPhaseTick((t) => t + 1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedNodeId(node.id);
                      setPhase(node.id === "dev-07" ? "evidence" : "baseline");
                      setPhaseTick((t) => t + 1);
                    }
                  }}
                >
                  {isFocus && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={toneAmber ? 19 : 16}
                      fill={toneAmber ? "url(#obs-halo-amber)" : "url(#obs-halo-teal)"}
                      pointerEvents="none"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={nodeR}
                    fill="var(--bg-panel)"
                    stroke={ringColor}
                    strokeWidth={isFocus || toneAmber ? 2.2 : 1.5}
                    style={{ transition: "r 280ms ease, stroke 280ms ease" }}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isFocus || toneAmber ? 3 : 2}
                    fill={ringColor}
                  />
                  <text
                    x={cx}
                    y={labelY}
                    textAnchor="middle"
                    fill={isFocus || toneAmber ? "var(--text-primary)" : "var(--text-secondary)"}
                    fontSize={isFocus || toneAmber ? "14" : "13"}
                    fontWeight={isFocus || toneAmber ? 600 : 500}
                    fontFamily="var(--font-sans)"
                    stroke="var(--bg-base)"
                    strokeWidth="6"
                    strokeLinejoin="round"
                    style={{ paintOrder: "stroke fill", transition: "fill 260ms ease" }}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Compact real-fixture mini activity waveform tied to the narrative phase */}
      <div className="sculpture-waveform" aria-hidden="true">
        <div className="sculpture-waveform-meta">
          <span className="mono tabular">00:00 → 05:49 UTC</span>
          <span key={phase} className="caption-crossfade">{meta.waveLabel}</span>
        </div>
        <div className="sculpture-wave-bars">
          {buckets.map((b, i) => {
            const hPct = Math.max(14, Math.round((b.totalEvents / maxBucket) * 100));
            const isDev = b.deviationEvents > 0;
            let bg = "var(--bg-elevated)";
            let op = 0.7;
            if (phase === "baseline") {
              bg = i < 18 ? "var(--accent)" : "var(--bg-elevated)";
              op = i < 18 ? 0.78 : 0.45;
            } else if (phase === "deviation") {
              bg = isDev ? "var(--risk-amber)" : "var(--calm)";
              op = isDev ? 0.95 : 0.35;
            } else {
              bg =
                i >= 18 && i <= 21
                  ? "var(--risk-amber)"
                  : isDev
                    ? "color-mix(in srgb, var(--risk-amber) 45%, var(--bg-elevated))"
                    : "var(--bg-elevated)";
              op = i >= 18 && i <= 21 ? 1 : 0.45;
            }
            return (
              <span
                key={b.index}
                className="sculpture-wave-bar"
                style={{ height: `${hPct}%`, background: bg, opacity: op }}
              />
            );
          })}
        </div>
      </div>

      {/* Smoothly crossfading editorial evidence caption */}
      <div
        key={hoveredNodeId || phase}
        className="sculpture-caption caption-crossfade"
      >
        <div className="sculpture-caption-main">
          <div className="sculpture-caption-title">
            <span
              className="status-glyph"
              style={{ color: meta.tone === "amber" ? "var(--risk-amber)" : "var(--accent)" }}
              aria-hidden="true"
            >
              {meta.tone === "amber" ? "▲" : "●"}
            </span>
            <strong>{activeNode && hoveredNodeId ? activeNode.label : meta.title}</strong>
          </div>
          <p className="sculpture-caption-detail">
            {activeNode && hoveredNodeId
              ? `${activeNode.eventCount} observed synthetic events in the ${activeNode.groupName.replace(/_/g, " ")} layer. Click to focus its neighbourhood.`
              : meta.detail}
          </p>
        </div>
        <div className="sculpture-caption-side">
          <div className="sculpture-caption-meta mono tabular">
            {activeNode && hoveredNodeId
              ? activeNode.role.replace(/_/g, " ")
              : phase === "deviation"
                ? `${formatBytes(dev07Bytes)} outbound · ${meta.metric}`
                : meta.metric}
          </div>
          {phase === "evidence" && !hoveredNodeId && (
            <div className="citation-inline-list" aria-label="Cited synthetic record IDs">
              {citedIds.map((id) => (
                <span key={id} className="citation-code">
                  {id}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
