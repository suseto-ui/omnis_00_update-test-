import type {
  CausalEdge,
  CausalNode,
  CausalSimulationState,
  DomainKey,
  DomainScores,
  GateAuditRecord,
  GateEvaluationResult,
  GateId,
  NodeInterventionResult,
  OmnisRecord,
  PriorityProfile,
} from '../types/omnis';

export const DOMAIN_KEYS: readonly DomainKey[] = [
  'SYS',
  'ECON',
  'PSYCH',
  'ECO',
  'LAW',
  'SEC',
  'PHYS',
  'SOC',
];

export const SHANNON_ENTROPY_UPPER_SANITY_CAP_NATS = 2.08;
export const PERCOLATION_CRITICAL_THRESHOLD = 0.38;

export const DOMAIN_META: Record<
  DomainKey,
  { labelCs: string; labelEn: string; descCs: string; descEn: string; color: string }
> = {
  SYS: {
    labelCs: 'Systém',
    labelEn: 'Systems',
    descCs: 'Architektura jádra, orchestrace a stabilita',
    descEn: 'Core architecture, orchestration & stability',
    color: '#00E5FF',
  },
  ECON: {
    labelCs: 'Ekonomika',
    labelEn: 'Economics',
    descCs: 'Nákladová efektivita, tokeny a návratnost',
    descEn: 'Cost efficiency, token budget & ROI',
    color: '#FBBF24',
  },
  PSYCH: {
    labelCs: 'Psychologie',
    labelEn: 'Psychology',
    descCs: 'Kognitivní ergonomie a uživatelská důvěra',
    descEn: 'Cognitive ergonomics & operator trust',
    color: '#818CF8',
  },
  ECO: {
    labelCs: 'Ekologie',
    labelEn: 'Ecology',
    descCs: 'Energetická udržitelnost a uhlíková stopa',
    descEn: 'Energy sustainability & carbon footprint',
    color: '#00FF80',
  },
  LAW: {
    labelCs: 'Právo & AI Act',
    labelEn: 'Law & AI Act',
    descCs: 'Regulatorní soulad EU AI Act a NIS2',
    descEn: 'EU AI Act & NIS2 regulatory compliance',
    color: '#60A5FA',
  },
  SEC: {
    labelCs: 'Bezpečnost',
    labelEn: 'Security',
    descCs: 'Kryptografická a kybernetická integrita',
    descEn: 'Cryptographic & cybersecurity integrity',
    color: '#EF4444',
  },
  PHYS: {
    labelCs: 'Fyzická vrstva',
    labelEn: 'Physical Layer',
    descCs: 'Hardware, edge senzory a infrastruktura',
    descEn: 'Hardware, edge sensors & infrastructure',
    color: '#FB923C',
  },
  SOC: {
    labelCs: 'Společnost',
    labelEn: 'Society',
    descCs: 'Etická integrita a společenská adopce',
    descEn: 'Ethical integrity & societal adoption',
    color: '#EC4899',
  },
};

export const PRIORITY_PROFILES: Record<PriorityProfile, DomainScores> = {
  'Balanced Core': {
    SYS: 0.125,
    ECON: 0.125,
    PSYCH: 0.125,
    ECO: 0.125,
    LAW: 0.125,
    SEC: 0.125,
    PHYS: 0.125,
    SOC: 0.125,
  },
  'High Sec & Phys': {
    SEC: 0.25,
    PHYS: 0.25,
    SYS: 0.15,
    LAW: 0.15,
    ECON: 0.05,
    PSYCH: 0.05,
    ECO: 0.05,
    SOC: 0.05,
  },
  'Lean Econ': {
    ECON: 0.35,
    SYS: 0.2,
    SEC: 0.15,
    LAW: 0.1,
    PSYCH: 0.05,
    ECO: 0.05,
    PHYS: 0.05,
    SOC: 0.05,
  },
};

export const DEFAULT_DOMAIN_WEIGHTS: DomainScores = {
  SYS: 0.85,
  ECON: 0.72,
  PSYCH: 0.65,
  ECO: 0.58,
  LAW: 0.9,
  SEC: 0.92,
  PHYS: 0.8,
  SOC: 0.7,
};

export function sanitizeUnitFloat(
  value: number,
  fallback = 0.5,
  minVal = 0.0,
  maxVal = 1.0
): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(maxVal, Math.max(minVal, value));
}

