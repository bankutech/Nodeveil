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
  const midEvents = Math.round(maxEvents / 2);
  const activeBucket = buckets[activeBucketIndex];
  const cursorPct =
    buckets.length > 1 ? ((activeBucketIndex + 0.5) / buckets.length) * 100 : 50;

  const axisTickIndices =
    buckets.length >= 5
      ? [0, Math.floor((buckets.length - 1) * 0.25), Math.floor((buckets.length - 1) * 0.5), Math.floor((buckets.length - 1) * 0.75), buckets.length - 1]
      : [0, Math.max(0, buckets.length - 1)];

  return (
    <section aria-label="Evidence spine timeline">
      <div className="panel-header">
        <div style={{ display: "flex", alignItems: "baseline", gap: "14px", flexWrap: "wrap" }}>
          <h2 className="panel-title">
            {hasTimestamps ? "Evidence spine" : "Evidence spine · By index"}
          </h2>
          <div className="spine-legend" aria-hidden="true">
            <span className="legend-swatch">
              <span className="legend-box" style={{ background: "color-mix(in srgb, var(--accent) 65%, var(--bg-panel))" }} />
              Baseline
            </span>
            <span className="legend-swatch">
              <span className="legend-box" style={{ background: "var(--risk-amber)" }} />
              Deviation
            </span>
          </div>
        </div>
        <span className="mono subtle tabular">
          {hasTimestamps
            ? `${activeBucket?.label || "00:00"} UTC`
            : `Window ${activeBucketIndex + 1}`}{" "}
          · {activeBucket?.totalEvents ?? 0} events
        </span>
      </div>

      <div className="spine-chart-wrap">
        <div className="spine-y-axis" aria-hidden="true">
          <span>{maxEvents}</span>
          <span>{midEvents}</span>
          <span>0</span>
        </div>
        <div className="spine-plot">
          <div
            className="spine-cursor-line"
            style={{ left: `${cursorPct.toFixed(2)}%` }}
            aria-hidden="true"
          />
          <div
            role="group"
            aria-label="Timeline activity buckets"
            className="spine-bars"
            style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
          >
            {buckets.map((b, i) => {
              const heightPct = b.totalEvents === 0 ? 4 : Math.max(10, Math.round((b.totalEvents / maxEvents) * 100));
              const isDev = b.deviationEvents > 0;
              const isActive = i === activeBucketIndex;
              const isPast = i <= activeBucketIndex;
              return (
                <button
                  key={b.index}
                  type="button"
                  className={`spine-bar ${isActive ? "is-active" : ""}`}
                  onClick={() => onSelectBucket(i)}
                  aria-label={`Window ${b.label}: ${b.totalEvents} events${isDev ? ", deviation flagged" : ""}`}
                  title={`${b.label} — ${b.totalEvents} events${isDev ? ` (${b.deviationEvents} flagged)` : ""}`}
                  style={{
                    height: `${heightPct}%`,
                    opacity: isActive ? 1 : isPast ? 0.94 : 0.72,
                    background: isDev
                      ? "var(--risk-amber)"
                      : isActive
                        ? "var(--accent)"
                        : isPast
                          ? "color-mix(in srgb, var(--accent) 62%, var(--bg-panel))"
                          : "color-mix(in srgb, var(--divider) 38%, var(--bg-elevated))",
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      <div className="spine-axis-ticks" aria-hidden="true">
        <span />
        <div className="spine-ticks-row">
          {axisTickIndices.map((idx) => (
            <span key={idx}>{hasTimestamps ? buckets[idx]?.label || "00:00" : `#${idx + 1}`}</span>
          ))}
        </div>
      </div>

      <div className="spine-scrubber-row">
        <label htmlFor="evidence-spine-range" className="subtle" style={{ whiteSpace: "nowrap" }}>
          Scrub
        </label>
        <input
          id="evidence-spine-range"
          type="range"
          className="spine-range"
          min={0}
          max={Math.max(0, buckets.length - 1)}
          value={activeBucketIndex}
          onChange={(e) => onSelectBucket(Number(e.target.value))}
          aria-valuetext={`${activeBucket?.label || "00:00"} — ${activeBucket?.totalEvents ?? 0} events`}
        />
        <span className="mono subtle tabular" style={{ whiteSpace: "nowrap" }}>
          {hasTimestamps
            ? `${buckets[0]?.label || "00:00"} → ${buckets[buckets.length - 1]?.label || "05:49"}`
            : `#1 → #${buckets.length}`}
        </span>
      </div>
    </section>
  );
}
