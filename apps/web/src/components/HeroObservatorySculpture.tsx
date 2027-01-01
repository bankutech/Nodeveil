import { useEffect, useMemo, useRef, useState } from "react";
import { deriveTopologyAtCursor, SYNTHETIC_FIXTURES } from "../lib/demoData";
import { formatBytes } from "../lib/format";

type NarrativePhase = "baseline" | "deviation" | "evidence";

const PHASE_ORDER: NarrativePhase[] = ["baseline", "deviation", "evidence"];

const PHASE_META: Record<
  NarrativePhase,
  { label: string; title: string; detail: string; metric: string; tone: "teal" | "amber" }
> = {
  baseline: {
    label: "Baseline",
    title: "Routine campus telemetry",
    detail: "Eleven fictional devices exchange low-volume MQTT, NTP, and TLS metadata within the local reference envelope.",
    metric: "263 synthetic records · steady cadence",
    tone: "teal",
  },
  deviation: {
    label: "Deviation",
    title: "Device 07 outbound burst",
    detail: "At 03:18 UTC, Device 07 shifts sharply above baseline volume across connections to relay gateways Device 09 and Device 11.",
    metric: "Novelty percentile 0.99 · review hypothesis",
    tone: "amber",
  },
  evidence: {
    label: "Evidence",
    title: "Grounded packet assembled",
    detail: "Source record citations, reference medians, and a benign alternative are linked before a human analyst decides.",
    metric: "4 cited records · no attack probability claimed",
    tone: "amber",
  },
};

/**
 * Signature layered topological evidence sculpture for the Nodeveil landing screen.
 * Driven directly by the authored synthetic `campus_deviation` device graph (no fake art).
 * Features ambient flowing observation pulses along real curved links, automatic 5-second
 * narrative phases (Baseline -> Deviation -> Evidence) with pause/reduced-motion, and
 * organic pointer/touch depth reaction with spring return.
 */