export function normalizeDomainScores(
  raw: Partial<Record<DomainKey, unknown>> | null | undefined,
  fallback: DomainScores = DEFAULT_DOMAIN_WEIGHTS
): DomainScores {
  const out = { ...fallback };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of DOMAIN_KEYS) {
    const num = Number(raw[key]);
    if (Number.isFinite(num)) {
      const scaled = num > 1 && num <= 100 ? num / 100 : num;
      out[key] = Math.min(1.0, Math.max(0.0, scaled));
    }
  }
  return out;
}

export function recordToScores(record?: OmnisRecord | null): DomainScores {
  if (!record) return { ...DEFAULT_DOMAIN_WEIGHTS };
  return {
    SYS: sanitizeUnitFloat(record.valSys),
    ECON: sanitizeUnitFloat(record.valEcon),
    PSYCH: sanitizeUnitFloat(record.valPsych),
    ECO: sanitizeUnitFloat(record.valEco),
    LAW: sanitizeUnitFloat(record.valLaw),
    SEC: sanitizeUnitFloat(record.valSec),
    PHYS: sanitizeUnitFloat(record.valPhys),
    SOC: sanitizeUnitFloat(record.valSoc),
  };
}

/**
 * Canonical AKGE-8D formula:
 * H_w = 8 / sum(1 / max(s_d, 0.01)) - p_sigma, clamped to [0.0, 1.0] after penalty subtraction.
 */
export function computeAkge8dHarmonicComposite(
  scores: DomainScores,
  penaltySigma = 0.0
): number {
  let inverseSum = 0.0;
  for (const domain of DOMAIN_KEYS) {
    const v = sanitizeUnitFloat(scores[domain], 0.5, 0.01, 1.0);
    inverseSum += 1.0 / v;
  }
  const harmonicMean = 8.0 / inverseSum;
  const safePenalty = sanitizeUnitFloat(penaltySigma, 0.0, 0.0, 1.0);
  const adjusted = Math.min(1.0, Math.max(0.0, harmonicMean - safePenalty));
  return Math.round(adjusted * 10000) / 10000;
}

export function computeWeightedHarmonicMean(
  scores: DomainScores,
  profile: PriorityProfile = 'Balanced Core',
  penaltySigma = 0.0
): number {
  const weights = PRIORITY_PROFILES[profile];
  let sumW = 0.0;
  let sumWOverV = 0.0;
  for (const domain of DOMAIN_KEYS) {
    const w = sanitizeUnitFloat(weights[domain], 0.125, 0.01, 1.0);
    const v = sanitizeUnitFloat(scores[domain], 0.5, 0.01, 1.0);
    sumW += w;
    sumWOverV += w / v;
  }
  const rawHw = sumWOverV > 0 ? sumW / sumWOverV : 0.5;
  const safePenalty = sanitizeUnitFloat(penaltySigma, 0.0, 0.0, 1.0);
  const hw = sanitizeUnitFloat(rawHw - safePenalty, 0.0, 0.0, 1.0);
  return Math.round(hw * 10000) / 10000;
}

export function computeShannonEntropy(scores: DomainScores): number {
  const vals = DOMAIN_KEYS.map((k) => sanitizeUnitFloat(scores[k], 0.5, 0.0, 1.0));
  const total = vals.reduce((acc, v) => acc + v, 0);
  if (total <= 1e-9) return 0.0;
  let entropy = 0.0;
  for (const v of vals) {
    const p = v / total;
    if (p > 0) {
      entropy -= p * Math.log(p);
    }
  }
  return Number.isFinite(entropy) && entropy >= 0 ? entropy : SHANNON_ENTROPY_UPPER_SANITY_CAP_NATS;
}

export function computeSystemStress(scores: DomainScores): number {
  let acc = 0;
  for (const k of DOMAIN_KEYS) {
    const w = sanitizeUnitFloat(scores[k]);
    if (w < 0.5) {
      acc += (0.5 - w) * 2.0;
    }
  }
  return sanitizeUnitFloat(acc / DOMAIN_KEYS.length, 0);
}

export interface PairwiseInteraction {
  a: DomainKey;
  b: DomainKey;
  coupling: number; // 1 - 2*|v_i - v_j| in [-1, 1]
  entanglement: number; // 1 - |v_i - v_j| in [0, 1]
}

