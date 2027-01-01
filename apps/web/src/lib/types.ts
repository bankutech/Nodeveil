export interface FixtureDevice {
  id: string;
  label: string;
  group: string;
  role: string;
  anchorX: number;
  anchorY: number;
}

export interface FixtureEvent {
  recordId: string;
  rowIndex: number;
  eventTimeUtc: string | null;
  offsetSeconds: number;
  originAlias: string;
  responderAlias: string;
  protocol: string;
  serviceCategory: string | null;
  durationSeconds: number | null;
  origBytes: number | null;
  respBytes: number | null;
  origPackets: number | null;
  respPackets: number | null;
  connectionState: string | null;
  syntheticLabel?: string | null;
}

export interface SyntheticFixture {
  fixtureId: "campus_routine" | "campus_deviation" | "campus_sparse";
  title: string;
  summary: string;
  lane: "synthetic";
  seed: number;
  generatorVersion: string;
  hasTimestamps: boolean;
  durationSeconds: number;
  devices: FixtureDevice[];
  expectedFindingsCount: number;
  limitations: string[];
  events: FixtureEvent[];
}

export interface EvidenceItem {
  id: string;
  feature: string;
  value: number | null;
  unit: string;
  referenceMedian?: number | null;
  referenceP95?: number | null;
  robustZ?: number | null;
  sourceRecordIds: string[];
}

export interface TopologyNode {
  id: string;
  label: string;
  groupName: string;
  role: string;
  anchorX: number;
  anchorY: number;
  eventCount: number;
}

export interface TopologyEdge {
  source: string;
  target: string;
  count: number;
  totalBytes: number;
}

export interface ExplanationResult {
  schema_version: string;
  mode: string;
  reason_code: string;
  summary: string;
  observations: Array<{ claim: string; evidence_ids: string[] }>;
  uncertainty_reason?: string;
  recommended_action_enum: string;
  abstain: boolean;
  limitations: string[];
  rejectedReasons?: string[];
}

export interface AuthUser {
  id: string;
  username: string;
  role: "owner" | "analyst" | "viewer";
  workspaceId: string;
}

export interface ApiProblem {
  code: string;
  message: string;
  requestId?: string;
}
