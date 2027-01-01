import campusRoutineRaw from "@fixtures/campus_routine.json";
import campusDeviationRaw from "@fixtures/campus_deviation.json";
import campusSparseRaw from "@fixtures/campus_sparse.json";
import type { FixtureEvent, SyntheticFixture, TopologyEdge, TopologyNode } from "./types";

export const SYNTHETIC_FIXTURES: Record<SyntheticFixture["fixtureId"], SyntheticFixture> = {
  campus_routine: campusRoutineRaw as SyntheticFixture,
  campus_deviation: campusDeviationRaw as SyntheticFixture,
  campus_sparse: campusSparseRaw as SyntheticFixture,
};

export const FIXTURE_LIST: SyntheticFixture[] = [
  SYNTHETIC_FIXTURES.campus_deviation,
  SYNTHETIC_FIXTURES.campus_routine,
  SYNTHETIC_FIXTURES.campus_sparse,
];

export function deriveTopologyAtCursor(
  fixture: SyntheticFixture,
  cursorIndex: number,
): { nodes: TopologyNode[]; edges: TopologyEdge[] } {
  const counts = new Map<string, number>();
  const edgeMap = new Map<string, { source: string; target: string; count: number; totalBytes: number }>();

  const slice = fixture.events.slice(0, Math.max(1, cursorIndex + 1));
  for (const ev of slice) {
    counts.set(ev.originAlias, (counts.get(ev.originAlias) || 0) + 1);
    counts.set(ev.responderAlias, (counts.get(ev.responderAlias) || 0) + 1);
    const key = `${ev.originAlias}->${ev.responderAlias}`;
    const existing = edgeMap.get(key) || {
      source: ev.originAlias,
      target: ev.responderAlias,
      count: 0,
      totalBytes: 0,
    };
    existing.count += 1;
    existing.totalBytes += (ev.origBytes || 0) + (ev.respBytes || 0);
    edgeMap.set(key, existing);
  }

  const nodes: TopologyNode[] = fixture.devices.map((d) => ({
    id: d.id,
    label: d.label,
    groupName: d.group,
    role: d.role,
    anchorX: d.anchorX,
    anchorY: d.anchorY,
    eventCount: counts.get(d.id) || 0,
  }));

  return {
    nodes,
    edges: Array.from(edgeMap.values()).sort((a, b) => b.count - a.count),
  };
}

export interface TimelineBucket {
  index: number;
  offsetSeconds: number;
  label: string;
  totalEvents: number;
  deviationEvents: number;
  totalBytes: number;
}

export function computeTimelineBuckets(events: FixtureEvent[], bucketCount = 36): TimelineBucket[] {
  const maxOffset = Math.max(600, ...events.map((e) => e.offsetSeconds || 0));
  const width = maxOffset / bucketCount;
  const buckets: TimelineBucket[] = Array.from({ length: bucketCount }, (_, i) => {
    const off = Math.round(i * width);
    const h = Math.floor(off / 3600);
    const m = Math.floor((off % 3600) / 60);
    return {
      index: i,
      offsetSeconds: off,
      label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      totalEvents: 0,
      deviationEvents: 0,
      totalBytes: 0,
    };
  });

  for (const ev of events) {
    const bi = Math.min(bucketCount - 1, Math.max(0, Math.floor((ev.offsetSeconds || 0) / width)));
    buckets[bi].totalEvents += 1;
    if (ev.syntheticLabel && ev.syntheticLabel !== "routine" && ev.syntheticLabel !== "synthetic_sparse") {
      buckets[bi].deviationEvents += 1;
    }
    buckets[bi].totalBytes += (ev.origBytes || 0) + (ev.respBytes || 0);
  }
  return buckets;
}

export function deriveSyntheticObservations(fixture: SyntheticFixture) {
  if (fixture.fixtureId === "campus_deviation") {
    return [
      {
        id: "obs-dev-07",
        deviceId: "dev-07",
        label: "Device 07",
        offsetSeconds: 11880,
        timeLabel: "03:18",
        status: "requires_review" as const,
        title: "Statistical deviation",
        signal: "Elevated outbound bytes and connection burst",
        modelOutput: "Novelty percentile 0.99 (reference-relative, not attack probability)",
        alternative: "Legitimate scheduled telemetry sync or camera buffer flush",
        explanation:
          "Observed 14 outbound TCP connections within one 10-minute window (~4.8 KB avg origBytes) compared with routine baseline median of 1–2 connections. Review source records before concluding risk.",
        citations: fixture.events
          .filter((e) => e.originAlias === "dev-07" && e.syntheticLabel === "synthetic_deviation")
          .slice(0, 4)
          .map((e) => e.recordId),
      },
      {
        id: "obs-dev-04",
        deviceId: "dev-04",
        label: "Device 04",
        offsetSeconds: 15660,
        timeLabel: "04:21",
        status: "review_optional" as const,
        title: "Timing shift",
        signal: "Extra UDP/NTP synchronization burst",
        modelOutput: "Moderate novelty percentile 0.93",
        alternative: "Clock drift recovery or maintenance window",
        explanation:
          "Six closely spaced NTP requests from Device 04 to Device 10. Lower priority than Device 07; confirm maintenance schedule.",
        citations: fixture.events
          .filter((e) => e.originAlias === "dev-04" && e.syntheticLabel === "synthetic_timing_shift")
          .slice(0, 3)
          .map((e) => e.recordId),
      },
    ];
  }
  if (fixture.fixtureId === "campus_sparse") {
    return [
      {
        id: "obs-sparse-01",
        deviceId: "dev-01",
        label: "Multiple devices",
        offsetSeconds: 0,
        timeLabel: "Index 00",
        status: "insufficient_evidence" as const,
        title: "Insufficient evidence",
        signal: "Missing timestamps and byte counters",
        modelOutput: "Abstained — coverage gate failed",
        alternative: "Incomplete upstream log export or sensor dropout",
        explanation:
          "Approximately 33% of records lack timestamps and 20% lack byte counts. Nodeveil keeps missing values explicitly unknown rather than coercing them to zero.",
        citations: fixture.events.slice(0, 3).map((e) => e.recordId),
      },
    ];
  }
  return [];
}