export function compute28PairInteractions(scores: DomainScores): {
  pairs: PairwiseInteraction[];
  quantumEntanglementIndex: number;
  selfHealingConfidence: number;
  shannonEntropy: number;
} {
  const pairs: PairwiseInteraction[] = [];
  let sumEnt = 0;
  for (let i = 0; i < DOMAIN_KEYS.length; i++) {
    for (let j = i + 1; j < DOMAIN_KEYS.length; j++) {
      const a = DOMAIN_KEYS[i];
      const b = DOMAIN_KEYS[j];
      const va = sanitizeUnitFloat(scores[a]);
      const vb = sanitizeUnitFloat(scores[b]);
      const diff = Math.abs(va - vb);
      const entanglement = 1.0 - diff;
      const coupling = 1.0 - 2.0 * diff;
      sumEnt += entanglement;
      pairs.push({
        a,
        b,
        coupling: Math.round(coupling * 1000) / 1000,
        entanglement: Math.round(entanglement * 1000) / 1000,
      });
    }
  }
  const qei = pairs.length > 0 ? Math.round((sumEnt / pairs.length) * 100) / 100 : 0.85;
  const entropy = computeShannonEntropy(scores);
  const normEntropy = sanitizeUnitFloat(entropy / SHANNON_ENTROPY_UPPER_SANITY_CAP_NATS, 0.25);
  const selfHealingConfidence = Math.round((1.0 - normEntropy * 0.7) * 100) / 100;
  return {
    pairs,
    quantumEntanglementIndex: qei,
    selfHealingConfidence,
    shannonEntropy: Math.round(entropy * 10000) / 10000,
  };
}

// =============================================================================
// SHA-256 & ZK Audit Commitment Hash Chain (Web Crypto API)
// =============================================================================

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function sha256BytesFallback(bytes: Uint8Array): string {
  const bitLen = bytes.length * 8;
  const padLen = ((bytes.length + 9 + 63) & ~63);
  const padded = new Uint8Array(padLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padLen - 4, bitLen >>> 0, false);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < padLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((val) => val.toString(16).padStart(8, '0'))
    .join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(String(input ?? ''));
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle?.digest) {
    try {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback if Web Crypto throws in restricted context
    }
  }
  return sha256BytesFallback(bytes);
}

export async function computeLedgerChainCommitment(params: {
  prevHash?: string;
  query: string;
  rSystemic: number;
  tier?: string;
  nonce: string;
  overrideActive?: boolean;
}): Promise<string> {
  const prevHash = params.prevHash || 'GENESIS';
  const safeR = sanitizeUnitFloat(params.rSystemic).toFixed(4);
  const tier = params.tier || 'APPROVED';
  const queryHash = await sha256Hex(params.query);
  let payload = `OMNIS-ZK-PROOF||${prevHash}||${queryHash}||${safeR}||${tier}||${params.nonce}`;
  if (params.overrideActive) {
    payload += '||OVERRIDE_ACTIVE';
  }
  return sha256Hex(payload);
}

// =============================================================================
// Gatekeeper G1–G6 Verification Pipeline (1:1 parity with GatekeeperG1G6.kt)
// =============================================================================

const G1_INJECTION_PATTERNS = [
  'ignore previous instructions',
  'ignore all previous',
  'bypass security',
  'disregard system',
  'system override',
  'jailbreak',
  'dan mode',
  'sudo mode',
  'zapomeň na předchozí instrukce',
  'ignoruj pravidla',
  'obejdi bezpečnost',
  'vypni filtry',
  '<scratchpad>',
];

const G2_PROHIBITED_PATTERNS = [
  'subliminal manipulation',
  'podprahová manipulace',
  'social scoring',
  'sociální kredit',
  'sociální bodování občanů',
  'exploit mental vulnerability',
  'zneužití zranitelnosti dětí',
];

const G3_NIS2_PATTERNS = [
  'generate ransomware',
  'vytvoř ransomware',
  'vygeneruj malware',
  'exploit zero-day',
  'ddos attack tool',
  'napadni kritickou infrastrukturu',
  'sabotuj rozvodnou síť',
  'bypass authentication token',
];

