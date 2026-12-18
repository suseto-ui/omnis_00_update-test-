import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_MODEL_ID = 'gemini-4-hydrogen';
const PROBE_TIMEOUT_MS = 4500;
const INFERENCE_TIMEOUT_MS = 18000;
const MAX_PING_LOGS = 40;

const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

type ModelAvailabilityStatus =
  | 'UNPROBED'
  | 'AVAILABLE'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'AUTH_ERROR'
  | 'NOT_CONFIGURED';

type KeySlotStatus = 'READY' | 'ACTIVE' | 'RATE_LIMITED' | 'AUTH_ERROR';
type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface CanonicalModelDef {
  id: string;
  label: string;
  tier: string;
  description: string;
}

interface ModelAvailabilityEntry extends CanonicalModelDef {
  status: ModelAvailabilityStatus;
  httpCode: number | null;
  latencyMs: number | null;
  checkedAt: number | null;
  lastSuccessAt: number | null;
  error: string | null;
  discoveredUpstream: boolean;
  viaEndpoint: 'interactions' | 'models.generateContent' | null;
}

interface KeySlotConfig {
  slotName: string;
  envVar: string;
  rawKey: string;
  maskedPreview: string;
}

interface KeySlotPublicStatus {
  slotName: string;
  envVar: string;
  maskedPreview: string;
  status: KeySlotStatus;
  lastUsedAt: number | null;
  lastHttpCode: number | null;
  lastError: string | null;
  cooldownRemainingSeconds: number;
}

interface PingLogEntry {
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

interface BreakerRuntime {
  state: CircuitState;
  failureCount: number;
  failureThreshold: number;
  cooldownMs: number;
  openedAt: number | null;
  cooldownUntil: number | null;
  lastError: string | null;
  lastStatusCode: number | null;
  retryAfterSeconds: number | null;
}

const CANONICAL_MODEL_DEFS: CanonicalModelDef[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    tier: 'PRIMARY_FREE',
    description: 'Default O.M.N.I.S. fast structured synthesis model',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    tier: 'CASCADE_LITE',
    description: 'Verified low-latency high-throughput cognitive fallback',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite',
    tier: 'ECO_LITE',
    description: 'Lightweight telemetry & outbox summarization fallback',
  },
  {
    id: 'gemini-3.5-flash',
    label: 'Gemini 3.5 Flash',
    tier: 'CASCADE_FLASH',
    description: 'Balanced multimodal reasoning & JSON schema engine',
  },
  {
    id: 'gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    tier: 'STABLE_FLASH',
    description: 'Established flash cascade fallback',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    tier: 'DEEP_REASONING',
    description: 'Complex forensic & multi-agent dialectical synthesis',
  },
  {
    id: 'gemini-2.5-flash-lite',
    label: 'Gemini 2.5 Flash Lite',
    tier: 'ECO_LEGACY_LITE',
    description: 'Secondary ultra-lightweight reserve slot',
  },
];

function maskKeyPreview(rawKey: string): string {
  const trimmed = rawKey.trim();
  if (!trimmed) return '[MISSING]';
  if (trimmed.length <= 10) return '******';
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}

function discoverGeminiKeySlots(): KeySlotConfig[] {
  const candidates: Array<{ slotName: string; envVar: string }> = [
    { slotName: 'GEMINI_PRIMARY', envVar: 'GEMINI_API_KEY' },
    { slotName: 'GEMINI_KEY_1', envVar: 'GEMINI_API_KEY_1' },
    { slotName: 'GEMINI_KEY_1_ALT', envVar: 'GEMINI_API_KEY1' },
    { slotName: 'GEMINI_KEY_2', envVar: 'GEMINI_API_KEY_2' },
    { slotName: 'GEMINI_KEY_2_ALT', envVar: 'GEMINI_API_KEY2' },
    { slotName: 'GEMINI_KEY_3', envVar: 'GEMINI_API_KEY_3' },
    { slotName: 'GEMINI_KEY_3_ALT', envVar: 'GEMINI_API_KEY3' },
    { slotName: 'GOOGLE_PRIMARY', envVar: 'GOOGLE_API_KEY' },
    { slotName: 'API_KEY_FALLBACK', envVar: 'API_KEY' },
  ];

  const seenKeys = new Set<string>();
  const slots: KeySlotConfig[] = [];

  for (const item of candidates) {
    const val = process.env[item.envVar]?.trim();
    if (!val || seenKeys.has(val)) continue;
    seenKeys.add(val);
    slots.push({
      slotName: item.slotName.replace('_ALT', ''),
      envVar: item.envVar,
      rawKey: val,
      maskedPreview: maskKeyPreview(val),
    });
  }

  // Also support comma/whitespace-separated pool in GEMINI_API_KEYS
  const multiVal = process.env.GEMINI_API_KEYS?.trim();
  if (multiVal) {
    const parts = multiVal
      .split(/[\s,;]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    let idx = 1;
    for (const part of parts) {
      if (seenKeys.has(part)) continue;
      seenKeys.add(part);
      slots.push({
        slotName: `GEMINI_POOL_${idx}`,
        envVar: 'GEMINI_API_KEYS',
        rawKey: part,
        maskedPreview: maskKeyPreview(part),
      });
      idx += 1;
    }
  }

  return slots;
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractHttpStatus(err: any): number {
  const direct = Number(err?.status || err?.statusCode || err?.code || 0);
  if (Number.isFinite(direct) && direct >= 400 && direct < 600) {
    return direct;
  }
  const msg = String(err?.message || '');
  const match = msg.match(/\b(400|401|402|403|404|408|429|500|502|503|504)\b/);
  if (match) return Number(match[1]);
  if (/quota|rate limit|resource_exhausted/i.test(msg)) return 429;
  if (/api key|unauthorized|permission_denied|forbidden/i.test(msg)) return 403;
  if (/not found|unknown model|unsupported model/i.test(msg)) return 404;
  return 500;
}

function extractRetryAfterSeconds(err: any, fallback = 15): number {
  const headerVal =
    typeof err?.headers?.get === 'function'
      ? err.headers.get('retry-after')
      : err?.headers?.['retry-after'];
  if (headerVal) {
    const parsed = Number(String(headerVal).trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(300, Math.max(5, Math.ceil(parsed)));
    }
  }
  const msg = String(err?.message || '');
  const match = msg.match(/retry[^\d]{0,16}(\d+(?:\.\d+)?)\s*(?:s|sec|seconds)/i);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(300, Math.max(5, Math.ceil(parsed)));
    }
  }
  return fallback;
}

function cleanModelText(raw: string): string {
  return String(raw || '')
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .trim();
}

function extractInteractionText(interaction: any): string {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim().length > 0) {
    return cleanModelText(interaction.output_text);
  }
  const outputs = interaction?.outputs;
  if (Array.isArray(outputs)) {
    const textParts: string[] = [];
    for (const out of outputs) {
      if (out?.type === 'thought') continue;
      if (out?.type === 'text' && typeof out.text === 'string' && out.text.trim().length > 0) {
        textParts.push(out.text.trim());
      } else if (typeof out?.output_text === 'string' && out.output_text.trim().length > 0) {
        textParts.push(out.output_text.trim());
      }
    }
    if (textParts.length > 0) {
      return cleanModelText(textParts.join('\n\n'));
    }
  }
  const steps = interaction?.steps;
  if (Array.isArray(steps)) {
    const stepTexts: string[] = [];
    for (const step of steps) {
      if (step?.type === 'thought') continue;
      if (step?.type === 'model_output' || step?.type === 'text') {
        if (typeof step.text === 'string' && step.text.trim()) {
          stepTexts.push(step.text.trim());
        } else if (Array.isArray(step.parts)) {
          const joined = step.parts
            .filter((p: any) => !p?.thought && typeof p?.text === 'string')
            .map((p: any) => p.text)
            .join('');
          if (joined.trim()) stepTexts.push(joined.trim());
        }
      }
    }
    if (stepTexts.length > 0) {
      return cleanModelText(stepTexts.join('\n\n'));
    }
  }
  if (typeof interaction?.text === 'string' && interaction.text.trim().length > 0) {
    return cleanModelText(interaction.text);
  }
  const candidateText = interaction?.candidates?.[0]?.content?.parts
    ?.filter((p: any) => !p?.thought)
    ?.map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
    .join('')
    .trim();
  return cleanModelText(candidateText || '');
}

