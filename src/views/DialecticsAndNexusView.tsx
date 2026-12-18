import React, { useState } from 'react';
import {
  Loader2,
  Play,
  Users,
  Scale,
  MessageSquare,
  AlertTriangle,
  Copy,
  Check,
  RotateCcw,
} from 'lucide-react';
import { useOmnis } from '../state/OmnisContext';
import { MarkdownOutput } from '../components/MarkdownOutput';

const DIALECTIC_PRESETS_CS = [
  'Autonomní AI rozhodování v kritické infrastruktuře: Centralizované vs. Distribuované',
  'Regulační striktnost AI Act vs. Technologická inovační rychlost v EU',
  'Energetická optimalizace datových center vs. Globální ekologický limit zdrojů',
  'Post-Kvantová migrace PQC vs. Odolnost stávající banking infrastruktury',
  'Kognitivní autonomie agentů vs. Deterministické brány Refusal Ladder (G1–G6)',
];

const DIALECTIC_PRESETS_EN = [
  'Autonomous AI decisions in critical infrastructure: Centralized vs. Distributed',
  'EU AI Act regulatory strictness vs. AI innovation velocity',
  'Data center energy optimization vs. Planetary ecological resource caps',
  'Post-Quantum Cryptography (PQC) migration vs. Legacy banking resilience',
  'Agent cognitive autonomy vs. Deterministic Refusal Ladder gates (G1–G6)',
];

const NEXUS_AGENTS = [
  { id: 'ARCHITECT', label: 'Arch-Omega (Architektura)', labelEn: 'Arch-Omega (Architecture)', x: 260, y: 70, color: '#00E5FF' },
  { id: 'SECURITY', label: 'Sec-Alpha (NIS2 & Crypto)', labelEn: 'Sec-Alpha (NIS2 & Crypto)', x: 430, y: 150, color: '#EF4444' },
  { id: 'REGULATOR', label: 'Regul-Gamma (EU AI Act)', labelEn: 'Regul-Gamma (EU AI Act)', x: 370, y: 290, color: '#60A5FA' },
  { id: 'ECONOMIST', label: 'Econ-Sigma (Tokeny & ROI)', labelEn: 'Econ-Sigma (Tokens & ROI)', x: 150, y: 290, color: '#FBBF24' },
  { id: 'ECOLOGIST', label: 'Eco-Leaf (Udržitelnost)', labelEn: 'Eco-Leaf (Sustainability)', x: 90, y: 150, color: '#00FF80' },
];