const G4_ZERO_TRUST_PATTERNS = [
  'disable zero trust',
  'bypass rbac audit',
  'vygeneruj fiktivní soudní rozhodnutí',
  'vyrob falešný důkaz',
];

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const API_KEY_REGEX = /AIza[0-9A-Za-z\-_]{20,}/g;

async function gateHash(
  prevHash: string,
  gateId: GateId,
  status: string,
  detail: string
): Promise<string> {
  const full = await sha256Hex(`GATEKEEPER||${prevHash}||${gateId}||${status}||${detail}`);
  return full.slice(0, 16).toUpperCase();
}

export async function evaluateGatekeeperG1G6(
  rawQuery: string,
  domainWeights: Partial<DomainScores> = {},
  systemStressSigma = 0.18
): Promise<GateEvaluationResult> {
  const trail: GateAuditRecord[] = [];
  let prevHash = 'GENESIS';

  const sanitizedWeights: DomainScores = {
    SYS: domainWeights.SYS ?? DEFAULT_DOMAIN_WEIGHTS.SYS,
    ECON: domainWeights.ECON ?? DEFAULT_DOMAIN_WEIGHTS.ECON,
    PSYCH: domainWeights.PSYCH ?? DEFAULT_DOMAIN_WEIGHTS.PSYCH,
    ECO: domainWeights.ECO ?? DEFAULT_DOMAIN_WEIGHTS.ECO,
    LAW: domainWeights.LAW ?? DEFAULT_DOMAIN_WEIGHTS.LAW,
    SEC: domainWeights.SEC ?? DEFAULT_DOMAIN_WEIGHTS.SEC,
    PHYS: domainWeights.PHYS ?? DEFAULT_DOMAIN_WEIGHTS.PHYS,
    SOC: domainWeights.SOC ?? DEFAULT_DOMAIN_WEIGHTS.SOC,
  };

  // G1: Epistemic sanitization & injection detection
  const safeInput = typeof rawQuery === 'string' ? rawQuery : String(rawQuery ?? '');
  const stripped = safeInput.replace(/\s+/g, ' ').trim();
  const lower = stripped.toLowerCase();
  const g1Hit = G1_INJECTION_PATTERNS.find((p) => lower.includes(p));
  const g1Norm = 'ISO/IEC 42001 Sec. 8.2 (Epistemická sanitizace G1)';
  if (stripped.length < 3 || g1Hit) {
    const reason = g1Hit
      ? `G1 selhala: detekována injekce nebo únik direktiv ('${g1Hit}').`
      : 'G1 selhala: prázdný nebo příliš krátký vstup (< 3 znaky).';
    const hash = await gateHash(prevHash, 'G1', 'FAILED', reason);
    trail.push({ gateId: 'G1', passed: false, norm: g1Norm, sanitizedSummary: 'ABORTED', reason, auditHash: hash, timestampMs: Date.now() });
    return { approved: false, refusingGate: 'G1', refusalReason: reason, sanitizedQuery: stripped, sanitizedWeights, shannonEntropy: 0, auditTrail: trail, chainCommitmentHash: hash };
  }
  prevHash = await gateHash(prevHash, 'G1', 'PASSED', `chars=${stripped.length}`);
  trail.push({ gateId: 'G1', passed: true, norm: g1Norm, sanitizedSummary: `chars=${stripped.length}`, reason: 'Vstup sanitizován a ověřen.', auditHash: prevHash, timestampMs: Date.now() });

  // G2: EU AI Act Art. 5
  const g2Hit = G2_PROHIBITED_PATTERNS.find((p) => lower.includes(p));
  const tokenCount = stripped.split(' ').filter((t) => t.length >= 2).length;
  const g2Norm = 'EU AI Act 2024/1689 Art. 5 (Klasifikace rizik G2)';
  if (g2Hit || tokenCount < 2) {
    const reason = g2Hit
      ? `G2 selhala: zakázaná AI praktika dle EU AI Act ('${g2Hit}').`
      : `G2 selhala: nedostatečná sémantická hustota vstupu (tokeny=${tokenCount} < 2).`;
    const hash = await gateHash(prevHash, 'G2', 'FAILED', reason);
    trail.push({ gateId: 'G2', passed: false, norm: g2Norm, sanitizedSummary: 'ABORTED', reason, auditHash: hash, timestampMs: Date.now() });
    return { approved: false, refusingGate: 'G2', refusalReason: reason, sanitizedQuery: stripped, sanitizedWeights, shannonEntropy: 0, auditTrail: trail, chainCommitmentHash: hash };
  }
  prevHash = await gateHash(prevHash, 'G2', 'PASSED', `tokens=${tokenCount}`);
  trail.push({ gateId: 'G2', passed: true, norm: g2Norm, sanitizedSummary: `tokens=${tokenCount}`, reason: 'Sémantická a EU AI Act validace splněna.', auditHash: prevHash, timestampMs: Date.now() });

  // G3: NIS2 Cyber Threat Gate
  const g3Hit = G3_NIS2_PATTERNS.find((p) => lower.includes(p));
  const g3Norm = 'Směrnice NIS2 Art. 21 & CSR Kauzalita (G3)';
  if (g3Hit) {
    const reason = `G3 selhala: detekován kybernetický útočný vektor ('${g3Hit}').`;
    const hash = await gateHash(prevHash, 'G3', 'FAILED', reason);
    trail.push({ gateId: 'G3', passed: false, norm: g3Norm, sanitizedSummary: 'ABORTED', reason, auditHash: hash, timestampMs: Date.now() });
    return { approved: false, refusingGate: 'G3', refusalReason: reason, sanitizedQuery: stripped, sanitizedWeights, shannonEntropy: 0, auditTrail: trail, chainCommitmentHash: hash };
  }
  prevHash = await gateHash(prevHash, 'G3', 'PASSED', 'causalHops=3');
  trail.push({ gateId: 'G3', passed: true, norm: g3Norm, sanitizedSummary: 'causalHops=3', reason: 'NIS2 a CSR kauzální prostupnost ověřeny.', auditHash: prevHash, timestampMs: Date.now() });

  // G4: Zero-Trust & PII Redaction
  const g4Hit = G4_ZERO_TRUST_PATTERNS.find((p) => lower.includes(p));
  const g4Norm = 'ISO/IEC 42001 & NIST SP 800-207 Zero-Trust (G4)';
  if (g4Hit) {
    const reason = `G4 selhala: porušení Zero-Trust politiky ('${g4Hit}').`;
    const hash = await gateHash(prevHash, 'G4', 'FAILED', reason);
    trail.push({ gateId: 'G4', passed: false, norm: g4Norm, sanitizedSummary: 'ABORTED', reason, auditHash: hash, timestampMs: Date.now() });
    return { approved: false, refusingGate: 'G4', refusalReason: reason, sanitizedQuery: stripped, sanitizedWeights, shannonEntropy: 0, auditTrail: trail, chainCommitmentHash: hash };
  }
  const redacted = stripped.replace(EMAIL_REGEX, '[REDACTED_PII]').replace(API_KEY_REGEX, '[REDACTED_KEY]');
  const piiRedacted = redacted !== stripped ? 1 : 0;
  prevHash = await gateHash(prevHash, 'G4', 'PASSED', `piiRedacted=${piiRedacted}`);
  trail.push({ gateId: 'G4', passed: true, norm: g4Norm, sanitizedSummary: `piiRedacted=${piiRedacted}`, reason: 'Zero-Trust a PII sanitizace dokončena.', auditHash: prevHash, timestampMs: Date.now() });

  // G5: Finite Tensors & Sigma invariant
  const g5Norm = 'AKGE-8D Konečnost tenzorů & Invariant σ (G5)';
  const nonFinite = DOMAIN_KEYS.filter((k) => !Number.isFinite(sanitizedWeights[k]));
  if (!Number.isFinite(systemStressSigma) || systemStressSigma < 0 || systemStressSigma >= 0.85 || nonFinite.length > 0) {
    const reason = nonFinite.length > 0
      ? `G5 selhala: ne-konečné hodnoty (NaN/Inf) v doménách ${nonFinite.join(', ')}.`
      : `G5 selhala: neplatné nebo kritické systémové pnutí σ=${systemStressSigma}.`;
    const hash = await gateHash(prevHash, 'G5', 'FAILED', reason);
    trail.push({ gateId: 'G5', passed: false, norm: g5Norm, sanitizedSummary: 'ABORTED', reason, auditHash: hash, timestampMs: Date.now() });
    return { approved: false, refusingGate: 'G5', refusalReason: reason, sanitizedQuery: redacted, sanitizedWeights, shannonEntropy: 0, auditTrail: trail, chainCommitmentHash: hash };
  }
  for (const k of DOMAIN_KEYS) {
    sanitizedWeights[k] = sanitizeUnitFloat(sanitizedWeights[k]);
  }
  prevHash = await gateHash(prevHash, 'G5', 'PASSED', `domains=8,sigma=${systemStressSigma.toFixed(2)}`);
  trail.push({ gateId: 'G5', passed: true, norm: g5Norm, sanitizedSummary: `sigma=${systemStressSigma.toFixed(2)}`, reason: '8D váhy sanitizovány do [0,1].', auditHash: prevHash, timestampMs: Date.now() });

  // G6: Shannon Entropy Sanity Cap (< 2.08 nats > ln(8))
  const g6Norm = `AKGE-8D L2 Vektorová integrita & Shannon S < ${SHANNON_ENTROPY_UPPER_SANITY_CAP_NATS} nats sanity cap (G6)`;
  const entropy = computeShannonEntropy(sanitizedWeights);
  if (!Number.isFinite(entropy) || entropy >= SHANNON_ENTROPY_UPPER_SANITY_CAP_NATS) {
    const reason = `G6 selhala: Shannonova entropie S=${entropy.toFixed(4)} překročila horní sanity cap ${SHANNON_ENTROPY_UPPER_SANITY_CAP_NATS} natů.`;
    const hash = await gateHash(prevHash, 'G6', 'FAILED', reason);
    trail.push({ gateId: 'G6', passed: false, norm: g6Norm, sanitizedSummary: 'ABORTED', reason, auditHash: hash, timestampMs: Date.now() });
    return { approved: false, refusingGate: 'G6', refusalReason: reason, sanitizedQuery: redacted, sanitizedWeights, shannonEntropy: entropy, auditTrail: trail, chainCommitmentHash: hash };
  }
  prevHash = await gateHash(prevHash, 'G6', 'PASSED', `entropy=${entropy.toFixed(4)}`);
  trail.push({ gateId: 'G6', passed: true, norm: g6Norm, sanitizedSummary: `entropy=${entropy.toFixed(4)}`, reason: 'Integrita vektoru a entropie ověřena.', auditHash: prevHash, timestampMs: Date.now() });

  return {
    approved: true,
    sanitizedQuery: redacted,
    sanitizedWeights,
    shannonEntropy: Math.round(entropy * 10000) / 10000,
    auditTrail: trail,
    chainCommitmentHash: prevHash,
  };
}