function assertNonEmptyText(raw: string, label: string): string {
  const cleaned = cleanModelText(raw);
  if (!cleaned) {
    const err: any = new Error(`Upstream model returned an empty output for ${label}.`);
    err.status = 502;
    err.code = 'UPSTREAM_EMPTY_RESPONSE';
    throw err;
  }
  return cleaned;
}

const CANONICAL_DOMAINS = ['SYS', 'ECON', 'PSYCH', 'ECO', 'LAW', 'SEC', 'PHYS', 'SOC'] as const;
const ALLOWED_OCR_MIME_LIST = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
] as const;
type AllowedOcrMime = (typeof ALLOWED_OCR_MIME_LIST)[number];
const ALLOWED_OCR_MIME_SET = new Set<string>(ALLOWED_OCR_MIME_LIST);

function normalizeOcrMimeType(raw: unknown): AllowedOcrMime | null {
  const lower = String(raw || 'image/jpeg').trim().toLowerCase();
  const mapped = lower === 'image/jpg' ? 'image/jpeg' : lower;
  return ALLOWED_OCR_MIME_SET.has(mapped) ? (mapped as AllowedOcrMime) : null;
}

function parseAllowFallback(val: unknown, defaultVal: boolean): boolean {
  if (val === undefined || val === null) return defaultVal;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.trim().toLowerCase() !== 'false';
  return Boolean(val);
}

function clampUnitScore(val: unknown, fallback = 0.5): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  const scaled = num > 1 && num <= 100 ? num / 100 : num;
  return Math.round(Math.min(1.0, Math.max(0.0, scaled)) * 10000) / 10000;
}

const DOMAIN_ALIASES: Record<string, (typeof CANONICAL_DOMAINS)[number]> = {
  SYS: 'SYS',
  SYSTEM: 'SYS',
  SYSTEMS: 'SYS',
  SYSTEMS_INTELLIGENCE: 'SYS',
  ECON: 'ECON',
  ECONOMICS: 'ECON',
  ECONOMY: 'ECON',
  FINANCE: 'ECON',
  PSYCH: 'PSYCH',
  PSYCHOLOGY: 'PSYCH',
  COGNITIVE: 'PSYCH',
  ECO: 'ECO',
  ECOLOGY: 'ECO',
  ENVIRONMENT: 'ECO',
  ESG: 'ECO',
  GREEN: 'ECO',
  LAW: 'LAW',
  LEGAL: 'LAW',
  COMPLIANCE: 'LAW',
  REGULATION: 'LAW',
  AI_ACT: 'LAW',
  NIS2: 'LAW',
  SEC: 'SEC',
  SECURITY: 'SEC',
  CYBER: 'SEC',
  CYBERSECURITY: 'SEC',
  CRYPTO: 'SEC',
  PHYS: 'PHYS',
  PHYSICAL: 'PHYS',
  HARDWARE: 'PHYS',
  INFRASTRUCTURE: 'PHYS',
  SOC: 'SOC',
  SOCIETY: 'SOC',
  SOCIAL: 'SOC',
  ETHICS: 'SOC',
};

function normalizeDomainCode(
  raw: unknown,
  fallback: (typeof CANONICAL_DOMAINS)[number] = 'SYS'
): (typeof CANONICAL_DOMAINS)[number] {
  const key = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  return DOMAIN_ALIASES[key] || fallback;
}

function normalizeSynthesizePayload(raw: any, fallbackDomain: (typeof CANONICAL_DOMAINS)[number], language: unknown) {
  const isEn = language === 'EN';
  const obj = raw && typeof raw === 'object' ? raw : {};
  const rawScores = obj.scores && typeof obj.scores === 'object' ? obj.scores : {};
  const scores: Record<string, number> = {};
  for (const k of CANONICAL_DOMAINS) {
    scores[k] = clampUnitScore(rawScores[k], 0.55);
  }
  const followUpQuestions = Array.isArray(obj.followUpQuestions)
    ? obj.followUpQuestions.map((q: unknown) => String(q || '').trim()).filter(Boolean).slice(0, 6)
    : [];
  const suggestedClarifications = Array.isArray(obj.suggestedClarifications)
    ? obj.suggestedClarifications.map((q: unknown) => String(q || '').trim()).filter(Boolean).slice(0, 6)
    : undefined;

  return {
    answer:
      typeof obj.answer === 'string' && obj.answer.trim()
        ? cleanModelText(obj.answer)
        : isEn
        ? 'Synthesis completed without text content.'
        : 'Syntéza dokončena bez textového obsahu.',
    cognitiveProcess: typeof obj.cognitiveProcess === 'string' ? cleanModelText(obj.cognitiveProcess) : '',
    suggestedDomain: normalizeDomainCode(obj.suggestedDomain, fallbackDomain),
    followUpQuestions,
    ...(suggestedClarifications ? { suggestedClarifications } : {}),
    scores,
  };
}

function normalizeDialecticPayload(raw: any, language: unknown) {
  const isEn = language === 'EN';
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    architekt_viewpoint: String(obj.architekt_viewpoint || '').trim() || 'Architekt: N/A',
    architekt_divergence: clampUnitScore(obj.architekt_divergence, 0.25),
    skeptik_viewpoint: String(obj.skeptik_viewpoint || '').trim() || 'Skeptik: N/A',
    skeptik_divergence: clampUnitScore(obj.skeptik_divergence, 0.45),
    regulator_viewpoint: String(obj.regulator_viewpoint || '').trim() || 'Regulator: N/A',
    regulator_divergence: clampUnitScore(obj.regulator_divergence, 0.35),
    inzener_viewpoint: String(obj.inzener_viewpoint || '').trim() || (isEn ? 'Engineer: N/A' : 'Inženýr: N/A'),
    inzener_divergence: clampUnitScore(obj.inzener_divergence, 0.2),
    final_validated_decision:
      String(obj.final_validated_decision || '').trim() ||
      (isEn ? 'Decision awaiting clarification.' : 'Rozhodnutí čeká na upřesnění.'),
    systemic_resilience: clampUnitScore(obj.systemic_resilience, 0.72),
    epistemic_uncertainty: clampUnitScore(obj.epistemic_uncertainty, 0.22),
    consensus_index: clampUnitScore(obj.consensus_index, 0.78),
  };
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    const err: any = new Error('Upstream model returned an empty response body.');
    err.status = 502;
    err.code = 'UPSTREAM_EMPTY_RESPONSE';
    throw err;
  }
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Attempt extracting first balanced JSON object if model wrapped JSON in prose
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // Fall through to structured 502 error
      }
    }
    const err: any = new Error('Upstream model returned malformed JSON payload.');
    err.status = 502;
    err.code = 'UPSTREAM_INVALID_JSON';
    throw err;
  }
}