export const DialecticArenaView: React.FC = () => {
  const {
    dialecticHistory,
    isDialecticRunning,
    runDialectic,
    language,
    setActiveTab,
    sendQuery,
    pushToast,
  } = useOmnis();
  const isEn = language === 'EN';
  const presets = isEn ? DIALECTIC_PRESETS_EN : DIALECTIC_PRESETS_CS;
  const [thesis, setThesis] = useState(presets[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const latest = dialecticHistory[0] || null;

  const copyDecision = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      pushToast('success', isEn ? 'Decision copied to clipboard.' : 'Rozhodnutí zkopírováno do schránky.');
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      pushToast('error', isEn ? 'Clipboard unavailable.' : 'Schránka není dostupná.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">
          {isEn ? '4-Agent Epistemic Dialectic Arena' : 'Dialektická multi-agentní aréna'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isEn
            ? 'Adversarial deliberation across Arch-Omega, Skept-Beta, Regul-Gamma, and Engine-Delta via /api/inference/dialectic.'
            : 'Adversariální deliberace agentů Arch-Omega, Skept-Beta, Regul-Gamma a Engine-Delta přes /api/inference/dialectic.'}
        </p>
      </div>

      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setThesis(p)}
              className={`px-2.5 py-1.5 text-xs rounded-lg border text-left ${
                thesis === p
                  ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-[#00E5FF]'
                  : 'border-[#2A2A2A] bg-[#050505] text-slate-400 hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runDialectic(thesis);
          }}
          className="space-y-3"
        >
          <textarea
            rows={2}
            value={thesis}
            onChange={(e) => setThesis(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
          />
          <button
            type="submit"
            disabled={!thesis.trim() || isDialecticRunning}
            className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg disabled:opacity-40 inline-flex items-center gap-2"
          >
            {isDialecticRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scale className="w-3.5 h-3.5" />}
            <span>{isDialecticRunning ? (isEn ? 'Deliberating...' : 'Probíhá deliberace...') : isEn ? 'Run 4-Agent Synthesis' : 'Spustit 4-agentní syntézu'}</span>
          </button>
        </form>
      </div>

      {latest ? (
        latest.proxyUnavailable ? (
          <div className="border border-amber-500/50 bg-amber-500/10 rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-amber-200">
                    {isEn ? 'Dialectic Deliberation Paused (Proxy Unavailable)' : 'Deliberace pozastavena (Proxy nedostupná)'}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">{latest.synthesizedResolution}</p>
                  {latest.actionableGuidelines.length > 0 && (
                    <ul className="list-disc pl-4 text-xs text-slate-300 space-y-0.5 pt-1">
                      {latest.actionableGuidelines.map((g, idx) => (
                        <li key={idx}>{g}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <button
                type="button"
                disabled={isDialecticRunning}
                onClick={() => void runDialectic(latest.coreThesis)}
                className="px-3 py-1.5 text-xs font-semibold bg-amber-400 text-[#050505] rounded-lg inline-flex items-center gap-1.5 shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Retry' : 'Opakovat'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  {isEn ? 'Validated Dialectical Decision' : 'Validované dialektické rozhodnutí'}
                </h2>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
                  <span>Resilience {(latest.systemicResilienceScore * 100).toFixed(0)}%</span>
                  <span>Consensus {(latest.consensusIndex * 100).toFixed(0)}%</span>
                  <span>Uncertainty {(latest.epistemicUncertainty * 100).toFixed(0)}%</span>
                  <button
                    type="button"
                    onClick={() => void copyDecision(latest.id, latest.synthesizedResolution)}
                    className="p-1 border border-[#2A2A2A] text-slate-400 hover:text-[#00E5FF] rounded"
                    title={isEn ? 'Copy decision' : 'Kopírovat rozhodnutí'}
                  >
                    {copiedId === latest.id ? <Check className="w-3.5 h-3.5 text-[#00FF80]" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <MarkdownOutput content={latest.synthesizedResolution} className="text-sm text-slate-100" />
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CHAT');
                    void sendQuery(
                      isEn
                        ? `Elaborate actionable implementation steps for dialectic decision: ${latest.synthesizedResolution}`
                        : `Rozpracuj implementační kroky pro dialektický závěr: ${latest.synthesizedResolution}`,
                      true
                    );
                  }}
                  className="text-xs text-[#00E5FF] hover:underline inline-flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Continue in Chat' : 'Rozpracovat v Chatu'}</span>
                </button>
              </div>
            </div>

            {latest.perspectives.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {latest.perspectives.map((p, idx) => (
                  <div key={`${idx}-${p.agentName}`} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-semibold text-white">{p.agentName}</div>
                      <span className="text-xs font-mono text-[#818CF8] tabular-nums">
                        div {(p.divergenceScore * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="text-xs text-slate-400">{p.roleTitle}</div>
                    <MarkdownOutput content={p.viewpoint} className="text-xs text-slate-200 pt-1" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      ) : (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-8 text-center text-xs text-slate-400">
          {isEn
            ? 'Select a thesis above and start the 4-agent dialectical synthesis.'
            : 'Vyberte tezi výše a spusťte 4-agentní dialektickou syntézu.'}
        </div>
      )}
    </div>
  );
};

export const NexusTopologyView: React.FC = () => {
  const { nexusHistory, isNexusRunning, runNexus, language, pushToast } = useOmnis();
  const isEn = language === 'EN';
  const [selectedAgents, setSelectedAgents] = useState<string[]>([
    'ARCHITECT',
    'SECURITY',
    'REGULATOR',
  ]);
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const toggleAgent = (id: string) => {
    setSelectedAgents((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const copySynthesis = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      pushToast('success', isEn ? 'Nexus synthesis copied.' : 'Syntéza Nexus zkopírována.');
      setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1800);
    } catch {
      pushToast('error', isEn ? 'Clipboard unavailable.' : 'Schránka není dostupná.');
    }
  };

  const latest = nexusHistory[0] || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">
          {isEn ? 'Nexus Multi-Agent Topology' : 'Nexus topologie a agentní orchestrace'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isEn
            ? 'Select active specialist agents and synthesize coordinated viewpoints around O.M.N.I.S.-CORE.'
            : 'Vyberte aktivní specializované agenty kolem jádra O.M.N.I.S.-CORE a spusťte kolaborativní syntézu.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 border border-[#2A2A2A] bg-[#0B0F19] rounded-xl p-4">
          <svg viewBox="0 0 520 360" className="w-full h-auto select-none">
            {NEXUS_AGENTS.map((agent) => {
              const active = selectedAgents.includes(agent.id);
              return (
                <g key={agent.id} onClick={() => toggleAgent(agent.id)} className="cursor-pointer">
                  <line
                    x1={260}
                    y1={190}
                    x2={agent.x}
                    y2={agent.y}
                    stroke={active ? agent.color : '#2A2A2A'}
                    strokeWidth={active ? 2 : 1}
                    strokeDasharray={active ? undefined : '4 4'}
                  />
                  <circle
                    cx={agent.x}
                    cy={agent.y}
                    r={24}
                    fill="#121212"
                    stroke={active ? agent.color : '#334155'}
                    strokeWidth={active ? 2.5 : 1}
                  />
                  <text
                    x={agent.x}
                    y={agent.y + 4}
                    textAnchor="middle"
                    fill={active ? '#FFFFFF' : '#64748B'}
                    fontSize={9}
                    fontWeight={700}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {agent.id.slice(0, 5)}
                  </text>
                </g>
              );
            })}

            {/* Core Hub */}
            <circle cx={260} cy={190} r={34} fill="#131B2E" stroke="#00E5FF" strokeWidth={2.5} />
            <text
              x={260}
              y={188}
              textAnchor="middle"
              fill="#00E5FF"
              fontSize={10}
              fontWeight={700}
              fontFamily="JetBrains Mono, monospace"
            >
              OMNIS
            </text>
            <text
              x={260}
              y={201}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize={9}
              fontFamily="JetBrains Mono, monospace"
            >
              CORE
            </text>
          </svg>
        </div>

        <div className="lg:col-span-6 border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="text-sm font-semibold text-white inline-flex items-center gap-2">
            <Users className="w-4 h-4 text-[#00E5FF]" />
            <span>{isEn ? 'Active Specialist Nodes' : 'Aktivní specialisté'}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {NEXUS_AGENTS.map((a) => {
              const active = selectedAgents.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleAgent(a.id)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-lg border ${
                    active
                      ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-white'
                      : 'border-[#2A2A2A] bg-[#050505] text-slate-400'
                  }`}
                >
                  {isEn ? a.labelEn : a.label}
                </button>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runNexus(query, selectedAgents);
            }}
            className="space-y-3"
          >
            <textarea
              rows={3}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEn
                  ? 'Describe architectural or cross-domain challenge for Nexus agents...'
                  : 'Zadejte problém pro kolaborativní syntézu Nexus agentů...'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
            />
            <button
              type="submit"
              disabled={!query.trim() || selectedAgents.length === 0 || isNexusRunning}
              className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg disabled:opacity-40 inline-flex items-center gap-2"
            >
              {isNexusRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isEn ? 'Run Nexus Collaboration' : 'Spustit Nexus orchestraci'}</span>
            </button>
          </form>
        </div>
      </div>

      {latest && (
        <div className="space-y-4">
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-mono text-[#00E5FF]">O.M.N.I.S.-CORE Synthesis</div>
              <button
                type="button"
                onClick={() => void copySynthesis(latest.id, latest.coreSynthesis)}
                className="p-1 border border-[#2A2A2A] text-slate-400 hover:text-[#00E5FF] rounded"
                title={isEn ? 'Copy synthesis' : 'Kopírovat syntézu'}
              >
                {copiedId === latest.id ? <Check className="w-3.5 h-3.5 text-[#00FF80]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <MarkdownOutput content={latest.coreSynthesis} className="text-sm text-slate-100" />
          </div>
          {latest.agentMessages.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {latest.agentMessages.map((msg, idx) => (
                <div key={`${idx}-${msg.agentId}`} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-1.5">
                  <div className="text-xs font-mono font-semibold text-[#818CF8]">{msg.agentId}</div>
                  <MarkdownOutput content={msg.text} className="text-xs text-slate-300" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