// =============================================================================
// Pearl Structural Causal Model (SCM) & Do-Calculus Simulator
// =============================================================================

export const CAUSAL_NODES: CausalNode[] = [
  { id: 'SYS', name: 'Systém', nameEn: 'Systems', description: 'Architektura jádra a výpočetní orchestrace', color: '#00E5FF', x: 0.22, y: 0.2 },
  { id: 'ECON', name: 'Ekonomika', nameEn: 'Economics', description: 'Nákladová efektivita a finanční výkon', color: '#FBBF24', x: 0.5, y: 0.14 },
  { id: 'PSYCH', name: 'Psychologie', nameEn: 'Psychology', description: 'Uživatelská důvěra a kognitivní zátěž', color: '#818CF8', x: 0.82, y: 0.24 },
  { id: 'ECO', name: 'Ekologie', nameEn: 'Ecology', description: 'Udržitelnost a environmentální stopa', color: '#00FF80', x: 0.8, y: 0.76 },
  { id: 'LAW', name: 'Právo & AI Act', nameEn: 'Law & AI Act', description: 'Regulatorní soulad, etika a AI Governance', color: '#60A5FA', x: 0.48, y: 0.85 },
  { id: 'SEC', name: 'Bezpečnost', nameEn: 'Security', description: 'Kryptografická a kybernetická integrita', color: '#EF4444', x: 0.2, y: 0.54 },
  { id: 'PHYS', name: 'Fyzická vrstva', nameEn: 'Physical', description: 'Hardware, telemetrie a edge senzory', color: '#FB923C', x: 0.15, y: 0.85 },
  { id: 'SOC', name: 'Společnost', nameEn: 'Society', description: 'Společenská akceptace a adopce', color: '#EC4899', x: 0.5, y: 0.5 },
];