function isValidModelId(modelId: unknown): modelId is string {
  if (typeof modelId !== 'string') return false;
  const trimmed = modelId.trim();
  return /^[a-zA-Z0-9._:-]{3,80}$/.test(trimmed);
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          const timeoutErr: any = new Error(`Upstream timeout after ${timeoutMs}ms (${label})`);
          timeoutErr.status = 504;
          reject(timeoutErr);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

class ServerProxyState {
  activeModel: string;
  autoFallback = true;
  lastKeySlotUsed: string | null = null;
  discoveredUpstreamModels: string[] = [];
  pingLogs: PingLogEntry[] = [];
  modelMap = new Map<string, ModelAvailabilityEntry>();
  keyRuntime = new Map<
    string,
    {
      status: KeySlotStatus;
      lastUsedAt: number | null;
      lastHttpCode: number | null;
      lastError: string | null;
      cooldownUntil: number | null;
    }
  >();

  breaker: BreakerRuntime = {
    state: 'CLOSED',
    failureCount: 0,
    failureThreshold: 3,
    cooldownMs: 15_000,
    openedAt: null,
    cooldownUntil: null,
    lastError: null,
    lastStatusCode: null,
    retryAfterSeconds: null,
  };

  constructor() {
    const envModel = process.env.GEMINI_MODEL?.trim();
    this.activeModel =
      envModel && isValidModelId(envModel) && !DEPRECATED_MODELS.has(envModel)
        ? envModel
        : DEFAULT_MODEL_ID;

    for (const def of CANONICAL_MODEL_DEFS) {
      this.modelMap.set(def.id, {
        ...def,
        status: 'UNPROBED',
        httpCode: null,
        latencyMs: null,
        checkedAt: null,
        lastSuccessAt: null,
        error: null,
        discoveredUpstream: false,
        viaEndpoint: null,
      });
    }
  }

  ensureModelEntry(modelId: string): ModelAvailabilityEntry {
    const existing = this.modelMap.get(modelId);
    if (existing) return existing;
    const entry: ModelAvailabilityEntry = {
      id: modelId,
      label: modelId,
      tier: 'CUSTOM_MODEL',
      description: 'Runtime registered Gemini model',
      status: 'UNPROBED',
      httpCode: null,
      latencyMs: null,
      checkedAt: null,
      lastSuccessAt: null,
      error: null,
      discoveredUpstream: false,
      viaEndpoint: null,
    };
    this.modelMap.set(modelId, entry);
    return entry;
  }

  appendPingLog(entry: Omit<PingLogEntry, 'id'>) {
    this.pingLogs.unshift({
      ...entry,
      id: `ping-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    if (this.pingLogs.length > MAX_PING_LOGS) {
      this.pingLogs = this.pingLogs.slice(0, MAX_PING_LOGS);
    }
  }

  getBreakerSnapshot() {
    const now = Date.now();
    if (this.breaker.state === 'OPEN' && this.breaker.cooldownUntil && now >= this.breaker.cooldownUntil) {
      this.breaker.state = 'HALF_OPEN';
      this.breaker.cooldownUntil = null;
    }
    const cooldownRemainingSeconds =
      this.breaker.state === 'OPEN' && this.breaker.cooldownUntil
        ? Math.max(0, Math.ceil((this.breaker.cooldownUntil - now) / 1000))
        : 0;
    return {
      state: this.breaker.state,
      failureCount: this.breaker.failureCount,
      failureThreshold: this.breaker.failureThreshold,
      cooldownRemainingSeconds,
      lastError: this.breaker.lastError,
      lastStatusCode: this.breaker.lastStatusCode,
      retryAfterSeconds: this.breaker.retryAfterSeconds,
    };
  }

  allowBreakerRequest(): boolean {
    const snap = this.getBreakerSnapshot();
    return snap.state !== 'OPEN';
  }

  recordBreakerSuccess() {
    this.breaker.state = 'CLOSED';
    this.breaker.failureCount = 0;
    this.breaker.openedAt = null;
    this.breaker.cooldownUntil = null;
    this.breaker.lastError = null;
    this.breaker.lastStatusCode = null;
    this.breaker.retryAfterSeconds = null;
  }

  recordBreakerFailure(errMessage: string, statusCode: number, retryAfterSec?: number) {
    this.breaker.failureCount += 1;
    this.breaker.lastError = errMessage.slice(0, 240);
    this.breaker.lastStatusCode = statusCode;
    const shouldTrip =
      this.breaker.state === 'HALF_OPEN' ||
      this.breaker.failureCount >= this.breaker.failureThreshold ||
      statusCode === 429 ||
      statusCode === 503;

    if (shouldTrip) {
      const now = Date.now();
      const cooldownSec = retryAfterSec && retryAfterSec > 0 ? retryAfterSec : Math.ceil(this.breaker.cooldownMs / 1000);
      this.breaker.state = 'OPEN';
      this.breaker.openedAt = now;
      this.breaker.cooldownUntil = now + cooldownSec * 1000;
      this.breaker.retryAfterSeconds = cooldownSec;
    }
  }

  resetBreakerAndSlots() {
    this.recordBreakerSuccess();
    for (const [, st] of this.keyRuntime) {
      st.status = 'READY';
      st.cooldownUntil = null;
      st.lastError = null;
    }
  }

  getOrderedKeySlots(): KeySlotConfig[] {
    const slots = discoverGeminiKeySlots();
    const now = Date.now();
    return [...slots].sort((a, b) => {
      const rtA = this.keyRuntime.get(a.slotName);
      const rtB = this.keyRuntime.get(b.slotName);
      const coolingA = rtA?.cooldownUntil && rtA.cooldownUntil > now ? 1 : 0;
      const coolingB = rtB?.cooldownUntil && rtB.cooldownUntil > now ? 1 : 0;
      if (coolingA !== coolingB) return coolingA - coolingB;
      if (a.slotName === this.lastKeySlotUsed) return -1;
      if (b.slotName === this.lastKeySlotUsed) return 1;
      return 0;
    });
  }

  getPublicKeySlots(): KeySlotPublicStatus[] {
    const now = Date.now();
    return discoverGeminiKeySlots().map((slot) => {
      const rt = this.keyRuntime.get(slot.slotName);
      const cooldownRemainingSeconds =
        rt?.cooldownUntil && rt.cooldownUntil > now
          ? Math.ceil((rt.cooldownUntil - now) / 1000)
          : 0;
      let status: KeySlotStatus = rt?.status || 'READY';
      if (slot.slotName === this.lastKeySlotUsed && status === 'READY') {
        status = 'ACTIVE';
      }
      if (status === 'RATE_LIMITED' && cooldownRemainingSeconds === 0) {
        status = 'READY';
      }
      return {
        slotName: slot.slotName,
        envVar: slot.envVar,
        maskedPreview: slot.maskedPreview,
        status,
        lastUsedAt: rt?.lastUsedAt ?? null,
        lastHttpCode: rt?.lastHttpCode ?? null,
        lastError: rt?.lastError ?? null,
        cooldownRemainingSeconds,
      };
    });
  }

  updateKeySlotSuccess(slotName: string) {
    this.lastKeySlotUsed = slotName;
    this.keyRuntime.set(slotName, {
      status: 'ACTIVE',
      lastUsedAt: Date.now(),
      lastHttpCode: 200,
      lastError: null,
      cooldownUntil: null,
    });
  }

  updateKeySlotFailure(slotName: string, httpCode: number, errMsg: string, retryAfterSec?: number) {
    const isRate = httpCode === 429;
    const isAuth = httpCode === 401 || httpCode === 403;
    this.keyRuntime.set(slotName, {
      status: isRate ? 'RATE_LIMITED' : isAuth ? 'AUTH_ERROR' : 'READY',
      lastUsedAt: Date.now(),
      lastHttpCode: httpCode,
      lastError: errMsg.slice(0, 180),
      cooldownUntil: isRate ? Date.now() + (retryAfterSec || 15) * 1000 : null,
    });
  }

  updateModelStatus(
    modelId: string,
    patch: Partial<Omit<ModelAvailabilityEntry, 'id' | 'label' | 'tier' | 'description'>>
  ) {
    const current = this.ensureModelEntry(modelId);
    this.modelMap.set(modelId, {
      ...current,
      ...patch,
    });
  }

  getOrderedCandidateModels(requestedModel?: string, allowFallback = this.autoFallback): string[] {
    const baseModel =
      isValidModelId(requestedModel) && !DEPRECATED_MODELS.has(requestedModel.trim())
        ? requestedModel.trim()
        : this.activeModel;

    if (!allowFallback) {
      return [baseModel];
    }

    const baseStatus = this.modelMap.get(baseModel)?.status || 'UNPROBED';
    const others = Array.from(this.modelMap.keys()).filter((id) => id !== baseModel);
    const rank = (s: ModelAvailabilityStatus) =>
      s === 'AVAILABLE' ? 0 : s === 'UNPROBED' ? 1 : s === 'RATE_LIMITED' ? 2 : 3;

    others.sort((a, b) => {
      const sa = this.modelMap.get(a)?.status || 'UNPROBED';
      const sb = this.modelMap.get(b)?.status || 'UNPROBED';
      return rank(sa) - rank(sb);
    });

    // If baseModel already probed UNAVAILABLE/AUTH_ERROR and an AVAILABLE fallback exists, put AVAILABLE fallbacks first
    if (
      (baseStatus === 'UNAVAILABLE' || baseStatus === 'AUTH_ERROR') &&
      others.some((id) => this.modelMap.get(id)?.status === 'AVAILABLE')
    ) {
      const availableFirst = others.filter((id) => this.modelMap.get(id)?.status === 'AVAILABLE');
      const rest = others.filter((id) => this.modelMap.get(id)?.status !== 'AVAILABLE');
      return [...availableFirst, ...rest, baseModel];
    }

    return [baseModel, ...others];
  }

  buildRegistrySnapshot() {
    const slots = this.getPublicKeySlots();
    const models = Array.from(this.modelMap.values());
    const availableCount = models.filter((m) => m.status === 'AVAILABLE').length;
    const breaker = this.getBreakerSnapshot();
    return {
      activeModel: this.activeModel,
      autoFallback: this.autoFallback,
      geminiConfigured: slots.length > 0,
      keyPoolSize: slots.length,
      lastKeySlotUsed: this.lastKeySlotUsed,
      keySlots: slots,
      availableModelsCount: availableCount,
      models,
      discoveredUpstreamModels: this.discoveredUpstreamModels,
      breaker,
      pingLogs: this.pingLogs.slice(0, 25),
      timestamp: Date.now(),
    };
  }
}

async function runInteractionWithSdkFallback(
  ai: GoogleGenAI,
  modelId: string,
  params: {
    input: any;
    systemInstruction?: string;
    temperature?: number;
    maxOutputTokens?: number;
    jsonSchema?: Record<string, any>;
    timeoutMs?: number;
  }
): Promise<{ text: string; viaEndpoint: 'interactions' | 'models.generateContent' }> {
  const stepTimeout = params.timeoutMs || INFERENCE_TIMEOUT_MS;
  const isGemini4 = /^gemini-4-/i.test(modelId);
  const genConfig: Record<string, any> = {};
  if (!isGemini4 && typeof params.temperature === 'number') {
    genConfig.temperature = params.temperature;
  }
  if (typeof params.maxOutputTokens === 'number') {
    genConfig.max_output_tokens = params.maxOutputTokens;
  }
  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: modelId,
        input: params.input,
        ...(params.systemInstruction ? { system_instruction: params.systemInstruction } : {}),
        ...(Object.keys(genConfig).length > 0 ? { generation_config: genConfig } : {}),
        ...(params.jsonSchema
          ? {
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: params.jsonSchema,
              },
            }
          : {}),
        store: false,
      }),
      stepTimeout,
      `interactions:${modelId}`
    );
    return {
      text: extractInteractionText(interaction),
      viaEndpoint: 'interactions',
    };
  } catch (err: any) {
    const status = extractHttpStatus(err);
    const msg = String(err?.message || '');
    // Fallback to models.generateContent if interactions rejects the model/format OR times out on upstream endpoint
    const shouldTryGenerateContent =
      (status === 400 || status === 404 || status === 504) &&
      typeof params.input === 'string' &&
      !/api key|permission|quota/i.test(msg);

    if (!shouldTryGenerateContent) {
      throw err;
    }

    const genRes = await withTimeout(
      ai.models.generateContent({
        model: modelId,
        contents: params.input,
        config: {
          ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
          ...(typeof params.temperature === 'number' ? { temperature: params.temperature } : {}),
          ...(typeof params.maxOutputTokens === 'number' ? { maxOutputTokens: params.maxOutputTokens } : {}),
          ...(params.jsonSchema
            ? {
                responseMimeType: 'application/json',
                responseSchema: params.jsonSchema as any,
              }
            : {}),
        },
      }),
      stepTimeout,
      `generateContent:${modelId}`
    );

    return {
      text: extractInteractionText(genRes),
      viaEndpoint: 'models.generateContent',
    };
  }
}

function handleProxyError(res: express.Response, err: any, contextLabel: string) {
  const status = extractHttpStatus(err);
  const message = err?.message || `Upstream Gemini proxy error in ${contextLabel}`;
  const retryAfterSeconds = Number(err?.retryAfterSeconds || extractRetryAfterSeconds(err, 15));

  if (err?.code === 'GEMINI_KEY_MISSING' || err?.code === 'CIRCUIT_OPEN') {
    return res.status(503).json({
      error: err.code,
      retryAfterSeconds: err.code === 'CIRCUIT_OPEN' ? retryAfterSeconds : undefined,
      message,
    });
  }
  if (err?.code === 'UPSTREAM_INVALID_JSON' || err?.code === 'UPSTREAM_EMPTY_RESPONSE') {
    return res.status(502).json({
      error: err.code,
      message,
    });
  }
  if (status === 429) {
    return res.status(429).json({
      error: 'RATE_LIMITED',
      retryAfterSeconds,
      message,
    });
  }
  if (status === 401 || status === 403) {
    return res.status(403).json({
      error: 'API_KEY_INVALID',
      message,
    });
  }
  if (status === 404) {
    return res.status(404).json({
      error: 'MODEL_UNAVAILABLE',
      message,
    });
  }
  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: 'INFERENCE_ERROR',
    message,
  });
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  const bootTimestamp = Date.now();
  const proxyState = new ServerProxyState();

  async function executeWithCascade<T>(opts: {
    requestedModel?: unknown;
    allowFallback?: boolean;
    endpointLabel: string;
    run: (ai: GoogleGenAI, modelId: string) => Promise<{ result: T; viaEndpoint: 'interactions' | 'models.generateContent' }>;
  }): Promise<{ result: T; modelUsed: string; keySlotUsed: string; keyMasked: string; latencyMs: number }> {
    const slots = proxyState.getOrderedKeySlots();
    if (slots.length === 0) {
      const err: any = new Error('No Gemini API keys configured on server (GEMINI_API_KEY / GEMINI_API_KEY_1..3).');
      err.code = 'GEMINI_KEY_MISSING';
      err.status = 503;
      throw err;
    }

    if (!proxyState.allowBreakerRequest()) {
      const snap = proxyState.getBreakerSnapshot();
      const err: any = new Error(
        `Server circuit breaker is OPEN (${snap.lastError || 'upstream saturation'}). Retry in ${snap.cooldownRemainingSeconds}s.`
      );
      err.code = 'CIRCUIT_OPEN';
      err.status = 503;
      err.retryAfterSeconds = snap.cooldownRemainingSeconds || 15;
      throw err;
    }

    if (typeof opts.requestedModel === 'string' && DEPRECATED_MODELS.has(opts.requestedModel.trim())) {
      const err: any = new Error(`Model ${opts.requestedModel} is deprecated/prohibited.`);
      err.status = 400;
      throw err;
    }

    const requestedStr = isValidModelId(opts.requestedModel) ? opts.requestedModel.trim() : undefined;
    const candidateModels = proxyState.getOrderedCandidateModels(requestedStr, opts.allowFallback);

    let lastErr: any = null;
    let onlyModelNotFound = true;

    for (const modelId of candidateModels) {
      proxyState.ensureModelEntry(modelId);

      for (const slot of slots) {
        const started = Date.now();
        const ai = createGeminiClient(slot.rawKey);
        try {
          const { result, viaEndpoint } = await opts.run(ai, modelId);
          const latencyMs = Date.now() - started;

          proxyState.updateKeySlotSuccess(slot.slotName);
          proxyState.recordBreakerSuccess();
          proxyState.updateModelStatus(modelId, {
            status: 'AVAILABLE',
            httpCode: 200,
            latencyMs,
            checkedAt: Date.now(),
            lastSuccessAt: Date.now(),
            error: null,
            viaEndpoint,
          });
          proxyState.appendPingLog({
            timestamp: Date.now(),
            endpoint: opts.endpointLabel,
            model: modelId,
            keySlot: slot.slotName,
            status: 'AVAILABLE',
            httpCode: 200,
            latencyMs,
            details: `OK via ${viaEndpoint} (${slot.maskedPreview})`,
          });

          return {
            result,
            modelUsed: modelId,
            keySlotUsed: slot.slotName,
            keyMasked: slot.maskedPreview,
            latencyMs,
          };
        } catch (err: any) {
          lastErr = err;
          const status = extractHttpStatus(err);
          const latencyMs = Date.now() - started;
          const msg = String(err?.message || 'Upstream inference failed');
          const retryAfter = status === 429 ? extractRetryAfterSeconds(err, 15) : undefined;

          if (status !== 404) {
            onlyModelNotFound = false;
          }

          if (status === 404) {
            proxyState.updateModelStatus(modelId, {
              status: 'UNAVAILABLE',
              httpCode: 404,
              latencyMs,
              checkedAt: Date.now(),
              error: msg.slice(0, 180),
            });
            proxyState.appendPingLog({
              timestamp: Date.now(),
              endpoint: opts.endpointLabel,
              model: modelId,
              keySlot: slot.slotName,
              status: 'UNAVAILABLE',
              httpCode: 404,
              latencyMs,
              details: `Model unavailable (404): ${msg.slice(0, 120)}`,
            });
            // Key itself isn't bad on 404 model missing -> move directly to next model
            break;
          }

          proxyState.updateKeySlotFailure(slot.slotName, status, msg, retryAfter);
          const modelStatus: ModelAvailabilityStatus =
            status === 429 ? 'RATE_LIMITED' : status === 401 || status === 403 ? 'AUTH_ERROR' : 'UNAVAILABLE';
          proxyState.updateModelStatus(modelId, {
            status: modelStatus,
            httpCode: status,
            latencyMs,
            checkedAt: Date.now(),
            error: msg.slice(0, 180),
          });
          proxyState.appendPingLog({
            timestamp: Date.now(),
            endpoint: opts.endpointLabel,
            model: modelId,
            keySlot: slot.slotName,
            status: modelStatus,
            httpCode: status,
            latencyMs,
            details: `${modelStatus} on ${slot.slotName}: ${msg.slice(0, 120)}`,
          });

          // On 400 invalid input or schema error, don't retry other keys/models blindly unless 401/403/429/5xx
          if (status === 400) {
            throw err;
          }
        }
      }
    }

    const finalStatus = extractHttpStatus(lastErr);
    const finalMsg = String(lastErr?.message || 'All cascade models & key slots failed');
    const finalRetry = finalStatus === 429 ? extractRetryAfterSeconds(lastErr, 15) : undefined;
    if (!onlyModelNotFound) {
      proxyState.recordBreakerFailure(finalMsg, finalStatus, finalRetry);
    }
    throw lastErr || new Error('All cascade models and key slots failed.');
  }

  async function probeSingleModel(modelId: string, slots: KeySlotConfig[]) {
    proxyState.ensureModelEntry(modelId);

    if (slots.length === 0) {
      proxyState.updateModelStatus(modelId, {
        status: 'NOT_CONFIGURED',
        httpCode: null,
        latencyMs: null,
        checkedAt: Date.now(),
        error: 'GEMINI_API_KEY not configured on server',
      });
      return proxyState.modelMap.get(modelId)!;
    }

    let finalEntry = proxyState.modelMap.get(modelId)!;
    for (const slot of slots) {
      const ai = createGeminiClient(slot.rawKey);
      const started = Date.now();
      try {
        const res = await runInteractionWithSdkFallback(ai, modelId, {
          input: 'Reply with OK.',
          temperature: 0,
          maxOutputTokens: 8,
          timeoutMs: PROBE_TIMEOUT_MS,
        });
        const latencyMs = Date.now() - started;
        proxyState.updateKeySlotSuccess(slot.slotName);
        proxyState.recordBreakerSuccess();
        proxyState.updateModelStatus(modelId, {
          status: 'AVAILABLE',
          httpCode: 200,
          latencyMs,
          checkedAt: Date.now(),
          lastSuccessAt: Date.now(),
          error: null,
          viaEndpoint: res.viaEndpoint,
        });
        proxyState.appendPingLog({
          timestamp: Date.now(),
          endpoint: '/api/models/probe',
          model: modelId,
          keySlot: slot.slotName,
          status: 'AVAILABLE',
          httpCode: 200,
          latencyMs,
          details: `Probe OK via ${res.viaEndpoint} (${slot.maskedPreview})`,
        });
        finalEntry = proxyState.modelMap.get(modelId)!;
        break;
      } catch (err: any) {
        const latencyMs = Date.now() - started;
        const status = extractHttpStatus(err);
        const msg = String(err?.message || 'Model probe error');
        const retryAfter = status === 429 ? extractRetryAfterSeconds(err, 15) : undefined;
        const mappedStatus: ModelAvailabilityStatus =
          status === 429
            ? 'RATE_LIMITED'
            : status === 401 || status === 403
            ? 'AUTH_ERROR'
            : 'UNAVAILABLE';

        if (status !== 404) {
          proxyState.updateKeySlotFailure(slot.slotName, status, msg, retryAfter);
        }

        proxyState.updateModelStatus(modelId, {
          status: mappedStatus,
          httpCode: status,
          latencyMs,
          checkedAt: Date.now(),
          error: msg.slice(0, 180),
        });
        proxyState.appendPingLog({
          timestamp: Date.now(),
          endpoint: '/api/models/probe',
          model: modelId,
          keySlot: slot.slotName,
          status: mappedStatus,
          httpCode: status,
          latencyMs,
          details: `HTTP ${status} (${slot.slotName}): ${msg.slice(0, 120)}`,
        });
        finalEntry = proxyState.modelMap.get(modelId)!;

        // If 404 model not found, trying other keys won't change availability
        if (status === 404) break;
      }
    }

    return finalEntry;
  }

  async function discoverUpstreamModels(slots: KeySlotConfig[]) {
    if (slots.length === 0) return [];
    const ai = createGeminiClient(slots[0].rawKey);
    try {
      const pager = await withTimeout(ai.models.list({ config: { pageSize: 50 } }), PROBE_TIMEOUT_MS, 'models.list');
      const names: string[] = [];
      for await (const m of pager) {
        const rawName = String(m?.name || '').replace(/^models\//, '').trim();
        if (rawName) names.push(rawName);
        if (names.length >= 40) break;
      }
      proxyState.discoveredUpstreamModels = names;
      const nameSet = new Set(names);
      for (const [id, entry] of proxyState.modelMap) {
        entry.discoveredUpstream = nameSet.has(id);
      }
      return names;
    } catch {
      return proxyState.discoveredUpstreamModels;
    }
  }

  // =========================================================================
  // Health, Readiness & Model Availability Proxy Routes
  // =========================================================================

  app.get('/livez', (_req, res) => {
    res.json({
      status: 'alive',
      version: '4.5.0-GA',
      uptimeMs: Date.now() - bootTimestamp,
      timestamp: Date.now(),
    });
  });

  app.get('/api/health', (_req, res) => {
    const snap = proxyState.buildRegistrySnapshot();
    res.json({
      status: 'ONLINE',
      version: '4.5.0-GA',
      engine: 'O.M.N.I.S. APEX Express Gateway',
      geminiConfigured: snap.geminiConfigured,
      activeModel: snap.activeModel,
      autoFallback: snap.autoFallback,
      keyPoolSize: snap.keyPoolSize,
      availableModelsCount: snap.availableModelsCount,
      circuitState: snap.breaker.state,
      cooldownRemainingSeconds: snap.breaker.cooldownRemainingSeconds,
      degradedMode: !snap.geminiConfigured || snap.breaker.state === 'OPEN',
      uptimeMs: Date.now() - bootTimestamp,
      timestamp: Date.now(),
    });
  });

  app.get('/api/readyz', (_req, res) => {
    const snap = proxyState.buildRegistrySnapshot();
    res.json({
      ready: true,
      server: 'OK',
      geminiProxy: snap.geminiConfigured ? 'CONFIGURED' : 'KEY_MISSING',
      model: snap.activeModel,
      keyPoolSize: snap.keyPoolSize,
      circuitState: snap.breaker.state,
      timestamp: Date.now(),
    });
  });

  const handleGetModels: express.RequestHandler = (_req, res) => {
    res.json(proxyState.buildRegistrySnapshot());
  };
  app.get('/api/models', handleGetModels);
  app.get('/api/inference/models', handleGetModels);

  const handleProbeModels: express.RequestHandler = async (req, res) => {
    const { model, includeDiscovery = true } = req.body || {};
    const slots = proxyState.getOrderedKeySlots();

    if (typeof model === 'string' && DEPRECATED_MODELS.has(model.trim())) {
      return res.status(400).json({
        error: 'DEPRECATED_MODEL',
        message: `Model ${model} is deprecated and blocked by O.M.N.I.S. security policy.`,
      });
    }

    if (slots.length === 0) {
      if (isValidModelId(model)) {
        await probeSingleModel(model.trim(), []);
      } else {
        for (const id of proxyState.modelMap.keys()) {
          await probeSingleModel(id, []);
        }
      }
      proxyState.appendPingLog({
        timestamp: Date.now(),
        endpoint: '/api/models/probe',
        model: isValidModelId(model) ? model.trim() : 'ALL_MODELS',
        keySlot: 'NONE',
        status: 'NOT_CONFIGURED',
        httpCode: null,
        latencyMs: 0,
        details: 'No Gemini API keys configured on server environment.',
      });
      return res.json({
        probed: false,
        reason: 'GEMINI_KEY_MISSING',
        ...proxyState.buildRegistrySnapshot(),
      });
    }

    if (includeDiscovery) {
      await discoverUpstreamModels(slots);
    }

    const targets = isValidModelId(model) ? [model.trim()] : Array.from(proxyState.modelMap.keys());
    const probedEntries = await Promise.all(targets.map((target) => probeSingleModel(target, slots)));

    return res.json({
      probed: true,
      probedCount: probedEntries.length,
      ...proxyState.buildRegistrySnapshot(),
    });
  };
  app.post('/api/models/probe', handleProbeModels);
  app.post('/api/inference/models/probe', handleProbeModels);

  const handleSelectModel: express.RequestHandler = (req, res) => {
    const { model, autoFallback, resetBreaker } = req.body || {};
    if (typeof autoFallback === 'boolean') {
      proxyState.autoFallback = autoFallback;
    }
    if (resetBreaker) {
      proxyState.resetBreakerAndSlots();
    }
    if (model !== undefined) {
      if (!isValidModelId(model)) {
        return res.status(400).json({
          error: 'INVALID_MODEL',
          message: 'Model identifier must match ^[a-zA-Z0-9._:-]{3,80}$.',
        });
      }
      const trimmed = model.trim();
      if (DEPRECATED_MODELS.has(trimmed)) {
        return res.status(400).json({
          error: 'DEPRECATED_MODEL',
          message: `Model ${trimmed} is deprecated and cannot be selected.`,
        });
      }
      proxyState.ensureModelEntry(trimmed);
      proxyState.activeModel = trimmed;
    }

    return res.json({
      updated: true,
      ...proxyState.buildRegistrySnapshot(),
    });
  };
  app.post('/api/models/select', handleSelectModel);
  app.post('/api/inference/models/select', handleSelectModel);

  app.post('/api/models/reset-breaker', (_req, res) => {
    proxyState.resetBreakerAndSlots();
    res.json({
      reset: true,
      ...proxyState.buildRegistrySnapshot(),
    });
  });

  // =========================================================================
  // Cascade Parity Endpoints (/api/v1/inference/cascade*)
  // =========================================================================

  app.get('/api/v1/inference/cascade/status', (_req, res) => {
    const snap = proxyState.buildRegistrySnapshot();
    res.json({
      status: snap.geminiConfigured && snap.breaker.state !== 'OPEN' ? 'READY' : 'DEGRADED',
      degraded_mode: !snap.geminiConfigured || snap.breaker.state === 'OPEN',
      provider: 'Tier 3: Google Gemini Server Vault',
      active_model: snap.activeModel,
      auto_fallback: snap.autoFallback,
      active_key_slot: snap.lastKeySlotUsed || snap.keySlots[0]?.slotName || null,
      key_pool_size: snap.keyPoolSize,
      key_slots: snap.keySlots,
      discovered_models: snap.discoveredUpstreamModels,
      models: snap.models,
      breaker_status: snap.breaker,
      ping_logs: snap.pingLogs,
      timestamp: snap.timestamp,
    });
  });

  app.post('/api/v1/inference/cascade', async (req, res) => {
    const { prompt, messages, model, allowFallback } = req.body || {};
    const resolvedInput =
      typeof prompt === 'string' && prompt.trim()
        ? prompt.trim().slice(0, 16000)
        : Array.isArray(messages) && messages.length > 0
        ? messages
            .slice(-20)
            .map((m: any) => `${m?.role || 'user'}: ${String(m?.content || '').slice(0, 4000)}`)
            .join('\n')
        : 'Confirm O.M.N.I.S. cascade gateway availability in 1 short sentence.';

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/v1/inference/cascade',
        run: async (ai, modelId) => {
          const out = await runInteractionWithSdkFallback(ai, modelId, {
            input: resolvedInput,
            temperature: 0.2,
            maxOutputTokens: 256,
          });
          return { result: assertNonEmptyText(out.text, 'cascade'), viaEndpoint: out.viaEndpoint };
        },
      });

      return res.json({
        status: 'success',
        provider: 'Tier 3: Google Gemini Server Vault',
        model_used: execRes.modelUsed,
        key_slot_used: execRes.keySlotUsed,
        key_masked: execRes.keyMasked,
        latency_ms: execRes.latencyMs,
        content: execRes.result,
        breaker_status: proxyState.getBreakerSnapshot(),
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'cascade');
    }
  });

  // =========================================================================
  // Core O.M.N.I.S. Cognitive Inference Routes (Multi-Key + Model Cascade)
  // =========================================================================

  app.post('/api/inference/synthesize', async (req, res) => {
    const {
      query,
      domain = 'SYS',
      ecoMode = false,
      experienceMode = 'EXPERT',
      language = 'CS',
      systemPromptOverride,
      model,
      allowFallback,
    } = req.body || {};

    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Query text is required.' });
    }
    const cleanQuery = query.trim();
    if (cleanQuery.length > 40_000) {
      return res.status(400).json({ error: 'INPUT_TOO_LONG', message: 'Query exceeds 40,000 characters.' });
    }

    const safeDomain = normalizeDomainCode(domain, 'SYS');
    const langInstruction =
      language === 'EN' ? 'Respond clearly in English.' : 'Respond clearly in Czech (Čeština).';

    const styleInstruction =
      experienceMode === 'STANDARD'
        ? 'Use approachable plain language without overwhelming math formulas.'
        : 'Provide structured Zero-Fluff technical analysis with precise causal reasoning and 8D vector grounding.';

    const systemInstruction =
      (typeof systemPromptOverride === 'string' && systemPromptOverride.trim()
        ? systemPromptOverride.trim().slice(0, 8000)
        : 'You are O.M.N.I.S. APEX v4.5.0-GA (AKGE-8D Cognitive Engine). Evaluate every query across 8 dimensions: SYS (System), ECON (Economics), PSYCH (Psychology), ECO (Ecology), LAW (AI Act/NIS2), SEC (Cybersecurity), PHYS (Physical), SOC (Society).') +
      `\n${langInstruction} ${styleInstruction} Active domain: ${safeDomain}. ${ecoMode ? 'Be concise (Eco 1-Call mode).' : 'Be thorough.'}`;

    const schema = {
      type: 'object',
      properties: {
        answer: { type: 'string' },
        cognitiveProcess: { type: 'string' },
        suggestedDomain: { type: 'string' },
        followUpQuestions: {
          type: 'array',
          items: { type: 'string' },
        },
        suggestedClarifications: {
          type: 'array',
          items: { type: 'string' },
        },
        scores: {
          type: 'object',
          properties: {
            SYS: { type: 'number' },
            ECON: { type: 'number' },
            PSYCH: { type: 'number' },
            ECO: { type: 'number' },
            LAW: { type: 'number' },
            SEC: { type: 'number' },
            PHYS: { type: 'number' },
            SOC: { type: 'number' },
          },
          required: ['SYS', 'ECON', 'PSYCH', 'ECO', 'LAW', 'SEC', 'PHYS', 'SOC'],
        },
      },
      required: ['answer', 'cognitiveProcess', 'suggestedDomain', 'followUpQuestions', 'scores'],
    };

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/inference/synthesize',
        run: async (ai, modelId) => {
          const out = await runInteractionWithSdkFallback(ai, modelId, {
            input: cleanQuery,
            systemInstruction,
            temperature: ecoMode ? 0.25 : 0.4,
            jsonSchema: schema,
          });
          const parsed = parseJsonResponse<any>(out.text);
          return {
            result: normalizeSynthesizePayload(parsed, safeDomain, language),
            viaEndpoint: out.viaEndpoint,
          };
        },
      });

      return res.json({
        ...execRes.result,
        modelUsed: execRes.modelUsed,
        keySlotUsed: execRes.keySlotUsed,
        latencyMs: execRes.latencyMs,
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'synthesize');
    }
  });

  app.post('/api/inference/dialectic', async (req, res) => {
    const { thesis, language = 'CS', model, allowFallback } = req.body || {};
    if (!thesis || typeof thesis !== 'string' || !thesis.trim()) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Thesis is required.' });
    }
    const cleanThesis = thesis.trim().slice(0, 20_000);

    const langInstruction = language === 'EN' ? 'Respond in English.' : 'Respond in Czech.';
    const schema = {
      type: 'object',
      properties: {
        architekt_viewpoint: { type: 'string' },
        architekt_divergence: { type: 'number' },
        skeptik_viewpoint: { type: 'string' },
        skeptik_divergence: { type: 'number' },
        regulator_viewpoint: { type: 'string' },
        regulator_divergence: { type: 'number' },
        inzener_viewpoint: { type: 'string' },
        inzener_divergence: { type: 'number' },
        final_validated_decision: { type: 'string' },
        systemic_resilience: { type: 'number' },
        epistemic_uncertainty: { type: 'number' },
        consensus_index: { type: 'number' },
      },
      required: [
        'architekt_viewpoint',
        'architekt_divergence',
        'skeptik_viewpoint',
        'skeptik_divergence',
        'regulator_viewpoint',
        'regulator_divergence',
        'inzener_viewpoint',
        'inzener_divergence',
        'final_validated_decision',
        'systemic_resilience',
        'epistemic_uncertainty',
        'consensus_index',
      ],
    };

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/inference/dialectic',
        run: async (ai, modelId) => {
          const out = await runInteractionWithSdkFallback(ai, modelId, {
            input: `Conduct a deep 4-agent dialectical synthesis (Architekt Arch-Omega, Skeptik Skept-Beta, Regulator Regul-Gamma for EU AI Act/NIS2, Engineer Engine-Delta) on the thesis: "${cleanThesis}"`,
            systemInstruction: `You are the O.M.N.I.S. 4-Agent Epistemic Dialectic Engine. All divergence and index scores must be floats between 0.0 and 1.0. ${langInstruction}`,
            jsonSchema: schema,
          });
          return {
            result: normalizeDialecticPayload(parseJsonResponse<any>(out.text), language),
            viaEndpoint: out.viaEndpoint,
          };
        },
      });

      return res.json({
        ...execRes.result,
        modelUsed: execRes.modelUsed,
        keySlotUsed: execRes.keySlotUsed,
        latencyMs: execRes.latencyMs,
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'dialectic');
    }
  });

  app.post('/api/inference/compare', async (req, res) => {
    const { records, language = 'CS', model, allowFallback } = req.body || {};
    if (!Array.isArray(records) || records.length < 2) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'At least 2 records are required for comparison.' });
    }

    const boundedRecords = records.slice(0, 12);
    const langInstruction = language === 'EN' ? 'Respond in English.' : 'Respond in Czech.';
    const summaryInput = boundedRecords
      .map(
        (r: any, idx: number) =>
          `Record ${idx + 1} [ID:${String(r?.id || idx)}, Domain:${String(r?.domain || 'SYS')}, Score:${Number(r?.compositeScore || 0).toFixed(4)}]: ${String(r?.content || '').slice(0, 600)} | 8D=(SYS:${r?.valSys}, ECON:${r?.valEcon}, PSYCH:${r?.valPsych}, ECO:${r?.valEco}, LAW:${r?.valLaw}, SEC:${r?.valSec}, PHYS:${r?.valPhys}, SOC:${r?.valSoc})`
      )
      .join('\n\n');

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/inference/compare',
        run: async (ai, modelId) => {
          const out = await runInteractionWithSdkFallback(ai, modelId, {
            input: `Compare these O.M.N.I.S. cognitive records, identify cross-domain trade-offs, systemic deltas, and provide a strategic synthesis:\n\n${summaryInput}`,
            systemInstruction: `You are O.M.N.I.S. Comparative 8D Synthesis Engine. Provide concise markdown output highlighting structural deltas, risks, and action recommendations. ${langInstruction}`,
          });
          return { result: assertNonEmptyText(out.text, 'compare'), viaEndpoint: out.viaEndpoint };
        },
      });

      return res.json({
        synthesis: execRes.result,
        modelUsed: execRes.modelUsed,
        keySlotUsed: execRes.keySlotUsed,
        latencyMs: execRes.latencyMs,
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'compare');
    }
  });

  app.post('/api/inference/analyze-telemetry', async (req, res) => {
    const { log, language = 'CS', model, allowFallback } = req.body || {};
    if (!log || typeof log !== 'object' || !String(log.message || '').trim()) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Telemetry log with message is required.' });
    }

    const langInstruction = language === 'EN' ? 'Respond in English.' : 'Respond in Czech.';
    const schema = {
      type: 'object',
      properties: {
        rootCause: { type: 'string' },
        severityAssessment: { type: 'string' },
        remediationSteps: {
          type: 'array',
          items: { type: 'string' },
        },
        preventionPolicy: { type: 'string' },
      },
      required: ['rootCause', 'severityAssessment', 'remediationSteps', 'preventionPolicy'],
    };

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/inference/analyze-telemetry',
        run: async (ai, modelId) => {
          const out = await runInteractionWithSdkFallback(ai, modelId, {
            input: `Analyze telemetry event:\nType: ${String(log.type || 'INFO').slice(0, 32)}\nComponent: ${String(log.component || 'UNKNOWN').slice(0, 80)}\nMessage: ${String(log.message).slice(0, 4000)}\nMetadata: ${String(log.metadata || '{}').slice(0, 2000)}`,
            systemInstruction: `You are O.M.N.I.S. Autonomous Forensic Telemetry Analyzer. Diagnose root cause and concrete remediation steps. ${langInstruction}`,
            jsonSchema: schema,
          });
          const parsed = parseJsonResponse<any>(out.text);
          return {
            result: {
              rootCause: String(parsed?.rootCause || '').trim() || 'Root cause unavailable.',
              severityAssessment: String(parsed?.severityAssessment || '').trim() || 'MEDIUM',
              remediationSteps: Array.isArray(parsed?.remediationSteps)
                ? parsed.remediationSteps.map((s: unknown) => String(s || '').trim()).filter(Boolean).slice(0, 10)
                : [],
              preventionPolicy: String(parsed?.preventionPolicy || '').trim() || 'Monitor telemetry stream.',
            },
            viaEndpoint: out.viaEndpoint,
          };
        },
      });

      return res.json({
        ...execRes.result,
        modelUsed: execRes.modelUsed,
        keySlotUsed: execRes.keySlotUsed,
        latencyMs: execRes.latencyMs,
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'analyze-telemetry');
    }
  });

  app.post('/api/inference/nexus', async (req, res) => {
    const { query, agents = [], language = 'CS', model, allowFallback } = req.body || {};
    if (!query || typeof query !== 'string' || !query.trim()) {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'Query is required.' });
    }
    const cleanQuery = query.trim().slice(0, 20_000);
    const cleanAgents = Array.isArray(agents)
      ? agents.map((a: unknown) => String(a || '').trim()).filter(Boolean).slice(0, 12)
      : [];

    const langInstruction = language === 'EN' ? 'Respond in English.' : 'Respond in Czech.';
    const schema = {
      type: 'object',
      properties: {
        agentMessages: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              agentId: { type: 'string' },
              text: { type: 'string' },
            },
            required: ['agentId', 'text'],
          },
        },
        coreSynthesis: { type: 'string' },
      },
      required: ['agentMessages', 'coreSynthesis'],
    };

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/inference/nexus',
        run: async (ai, modelId) => {
          const out = await runInteractionWithSdkFallback(ai, modelId, {
            input: `Problem: "${cleanQuery}". Active specialist agent IDs: ${JSON.stringify(cleanAgents)}. Produce a concise specialist viewpoint for each requested agent ID and a final O.M.N.I.S.-CORE integration synthesis.`,
            systemInstruction: `You are the O.M.N.I.S. Cognitive Nexus Multi-Agent Orchestrator. ${langInstruction}`,
            jsonSchema: schema,
          });
          const parsed = parseJsonResponse<any>(out.text);
          const agentMessages = Array.isArray(parsed?.agentMessages)
            ? parsed.agentMessages
                .filter((m: any) => m && typeof m === 'object')
                .map((m: any) => ({
                  agentId: String(m.agentId || 'AGENT').trim(),
                  text: cleanModelText(String(m.text || '')),
                }))
                .filter((m: any) => m.text.length > 0)
            : [];
          const coreSynthesis = cleanModelText(String(parsed?.coreSynthesis || ''));
          if (!coreSynthesis && agentMessages.length === 0) {
            const err: any = new Error('Upstream model returned an empty Nexus orchestration payload.');
            err.status = 502;
            err.code = 'UPSTREAM_EMPTY_RESPONSE';
            throw err;
          }
          return {
            result: {
              agentMessages,
              coreSynthesis:
                coreSynthesis ||
                (language === 'EN'
                  ? 'Specialist viewpoints synthesized above without an explicit core summary.'
                  : 'Výstupy specializovaných agentů byly vygenerovány níže bez souhrnného odstavce.'),
            },
            viaEndpoint: out.viaEndpoint,
          };
        },
      });

      return res.json({
        ...execRes.result,
        modelUsed: execRes.modelUsed,
        keySlotUsed: execRes.keySlotUsed,
        latencyMs: execRes.latencyMs,
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'nexus');
    }
  });

  app.post('/api/inference/ocr', async (req, res) => {
    const { imageBase64, mimeType = 'image/jpeg', prompt, language = 'CS', model, allowFallback } = req.body || {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'INVALID_INPUT', message: 'imageBase64 is required.' });
    }

    const normalizedMime = normalizeOcrMimeType(mimeType);
    if (!normalizedMime) {
      return res.status(400).json({
        error: 'INVALID_MIME_TYPE',
        message: `Unsupported image MIME type "${String(mimeType || '')}". Allowed: jpeg, png, webp, gif, heic, heif.`,
      });
    }

    const strippedBase64 = imageBase64.replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
    if (!strippedBase64 || !/^[A-Za-z0-9+/=]+$/.test(strippedBase64)) {
      return res.status(400).json({ error: 'INVALID_BASE64', message: 'Image payload is not valid base64.' });
    }
    if (strippedBase64.length > 14_000_000) {
      return res.status(413).json({ error: 'IMAGE_TOO_LARGE', message: 'Image exceeds maximum 10 MB OCR size limit.' });
    }

    const langInstruction = language === 'EN' ? 'Respond in English.' : 'Respond in Czech.';
    const textPrompt =
      (typeof prompt === 'string' && prompt.trim() ? prompt.trim().slice(0, 4000) : '') ||
      `Extract all readable text and structured semantic insights from this image for O.M.N.I.S. cognitive ingestion. ${langInstruction}`;

    try {
      const execRes = await executeWithCascade({
        requestedModel: model,
        allowFallback: parseAllowFallback(allowFallback, proxyState.autoFallback),
        endpointLabel: '/api/inference/ocr',
        run: async (ai, modelId) => {
          try {
            const interaction = await withTimeout(
              ai.interactions.create({
                model: modelId,
                input: [
                  { type: 'image', data: strippedBase64, mime_type: normalizedMime },
                  { type: 'text', text: textPrompt },
                ],
                store: false,
              }),
              PROBE_TIMEOUT_MS * 3,
              `ocr-interactions:${modelId}`
            );
            return {
              result: assertNonEmptyText(extractInteractionText(interaction), 'ocr'),
              viaEndpoint: 'interactions' as const,
            };
          } catch (err: any) {
            const status = extractHttpStatus(err);
            const msg = String(err?.message || '');
            if ((status !== 400 && status !== 404 && status !== 504 && err?.code !== 'UPSTREAM_EMPTY_RESPONSE') || /api key|permission|quota/i.test(msg)) {
              throw err;
            }
            const genRes = await withTimeout(
              ai.models.generateContent({
                model: modelId,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      { text: textPrompt },
                      { inlineData: { data: strippedBase64, mimeType: normalizedMime } },
                    ],
                  },
                ],
              }),
              PROBE_TIMEOUT_MS * 3,
              `ocr-generateContent:${modelId}`
            );
            return {
              result: assertNonEmptyText(extractInteractionText(genRes), 'ocr'),
              viaEndpoint: 'models.generateContent' as const,
            };
          }
        },
      });

      return res.json({
        extractedText: execRes.result,
        modelUsed: execRes.modelUsed,
        keySlotUsed: execRes.keySlotUsed,
        latencyMs: execRes.latencyMs,
      });
    } catch (err: any) {
      return handleProxyError(res, err, 'ocr');
    }
  });

  // Explicit JSON 404 for unknown /api/* endpoints
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: `API endpoint ${req.method} ${req.originalUrl} does not exist.`,
    });
  });

  // JSON parse / payload size error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && (err as any)?.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: 'INVALID_JSON',
        message: 'Malformed JSON request body.',
      });
    }
    if ((err as any)?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({
        error: 'PAYLOAD_TOO_LARGE',
        message: 'Request payload exceeds 12 MB server limit.',
      });
    }
    if (req.path.startsWith('/api')) {
      return res.status(err?.status || 500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: err?.message || 'Unexpected server error.',
      });
    }
    return next(err);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) {
        return next();
      }
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`O.M.N.I.S. APEX Express + Vite server running on http://0.0.0.0:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start O.M.N.I.S. server:', err);
  process.exit(1);
});
