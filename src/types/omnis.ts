export type OmnisTab =
  | 'CHAT'
  | 'NEXUS'
  | 'DASHBOARD'
  | 'GUIDE'
  | 'GOALS'
  | 'SCENARIOS'
  | 'ARTIFACTS'
  | 'MEMORY'
  | 'ANALYTICS'
  | 'ADMIN'
  | 'NODES'
  | 'MATRIX'
  | 'TELEMETRY'
  | 'TEST_SEMANTIC'
  | 'DEV_PROMPT_LAB'
  | 'CAUSAL_SIMULATOR'
  | 'DIALECTICS'
  | 'PRODUCTION_AUDIT'
  | 'TENSOR_OVERSIGHT'
  | 'SETTINGS'
  | 'PROFILE'
  | 'REPUTATION'
  | 'APEX_DASHBOARD'
  | 'MULTI_AGENT_DEBATE'
  | 'SYNC_LOGS'
  | 'CORE_TELEMETRY';

export type DomainKey = 'SYS' | 'ECON' | 'PSYCH' | 'ECO' | 'LAW' | 'SEC' | 'PHYS' | 'SOC';

export type UserRole = 'STANDARD_USER' | 'ADMIN_OPERATOR';
export type UserExperienceMode = 'STANDARD' | 'EXPERT';
export type AppLanguage = 'CS' | 'EN';
export type GateId = 'G1' | 'G2' | 'G3' | 'G4' | 'G5' | 'G6';
export type PriorityProfile = 'Balanced Core' | 'High Sec & Phys' | 'Lean Econ';
export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface DomainScores {
  SYS: number;
  ECON: number;
  PSYCH: number;
  ECO: number;
  LAW: number;
  SEC: number;
  PHYS: number;
  SOC: number;
}

export interface OmnisRecord {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  cognitiveProcess?: string;
  domain: string;
  timestamp: number;
  valSys: number;
  valEcon: number;
  valPsych: number;
  valEco: number;
  valLaw: number;
  valSec: number;
  valPhys: number;
  valSoc: number;
  compositeScore: number;
  modelUsed?: string;
  latencyMs?: number;
  followUpQuestions?: string[];
  suggestedClarifications?: string[];
  isSyncedToPostgres: boolean;
  zkCommitmentHash?: string;
}

