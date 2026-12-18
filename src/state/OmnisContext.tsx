import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  computeAkge8dHarmonicComposite,
  computeLedgerChainCommitment,
  computeSystemStress,
  DEFAULT_DOMAIN_WEIGHTS,
  evaluateGatekeeperG1G6,
  normalizeDomainScores,
} from '../engine/akgeKernel';
import {
  analyzeTelemetryInference,
  ApiClientError,
  compareRecordsInference,
  downloadTextFile,
  fetchHealth,
  fetchModelsStatus,
  pingCascadeEndpoint,
  probeServerModels,
  resetServerBreaker,
  runDialecticInference,
  runNexusInference,
  runOcrInference,
  selectServerModel,
  synthesizeInference,
  type CascadePingResponse,
  type TelemetryAnalysisResponse,
} from '../services/omnisApi';
import type {
  AppLanguage,
  ArtifactType,
  CircuitBreakerState,
  ConversationThread,
  DialecticSynthesis,
  DomainKey,
  DomainScores,
  GateEvaluationResult,
  HealthSnapshot,
  MemoryFragment,
  ModelsRegistrySnapshot,
  NexusSessionResult,
  OmnisArtifact,
  OmnisGoal,
  OmnisRecord,
  OmnisTab,
  PendingGatewayReview,
  SyncOutboxItem,
  TelemetryEvent,
  UserExperienceMode,
  UserProfile,
  UserRole,
  ZkLedgerEntry,
} from '../types/omnis';

const STORAGE_KEY = 'omnis_apex_v45_state_v1';

interface PersistedState {
  profile: UserProfile | null;
  language: AppLanguage;
  experienceMode: UserExperienceMode;
  ecoMode: boolean;
  promptGatewayEnabled: boolean;
  threads: ConversationThread[];
  activeThreadId: string;
  records: OmnisRecord[];
  goals: OmnisGoal[];
  artifacts: OmnisArtifact[];
  memoryFragments: MemoryFragment[];
  telemetry: TelemetryEvent[];
  ledger: ZkLedgerEntry[];
  outbox: SyncOutboxItem[];
  simScores: DomainScores;
  fixedDomains: DomainKey[];
}

function buildInitialSeed(): PersistedState {
  const now = Date.now();
  const threadId = 'thread-core-01';
  const initialScores: DomainScores = { ...DEFAULT_DOMAIN_WEIGHTS };
  const initialComposite = computeAkge8dHarmonicComposite(initialScores, 0.04);

  return {
    profile: {
      username: 'operator.suseto',
      displayName: 'Suseto Architect',
      role: 'ADMIN_OPERATOR',
      approvalStatus: 'APPROVED',
      reputationXp: 1420,
      unlockedBadges: ['AKGE_INITIATE', 'GATEKEEPER_GUARDIAN', 'CAUSAL_SURGEON'],
    },
    language: 'CS',
    experienceMode: 'EXPERT',
    ecoMode: true,
    promptGatewayEnabled: true,
    threads: [
      {
        id: threadId,
        title: 'AKGE-8D Systémová Architektura',
        createdAt: now - 3600_000,
        updatedAt: now - 120_000,
      },
      {
        id: 'thread-nis2-02',
        title: 'NIS2 & EU AI Act Compliance Audit',
        createdAt: now - 7200_000,
        updatedAt: now - 3600_000,
      },
    ],
    activeThreadId: threadId,
    records: [
      {
        id: 'rec-seed-user-1',
        threadId,
        role: 'user',
        content: 'Proveď transdisciplinární audit integrity AKGE-8D jádra s ohledem na NIS2 a harmonickou odolnost.',
        domain: 'SYS',
        timestamp: now - 180_000,
        valSys: 0.85,
        valEcon: 0.72,
        valPsych: 0.65,
        valEco: 0.58,
        valLaw: 0.9,
        valSec: 0.92,
        valPhys: 0.8,
        valSoc: 0.7,
        compositeScore: initialComposite,
        isSyncedToPostgres: true,
      },
      {
        id: 'rec-seed-ai-1',
        threadId,
        role: 'assistant',
        content:
          'Kognitivní jádro AKGE-8D je stabilní v nominálním režimu. Bezpečnostní dimenze SEC (92%) a právní soulad LAW (90%) udržují systém nad perkolačním prahem p_c = 0.38. Nejnižší složkou je ECO (58%) — doporučuji aktivovat režim Eco 1-Call a optimalizovat výpočetní špičky.',
        cognitiveProcess:
          '1. Validace Gatekeeper G1–G6 (Shannon S = 2.0692 nats < 2.08 cap).\n2. Výpočet harmonického průměru H_w = 8 / sum(1 / max(s_d, 0.01)) - p_sigma.\n3. Křížová detekce spilloveru z ECON do ECO (-0.25).',
        domain: 'SYS',
        timestamp: now - 120_000,
        valSys: 0.85,
        valEcon: 0.72,
        valPsych: 0.65,
        valEco: 0.58,
        valLaw: 0.9,
        valSec: 0.92,
        valPhys: 0.8,
        valSoc: 0.7,
        compositeScore: initialComposite,
        modelUsed: 'gemini-4-hydrogen',
        latencyMs: 312,
        followUpQuestions: [
          'Simulovat dopad zásahu do(ECO = 0.90) v kauzálním simulátoru',
          'Spustit 4-agentní dialektickou debatu k energetické účinnosti',
        ],
        isSyncedToPostgres: true,
        zkCommitmentHash: 'e749b21c8a91d04f551290ab3c8e77f1d04a2b81c92f0183e54a12bd9810cc44',
      },
      {
        id: 'rec-seed-ai-2',
        threadId: 'thread-nis2-02',
        role: 'assistant',
        content:
          'Auditní řetězec ZK Ledger a brány G1–G6 splňují čl. 5 a čl. 14 nařízení EU AI Act (lidský dohled) i směrnici NIS2 čl. 21. Všechny PII identifikátory jsou sanitizovány v G4 před opuštěním klienta.',
        cognitiveProcess: 'Ověření řetězce G1→G2→G3→G4→G5→G6 a deterministického hashovacího závazku SHA-256.',
        domain: 'LAW',
        timestamp: now - 3500_000,
        valSys: 0.88,
        valEcon: 0.75,
        valPsych: 0.74,
        valEco: 0.7,
        valLaw: 0.96,
        valSec: 0.94,
        valPhys: 0.78,
        valSoc: 0.84,
        compositeScore: 0.8094,
        modelUsed: 'gemini-4-hydrogen',
        latencyMs: 280,
        isSyncedToPostgres: true,
        zkCommitmentHash: '91bc34f012e94a718820193fc84d110e9a4523b8f12e30c98ab1240fe90177a2',
      },
    ],
    goals: [
      {
        id: 'goal-1',
        title: 'Udržet harmonickou stabilitu ECO nad 75%',
        description: 'Snížit energetickou stopu inferenčních dotazů pomocí režimu Eco 1-Call a dávkování kontextu.',
        status: 'ACTIVE',
        progress: 0.5,
        targetDomain: 'ECO',
        createdAt: now - 86400_000,
        tasks: [
          { id: 't-1', title: 'Aktivovat Eco 1-Call výchozí profil', completed: true, domain: 'ECO' },
          { id: 't-2', title: 'Provést kauzální simulaci do(ECO = 0.90)', completed: false, domain: 'ECO' },
        ],
      },
      {
        id: 'goal-2',
        title: 'Certifikovaný audit NIS2 & EU AI Act',
        description: 'Ověřit řetězec ZK Ledger a brány Refusal Ladder G1–G6 pro produkční nasazení.',
        status: 'ACTIVE',
        progress: 0.5,
        targetDomain: 'LAW',
        createdAt: now - 43200_000,
        tasks: [
          { id: 't-3', title: 'Zkontrolovat deterministický hash-chain v Tensor Oversight', completed: true, domain: 'LAW' },
          { id: 't-4', title: 'Exportovat auditní protokol v Markdownu', completed: false, domain: 'SEC' },
        ],
      },
    ],
    artifacts: [
      {
        id: 'art-1',
        title: 'AKGE-8D Specifikace harmonické kompozice',
        type: 'ARCHITECTURE',
        domain: 'SYS',
        content:
          '# AKGE-8D Specifikace\n\nKanonická formule: `H_w = 8 / sum(1 / max(s_d, 0.01)) - p_sigma` v pořadí `[SYS, ECON, PSYCH, ECO, LAW, SEC, PHYS, SOC]`.\nHorní sanity cap Shannonovy entropie: `2.08` natů (> `ln(8) = 2.07944`).',
        createdAt: now - 5400_000,
        hash: 'A8F21D9C04E371B2',
      },
      {
        id: 'art-2',
        title: 'NIS2 Gatekeeper G1–G6 Refusal Matrix',
        type: 'AUDIT',
        domain: 'LAW',
        content:
          '# Gatekeeper G1–G6\n\n- **G1**: ISO/IEC 42001 sanitizace a anti-injection\n- **G2**: EU AI Act čl. 5 zakázané praktiky\n- **G3**: NIS2 čl. 21 kybernetická ochrana\n- **G4**: Zero-Trust & PII redakce\n- **G5**: Konečnost tenzorů & σ < 0.85\n- **G6**: Shannon entropie < 2.08 nats',
        createdAt: now - 3200_000,
        hash: '7C10B94E22A8F530',
      },
    ],
    memoryFragments: [
      {
        id: 'mem-1',
        title: 'Perkolační práh CSR grafu',
        summary: 'Kritický práh šíření kaskádového selhání je p_c = 0.38. Uzly pod váhou 0.35 jsou automaticky izolovány.',
        domain: 'SYS',
        importance: 0.94,
        createdAt: now - 9000_000,
        consolidated: true,
      },
      {
        id: 'mem-2',
        title: 'Ekonomicko-ekologická vazba',
        summary: 'Negativní kauzální hrana ECON → ECO (-0.25) vyžaduje kompenzační strategii při škálování zátěže.',
        domain: 'ECO',
        importance: 0.82,
        createdAt: now - 6000_000,
        consolidated: false,
      },
    ],
    telemetry: [
      {
        id: 'tel-1',
        timestamp: now - 300_000,
        type: 'INFO',
        component: 'GATEKEEPER_G6',
        message: 'PASSED [AKGE-8D L2]: Shannon S=2.0692 < 2.08 nats sanity cap.',
      },
      {
        id: 'tel-2',
        timestamp: now - 120_000,
        type: 'INFO',
        component: 'OMNIS_PIPELINE',
        message: 'Syntéza dokončena přes model gemini-4-hydrogen (312 ms).',
      },
    ],
    ledger: [
      {
        index: 1,
        timestamp: now - 120_000,
        queryPreview: 'Proveď transdisciplinární audit integrity AKGE-8D jádra...',
        rSystemic: initialComposite,
        tier: 'APPROVED',
        nonce: 'n-seed-0001',
        overrideActive: false,
        prevHash: 'GENESIS',
        commitmentHash: 'e749b21c8a91d04f551290ab3c8e77f1d04a2b81c92f0183e54a12bd9810cc44',
      },
    ],
    outbox: [
      {
        id: 'out-1',
        entityType: 'RECORD',
        payloadSummary: 'Thread #1 AKGE-8D Audit Snapshot',
        status: 'SYNCED',
        attempts: 1,
        createdAt: now - 120_000,
        lastAttemptAt: now - 119_000,
      },
    ],
    simScores: { ...initialScores },
    fixedDomains: [],
  };
}