export function HeroObservatorySculpture() {
  const fixture = SYNTHETIC_FIXTURES.campus_deviation;
  const fullGraph = useMemo(
    () => deriveTopologyAtCursor(fixture, fixture.events.length - 1),
    [fixture],
  );

  const [phase, setPhase] = useState<NarrativePhase>("deviation");
  const [paused, setPaused] = useState(false);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("dev-07");
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const frameRef = useRef<HTMLDivElement>(null);

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Automatic narrative cycle every 5 seconds unless paused or reduced-motion.
  useEffect(() => {
    if (paused || reducedMotion || hoveredNodeId) return;
    const id = window.setInterval(() => {
      setPhase((prev) => {
        const nextIdx = (PHASE_ORDER.indexOf(prev) + 1) % PHASE_ORDER.length;
        const next = PHASE_ORDER[nextIdx];
        setSelectedNodeId(next === "baseline" ? "dev-04" : "dev-07");
        return next;
      });
    }, 5200);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion, hoveredNodeId]);

  const W = 720;
  const H = 430;
  const sx = (pct: number) => 48 + (pct / 100) * (W - 96);
  const sy = (pct: number) => 46 + (pct / 100) * (H - 102);

  const nodeById = useMemo(
    () => new Map(fullGraph.nodes.map((n) => [n.id, n])),
    [fullGraph.nodes],
  );

  const focusId = hoveredNodeId || (phase === "baseline" ? null : selectedNodeId);
  const isAmberPhase = phase === "deviation" || phase === "evidence";
  const dev07Bytes = useMemo(() => {
    return fixture.events
      .filter((e) => e.originAlias === "dev-07" && e.syntheticLabel === "synthetic_deviation")
      .reduce((acc, e) => acc + (e.origBytes || 0), 0);
  }, [fixture.events]);

  // Curated top real edges so the sculpture feels sculptural and readable, never tangled.
  const displayEdges = useMemo(() => fullGraph.edges.slice(0, 26), [fullGraph.edges]);
  const maxCount = useMemo(
    () => Math.max(1, ...displayEdges.map((e) => e.count)),
    [displayEdges],
  );

  const makeCurve = (x1: number, y1: number, x2: number, y2: number, idx: number) => {
    const mx = (x1 + x2) / 2;
    const arch = ((idx % 2 === 0 ? -1 : 1) * (16 + (idx % 4) * 8));
    const my = (y1 + y2) / 2 + arch;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 6, y: ny * 5 });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
    setHoveredNodeId(null);
  };

  const meta = PHASE_META[phase];
  const activeNode = nodeById.get(focusId || selectedNodeId) || fullGraph.nodes[0];

  const groupLabels = [
    { label: "Sensors", pct: 14 },
    { label: "Controllers", pct: 38 },
    { label: "Edge nodes", pct: 64 },
    { label: "Gateways", pct: 86 },
  ];

  return (
    <div
      ref={frameRef}
      className="sculpture-shell"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-label="Layered topological evidence sculpture driven by synthetic campus telemetry"
    >
      {/* Top phase bar — quiet, editorial, interactive */}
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
                  setSelectedNodeId(p === "baseline" ? "dev-04" : "dev-07");
                }}
              >
                <span className="phase-dot" aria-hidden="true" />
                <span>{PHASE_META[p].label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost mono"
          onClick={() => setPaused((v) => !v)}
          aria-label={paused ? "Resume automatic narrative sequence" : "Pause automatic narrative sequence"}
          style={{ fontSize: "12px", minHeight: "30px", padding: "0 10px" }}
        >
          {reducedMotion ? "Static" : paused ? "Play ▶" : "Pause ❚❚"}
        </button>
      </div>

      {/* Layered SVG observatory sculpture */}
      <div
        className="sculpture-stage"
        style={{
          transform: reducedMotion
            ? undefined
            : `perspective(1200px) rotateY(${(tilt.x * 0.45).toFixed(2)}deg) rotateX(${(-tilt.y * 0.35).toFixed(2)}deg)`,
          transition:
            tilt.x === 0 && tilt.y === 0
              ? "transform 680ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 110ms linear",
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="sculpture-svg"
          role="img"
          aria-label={`Interactive topology of ${fullGraph.nodes.length} synthetic devices during the ${meta.label.toLowerCase()} phase.`}
        >
          <defs>
            <radialGradient id="obs-halo-amber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--risk-amber)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--risk-amber)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="obs-halo-teal" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
            <filter id="soft-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle depth plane rings (observatory instrument feel, no neon clutter) */}
          <g className="sculpture-rings" opacity="0.55">
            <ellipse cx={W * 0.5} cy={H * 0.52} rx={W * 0.43} ry={H * 0.4} fill="none" stroke="var(--divider-subtle)" strokeWidth="1" />
            <ellipse cx={W * 0.5} cy={H * 0.52} rx={W * 0.31} ry={H * 0.29} fill="none" stroke="var(--divider-subtle)" strokeWidth="1" strokeDasharray="3 6" />
            <ellipse cx={W * 0.5} cy={H * 0.52} rx={W * 0.17} ry={H * 0.16} fill="none" stroke="var(--divider-subtle)" strokeWidth="1" />
          </g>

          {/* Column guide rails */}
          {groupLabels.map((g) => {
            const gx = sx(g.pct);
            return (
              <g key={g.label}>
                <line x1={gx} y1={34} x2={gx} y2={H - 34} stroke="var(--divider-subtle)" strokeWidth="1" strokeDasharray="2 7" opacity="0.5" />
                <text
                  x={gx}
                  y={22}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="11"
                  fontFamily="var(--font-sans)"
                  fontWeight="500"
                >
                  {g.label}
                </text>
              </g>
            );
          })}

          {/* Curved aggregate links + ambient observation pulses */}
          <g>
            {displayEdges.map((edge, idx) => {
              const s = nodeById.get(edge.source);
              const t = nodeById.get(edge.target);
              if (!s || !t) return null;
              const x1 = sx(s.anchorX);
              const y1 = sy(s.anchorY);
              const x2 = sx(t.anchorX);
              const y2 = sy(t.anchorY);
              const d = makeCurve(x1, y1, x2, y2, idx);
              const isDev07Link = edge.source === "dev-07" && (edge.target === "dev-09" || edge.target === "dev-11");
              const isConnectedToFocus = focusId === edge.source || focusId === edge.target;
              const highlightAmber = isAmberPhase && isDev07Link;
              const highlightTeal = !highlightAmber && isConnectedToFocus;
              const strokeW = highlightAmber
                ? 2.4
                : highlightTeal
                  ? 1.7
                  : 0.9 + (edge.count / maxCount) * 0.9;
              const strokeOpacity = highlightAmber
                ? 0.92
                : highlightTeal
                  ? 0.72
                  : focusId
                    ? 0.14
                    : 0.34;
              const pulseDur = highlightAmber ? 2.4 : 4.2 + (idx % 4) * 0.9;
              const showPulse = !reducedMotion && !paused && (highlightAmber || idx % 3 === 0 || (phase === "baseline" && idx % 2 === 0));

              return (
                <g key={`${edge.source}-${edge.target}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={highlightAmber ? "var(--risk-amber)" : highlightTeal ? "var(--accent)" : "var(--calm)"}
                    strokeWidth={strokeW}
                    strokeOpacity={strokeOpacity}
                    style={{ transition: "stroke-opacity 360ms ease, stroke-width 360ms ease, stroke 360ms ease" }}
                  />
                  {showPulse && (
                    <circle
                      r={highlightAmber ? 3.8 : 2.3}
                      fill={highlightAmber ? "var(--risk-amber)" : "var(--accent)"}
                      opacity={highlightAmber ? 0.95 : 0.78}
                      filter={highlightAmber ? "url(#soft-glow)" : undefined}
                    >
                      <animateMotion
                        dur={`${pulseDur}s`}
                        begin={`${-(idx * 0.45)}s`}
                        repeatCount="indefinite"
                        path={d}
                      />
                    </circle>
                  )}
                </g>
              );
            })}
          </g>

          {/* Evidence focus halo during Deviation / Evidence phases */}
          {isAmberPhase && nodeById.get("dev-07") && (
            <circle
              cx={sx(nodeById.get("dev-07")!.anchorX)}
              cy={sy(nodeById.get("dev-07")!.anchorY)}
              r={phase === "evidence" ? 56 : 46}
              fill="url(#obs-halo-amber)"
              style={{ transition: "r 520ms cubic-bezier(0.22,1,0.36,1)" }}
            />
          )}

          {/* Sculpted device nodes */}
          <g>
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
              const nodeR = isDev07 && isAmberPhase ? 11.5 : isFocus ? 9.5 : 7.5;

              return (
                <g
                  key={node.id}
                  style={{ cursor: "pointer" }}
                  tabIndex={0}
                  role="button"
                  aria-label={`${node.label} (${node.groupName}): ${node.eventCount} synthetic events`}
                  onMouseEnter={() => setHoveredNodeId(node.id)}
                  onMouseLeave={() => setHoveredNodeId(null)}
                  onFocus={() => setHoveredNodeId(node.id)}
                  onBlur={() => setHoveredNodeId(null)}
                  onClick={() => {
                    setSelectedNodeId(node.id);
                    setPhase(node.id === "dev-07" ? "evidence" : "baseline");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedNodeId(node.id);
                      setPhase(node.id === "dev-07" ? "evidence" : "baseline");
                    }
                  }}
                >
                  {isFocus && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={toneAmber ? 22 : 18}
                      fill={toneAmber ? "url(#obs-halo-amber)" : "url(#obs-halo-teal)"}
                    />
                  )}
                  {isDev07 && phase === "evidence" && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={24}
                      fill="none"
                      stroke="var(--risk-amber)"
                      strokeWidth="1.2"
                      strokeDasharray="4 4"
                      opacity="0.85"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={nodeR}
                    fill="var(--bg-panel)"
                    stroke={ringColor}
                    strokeWidth={isFocus || toneAmber ? 2.4 : 1.5}
                    style={{ transition: "r 280ms ease, stroke 280ms ease" }}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isFocus || toneAmber ? 3.2 : 2.1}
                    fill={ringColor}
                  />
                  <text
                    x={cx}
                    y={cy + 23}
                    textAnchor="middle"
                    fill={isFocus || toneAmber ? "var(--text-primary)" : "var(--text-secondary)"}
                    fontSize={isFocus || toneAmber ? "12" : "11"}
                    fontWeight={isFocus || toneAmber ? 600 : 500}
                    fontFamily="var(--font-sans)"
                    stroke="var(--bg-base)"
                    strokeWidth="4.5"
                    strokeLinejoin="round"
                    style={{ paintOrder: "stroke fill" }}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Grounded evidence narrative footer — integrated seamlessly, never floating over nodes */}
      <div className={`sculpture-caption ${meta.tone === "amber" ? "is-amber" : ""}`}>
        <div className="sculpture-caption-main">
          <div className="sculpture-caption-title">
            <span
              className="phase-dot"
              style={{ background: meta.tone === "amber" ? "var(--risk-amber)" : "var(--accent)" }}
              aria-hidden="true"
            />
            <strong>{activeNode && hoveredNodeId ? activeNode.label : meta.title}</strong>
          </div>
          <p className="sculpture-caption-detail">
            {activeNode && hoveredNodeId
              ? `${activeNode.eventCount} observed synthetic events in the ${activeNode.groupName} layer. Click to focus its neighbourhood.`
              : meta.detail}
          </p>
        </div>
        <div className="sculpture-caption-meta mono tabular">
          {activeNode && hoveredNodeId
            ? `${activeNode.role.replace(/_/g, " ")}`
            : phase === "deviation"
              ? `${formatBytes(dev07Bytes)} outbound · ${meta.metric}`
              : meta.metric}
        </div>
      </div>
    </div>
  );
}