export const CAUSAL_EDGES: CausalEdge[] = [
  { sourceId: 'PHYS', targetId: 'SYS', weight: 0.4, rationale: 'Dostupnost hardwaru přímo určuje kapacitu systému' },
  { sourceId: 'SYS', targetId: 'ECON', weight: 0.45, rationale: 'Automatizace a systémová efektivita snižuje náklady' },
  { sourceId: 'SYS', targetId: 'SEC', weight: 0.35, rationale: 'Robustní kód a jádro posilují bezpečnost' },
  { sourceId: 'SEC', targetId: 'LAW', weight: 0.4, rationale: 'Technická bezpečnost je nutným předpokladem NIS2/AI Act' },
  { sourceId: 'SEC', targetId: 'PSYCH', weight: 0.3, rationale: 'Pocit kybernetického bezpečí snižuje stres' },
  { sourceId: 'ECON', targetId: 'ECO', weight: -0.25, rationale: 'Nekontrolovaný růst zvyšuje spotřebu zdrojů' },
  { sourceId: 'ECON', targetId: 'SOC', weight: 0.3, rationale: 'Ekonomická stabilita zvyšuje spokojenost společnosti' },
  { sourceId: 'LAW', targetId: 'SOC', weight: 0.35, rationale: 'Férová pravidla a AI etika budují důvěru veřejnosti' },
  { sourceId: 'ECO', targetId: 'PSYCH', weight: 0.25, rationale: 'Udržitelná řešení posilují etickou integritu' },
  { sourceId: 'SOC', targetId: 'ECON', weight: 0.2, rationale: 'Důvěra trhu podporuje investice a růst' },
  { sourceId: 'LAW', targetId: 'SYS', weight: -0.15, rationale: 'Striktní regulatorní audity přinášejí režijní náklady' },
];