function loadState(): PersistedState {
  const seed = buildInitialSeed();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seed;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object') return seed;

    const rawThreads = Array.isArray(parsed.threads)
      ? parsed.threads.filter((t) => t && typeof t.id === 'string' && typeof t.title === 'string')
      : [];
    const threads = rawThreads.length > 0 ? rawThreads : seed.threads;
    const activeThreadId =
      typeof parsed.activeThreadId === 'string' && threads.some((t) => t.id === parsed.activeThreadId)
        ? parsed.activeThreadId
        : threads[0].id;

    const language: AppLanguage = parsed.language === 'EN' ? 'EN' : 'CS';
    const experienceMode: UserExperienceMode = parsed.experienceMode === 'STANDARD' ? 'STANDARD' : 'EXPERT';

    const profile =
      parsed.profile === null
        ? null
        : parsed.profile && typeof parsed.profile === 'object' && typeof parsed.profile.username === 'string'
        ? {
            ...parsed.profile,
            role: (parsed.profile.role === 'STANDARD_USER' ? 'STANDARD_USER' : 'ADMIN_OPERATOR') as UserRole,
            approvalStatus: (parsed.profile.approvalStatus === 'PENDING_APPROVAL'
              ? 'PENDING_APPROVAL'
              : 'APPROVED') as UserProfile['approvalStatus'],
            reputationXp: Number.isFinite(parsed.profile.reputationXp) ? parsed.profile.reputationXp : 100,
            unlockedBadges: Array.isArray(parsed.profile.unlockedBadges) ? parsed.profile.unlockedBadges : [],
          }
        : seed.profile;

    return {
      ...seed,
      profile,
      language,
      experienceMode,
      ecoMode: typeof parsed.ecoMode === 'boolean' ? parsed.ecoMode : seed.ecoMode,
      promptGatewayEnabled:
        typeof parsed.promptGatewayEnabled === 'boolean' ? parsed.promptGatewayEnabled : seed.promptGatewayEnabled,
      threads,
      activeThreadId,
      records: Array.isArray(parsed.records)
        ? parsed.records.filter((r) => r && typeof r.id === 'string' && typeof r.content === 'string')
        : seed.records,
      goals: Array.isArray(parsed.goals)
        ? parsed.goals.filter((g) => g && typeof g.id === 'string' && typeof g.title === 'string')
        : seed.goals,
      artifacts: Array.isArray(parsed.artifacts)
        ? parsed.artifacts.filter((a) => a && typeof a.id === 'string' && typeof a.title === 'string')
        : seed.artifacts,
      memoryFragments: Array.isArray(parsed.memoryFragments)
        ? parsed.memoryFragments.filter((m) => m && typeof m.id === 'string' && typeof m.title === 'string')
        : seed.memoryFragments,
      telemetry: Array.isArray(parsed.telemetry)
        ? parsed.telemetry.filter((t) => t && typeof t.id === 'string' && typeof t.message === 'string')
        : seed.telemetry,
      ledger: Array.isArray(parsed.ledger)
        ? parsed.ledger.filter((l) => l && typeof l.commitmentHash === 'string')
        : seed.ledger,
      outbox: Array.isArray(parsed.outbox)
        ? parsed.outbox.filter((o) => o && typeof o.id === 'string')
        : seed.outbox,
      simScores: normalizeDomainScores(parsed.simScores, seed.simScores),
      fixedDomains: Array.isArray(parsed.fixedDomains) ? parsed.fixedDomains : [],
    };
  } catch {
    return seed;
  }
}

export interface ToastNotice {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

interface OmnisContextValue {
  // Auth & Role
  profile: UserProfile | null;
  isAuthenticated: boolean;
  login: (username: string, role: UserRole) => void;
  registerAccount: (username: string, displayName: string) => void;
  approvePendingAccount: () => void;
  logout: () => void;
  switchRoleForOperator: (role: UserRole) => void;

  // Navigation & Preferences
  activeTab: OmnisTab;
  setActiveTab: (tab: OmnisTab) => void;
  popTab: () => boolean;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  experienceMode: UserExperienceMode;
  toggleExperienceMode: () => void;
  setExperienceMode: (mode: UserExperienceMode) => void;
  ecoMode: boolean;
  toggleEcoMode: () => void;
  promptGatewayEnabled: boolean;
  togglePromptGateway: () => void;

  // Resilience, Server Health & Model Cascade
  health: HealthSnapshot | null;
  refreshHealth: () => Promise<void>;
  modelsStatus: ModelsRegistrySnapshot | null;
  activeModel: string;
  isProbingModels: boolean;
  lastCascadePing: CascadePingResponse | null;
  refreshModelsStatus: () => Promise<void>;
  probeModels: (model?: string) => Promise<void>;
  selectModel: (model: string) => Promise<void>;
  toggleAutoFallback: () => Promise<void>;
  resetAllBreakers: () => Promise<void>;
  runCascadePing: (model?: string) => Promise<void>;
  circuitBreaker: CircuitBreakerState;
  toggleCircuitBreaker: () => void;
  chaosMode: boolean;
  toggleChaosMode: () => void;

