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
 * Edges reflect aggregate observed communication, never inferred physical cables.
 */
export function TopologyMap({
  nodes,
  edges,
  selectedNodeId,
  flaggedNodeIds = new Set(),
  onSelectNode,
}: TopologyMapProps) {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const W = 680;
  const H = 310;
  const sx = (pct: number) => (pct / 100) * W;
  const sy = (pct: number) => (pct / 100) * H;

  const groups = [
    { name: "SENSORS", x: 14 },
    { name: "CONTROLLERS", x: 38 },
    { name: "EDGE NODES", x: 64 },
    { name: "GATEWAYS", x: 86 },
  ];

  const maxEdgeCount = Math.max(1, ...edges.map((e) => e.count));

  return (
    <div className="panel" aria-label="Grouped device topology">
      <div className="panel-header">
        <h2 className="panel-title">Observed device topology</h2>
        <span className="subtle">Aggregate connections only · no physical inference</span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block", background: "var(--bg-base)", borderRadius: "6px", border: "1px solid var(--divider-subtle)" }}
        role="img"
        aria-label={`Grouped network map showing ${nodes.length} devices and ${edges.length} observed communication links`}
      >
        {groups.map((g) => (
          <text
            key={g.name}
            x={sx(g.x)}
            y={22}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="0.08em"
          >
            {g.name}
          </text>
        ))}

        {/* Observed aggregate links */}
        {edges.slice(0, 60).map((edge) => {
          const s = nodeById.get(edge.source);
          const t = nodeById.get(edge.target);
          if (!s || !t) return null;
          const active = selectedNodeId === edge.source || selectedNodeId === edge.target;
          const isFlaggedLink = flaggedNodeIds.has(edge.source) || flaggedNodeIds.has(edge.target);
          const strokeW = 1 + (edge.count / maxEdgeCount) * 2.6;
          return (
            <line
              key={`${edge.source}-${edge.target}`}
              x1={sx(s.anchorX)}
              y1={sy(s.anchorY)}
              x2={sx(t.anchorX)}
              y2={sy(t.anchorY)}
              stroke={
                active && isFlaggedLink
                  ? "var(--risk-amber)"
                  : active
                    ? "var(--accent)"
                    : "var(--divider)"
              }
              strokeWidth={active ? Math.max(1.8, strokeW) : 1}
              strokeOpacity={active ? 0.92 : 0.45}
            />
          );
        })}

        {/* Predictable device anchors */}
        {nodes.map((node) => {
          const isSelected = node.id === selectedNodeId;
          const isFlagged = flaggedNodeIds.has(node.id);
          const cx = sx(node.anchorX);
          const cy = sy(node.anchorY);
          const color = isFlagged ? "var(--risk-amber)" : isSelected ? "var(--accent)" : "var(--calm)";
          return (
            <g
              key={node.id}
              onClick={() => onSelectNode(node.id)}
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
              {(isSelected || isFlagged) && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 17 : 13}
                  fill={isFlagged ? "rgba(243,195,107,0.16)" : "rgba(101,209,195,0.16)"}
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 10 : 8}
                fill="var(--bg-panel)"
                stroke={color}
                strokeWidth={isSelected || isFlagged ? 2.4 : 1.6}
              />
              <text
                x={cx}
                y={cy + 24}
                textAnchor="middle"
                fill={isSelected ? "var(--text-primary)" : "var(--text-secondary)"}
                fontSize="11"
                fontFamily="var(--font-sans)"
                fontWeight={isSelected ? 600 : 400}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Accessible keyboard list parity */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px",
          marginTop: "10px",
        }}
        aria-label="Selectable devices"
      >
        {nodes.map((node) => {
          const isSelected = node.id === selectedNodeId;
          const isFlagged = flaggedNodeIds.has(node.id);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => onSelectNode(node.id)}
              className="btn btn-sm"
              style={{
                borderColor: isSelected
                  ? "var(--accent)"
                  : isFlagged
                    ? "var(--risk-amber)"
                    : "var(--divider-subtle)",
                background: isSelected
                  ? "var(--accent-soft)"
                  : isFlagged
                    ? "var(--risk-amber-soft)"
                    : "var(--bg-base)",
                fontSize: "12px",
              }}
            >
              <span>{isFlagged ? "▲ " : ""}{node.label}</span>
              <span className="mono subtle tabular">{node.eventCount}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