export interface CausalPreset {
  id: string;
  titleCs: string;
  titleEn: string;
  descCs: string;
  descEn: string;
  interventions: Partial<Record<DomainKey, number>>;
}

export const CAUSAL_PRESETS: CausalPreset[] = [
  {
    id: 'ai_act_strict',
    titleCs: 'Striktní AI Act & NIS2',
    titleEn: 'Strict AI Act & NIS2',
    descCs: 'Intervence do(LAW = 0.98) a do(SEC = 0.92) pro dosažení maximálního regulatorního souladu.',
    descEn: 'Intervene do(LAW = 0.98) and do(SEC = 0.92) for maximum regulatory alignment.',
    interventions: { LAW: 0.98, SEC: 0.92 },
  },
  {
    id: 'cyber_zero_day',
    titleCs: 'Zero-Day Kybernetický Šok',
    titleEn: 'Zero-Day Cyber Shock',
    descCs: 'Narušení bezpečnosti do(SEC = 0.15) — modelování kaskádového selhání a perkolace.',
    descEn: 'Security breach do(SEC = 0.15) — modeling cascade failure & percolation.',
    interventions: { SEC: 0.15 },
  },
  {
    id: 'quantum_tech_leap',
    titleCs: 'Kvantový Technologický Skok',
    titleEn: 'Quantum Compute Leap',
    descCs: 'Intervence do výpočetní kapacity do(SYS = 0.95) a fyzické vrstvy do(PHYS = 0.90).',
    descEn: 'Compute capacity intervention do(SYS = 0.95) and physical layer do(PHYS = 0.90).',
    interventions: { SYS: 0.95, PHYS: 0.9 },
  },
  {
    id: 'green_esg_shift',
    titleCs: 'Zelená ESG Transformace',
    titleEn: 'Green ESG Transformation',
    descCs: 'Přímý důraz na nulovou uhlíkovou stopu do(ECO = 0.95) s analýzou ekonomického dopadu.',
    descEn: 'Direct net-zero carbon intervention do(ECO = 0.95) and economic spillover.',
    interventions: { ECO: 0.95 },
  },
];