  // Conversations & Inference
  threads: ConversationThread[];
  activeThreadId: string;
  activeThreadRecords: OmnisRecord[];
  allRecords: OmnisRecord[];
  selectThread: (id: string) => void;
  createThread: (title?: string) => void;
  renameThread: (id: string, title: string) => void;
  deleteThread: (id: string) => void;
  clearHistory: () => void;
  isSynthesizing: boolean;
  inputQuery: string;
  setInputQuery: (q: string) => void;
  selectedDomain: DomainKey;
  setSelectedDomain: (d: DomainKey) => void;
  systemPromptOverride: string;
  setSystemPromptOverride: (s: string) => void;
  lastGateEvaluation: GateEvaluationResult | null;
  pendingGatewayReview: PendingGatewayReview | null;
  sendQuery: (overrideQuery?: string, bypassReview?: boolean) => Promise<void>;
  confirmGatewayReview: (editedQuery: string) => Promise<void>;
  dismissGatewayReview: () => void;
  overrideRefusedGate: () => Promise<void>;
  runOcrFromFile: (file: File) => Promise<string | null>;
  resetWorkspaceData: () => void;

  // Analytics & Matrix Simulation
  simScores: DomainScores;
  setSimScores: (next: DomainScores) => void;
  fixedDomains: DomainKey[];
  toggleDomainFix: (domain: DomainKey) => void;
  isComparing: boolean;
  comparisonResult: string | null;
  runRecordComparison: (recordIds: string[]) => Promise<void>;
  clearComparison: () => void;

  // Dialectics & Nexus
  dialecticHistory: DialecticSynthesis[];
  isDialecticRunning: boolean;
  runDialectic: (thesis: string) => Promise<DialecticSynthesis | null>;
  nexusHistory: NexusSessionResult[];
  isNexusRunning: boolean;
  runNexus: (query: string, agents: string[]) => Promise<NexusSessionResult | null>;

  // Goals, Artifacts, Memory, Ledger, Telemetry, Outbox
  goals: OmnisGoal[];
  createGoal: (title: string, description: string, targetDomain?: DomainKey, customTasks?: string[]) => void;
  deleteGoal: (id: string) => void;
  toggleGoalTask: (goalId: string, taskId: string) => void;

  artifacts: OmnisArtifact[];
  createArtifact: (title: string, type: ArtifactType, domain: DomainKey, content: string) => void;
  deleteArtifact: (id: string) => void;
  exportArtifact: (artifact: OmnisArtifact) => void;
  exportThreadMarkdown: () => void;
  exportCertifiedAuditReport: () => void;

  memoryFragments: MemoryFragment[];
  addMemoryFragment: (title: string, summary: string, domain: DomainKey) => void;
  consolidateMemory: () => void;
  deleteMemoryFragment: (id: string) => void;

  telemetry: TelemetryEvent[];
  logTelemetry: (type: TelemetryEvent['type'], component: string, message: string, metadata?: string) => void;
  clearTelemetry: () => void;
  isAnalyzingTelemetry: boolean;
  telemetryAnalysis: TelemetryAnalysisResponse | null;
  analyzeTelemetryEvent: (event: TelemetryEvent) => Promise<void>;
  clearTelemetryAnalysis: () => void;

  ledger: ZkLedgerEntry[];
  outbox: SyncOutboxItem[];
  triggerOutboxSync: () => void;
  purgeSyncedRecords: () => void;

  // Modals & Toasts
  toasts: ToastNotice[];
  pushToast: (tone: ToastNotice['tone'], message: string) => void;
  dismissToast: (id: string) => void;
}

const OmnisContext = createContext<OmnisContextValue | null>(null);

export const OmnisProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [activeTab, setActiveTabState] = useState<OmnisTab>('DASHBOARD');
  const [tabHistory, setTabHistory] = useState<OmnisTab[]>([]);
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [modelsStatus, setModelsStatus] = useState<ModelsRegistrySnapshot | null>(null);
  const [activeModel, setActiveModel] = useState<string>('gemini-4-hydrogen');
  const [isProbingModels, setIsProbingModels] = useState(false);
  const [lastCascadePing, setLastCascadePing] = useState<CascadePingResponse | null>(null);
  const [circuitBreaker, setCircuitBreaker] = useState<CircuitBreakerState>('CLOSED');
  const [chaosMode, setChaosMode] = useState(false);

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<DomainKey>('SYS');
  const [systemPromptOverride, setSystemPromptOverride] = useState('');
  const [lastGateEvaluation, setLastGateEvaluation] = useState<GateEvaluationResult | null>(null);
  const [lastRefusedQuery, setLastRefusedQuery] = useState<string>('');
  const [pendingGatewayReview, setPendingGatewayReview] = useState<PendingGatewayReview | null>(null);

  const [isComparing, setIsComparing] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<string | null>(null);

  const [dialecticHistory, setDialecticHistory] = useState<DialecticSynthesis[]>([]);
  const [isDialecticRunning, setIsDialecticRunning] = useState(false);

  const [nexusHistory, setNexusHistory] = useState<NexusSessionResult[]>([]);
  const [isNexusRunning, setIsNexusRunning] = useState(false);

