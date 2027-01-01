import { useMemo, useState } from "react";
import type { TopologyEdge, TopologyNode } from "../lib/types";

interface TopologyMapProps {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  selectedNodeId: string | null;
  flaggedNodeIds?: Set<string>;
  onSelectNode: (id: string) => void;
}

/**
 * Force-free grouped SVG network topology with predictable anchors.
 * Curved links reflect aggregate observed communication, never inferred physical cables.
 */
export function TopologyMap({
  nodes,
  edges,
  selectedNodeId,
  flaggedNodeIds = new Set(),
  onSelectNode,
}: TopologyMapProps) {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const W = 700;
  const H = 318;
  const sx = (pct: number) => 30 + (pct / 100) * (W - 60);
  const sy = (pct: number) => 42 + (pct / 100) * (H - 86);

  const groups = [
    { name: "Sensors", x: 14 },
    { name: "Controllers", x: 38 },
    { name: "Edge nodes", x: 64 },
    { name: "Gateways", x: 86 },
  ];

  const maxEdgeCount = Math.max(1, ...edges.map((e) => e.count));
  const focusId = hoveredNodeId || selectedNodeId;

  const makeCurve = (x1: number, y1: number, x2: number, y2: number, idx: number) => {
    const mx = (x1 + x2) / 2;
    const arch = (idx % 2 === 0 ? -1 : 1) * (10 + (idx % 3) * 6);
    const my = (y1 + y2) / 2 + arch;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  return (
    <section aria-label="Grouped device topology">
      <div className="panel-header">
        <h2 className="panel-title">Observed device topology</h2>
        <span className="subtle">Aggregate links only · no physical inference</span>
      </div>

      <div className="topology-frame">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="topology-svg"
          role="img"
          aria-label={`Grouped network map showing ${nodes.length} devices and ${edges.length} observed communication links`}
        >
          <defs>
            <radialGradient id="topo-halo-amber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--risk-amber)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--risk-amber)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="topo-halo-teal" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.26" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle layer rails & Title Case column headings */}
          {groups.map((g) => {
            const gx = sx(g.x);
            return (
              <g key={g.name}>
                <line
                  x1={gx}
                  y1={32}
                  x2={gx}
                  y2={H - 18}
                  stroke="var(--divider-subtle)"
                  strokeWidth="1"
                  strokeDasharray="2 6"
                  opacity="0.6"
                />
                <text
                  x={gx}
                  y={22}
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  fontSize="12.5"
                  fontFamily="var(--font-sans)"
                  fontWeight="500"
                >
                  {g.name}
                </text>
              </g>
            );
          })}

          {/* Curved aggregate links */}
          {edges.slice(0, 60).map((edge, idx) => {
            const s = nodeById.get(edge.source);
            const t = nodeById.get(edge.target);
            if (!s || !t) return null;
            const active = focusId === edge.source || focusId === edge.target;
            const isFlaggedLink = flaggedNodeIds.has(edge.source) || flaggedNodeIds.has(edge.target);
            const strokeW = 1 + (edge.count / maxEdgeCount) * 2.2;
            const d = makeCurve(sx(s.anchorX), sy(s.anchorY), sx(t.anchorX), sy(t.anchorY), idx);
            return (
              <path
                key={`${edge.source}-${edge.target}`}
                d={d}
                fill="none"
                stroke={
                  active && isFlaggedLink
                    ? "var(--risk-amber)"
                    : active
                      ? "var(--accent)"
                      : "var(--calm)"
                }
                strokeWidth={active ? Math.max(1.8, strokeW) : 1}
                strokeOpacity={active ? 0.9 : focusId ? 0.16 : 0.36}
                style={{ transition: "stroke-opacity 200ms ease, stroke 200ms ease" }}
              />
            );
          })}

          {/* Predictable device anchors with crisp text halos */}
          {nodes.map((node) => {
            const isSelected = node.id === selectedNodeId;
            const isHovered = node.id === hoveredNodeId;
            const isFlagged = flaggedNodeIds.has(node.id);
            const cx = sx(node.anchorX);
            const cy = sy(node.anchorY);
            const color = isFlagged ? "var(--risk-amber)" : isSelected || isHovered ? "var(--accent)" : "var(--calm)";
            return (
              <g
                key={node.id}
                onClick={() => onSelectNode(node.id)}
                onMouseEnter={() => setHoveredNodeId(node.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onFocus={() => setHoveredNodeId(node.id)}
                onBlur={() => setHoveredNodeId(null)}
                style={{ cursor: "pointer" }}
                role="button"
                tabIndex={0}
                aria-label={`${node.label}: ${node.eventCount} observed events${isFlagged ? ", flagged for review" : ""}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectNode(node.id);
                  }
                }}
              >
                {(isSelected || isHovered || isFlagged) && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 22 : isFlagged ? 18 : 16}
                    fill={isFlagged ? "url(#topo-halo-amber)" : "url(#topo-halo-teal)"}
                    pointerEvents="none"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 10.5 : isHovered ? 9.5 : 8}
                  fill="var(--bg-panel)"
                  stroke={color}
                  strokeWidth={isSelected || isFlagged || isHovered ? 2.3 : 1.5}
                  style={{ transition: "r 180ms ease, stroke 180ms ease" }}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected || isFlagged ? 3 : 2}
                  fill={color}
                />
                <text
                  x={cx}
                  y={cy + 25}
                  textAnchor="middle"
                  fill={isSelected || isHovered ? "var(--text-primary)" : "var(--text-secondary)"}
                  fontSize={isSelected || isHovered ? "13.5" : "13"}
                  fontFamily="var(--font-sans)"
                  fontWeight={isSelected || isHovered ? 600 : 500}
                  stroke="var(--bg-surface)"
                  strokeWidth="5.5"
                  strokeLinejoin="round"
                  style={{ paintOrder: "stroke fill" }}
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Accessible keyboard list parity */}
      <div className="device-strip" aria-label="Selectable devices">
        {nodes.map((node) => {
          const isSelected = node.id === selectedNodeId;
          const isFlagged = flaggedNodeIds.has(node.id);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectNode(node.id)}
              className={`device-chip-btn ${isSelected ? "is-selected" : ""} ${isFlagged ? "is-flagged" : ""}`}
            >
              <span>
                {isFlagged ? "▲ " : ""}
                {node.label}
              </span>
              <span className="mono subtle tabular">{node.eventCount}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