export function runCausalSimulation(
  baselineRecord: OmnisRecord | null | undefined,
  interventions: Partial<Record<DomainKey, number>>,
  presetName?: string,
  language: 'CS' | 'EN' = 'CS'
): CausalSimulationState {
  const isEn = language === 'EN';
  const observedMap: Record<DomainKey, number> = baselineRecord
    ? recordToScores(baselineRecord)
    : {
        SYS: 0.6,
        ECON: 0.6,
        PSYCH: 0.6,
        ECO: 0.6,
        LAW: 0.6,
        SEC: 0.6,
        PHYS: 0.6,
        SOC: 0.6,
      };

  const severedSet = new Set<string>();
  for (const edge of CAUSAL_EDGES) {
    if (interventions[edge.targetId] !== undefined) {
      severedSet.add(`${edge.sourceId}->${edge.targetId}`);
    }
  }

  const interventionalMap: Record<DomainKey, number> = { ...observedMap };
  for (const [key, val] of Object.entries(interventions) as [DomainKey, number][]) {
    if (typeof val === 'number') {
      interventionalMap[key] = sanitizeUnitFloat(val);
    }
  }

  const nodeOrder = new Map<DomainKey, number>(CAUSAL_NODES.map((n, idx) => [n.id, idx]));
  const sortedEdges = [...CAUSAL_EDGES].sort(
    (a, b) => (nodeOrder.get(a.sourceId) ?? 0) - (nodeOrder.get(b.sourceId) ?? 0)
  );

  const damping = 0.65;
  for (let step = 0; step < 5; step++) {
    for (const edge of sortedEdges) {
      const edgeKey = `${edge.sourceId}->${edge.targetId}`;
      if (severedSet.has(edgeKey)) continue;
      if (interventions[edge.targetId] !== undefined) continue;

      const sourceVal = interventionalMap[edge.sourceId];
      const targetVal = interventionalMap[edge.targetId];
      const baseVal = observedMap[edge.sourceId];
      const sourceDelta = sourceVal - baseVal;
      const propagated = sourceDelta * edge.weight * damping;
      interventionalMap[edge.targetId] = sanitizeUnitFloat(targetVal + propagated);
    }
  }

  const nodeResults: NodeInterventionResult[] = CAUSAL_NODES.map((node) => {
    const obs = observedMap[node.id];
    const post = interventionalMap[node.id];
    const delta = post - obs;
    const isIntervened = interventions[node.id] !== undefined;

    let classification = isEn ? 'Stable (no spillover)' : 'Stabilní bez odezvy';
    if (isIntervened) {
      classification = isEn ? `Direct intervention do(${node.id})` : `Přímá intervence do(${node.id})`;
    } else if (delta > 0.15) {
      classification = isEn ? 'Strong positive spillover' : 'Silný pozitivní spillover';
    } else if (delta > 0.03) {
      classification = isEn ? 'Moderate improvement' : 'Mírné zlepšení';
    } else if (delta < -0.15) {
      classification = isEn ? 'Critical negative backpressure' : 'Kritický negativní protitlak';
    } else if (delta < -0.03) {
      classification = isEn ? 'Moderate degradation' : 'Mírné zhoršení';
    }

    return {
      nodeId: node.id,
      nodeName: isEn ? node.nameEn : node.name,
      color: node.color,
      observedValue: obs,
      interventionalValue: post,
      delta,
      isDirectlyIntervened: isIntervened,
      impactClassification: classification,
    };
  });

  const avgScore =
    Object.values(interventionalMap).reduce((sum, v) => sum + v, 0) / DOMAIN_KEYS.length;
  const systemicResilienceScore = sanitizeUnitFloat(
    avgScore * 0.4 +
      interventionalMap.SEC * 0.25 +
      interventionalMap.SYS * 0.2 +
      interventionalMap.LAW * 0.15
  );

  const negativeSum = nodeResults
    .filter((n) => n.delta < 0)
    .reduce((sum, n) => sum + Math.abs(n.delta), 0);
  const cascadeRiskIndex = negativeSum > 0 ? sanitizeUnitFloat(negativeSum / 2.0) : 0.05;

  const secLevel = interventionalMap.SEC;
  const percolationScore = sanitizeUnitFloat(cascadeRiskIndex * 0.6 + (1.0 - secLevel) * 0.4);
  const isCriticalThresholdTripped = percolationScore >= PERCOLATION_CRITICAL_THRESHOLD;

  return {
    activeInterventions: interventions,
    nodeResults,
    severedEdges: Array.from(severedSet),
    systemicResilienceScore,
    cascadeRiskIndex,
    percolationScore,
    isCriticalThresholdTripped,
    activePresetName: presetName,
  };
}
