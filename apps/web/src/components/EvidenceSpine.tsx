import type { TimelineBucket } from "../lib/demoData";

interface EvidenceSpineProps {
  buckets: TimelineBucket[];
  activeBucketIndex: number;
  onSelectBucket: (index: number) => void;
  hasTimestamps: boolean;
}

/**
 * Signature reusable horizontal time ruler aligning event ticks, deviation markers,
 * and current replay position. Fully keyboard-accessible via range slider and buttons.
 */
export function EvidenceSpine({
  buckets,
  activeBucketIndex,
  onSelectBucket,
  hasTimestamps,
}: EvidenceSpineProps) {
  const maxEvents = Math.max(1, ...buckets.map((b) => b.totalEvents));

  return (
    <div className="panel" aria-label="Evidence spine timeline">
      <div className="panel-header">
        <h2 className="panel-title">
          {hasTimestamps ? "Evidence spine · Connection activity" : "Evidence spine · Records by index"}
        </h2>
        <span className="mono subtle tabular">
          {buckets[activeBucketIndex]?.label || "00:00"} ({buckets[activeBucketIndex]?.totalEvents ?? 0} events)
        </span>
      </div>

      <div
        role="group"
        aria-label="Timeline activity buckets"
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))`,
          alignItems: "end",
          gap: "3px",
          height: "68px",
          padding: "8px 4px 4px",
          borderBottom: "1px solid var(--divider)",
          marginBottom: "10px",
        }}
      >
        {buckets.map((b, i) => {
          const heightPct = Math.max(8, Math.round((b.totalEvents / maxEvents) * 100));
          const isDev = b.deviationEvents > 0;
          const isActive = i === activeBucketIndex;
          const isPast = i <= activeBucketIndex;
          return (
            <button
              key={b.index}
              type="button"
              onClick={() => onSelectBucket(i)}
              aria-label={`Window ${b.label}: ${b.totalEvents} events${isDev ? ", deviation flagged" : ""}`}
              title={`${b.label} — ${b.totalEvents} events${isDev ? ` (${b.deviationEvents} flagged)` : ""}`}
              style={{
                padding: 0,
                border: isActive ? "1px solid var(--text-primary)" : "none",
                borderRadius: "2px 2px 0 0",
                cursor: "pointer",
                height: `${heightPct}%`,
                background: isDev
                  ? "var(--risk-amber)"
                  : isActive
                    ? "var(--accent)"
                    : isPast
                      ? "color-mix(in srgb, var(--accent) 55%, var(--bg-panel))"
                      : "var(--bg-elevated)",
                transition: "height 160ms ease, background 120ms ease",
              }}
            />
          );
        })}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <label htmlFor="evidence-spine-range" className="subtle" style={{ whiteSpace: "nowrap" }}>
          Scrub
        </label>
        <input
          id="evidence-spine-range"
          type="range"
          min={0}
          max={Math.max(0, buckets.length - 1)}
          value={activeBucketIndex}
          onChange={(e) => onSelectBucket(Number(e.target.value))}
          style={{ flex: 1, accentColor: "var(--accent)" }}
        />
        <span className="mono subtle tabular">
          {buckets[0]?.label || "00:00"} → {buckets[buckets.length - 1]?.label || "06:00"}
        </span>
      </div>
    </div>
  );
}
