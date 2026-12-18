import { normalizeDomainScores } from '../engine/akgeKernel';
import type {
  AppLanguage,
  CircuitBreakerState,
  DomainScores,
  HealthSnapshot,
  ModelsRegistrySnapshot,
  TelemetryEvent,
  UserExperienceMode,
} from '../types/omnis';

const GET_TIMEOUT_MS = 8000;
const INFERENCE_TIMEOUT_MS = 35000;

export class ApiClientError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, code: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface SynthesizeResponse {
  answer: string;
  cognitiveProcess: string;
  suggestedDomain: string;
  followUpQuestions: string[];
  suggestedClarifications?: string[];
  scores: DomainScores;
  modelUsed: string;
  keySlotUsed?: string;
  latencyMs: number;
}

export interface DialecticApiResponse {
  architekt_viewpoint: string;
  architekt_divergence: number;
  skeptik_viewpoint: string;
  skeptik_divergence: number;
  regulator_viewpoint: string;
  regulator_divergence: number;
  inzener_viewpoint: string;
  inzener_divergence: number;
  final_validated_decision: string;
  systemic_resilience: number;
  epistemic_uncertainty: number;
  consensus_index: number;
  modelUsed?: string;
  keySlotUsed?: string;
  latencyMs?: number;
}

export interface TelemetryAnalysisResponse {
  rootCause: string;
  severityAssessment: string;
  remediationSteps: string[];
  preventionPolicy: string;
  modelUsed?: string;
}

export interface NexusApiResponse {
  agentMessages: { agentId: string; text: string }[];
  coreSynthesis: string;
  modelUsed?: string;
}