export interface ConversationThread {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface OmnisTask {
  id: string;
  title: string;
  completed: boolean;
  domain: DomainKey;
}

export interface OmnisGoal {
  id: string;
  title: string;
  description: string;
  status: 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';
  progress: number;
  targetDomain: DomainKey;
  createdAt: number;
  tasks: OmnisTask[];
}

export type ArtifactType = 'ARCHITECTURE' | 'CAUSAL_REPORT' | 'CODE' | 'AUDIT' | 'STRATEGY';

export interface OmnisArtifact {
  id: string;
  title: string;
  type: ArtifactType;
  domain: DomainKey;
  content: string;
  createdAt: number;
  hash: string;
}

export interface MemoryFragment {
  id: string;
  title: string;
  summary: string;
  domain: DomainKey;
  importance: number;
  createdAt: number;
  consolidated: boolean;
}

export interface TelemetryEvent {
  id: string;
  timestamp: number;
  type: 'INFO' | 'WARNING' | 'ERROR';
  component: string;
  message: string;
  metadata?: string;
}

export interface SyncOutboxItem {
  id: string;
  entityType: 'RECORD' | 'GOAL' | 'ARTIFACT' | 'LEDGER';
  payloadSummary: string;
  status: 'PENDING' | 'SYNCED' | 'RETRY_429' | 'FAILED';
  attempts: number;
  createdAt: number;
  lastAttemptAt?: number;
}

export interface GateAuditRecord {
  gateId: GateId;
  passed: boolean;
  norm: string;
  sanitizedSummary: string;
  reason: string;
  auditHash: string;
  timestampMs: number;
}

export interface GateEvaluationResult {
  approved: boolean;
  refusingGate?: GateId;
  refusalReason?: string;
  sanitizedQuery: string;
  sanitizedWeights: DomainScores;
  shannonEntropy: number;
  auditTrail: GateAuditRecord[];
  chainCommitmentHash: string;
  overridden?: boolean;
}

export interface ZkLedgerEntry {
  index: number;
  timestamp: number;
  queryPreview: string;
  rSystemic: number;
  tier: string;
  nonce: string;
  overrideActive: boolean;
  prevHash: string;
  commitmentHash: string;
}

export interface CausalNode {
  id: DomainKey;
  name: string;
  nameEn: string;
  description: string;
  color: string;
  x: number;
  y: number;
}

export interface CausalEdge {
  sourceId: DomainKey;
  targetId: DomainKey;
  weight: number;
  rationale: string;
}

export interface NodeInterventionResult {
  nodeId: DomainKey;
  nodeName: string;
  color: string;
  observedValue: number;
  interventionalValue: number;
  delta: number;
  isDirectlyIntervened: boolean;
  impactClassification: string;
}

export interface CausalSimulationState {
  activeInterventions: Partial<Record<DomainKey, number>>;
  nodeResults: NodeInterventionResult[];
  severedEdges: string[]; // "SRC->DST"
  systemicResilienceScore: number;
  cascadeRiskIndex: number;
  percolationScore: number;
  isCriticalThresholdTripped: boolean;
  activePresetName?: string;
}

export interface DialecticPerspective {
  agentName: string;
  roleTitle: string;
  viewpoint: string;
  divergenceScore: number;
  epistemicConfidence: number;
  keyCounterpoints: string[];
}

export interface DialecticSynthesis {
  id: string;
  coreThesis: string;
  antithesisSummary: string;
  synthesizedResolution: string;
  systemicResilienceScore: number;
  epistemicUncertainty: number;
  consensusIndex: number;
  perspectives: DialecticPerspective[];
  actionableGuidelines: string[];
  timestamp: number;
  proxyUnavailable?: boolean;
}

export interface NexusAgentResult {
  agentId: string;
  text: string;
}

export interface NexusSessionResult {
  id: string;
  query: string;
  agents: string[];
  agentMessages: NexusAgentResult[];
  coreSynthesis: string;
  timestamp: number;
}

export interface UserProfile {
  username: string;
  displayName: string;
  role: UserRole;
  approvalStatus: 'APPROVED' | 'PENDING_APPROVAL';
  reputationXp: number;
  unlockedBadges: string[];
}

export interface PendingGatewayReview {
  originalQuery: string;
  optimizedQuery: string;
  evaluation: GateEvaluationResult;
}

export interface HealthSnapshot {
  status: string;
  version: string;
  engine: string;
  geminiConfigured: boolean;
  activeModel: string;
  autoFallback?: boolean;
  keyPoolSize?: number;
  availableModelsCount?: number;
  circuitState?: CircuitBreakerState;
  cooldownRemainingSeconds?: number;
  degradedMode?: boolean;
  uptimeMs: number;
  latencyMs: number;
  timestamp: number;
}

export type ModelAvailabilityStatus =
  | 'UNPROBED'
  | 'AVAILABLE'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'AUTH_ERROR'
  | 'NOT_CONFIGURED';

export interface ModelAvailabilityEntry {
  id: string;
  label: string;
  tier: string;
  description: string;
  status: ModelAvailabilityStatus;
  httpCode: number | null;
  latencyMs: number | null;
  checkedAt: number | null;
  lastSuccessAt: number | null;
  error: string | null;
  discoveredUpstream: boolean;
  viaEndpoint: 'interactions' | 'models.generateContent' | null;
}

export interface KeySlotSummary {
  slotName: string;
  envVar: string;
  maskedPreview: string;
  status: 'READY' | 'ACTIVE' | 'RATE_LIMITED' | 'AUTH_ERROR';
  lastUsedAt: number | null;
  lastHttpCode: number | null;
  lastError: string | null;
  cooldownRemainingSeconds: number;
}

export interface ModelPingLog {
  id: string;
  timestamp: number;
  endpoint: string;
  model: string;
  keySlot: string;
  status: ModelAvailabilityStatus;
  httpCode: number | null;
  latencyMs: number;
  details: string;
}

export interface ServerBreakerSnapshot {
  state: CircuitBreakerState;
  failureCount: number;
  failureThreshold: number;
  cooldownRemainingSeconds: number;
  lastError: string | null;
  lastStatusCode: number | null;
  retryAfterSeconds: number | null;
}

export interface ModelsRegistrySnapshot {
  activeModel: string;
  autoFallback: boolean;
  geminiConfigured: boolean;
  keyPoolSize: number;
  lastKeySlotUsed: string | null;
  keySlots: KeySlotSummary[];
  availableModelsCount: number;
  models: ModelAvailabilityEntry[];
  discoveredUpstreamModels: string[];
  breaker: ServerBreakerSnapshot;
  pingLogs: ModelPingLog[];
  timestamp: number;
  probed?: boolean;
  probedCount?: number;
  reason?: string;
}

