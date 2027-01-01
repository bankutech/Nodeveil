import { useEffect, useMemo, useRef, useState } from "react";
import { computeTimelineBuckets, SYNTHETIC_FIXTURES } from "../lib/demoData";

/**
 * Signature landing hero driven by actual campus_deviation synthetic fixture buckets.
 * Plays a calm 5-second observation sequence once automatically, settles at Device 07's
 * 03:18 deviation window, reacts subtly to pointer/touch with spring return, and honors
 * prefers-reduced-motion.
 */
export function HeroReplayCanvas() {
  const fixture = SYNTHETIC_FIXTURES.campus_deviation;
  const buckets = useMemo(() => computeTimelineBuckets(fixture.events, 36), [fixture]);

  const maxTotal = useMemo(() => Math.max(1, ...buckets.map((b) => b.totalEvents)), [buckets]);
  const peakIndex = useMemo(() => {
    let best = 0;
    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i].deviationEvents > buckets[best].deviationEvents) best = i;
    }
    return best;
  }, [buckets]);

  const [progress, setProgress] = useState(1); // 0..1 playback sweep
  const [selectedIdx, setSelectedIdx] = useState(peakIndex);
  const [isPlaying, setIsPlaying] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);

  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const startPlayback = () => {
    if (reducedMotion) {
      setProgress(1);
      setSelectedIdx(peakIndex);
      setIsPlaying(false);
      return;
    }
    setProgress(0);
    setIsPlaying(true);
    const start = performance.now();
    const durationMs = 4600;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      setProgress(t);
      const idx = Math.min(buckets.length - 1, Math.floor(t * peakIndex * 1.15));
      if (t < 0.85) {
        setSelectedIdx(Math.min(peakIndex, idx));
      } else {
        setSelectedIdx(peakIndex);
      }
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setIsPlaying(false);
      }
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (!reducedMotion) {
      startPlayback();
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const W = 640;
  const H = 340;
  const padL = 28;
  const padR = 24;
  const padT = 36;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xOf = (i: number) => padL + (i / (buckets.length - 1)) * plotW;

  // Build 3 distinct real data-derived wave ribbons (total activity, byte load, deviation lane)
  const buildPath = (fn: (b: (typeof buckets)[number], i: number) => number) => {
    const pts = buckets.map((b, i) => [xOf(i), fn(b, i)] as const);
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = (prev[0] + curr[0]) / 2;
      d += ` C ${cx.toFixed(1)} ${prev[1].toFixed(1)}, ${cx.toFixed(1)} ${curr[1].toFixed(1)}, ${curr[0].toFixed(1)} ${curr[1].toFixed(1)}`;
    }
    return d;
  };

  const maxBytes = useMemo(() => Math.max(1, ...buckets.map((b) => b.totalBytes)), [buckets]);
  const mainLine = useMemo(
    () => buildPath((b) => padT + plotH * 0.78 - (b.totalEvents / maxTotal) * plotH * 0.56),
    [buckets, maxTotal],
  );
  const calmLine = useMemo(
    () => buildPath((b, i) => padT + plotH * 0.85 - (b.totalBytes / maxBytes) * plotH * 0.42 + Math.sin(i * 0.5) * 3),
    [buckets, maxBytes],
  );
  const devLine = useMemo(
    () => buildPath((b) => padT + plotH * 0.9 - (b.deviationEvents / Math.max(1, maxTotal)) * plotH * 0.72),
    [buckets, maxTotal],
  );

  const selected = buckets[selectedIdx] || buckets[peakIndex];
  const selX = xOf(selectedIdx);
  const selY = padT + plotH * 0.78 - (selected.totalEvents / maxTotal) * plotH * 0.56;
  const hasDeviation = selected.deviationEvents > 0;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 5, y: ny * 4 });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * W;
    const ratio = Math.min(1, Math.max(0, (relX - padL) / plotW));
    const idx = Math.round(ratio * (buckets.length - 1));
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setIsPlaying(false);
    setProgress(1);
    setSelectedIdx(idx);
  };

  const cardLeftPct = selectedIdx > buckets.length * 0.58 ? "auto" : "min(56%, calc(var(--sel-x) + 14px))";
  const cardRightPct = selectedIdx > buckets.length * 0.58 ? "16px" : "auto";

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        position: "relative",
        borderRadius: "8px",
        border: "1px solid var(--divider)",
        background: "linear-gradient(180deg, var(--bg-surface) 0%, var(--bg-base) 100%)",
        padding: "16px 16px 12px",
        overflow: "hidden",
        transform: reducedMotion
          ? undefined
          : `perspective(1000px) rotateY(${tilt.x * 0.4}deg) rotateX(${-tilt.y * 0.35}deg)`,
        transition: tilt.x === 0 && tilt.y === 0 ? "transform 420ms cubic-bezier(0.22,1,0.36,1)" : "transform 90ms linear",
      }}
      aria-label="Interactive synthetic telemetry replay diagram"
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "8px",
          gap: "12px",
        }}
      >
        <span className="mono" style={{ fontSize: "11px", color: "var(--text-muted)", letterSpacing: "0.06em" }}>
          AUTHORIZED REPLAY / SYNTHETIC FIXTURE
        </span>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={startPlayback}
          aria-label={isPlaying ? "Restart synthetic replay sequence" : "Replay synthetic sequence"}
          style={{ fontSize: "12px", fontFamily: "var(--font-mono)" }}
        >
          {isPlaying ? "Replaying…" : "↻ Replay"}
        </button>
      </div>

      <div style={{ position: "relative" }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: "100%", height: "auto", display: "block", cursor: "crosshair" }}
          onClick={handleSvgClick}
          role="img"
          aria-label={`Timeline waveform of ${fixture.events.length} synthetic events. Selected window ${selected.label} UTC with ${selected.totalEvents} events${hasDeviation ? ", deviation flagged on Device 07" : ""}.`}
        >
          <defs>
            <clipPath id="hero-sweep-clip">
              <rect x="0" y="0" width={padL + plotW * progress + 12} height={H} />
            </clipPath>
          </defs>

          {/* Subtle instrument grid */}
          {Array.from({ length: 7 }, (_, i) => {
            const gx = padL + (i / 6) * plotW;
            return <line key={`vx-${i}`} x1={gx} y1={padT} x2={gx} y2={H - padB} stroke="var(--divider-subtle)" strokeWidth="1" />;
          })}
          {Array.from({ length: 5 }, (_, i) => {
            const gy = padT + (i / 4) * plotH;
            return <line key={`hy-${i}`} x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="var(--divider-subtle)" strokeWidth="1" />;
          })}

          {/* Multi-lane waveforms */}
          <g clipPath="url(#hero-sweep-clip)">
            <path d={calmLine} fill="none" stroke="var(--calm)" strokeWidth="1.6" strokeOpacity="0.6" />
            <path d={devLine} fill="none" stroke="var(--risk-amber)" strokeWidth="1.8" strokeOpacity="0.72" />
            <path d={mainLine} fill="none" stroke="var(--accent)" strokeWidth="2.2" />

            {/* Real bucket event dots */}
            {buckets.map((b, i) => {
              if (i % 4 !== 0 && b.deviationEvents === 0) return null;
              const bx = xOf(i);
              const by = padT + plotH * 0.78 - (b.totalEvents / maxTotal) * plotH * 0.56;
              return (
                <circle
                  key={b.index}
                  cx={bx}
                  cy={by}
                  r={b.deviationEvents > 0 ? 3.2 : 2.1}
                  fill={b.deviationEvents > 0 ? "var(--risk-amber)" : "var(--accent)"}
                  opacity={b.deviationEvents > 0 ? 0.95 : 0.75}
                />
              );
            })}
          </g>

          {/* Selected evidence spine marker */}
          <line
            x1={selX}
            y1={padT - 8}
            x2={selX}
            y2={H - padB}
            stroke={hasDeviation ? "var(--risk-amber)" : "var(--accent)"}
            strokeWidth="1.6"
            strokeDasharray="4 4"
          />
          <circle
            cx={selX}
            cy={selY}
            r="9"
            fill={hasDeviation ? "rgba(243,195,107,0.22)" : "rgba(101,209,195,0.22)"}
          />
          <circle
            cx={selX}
            cy={selY}
            r="4.5"
            fill="var(--bg-base)"
            stroke={hasDeviation ? "var(--risk-amber)" : "var(--accent)"}
            strokeWidth="2.2"
          />

          {/* Time axis labels */}
          {["00:00", "01:30", "03:00", "04:30", "06:00"].map((lbl, i) => (
            <text
              key={lbl}
              x={padL + (i / 4) * plotW}
              y={H - 16}
              textAnchor={i === 0 ? "start" : i === 4 ? "end" : "middle"}
              fill="var(--text-muted)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {lbl}
            </text>
          ))}
        </svg>

        {/* Evidence Selected callout — grounded in actual bucket values */}
        <div
          className="hero-evidence-callout"
          style={{
            ["--sel-left" as string]: cardLeftPct,
            ["--sel-right" as string]: cardRightPct,
            ["--sel-x" as string]: `${((selX / W) * 100).toFixed(1)}%`,
            border: `1px solid ${hasDeviation ? "rgba(243,195,107,0.55)" : "var(--divider)"}`,
          }}
        >
          <div className="mono" style={{ fontSize: "10px", color: "var(--text-muted)", letterSpacing: "0.06em" }}>
            EVIDENCE SELECTED · {selected.label}
          </div>
          <div style={{ fontSize: "16px", fontWeight: 600, marginTop: "2px" }}>
            {hasDeviation ? "Device 07" : "Routine window"}
          </div>
          <div className="tabular" style={{ fontSize: "12.5px", color: "var(--text-secondary)", marginTop: "2px" }}>
            {selected.totalEvents} events · {(selected.totalBytes / 1024).toFixed(1)} KB
          </div>
          <div
            className="mono"
            style={{
              fontSize: "11px",
              marginTop: "5px",
              color: hasDeviation ? "var(--risk-amber)" : "var(--accent)",
              whiteSpace: "nowrap",
            }}
          >
            {hasDeviation ? "▲ Deviation · Review required" : "● Within baseline envelope"}
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "4px", fontSize: "12px", color: "var(--text-muted)" }}>
        <span>Click anywhere on the ruler to inspect a 10-minute window.</span>
        <span className="mono tabular">{fixture.events.length} synthetic records</span>
      </div>
    </div>
  );
}