export interface CascadePingResponse {
  status: string;
  provider: string;
  model_used: string;
  key_slot_used: string;
  key_masked: string;
  latency_ms: number;
  content: string;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new ApiClientError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s.`,
        504,
        'REQUEST_TIMEOUT'
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function requestJson<T>(
  url: string,
  options: RequestInit,
  breakerState: CircuitBreakerState,
  timeoutMs = INFERENCE_TIMEOUT_MS
): Promise<T> {
  if (breakerState === 'OPEN') {
    throw new ApiClientError(
      'Circuit breaker is OPEN. Inference calls are paused by operator or auto-protection.',
      503,
      'CIRCUIT_OPEN'
    );
  }

  const res = await fetchWithTimeout(
    url,
    {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    },
    timeoutMs
  );

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiClientError(
      body?.message || `HTTP ${res.status}`,
      res.status,
      body?.error || 'HTTP_ERROR',
      typeof body?.retryAfterSeconds === 'number' ? body.retryAfterSeconds : undefined
    );
  }
  return body as T;
}

export async function fetchHealth(): Promise<HealthSnapshot> {
  const started = performance.now();
  const res = await fetchWithTimeout('/api/health', { method: 'GET' }, GET_TIMEOUT_MS);
  if (!res.ok) {
    throw new ApiClientError(`Health check failed (HTTP ${res.status})`, res.status, 'HEALTH_CHECK_FAILED');
  }
  const data = await res.json();
  const latencyMs = Math.round(performance.now() - started);
  return {
    status: data.status || 'ONLINE',
    version: data.version || '4.5.0-GA',
    engine: data.engine || 'O.M.N.I.S. APEX Express Gateway',
    geminiConfigured: Boolean(data.geminiConfigured),
    activeModel: data.activeModel || 'gemini-4-hydrogen',
    autoFallback: typeof data.autoFallback === 'boolean' ? data.autoFallback : true,
    keyPoolSize: Number(data.keyPoolSize || 0),
    availableModelsCount: Number(data.availableModelsCount || 0),
    circuitState: data.circuitState || 'CLOSED',
    cooldownRemainingSeconds: Number(data.cooldownRemainingSeconds || 0),
    degradedMode: Boolean(data.degradedMode),
    uptimeMs: Number(data.uptimeMs || 0),
    latencyMs,
    timestamp: Date.now(),
  };
}

export async function fetchModelsStatus(): Promise<ModelsRegistrySnapshot> {
  return requestJson<ModelsRegistrySnapshot>('/api/models', { method: 'GET' }, 'CLOSED', GET_TIMEOUT_MS);
}

export async function probeServerModels(model?: string): Promise<ModelsRegistrySnapshot> {
  return requestJson<ModelsRegistrySnapshot>(
    '/api/models/probe',
    {
      method: 'POST',
      body: JSON.stringify(model ? { model } : {}),
    },
    'CLOSED',
    INFERENCE_TIMEOUT_MS
  );
}

export async function selectServerModel(opts: {
  model?: string;
  autoFallback?: boolean;
  resetBreaker?: boolean;
}): Promise<ModelsRegistrySnapshot> {
  return requestJson<ModelsRegistrySnapshot>(
    '/api/models/select',
    {
      method: 'POST',
      body: JSON.stringify(opts),
    },
    'CLOSED',
    GET_TIMEOUT_MS
  );
}

export async function resetServerBreaker(): Promise<ModelsRegistrySnapshot> {
  return requestJson<ModelsRegistrySnapshot>(
    '/api/models/reset-breaker',
    { method: 'POST', body: JSON.stringify({}) },
    'CLOSED',
    GET_TIMEOUT_MS
  );
}

export async function pingCascadeEndpoint(model?: string): Promise<CascadePingResponse> {
  return requestJson<CascadePingResponse>(
    '/api/v1/inference/cascade',
    {
      method: 'POST',
      body: JSON.stringify({
        prompt: 'Verify O.M.N.I.S. Server Vault gateway availability in one short sentence.',
        ...(model ? { model } : {}),
      }),
    },
    'CLOSED',
    INFERENCE_TIMEOUT_MS
  );
}

export async function synthesizeInference(
  payload: {
    query: string;
    domain: string;
    ecoMode: boolean;
    experienceMode: UserExperienceMode;
    language: AppLanguage;
    systemPromptOverride?: string;
    model?: string;
  },
  breakerState: CircuitBreakerState
): Promise<SynthesizeResponse> {
  const res = await requestJson<SynthesizeResponse>(
    '/api/inference/synthesize',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    breakerState,
    INFERENCE_TIMEOUT_MS
  );
  return {
    ...res,
    scores: normalizeDomainScores(res.scores),
  };
}

export async function runDialecticInference(
  payload: { thesis: string; language: AppLanguage; model?: string },
  breakerState: CircuitBreakerState
): Promise<DialecticApiResponse> {
  return requestJson<DialecticApiResponse>(
    '/api/inference/dialectic',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    breakerState
  );
}

export async function compareRecordsInference(
  payload: { records: unknown[]; language: AppLanguage; model?: string },
  breakerState: CircuitBreakerState
): Promise<{ synthesis: string; modelUsed?: string }> {
  return requestJson<{ synthesis: string; modelUsed?: string }>(
    '/api/inference/compare',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    breakerState
  );
}

export async function analyzeTelemetryInference(
  payload: { log: TelemetryEvent; language: AppLanguage; model?: string },
  breakerState: CircuitBreakerState
): Promise<TelemetryAnalysisResponse> {
  return requestJson<TelemetryAnalysisResponse>(
    '/api/inference/analyze-telemetry',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    breakerState
  );
}

export async function runNexusInference(
  payload: { query: string; agents: string[]; language: AppLanguage; model?: string },
  breakerState: CircuitBreakerState
): Promise<NexusApiResponse> {
  return requestJson<NexusApiResponse>(
    '/api/inference/nexus',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    breakerState
  );
}

export async function runOcrInference(
  payload: { imageBase64: string; mimeType: string; prompt?: string; language: AppLanguage; model?: string },
  breakerState: CircuitBreakerState
): Promise<{ extractedText: string; modelUsed?: string }> {
  return requestJson<{ extractedText: string; modelUsed?: string }>(
    '/api/inference/ocr',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    breakerState
  );
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