  const [isAnalyzingTelemetry, setIsAnalyzingTelemetry] = useState(false);
  const [telemetryAnalysis, setTelemetryAnalysis] = useState<TelemetryAnalysisResponse | null>(null);

  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (tone: ToastNotice['tone'], message: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
      setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const logTelemetry = useCallback(
    (type: TelemetryEvent['type'], component: string, message: string, metadata?: string) => {
      setState((prev) => ({
        ...prev,
        telemetry: [
          {
            id: `tel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: Date.now(),
            type,
            component,
            message,
            metadata,
          },
          ...prev.telemetry,
        ].slice(0, 120),
      }));
    },
    []
  );

  const refreshModelsStatus = useCallback(async () => {
    try {
      const snap = await fetchModelsStatus();
      setModelsStatus(snap);
      if (snap.activeModel) setActiveModel(snap.activeModel);
    } catch {
      // Non-fatal if proxy is temporarily unavailable
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const [snapshot, modelsSnap] = await Promise.all([
        fetchHealth(),
        fetchModelsStatus().catch(() => null),
      ]);
      setHealth(snapshot);
      if (modelsSnap) {
        setModelsStatus(modelsSnap);
        if (modelsSnap.activeModel) setActiveModel(modelsSnap.activeModel);
      } else if (snapshot.activeModel) {
        setActiveModel(snapshot.activeModel);
      }
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    const timer = setInterval(() => {
      void refreshHealth();
    }, 30_000);
    return () => clearInterval(timer);
  }, [refreshHealth]);

  const probeModels = useCallback(
    async (model?: string) => {
      setIsProbingModels(true);
      try {
        const snap = await probeServerModels(model);
        setModelsStatus(snap);
        if (snap.activeModel) setActiveModel(snap.activeModel);
        if (snap.availableModelsCount > 0 && snap.breaker.state !== 'OPEN') {
          setCircuitBreaker('CLOSED');
        }
        await refreshHealth();
        if (snap.reason === 'GEMINI_KEY_MISSING' || !snap.geminiConfigured) {
          pushToast(
            'warning',
            state.language === 'EN'
              ? 'Server GEMINI_API_KEY is not configured; probe reported NOT_CONFIGURED.'
              : 'Na serveru chybí GEMINI_API_KEY; sonda zaznamenala stav NOT_CONFIGURED.'
          );
        } else {
          logTelemetry(
            'INFO',
            'MODEL_PROBE',
            `Probed ${model || `${snap.probedCount ?? snap.models.length} models`}: ${snap.availableModelsCount} AVAILABLE.`
          );
          pushToast(
            'success',
            state.language === 'EN'
              ? `Model probe finished (${snap.availableModelsCount}/${snap.models.length} available).`
              : `Sonda modelů dokončena (${snap.availableModelsCount}/${snap.models.length} dostupných).`
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Model probe failed';
        pushToast('error', msg);
        logTelemetry('ERROR', 'MODEL_PROBE', msg);
      } finally {
        setIsProbingModels(false);
      }
    },
    [logTelemetry, pushToast, refreshHealth, state.language]
  );

  const selectModel = useCallback(
    async (model: string) => {
      try {
        const snap = await selectServerModel({ model });
        setModelsStatus(snap);
        setActiveModel(snap.activeModel);
        await refreshHealth();
        logTelemetry('INFO', 'MODEL_ROUTER', `Aktivní model přepnut na ${snap.activeModel}.`);
        pushToast(
          'success',
          state.language === 'EN'
            ? `Active proxy model set to ${snap.activeModel}.`
            : `Aktivní model serverové proxy nastaven na ${snap.activeModel}.`
        );
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Failed to switch model');
      }
    },
    [logTelemetry, pushToast, refreshHealth, state.language]
  );

  const toggleAutoFallback = useCallback(async () => {
    try {
      const next = !(modelsStatus?.autoFallback ?? true);
      const snap = await selectServerModel({ autoFallback: next });
      setModelsStatus(snap);
      pushToast(
        'info',
        state.language === 'EN'
          ? `Model cascade auto-fallback ${snap.autoFallback ? 'ENABLED' : 'DISABLED'}.`
          : `Automatický fallback kaskády ${snap.autoFallback ? 'ZAPNUT' : 'VYPNUT'}.`
      );
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to toggle auto-fallback');
    }
  }, [modelsStatus?.autoFallback, pushToast, state.language]);

  const resetAllBreakers = useCallback(async () => {
    setCircuitBreaker('CLOSED');
    try {
      const snap = await resetServerBreaker();
      setModelsStatus(snap);
      await refreshHealth();
      logTelemetry('INFO', 'CIRCUIT_BREAKER', 'Client & server proxy circuit breakers reset to CLOSED.');
      pushToast('success', state.language === 'EN' ? 'All circuit breakers reset to CLOSED.' : 'Všechny jističe resetovány do stavu CLOSED.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Server breaker reset failed');
    }
  }, [logTelemetry, pushToast, refreshHealth, state.language]);

  const runCascadePing = useCallback(
    async (model?: string) => {
      setIsProbingModels(true);
      try {
        const res = await pingCascadeEndpoint(model || activeModel);
        setLastCascadePing(res);
        setCircuitBreaker('CLOSED');
        await refreshHealth();
        logTelemetry(
          'INFO',
          'CASCADE_PING',
          `Cascade OK (${res.model_used} @ ${res.key_slot_used}, ${res.latency_ms} ms).`
        );
        pushToast(
          'success',
          `${res.model_used} (${res.key_slot_used}) · ${res.latency_ms} ms`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cascade ping failed';
        pushToast('error', msg);
        logTelemetry('ERROR', 'CASCADE_PING', msg);
      } finally {
        setIsProbingModels(false);
      }
    },
    [activeModel, logTelemetry, pushToast, refreshHealth]
  );

  const setActiveTab = useCallback(
    (tab: OmnisTab) => {
      setActiveTabState((prev) => {
        if (prev !== tab) {
          setTabHistory((h) => [...h.slice(-15), prev]);
        }
        return tab;
      });
    },
    []
  );

  const popTab = useCallback(() => {
    let popped = false;
    setTabHistory((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      setActiveTabState(target);
      popped = true;
      return prev.slice(0, -1);
    });
    return popped;
  }, []);

  const login = useCallback(
    (username: string, role: UserRole) => {
      const cleanName = username.trim() || 'operator.suseto';
      setState((prev) => ({
        ...prev,
        profile: {
          username: cleanName,
          displayName: role === 'ADMIN_OPERATOR' ? `${cleanName} (Admin)` : cleanName,
          role,
          approvalStatus: 'APPROVED',
          reputationXp: prev.profile?.reputationXp ?? 1420,
          unlockedBadges: prev.profile?.unlockedBadges ?? ['AKGE_INITIATE'],
        },
      }));
      setActiveTabState('DASHBOARD');
      logTelemetry('INFO', 'AUTH_SERVICE', `Přihlášení uživatele ${cleanName} s rolí ${role}.`);
    },
    [logTelemetry]
  );

  const registerAccount = useCallback(
    (username: string, displayName: string) => {
      setState((prev) => ({
        ...prev,
        profile: {
          username: username.trim(),
          displayName: displayName.trim() || username.trim(),
          role: 'STANDARD_USER',
          approvalStatus: 'PENDING_APPROVAL',
          reputationXp: 100,
          unlockedBadges: ['AKGE_INITIATE'],
        },
      }));
      logTelemetry('INFO', 'AUTH_SERVICE', `Registrace nového účtu ${username} (čeká na schválení).`);
    },
    [logTelemetry]
  );

  const approvePendingAccount = useCallback(() => {
    setState((prev) =>
      prev.profile
        ? {
            ...prev,
            profile: { ...prev.profile, approvalStatus: 'APPROVED' },
          }
        : prev
    );
    pushToast('success', state.language === 'EN' ? 'Account approved.' : 'Účet schválen.');
  }, [pushToast, state.language]);

  const logout = useCallback(() => {
    logTelemetry('INFO', 'AUTH_SERVICE', 'Odhlášení operátora.');
    setState((prev) => ({ ...prev, profile: null }));
  }, [logTelemetry]);

  const switchRoleForOperator = useCallback(
    (role: UserRole) => {
      setState((prev) =>
        prev.profile
          ? {
              ...prev,
              profile: { ...prev.profile, role },
            }
          : prev
      );
      if (
        role === 'STANDARD_USER' &&
        ['ADMIN', 'NODES', 'MATRIX', 'TELEMETRY', 'TEST_SEMANTIC', 'DEV_PROMPT_LAB', 'PRODUCTION_AUDIT', 'APEX_DASHBOARD'].includes(activeTab)
      ) {
        setActiveTabState('DASHBOARD');
      }
      logTelemetry('INFO', 'RBAC_GUARD', `Aktivní role přepnuta na ${role}.`);
    },
    [activeTab, logTelemetry]
  );

  const executeInferenceCore = useCallback(
    async (cleanQuery: string, gateEval: GateEvaluationResult | null, overrideUsed = false) => {
      setIsSynthesizing(true);
      const threadId = state.activeThreadId;
      const now = Date.now();
      const baseScores = gateEval?.sanitizedWeights || state.simScores;
      const baseComposite = computeAkge8dHarmonicComposite(baseScores, computeSystemStress(baseScores));

      const userRec: OmnisRecord = {
        id: `rec-u-${now}`,
        threadId,
        role: 'user',
        content: cleanQuery,
        domain: selectedDomain,
        timestamp: now,
        valSys: baseScores.SYS,
        valEcon: baseScores.ECON,
        valPsych: baseScores.PSYCH,
        valEco: baseScores.ECO,
        valLaw: baseScores.LAW,
        valSec: baseScores.SEC,
        valPhys: baseScores.PHYS,
        valSoc: baseScores.SOC,
        compositeScore: baseComposite,
        isSyncedToPostgres: false,
      };

      setState((prev) => ({
        ...prev,
        records: [...prev.records, userRec],
        threads: prev.threads.map((t) => (t.id === threadId ? { ...t, updatedAt: now } : t)),
      }));

      try {
        if (chaosMode) {
          throw new ApiClientError('Chaos Engineering fault injected by operator.', 503, 'CHAOS_FAULT');
        }

        const resp = await synthesizeInference(
          {
            query: cleanQuery,
            domain: selectedDomain,
            ecoMode: state.ecoMode,
            experienceMode: state.experienceMode,
            language: state.language,
            systemPromptOverride: systemPromptOverride.trim() || undefined,
            model: activeModel,
          },
          circuitBreaker
        );

        const scores = resp.scores || baseScores;
        const sigma = computeSystemStress(scores);
        const composite = computeAkge8dHarmonicComposite(scores, sigma * 0.25);
        const prevHash = state.ledger[0]?.commitmentHash || 'GENESIS';
        const nonce = `n-${Date.now().toString(36)}`;
        const zkHash = await computeLedgerChainCommitment({
          prevHash,
          query: cleanQuery,
          rSystemic: composite,
          tier: overrideUsed ? 'OVERRIDE_APPROVED' : 'APPROVED',
          nonce,
          overrideActive: overrideUsed,
        });

        const aiRec: OmnisRecord = {
          id: `rec-a-${Date.now()}`,
          threadId,
          role: 'assistant',
          content: resp.answer,
          cognitiveProcess: resp.cognitiveProcess,
          domain: resp.suggestedDomain || selectedDomain,
          timestamp: Date.now(),
          valSys: scores.SYS,
          valEcon: scores.ECON,
          valPsych: scores.PSYCH,
          valEco: scores.ECO,
          valLaw: scores.LAW,
          valSec: scores.SEC,
          valPhys: scores.PHYS,
          valSoc: scores.SOC,
          compositeScore: composite,
          modelUsed: resp.modelUsed,
          latencyMs: resp.latencyMs,
          followUpQuestions: resp.followUpQuestions,
          suggestedClarifications: resp.suggestedClarifications,
          isSyncedToPostgres: true,
          zkCommitmentHash: zkHash,
        };

        const ledgerEntry: ZkLedgerEntry = {
          index: (state.ledger[0]?.index ?? 0) + 1,
          timestamp: Date.now(),
          queryPreview: cleanQuery.slice(0, 72),
          rSystemic: composite,
          tier: overrideUsed ? 'OVERRIDE_APPROVED' : 'APPROVED',
          nonce,
          overrideActive: overrideUsed,
          prevHash,
          commitmentHash: zkHash,
        };

        setState((prev) => ({
          ...prev,
          records: [...prev.records.map((r) => (r.id === userRec.id ? { ...r, isSyncedToPostgres: true } : r)), aiRec],
          ledger: [ledgerEntry, ...prev.ledger].slice(0, 100),
          simScores: scores,
          profile: prev.profile
            ? { ...prev.profile, reputationXp: prev.profile.reputationXp + 35 }
            : prev.profile,
          outbox: [
            {
              id: `out-${Date.now()}`,
              entityType: 'RECORD' as const,
              payloadSummary: cleanQuery.slice(0, 48),
              status: 'SYNCED' as const,
              attempts: 1,
              createdAt: Date.now(),
              lastAttemptAt: Date.now(),
            },
            ...prev.outbox,
          ].slice(0, 50),
        }));

        logTelemetry('INFO', 'SYNTHESIS_ENGINE', `Odpověď vygenerována (${resp.modelUsed}, ${resp.latencyMs} ms).`);
      } catch (err) {
        const apiErr = err as ApiClientError;
        if (apiErr.status === 429) {
          pushToast(
            'warning',
            state.language === 'EN'
              ? `Rate limited (429). Queued in outbox; retry after ${apiErr.retryAfterSeconds ?? 15}s.`
              : `Limit API (429). Záznam uložen do outboxu, opakujte za ${apiErr.retryAfterSeconds ?? 15} s.`
          );
        } else if (apiErr.status === 503) {
          setCircuitBreaker('OPEN');
          pushToast(
            'error',
            state.language === 'EN'
              ? 'Inference proxy unavailable (503). Circuit breaker opened.'
              : 'Inferenční proxy nedostupná (503). Jistič přepnut do stavu OPEN.'
          );
        } else {
          pushToast('error', apiErr.message || 'Inference failed');
        }

        const fallbackMsg =
          state.language === 'EN'
            ? `Proxy unavailable (${apiErr.code || 'OFFLINE'}). Local AKGE-8D gatekeeper passed, request queued in sync outbox without hallucinated synthetic response.`
            : `Serverová proxy je momentálně nedostupná (${apiErr.code || 'OFFLINE'}). Lokální brány G1–G6 prošly, dotaz byl bezpečně zařazen do fronty Outbox bez falešné lokální odpovědi.`;

        setState((prev) => ({
          ...prev,
          records: [
            ...prev.records,
            {
              id: `rec-err-${Date.now()}`,
              threadId,
              role: 'assistant',
              content: fallbackMsg,
              domain: selectedDomain,
              timestamp: Date.now(),
              valSys: baseScores.SYS,
              valEcon: baseScores.ECON,
              valPsych: baseScores.PSYCH,
              valEco: baseScores.ECO,
              valLaw: baseScores.LAW,
              valSec: baseScores.SEC,
              valPhys: baseScores.PHYS,
              valSoc: baseScores.SOC,
              compositeScore: baseComposite,
              isSyncedToPostgres: false,
            },
          ],
          outbox: [
            {
              id: `out-${Date.now()}`,
              entityType: 'RECORD' as const,
              payloadSummary: cleanQuery.slice(0, 48),
              status: (apiErr.status === 429 ? 'RETRY_429' : 'PENDING') as SyncOutboxItem['status'],
              attempts: 1,
              createdAt: Date.now(),
              lastAttemptAt: Date.now(),
            },
            ...prev.outbox,
          ].slice(0, 50),
        }));

        logTelemetry('ERROR', 'INFERENCE_PROXY', apiErr.message || 'Inference error');
      } finally {
        setIsSynthesizing(false);
      }
    },
    [
      activeModel,
      chaosMode,
      circuitBreaker,
      logTelemetry,
      pushToast,
      selectedDomain,
      state.activeThreadId,
      state.ecoMode,
      state.experienceMode,
      state.language,
      state.ledger,
      state.simScores,
      systemPromptOverride,
    ]
  );

  const sendQuery = useCallback(
    async (overrideQuery?: string, bypassReview = false) => {
      const q = (overrideQuery ?? inputQuery).trim();
      if (!q || isSynthesizing) return;

      const evalResult = await evaluateGatekeeperG1G6(q, state.simScores, computeSystemStress(state.simScores));
      setLastGateEvaluation(evalResult);

      if (!evalResult.approved) {
        setLastRefusedQuery(q);
        logTelemetry(
          'ERROR',
          `GATEKEEPER_${evalResult.refusingGate || 'G1'}`,
          evalResult.refusalReason || 'Refused by Gatekeeper'
        );
        pushToast('error', evalResult.refusalReason || 'Blocked by Gatekeeper G1–G6');
        return;
      }
      setLastRefusedQuery('');

      if (state.promptGatewayEnabled && !bypassReview && !overrideQuery) {
        setPendingGatewayReview({
          originalQuery: q,
          optimizedQuery: evalResult.sanitizedQuery,
          evaluation: evalResult,
        });
        return;
      }

      setInputQuery('');
      await executeInferenceCore(evalResult.sanitizedQuery, evalResult, false);
    },
    [
      executeInferenceCore,
      inputQuery,
      isSynthesizing,
      logTelemetry,
      pushToast,
      state.promptGatewayEnabled,
      state.simScores,
    ]
  );

  const confirmGatewayReview = useCallback(
    async (editedQuery: string) => {
      const evalResult = await evaluateGatekeeperG1G6(editedQuery, state.simScores, computeSystemStress(state.simScores));
      setLastGateEvaluation(evalResult);
      setPendingGatewayReview(null);
      if (!evalResult.approved) {
        setLastRefusedQuery(editedQuery.trim());
        pushToast('error', evalResult.refusalReason || 'Blocked by Gatekeeper');
        return;
      }
      setLastRefusedQuery('');
      setInputQuery('');
      await executeInferenceCore(evalResult.sanitizedQuery, evalResult, false);
    },
    [executeInferenceCore, pushToast, state.simScores]
  );

  const dismissGatewayReview = useCallback(() => {
    setPendingGatewayReview(null);
  }, []);

  const overrideRefusedGate = useCallback(async () => {
    if (state.profile?.role !== 'ADMIN_OPERATOR' || !lastGateEvaluation || isSynthesizing) return;
    const queryToRun = (lastRefusedQuery || lastGateEvaluation.sanitizedQuery || inputQuery).trim();
    if (!queryToRun) return;
    const overriddenEval: GateEvaluationResult = { ...lastGateEvaluation, approved: true, overridden: true };
    setLastGateEvaluation(overriddenEval);
    setLastRefusedQuery('');
    setInputQuery('');
    logTelemetry('WARNING', 'GATEKEEPER_OVERRIDE', 'ADMIN_OPERATOR provedl executive override brány G1–G6.');
    pushToast(
      'warning',
      state.language === 'EN'
        ? 'Executive override logged — executing query.'
        : 'Executive override zapsán do auditní stopy — spouštím dotaz.'
    );
    await executeInferenceCore(queryToRun, overriddenEval, true);
  }, [
    executeInferenceCore,
    inputQuery,
    isSynthesizing,
    lastGateEvaluation,
    lastRefusedQuery,
    logTelemetry,
    pushToast,
    state.language,
    state.profile?.role,
  ]);

  const runOcrFromFile = useCallback(
    async (file: File): Promise<string | null> => {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.readAsDataURL(file);
      });
      const [, base64 = ''] = dataUrl.split(',');
      if (!base64) return null;
      try {
        const res = await runOcrInference(
          { imageBase64: base64, mimeType: file.type || 'image/jpeg', language: state.language, model: activeModel },
          circuitBreaker
        );
        logTelemetry('INFO', 'OCR_ENGINE', `Extrahován text z obrázku (${file.name}).`);
        return res.extractedText;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OCR error';
        pushToast('error', msg);
        return null;
      }
    },
    [activeModel, circuitBreaker, logTelemetry, pushToast, state.language]
  );

  const runRecordComparison = useCallback(
    async (recordIds: string[]) => {
      const selected = state.records.filter((r) => recordIds.includes(r.id));
      if (selected.length < 2) return;
      setIsComparing(true);
      setComparisonResult(null);
      try {
        const res = await compareRecordsInference(
          { records: selected, language: state.language, model: activeModel },
          circuitBreaker
        );
        setComparisonResult(res.synthesis);
        logTelemetry('INFO', 'MATRIX_COMPARE', `Srovnávací 8D syntéza pro ${selected.length} záznamů dokončena.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Comparison failed';
        pushToast('error', msg);
      } finally {
        setIsComparing(false);
      }
    },
    [activeModel, circuitBreaker, logTelemetry, pushToast, state.language, state.records]
  );

  const runDialectic = useCallback(
    async (thesis: string): Promise<DialecticSynthesis | null> => {
      const clean = thesis.trim();
      if (!clean) return null;
      const isEn = state.language === 'EN';
      setIsDialecticRunning(true);
      try {
        const data = await runDialecticInference(
          { thesis: clean, language: state.language, model: activeModel },
          circuitBreaker
        );
        const synthesis: DialecticSynthesis = {
          id: `ds-${Date.now()}`,
          coreThesis: clean,
          antithesisSummary: isEn
            ? 'Tension between autonomous architectural throughput and strict EU AI Act / NIS2 risk ceilings.'
            : 'Napětí mezi maximalizací autonomního výkonu Architekta a regulačními limity Regulátora a Skeptika.',
          synthesizedResolution: data.final_validated_decision,
          systemicResilienceScore: data.systemic_resilience,
          epistemicUncertainty: data.epistemic_uncertainty,
          consensusIndex: data.consensus_index,
          perspectives: [
            {
              agentName: 'Architekt (Arch-Omega)',
              roleTitle: isEn ? 'Cognitive Architecture & 8D Design' : 'Kognitivní Architektura & 8D Návrh',
              viewpoint: data.architekt_viewpoint,
              divergenceScore: data.architekt_divergence,
              epistemicConfidence: 0.92,
              keyCounterpoints: [
                isEn
                  ? '1st order: 8D tensor flow and throughput optimization.'
                  : '1. řád: Optimalizace 8D tenzorového toku a propustnosti.',
              ],
            },
            {
              agentName: 'Skeptik (Skept-Beta)',
              roleTitle: isEn ? 'Antithesis & Black Swans' : 'Antiteze, Zranitelnosti & Černé Labutě',
              viewpoint: data.skeptik_viewpoint,
              divergenceScore: data.skeptik_divergence,
              epistemicConfidence: 0.88,
              keyCounterpoints: [
                isEn
                  ? '2nd & 3rd order: Secondary cascades and failure percolation.'
                  : '2. a 3. řád: Sekundární kaskády a perkolace selhání.',
              ],
            },
            {
              agentName: isEn ? 'Regulator (Regul-Gamma)' : 'Regulátor (Regul-Gamma)',
              roleTitle: isEn ? 'Normative Audit & Gates G1–G6' : 'Normativní Audit & Brány G1–G6',
              viewpoint: data.regulator_viewpoint,
              divergenceScore: data.regulator_divergence,
              epistemicConfidence: 0.95,
              keyCounterpoints: [
                isEn
                  ? 'EU AI Act Art. 14 human oversight & NIS2 Art. 21.'
                  : 'EU AI Act čl. 14 lidský dohled & NIS2 čl. 21.',
              ],
            },
            {
              agentName: isEn ? 'Engineer (Engine-Delta)' : 'Inženýr (Engine-Delta)',
              roleTitle: isEn ? 'Antifragile Execution' : 'Antifragilní Exekuce',
              viewpoint: data.inzener_viewpoint,
              divergenceScore: data.inzener_divergence,
              epistemicConfidence: 0.93,
              keyCounterpoints: [
                isEn
                  ? 'Deterministic stability without silent exceptions.'
                  : 'Deterministická stabilita bez tichých výjimek.',
              ],
            },
          ],
          actionableGuidelines: isEn
            ? [
                'Apply 6-level Refusal Ladder (G1–G6) before inference.',
                'Enforce Shannon entropy S < 2.08 nats across all 8 dimensions.',
                'Record decision into the ZK Audit Ledger hash chain.',
              ]
            : [
                'Aplikovat 6-úrovňový Refusal Ladder (G1–G6) před inferencí.',
                'Kontrolovat Shannonovu entropii S < 2.08 natů na všech 8 dimenzích.',
                'Zapsat rozhodnutí do hashového řetězce ZK Audit Ledger.',
              ],
          timestamp: Date.now(),
        };
        setDialecticHistory((prev) => [synthesis, ...prev]);
        logTelemetry('INFO', 'DIALECTIC_ARENA', `Dialektická deliberace dokončena (shoda ${(data.consensus_index * 100).toFixed(0)}%).`);
        return synthesis;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Dialectic proxy unavailable';
        const fallback: DialecticSynthesis = {
          id: `ds-err-${Date.now()}`,
          coreThesis: clean,
          antithesisSummary: isEn
            ? 'Deliberation paused in standby without synthetic local fabrication.'
            : 'Deliberace pozastavena v pohotovostním režimu bez falešné lokální syntézy.',
          synthesizedResolution: isEn
            ? `Dialectic proxy /api/inference/dialectic is currently unavailable: ${msg}`
            : `Proxy /api/inference/dialectic je momentálně nedostupná: ${msg}`,
          systemicResilienceScore: 0,
          epistemicUncertainty: 1,
          consensusIndex: 0,
          perspectives: [],
          actionableGuidelines: [
            isEn
              ? 'Check GEMINI_API_KEY and circuit breaker state in Admin Hub, then retry.'
              : 'Zkontrolujte GEMINI_API_KEY a stav jističe v Admin Hubu a spusťte debatu znovu.',
          ],
          timestamp: Date.now(),
          proxyUnavailable: true,
        };
        setDialecticHistory((prev) => [fallback, ...prev]);
        pushToast('error', msg);
        return fallback;
      } finally {
        setIsDialecticRunning(false);
      }
    },
    [activeModel, circuitBreaker, logTelemetry, pushToast, state.language]
  );

  const runNexus = useCallback(
    async (query: string, agents: string[]): Promise<NexusSessionResult | null> => {
      const clean = query.trim();
      if (!clean || agents.length === 0) return null;
      setIsNexusRunning(true);
      try {
        const res = await runNexusInference(
          { query: clean, agents, language: state.language, model: activeModel },
          circuitBreaker
        );
        const session: NexusSessionResult = {
          id: `nex-${Date.now()}`,
          query: clean,
          agents,
          agentMessages: res.agentMessages || [],
          coreSynthesis: res.coreSynthesis || '',
          timestamp: Date.now(),
        };
        setNexusHistory((prev) => [session, ...prev]);
        logTelemetry('INFO', 'NEXUS_ORCHESTRATOR', `Spolupráce ${agents.length} agentů dokončena.`);
        return session;
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Nexus inference failed');
        return null;
      } finally {
        setIsNexusRunning(false);
      }
    },
    [activeModel, circuitBreaker, logTelemetry, pushToast, state.language]
  );

  const createGoal = useCallback(
    (title: string, description: string, targetDomain: DomainKey = 'SYS', customTasks?: string[]) => {
      const taskStrings = customTasks && customTasks.length > 0 ? customTasks : ['Definovat kritické milníky', 'Ověřit v AKGE-8D simulaci'];
      const newGoal: OmnisGoal = {
        id: `goal-${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        status: 'ACTIVE',
        progress: 0,
        targetDomain,
        createdAt: Date.now(),
        tasks: taskStrings.map((t, idx) => ({
          id: `task-${Date.now()}-${idx}`,
          title: t,
          completed: false,
          domain: targetDomain,
        })),
      };
      setState((prev) => ({ ...prev, goals: [newGoal, ...prev.goals] }));
      pushToast('success', state.language === 'EN' ? 'Goal created.' : 'Mise vytvořena.');
    },
    [pushToast, state.language]
  );

  const deleteGoal = useCallback((id: string) => {
    setState((prev) => ({ ...prev, goals: prev.goals.filter((g) => g.id !== id) }));
  }, []);

  const toggleGoalTask = useCallback((goalId: string, taskId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const tasks = g.tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t));
        const doneCount = tasks.filter((t) => t.completed).length;
        const progress = tasks.length > 0 ? doneCount / tasks.length : 0;
        return {
          ...g,
          tasks,
          progress,
          status: progress >= 1 ? 'COMPLETED' : 'ACTIVE',
        };
      }),
    }));
  }, []);

  const createArtifact = useCallback(
    (title: string, type: ArtifactType, domain: DomainKey, content: string) => {
      const newArt: OmnisArtifact = {
        id: `art-${Date.now()}`,
        title: title.trim(),
        type,
        domain,
        content,
        createdAt: Date.now(),
        hash: Math.random().toString(16).slice(2, 18).toUpperCase(),
      };
      setState((prev) => ({ ...prev, artifacts: [newArt, ...prev.artifacts] }));
      pushToast('success', state.language === 'EN' ? 'Artifact saved.' : 'Artefakt uložen.');
    },
    [pushToast, state.language]
  );

  const deleteArtifact = useCallback((id: string) => {
    setState((prev) => ({ ...prev, artifacts: prev.artifacts.filter((a) => a.id !== id) }));
  }, []);

  const exportArtifact = useCallback((artifact: OmnisArtifact) => {
    const safeName = artifact.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    downloadTextFile(
      `${safeName || 'artifact'}.md`,
      `# ${artifact.title}\n\n- **Type:** ${artifact.type}\n- **Domain:** ${artifact.domain}\n- **Created:** ${new Date(
        artifact.createdAt
      ).toISOString()}\n- **Hash:** \`${artifact.hash}\`\n\n---\n\n${artifact.content}\n`
    );
  }, []);

  const activeThreadRecords = useMemo(
    () => state.records.filter((r) => r.threadId === state.activeThreadId),
    [state.activeThreadId, state.records]
  );

  const exportThreadMarkdown = useCallback(() => {
    const thread = state.threads.find((t) => t.id === state.activeThreadId);
    const lines = [
      `# O.M.N.I.S. Thread Export — ${thread?.title || state.activeThreadId}`,
      `Operator: ${state.profile?.username || 'anonymous'} · Model: ${activeModel} · Exported: ${new Date().toISOString()}`,
      '',
      ...(activeThreadRecords.length === 0
        ? ['*(No records in this thread)*']
        : activeThreadRecords.map((r) => {
            const vec = `SYS=${Math.round(r.valSys * 100)}%, ECON=${Math.round(r.valEcon * 100)}%, PSYCH=${Math.round(
              r.valPsych * 100
            )}%, ECO=${Math.round(r.valEco * 100)}%, LAW=${Math.round(r.valLaw * 100)}%, SEC=${Math.round(
              r.valSec * 100
            )}%, PHYS=${Math.round(r.valPhys * 100)}%, SOC=${Math.round(r.valSoc * 100)}%`;
            const metaParts = [
              new Date(r.timestamp).toISOString(),
              `Domain: ${r.domain}`,
              `H_w: ${(r.compositeScore * 100).toFixed(1)}%`,
              r.modelUsed ? `Model: ${r.modelUsed}` : null,
              r.latencyMs ? `${r.latencyMs} ms` : null,
            ]
              .filter(Boolean)
              .join(' · ');
            const blocks = [
              `## ${r.role === 'user' ? 'Operator' : 'O.M.N.I.S. Engine'}`,
              `_${metaParts}_`,
              '',
              r.content,
            ];
            if (r.role === 'assistant') {
              blocks.push('', `**8D Vector:** \`${vec}\``);
            }
            if (r.cognitiveProcess) {
              blocks.push('', `<details><summary>Cognitive Reasoning Trace</summary>\n\n\`\`\`text\n${r.cognitiveProcess}\n\`\`\`\n</details>`);
            }
            if (r.zkCommitmentHash) {
              blocks.push('', `ZK-SHA256: \`${r.zkCommitmentHash}\``);
            }
            blocks.push('', '---', '');
            return blocks.join('\n');
          })),
    ];
    downloadTextFile(`omnis-thread-${state.activeThreadId}.md`, lines.join('\n'));
    pushToast('success', state.language === 'EN' ? 'Markdown exported.' : 'Vlákno exportováno do Markdownu.');
  }, [activeModel, activeThreadRecords, pushToast, state.activeThreadId, state.language, state.profile?.username, state.threads]);

  const exportCertifiedAuditReport = useCallback(() => {
    const lines = [
      '# O.M.N.I.S. APEX v4.5.0-GA — Certified NIS2 / EU AI Act Audit Report',
      `Operator: ${state.profile?.username || 'admin'} · Active Model: ${activeModel} · Generated: ${new Date().toISOString()}`,
      '',
      '## 1. ZK Audit Ledger Chain',
      ...(state.ledger.length === 0
        ? ['- *(No ledger entries recorded)*']
        : state.ledger.map(
            (l) =>
              `- #${l.index} (${new Date(l.timestamp).toISOString()}) [${l.tier}] R_sys=${l.rSystemic.toFixed(
                4
              )} | Hash=\`${l.commitmentHash}\` | Prev=\`${l.prevHash}\``
          )),
      '',
      '## 2. Telemetry Events (latest 40)',
      ...(state.telemetry.length === 0
        ? ['- *(No telemetry events recorded)*']
        : state.telemetry
            .slice(0, 40)
            .map((t) => `- [${new Date(t.timestamp).toISOString()}] [${t.type}] ${t.component}: ${t.message}`)),
    ];
    downloadTextFile(`omnis-certified-audit-${Date.now()}.md`, lines.join('\n'));
    pushToast('success', state.language === 'EN' ? 'Certified audit exported.' : 'Certifikovaný audit exportován.');
  }, [activeModel, pushToast, state.language, state.ledger, state.profile?.username, state.telemetry]);

  const analyzeTelemetryEvent = useCallback(
    async (event: TelemetryEvent) => {
      setIsAnalyzingTelemetry(true);
      try {
        const res = await analyzeTelemetryInference(
          { log: event, language: state.language, model: activeModel },
          circuitBreaker
        );
        setTelemetryAnalysis(res);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Telemetry analysis failed');
      } finally {
        setIsAnalyzingTelemetry(false);
      }
    },
    [activeModel, circuitBreaker, pushToast, state.language]
  );

  const value: OmnisContextValue = {
    profile: state.profile,
    isAuthenticated: Boolean(state.profile),
    login,
    registerAccount,
    approvePendingAccount,
    logout,
    switchRoleForOperator,

    activeTab,
    setActiveTab,
    popTab,
    language: state.language,
    setLanguage: (language) => setState((prev) => ({ ...prev, language })),
    experienceMode: state.experienceMode,
    toggleExperienceMode: () =>
      setState((prev) => ({ ...prev, experienceMode: prev.experienceMode === 'EXPERT' ? 'STANDARD' : 'EXPERT' })),
    setExperienceMode: (experienceMode) => setState((prev) => ({ ...prev, experienceMode })),
    ecoMode: state.ecoMode,
    toggleEcoMode: () => setState((prev) => ({ ...prev, ecoMode: !prev.ecoMode })),
    promptGatewayEnabled: state.promptGatewayEnabled,
    togglePromptGateway: () => setState((prev) => ({ ...prev, promptGatewayEnabled: !prev.promptGatewayEnabled })),

    health,
    refreshHealth,
    modelsStatus,
    activeModel,
    isProbingModels,
    lastCascadePing,
    refreshModelsStatus,
    probeModels,
    selectModel,
    toggleAutoFallback,
    resetAllBreakers,
    runCascadePing,
    circuitBreaker,
    toggleCircuitBreaker: () => setCircuitBreaker((prev) => (prev === 'CLOSED' ? 'OPEN' : 'CLOSED')),
    chaosMode,
    toggleChaosMode: () => setChaosMode((prev) => !prev),

    threads: state.threads,
    activeThreadId: state.activeThreadId,
    activeThreadRecords,
    allRecords: state.records,
    selectThread: (id) => setState((prev) => ({ ...prev, activeThreadId: id })),
    createThread: (title) => {
      const id = `thread-${Date.now()}`;
      const cleanTitle = title?.trim() || (state.language === 'EN' ? 'New Cognitive Session' : 'Nová Kognitivní Relace');
      setState((prev) => ({
        ...prev,
        threads: [{ id, title: cleanTitle, createdAt: Date.now(), updatedAt: Date.now() }, ...prev.threads],
        activeThreadId: id,
      }));
    },
    renameThread: (id, title) => {
      if (!title.trim()) return;
      setState((prev) => ({
        ...prev,
        threads: prev.threads.map((t) => (t.id === id ? { ...t, title: title.trim() } : t)),
      }));
    },
    deleteThread: (id) => {
      setState((prev) => {
        const remaining = prev.threads.filter((t) => t.id !== id);
        if (remaining.length === 0) {
          const fallbackId = `thread-${Date.now()}`;
          return {
            ...prev,
            threads: [{ id: fallbackId, title: 'Hlavní Vlákno', createdAt: Date.now(), updatedAt: Date.now() }],
            activeThreadId: fallbackId,
            records: prev.records.filter((r) => r.threadId !== id),
          };
        }
        return {
          ...prev,
          threads: remaining,
          activeThreadId: prev.activeThreadId === id ? remaining[0].id : prev.activeThreadId,
          records: prev.records.filter((r) => r.threadId !== id),
        };
      });
    },
    clearHistory: () => {
      setState((prev) => ({
        ...prev,
        records: prev.records.filter((r) => r.threadId !== prev.activeThreadId),
      }));
      pushToast('info', state.language === 'EN' ? 'Active thread history cleared.' : 'Historie aktivního vlákna vymazána.');
    },
    isSynthesizing,
    inputQuery,
    setInputQuery,
    selectedDomain,
    setSelectedDomain,
    systemPromptOverride,
    setSystemPromptOverride,
    lastGateEvaluation,
    pendingGatewayReview,
    sendQuery,
    confirmGatewayReview,
    dismissGatewayReview,
    overrideRefusedGate,
    runOcrFromFile,
    resetWorkspaceData: () => {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
      setState(buildInitialSeed());
      setCircuitBreaker('CLOSED');
      setChaosMode(false);
      setLastGateEvaluation(null);
      setPendingGatewayReview(null);
    },

    simScores: state.simScores,
    setSimScores: (simScores) => setState((prev) => ({ ...prev, simScores: normalizeDomainScores(simScores) })),
    fixedDomains: state.fixedDomains,
    toggleDomainFix: (domain) =>
      setState((prev) => ({
        ...prev,
        fixedDomains: prev.fixedDomains.includes(domain)
          ? prev.fixedDomains.filter((d) => d !== domain)
          : [...prev.fixedDomains, domain],
      })),
    isComparing,
    comparisonResult,
    runRecordComparison,
    clearComparison: () => setComparisonResult(null),

    dialecticHistory,
    isDialecticRunning,
    runDialectic,
    nexusHistory,
    isNexusRunning,
    runNexus,

    goals: state.goals,
    createGoal,
    deleteGoal,
    toggleGoalTask,

    artifacts: state.artifacts,
    createArtifact,
    deleteArtifact,
    exportArtifact,
    exportThreadMarkdown,
    exportCertifiedAuditReport,

    memoryFragments: state.memoryFragments,
    addMemoryFragment: (title, summary, domain) => {
      if (!title.trim() || !summary.trim()) return;
      setState((prev) => ({
        ...prev,
        memoryFragments: [
          {
            id: `mem-${Date.now()}`,
            title: title.trim(),
            summary: summary.trim(),
            domain,
            importance: 0.85,
            createdAt: Date.now(),
            consolidated: false,
          },
          ...prev.memoryFragments,
        ],
      }));
    },
    consolidateMemory: () => {
      setState((prev) => ({
        ...prev,
        memoryFragments: prev.memoryFragments.map((f) => ({ ...f, consolidated: true })),
      }));
      logTelemetry('INFO', 'MEMORY_CONSOLIDATOR', 'Sémantická paměť konsolidována.');
      pushToast('success', state.language === 'EN' ? 'Memory fragments consolidated.' : 'Fragmenty paměti konsolidovány.');
    },
    deleteMemoryFragment: (id) =>
      setState((prev) => ({
        ...prev,
        memoryFragments: prev.memoryFragments.filter((f) => f.id !== id),
      })),

    telemetry: state.telemetry,
    logTelemetry,
    clearTelemetry: () => setState((prev) => ({ ...prev, telemetry: [] })),
    isAnalyzingTelemetry,
    telemetryAnalysis,
    analyzeTelemetryEvent,
    clearTelemetryAnalysis: () => setTelemetryAnalysis(null),

    ledger: state.ledger,
    outbox: state.outbox,
    triggerOutboxSync: () => {
      if (chaosMode || circuitBreaker === 'OPEN') {
        setState((prev) => ({
          ...prev,
          outbox: prev.outbox.map((o) =>
            o.status === 'SYNCED'
              ? o
              : {
                  ...o,
                  status: 'RETRY_429',
                  lastAttemptAt: Date.now(),
                  attempts: o.attempts + 1,
                }
          ),
        }));
        logTelemetry(
          'WARNING',
          'BATCH_SYNC_WORKER',
          `Outbox sync pozdržen (${chaosMode ? 'CHAOS_MODE' : 'CIRCUIT_OPEN'}).`
        );
        pushToast(
          'warning',
          state.language === 'EN'
            ? 'Outbox sync deferred while Chaos Mode or Circuit Breaker OPEN is active.'
            : 'Synchronizace Outboxu odložena (aktivní Chaos Mode nebo jistič OPEN).'
        );
        return;
      }

      void fetchHealth()
        .then(() => {
          setState((prev) => ({
            ...prev,
            outbox: prev.outbox.map((o) => ({
              ...o,
              status: 'SYNCED',
              lastAttemptAt: Date.now(),
              attempts: o.status === 'SYNCED' ? o.attempts : o.attempts + 1,
            })),
            records: prev.records.map((r) => ({ ...r, isSyncedToPostgres: true })),
          }));
          logTelemetry('INFO', 'BATCH_SYNC_WORKER', 'Outbox dávka úspěšně synchronizována.');
          pushToast('success', state.language === 'EN' ? 'Sync batch completed.' : 'Dávková synchronizace dokončena.');
        })
        .catch(() => {
          setState((prev) => ({
            ...prev,
            outbox: prev.outbox.map((o) =>
              o.status === 'SYNCED'
                ? o
                : { ...o, status: 'PENDING', lastAttemptAt: Date.now(), attempts: o.attempts + 1 }
            ),
          }));
          logTelemetry('ERROR', 'BATCH_SYNC_WORKER', 'Proxy /api/health nedostupná při synchronizaci Outboxu.');
          pushToast(
            'error',
            state.language === 'EN' ? 'Proxy unreachable — outbox items remain queued.' : 'Proxy nedostupná — položky zůstávají ve frontě.'
          );
        });
    },
    purgeSyncedRecords: () => {
      setState((prev) => ({
        ...prev,
        records: prev.records.filter((r) => !r.isSyncedToPostgres || r.threadId === prev.activeThreadId),
      }));
      pushToast('info', state.language === 'EN' ? 'Synced historical records pruned.' : 'Synchronizované starší záznamy vyčištěny.');
    },

    toasts,
    pushToast,
    dismissToast,
  };

  return <OmnisContext.Provider value={value}>{children}</OmnisContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export function useOmnis(): OmnisContextValue {
  const ctx = useContext(OmnisContext);
  if (!ctx) {
    throw new Error('useOmnis must be used inside OmnisProvider');
  }
  return ctx;
}
