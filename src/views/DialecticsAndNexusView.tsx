import React, { useState } from 'react';
import { Loader2, Play, Users, Scale, MessageSquare } from 'lucide-react';
import { useOmnis } from '../state/OmnisContext';

const DIALECTIC_PRESETS = [
  'Autonomní AI rozhodování v kritické infrastruktuře: Centralizované vs. Distribuované',
  'Regulační striktnost AI Act vs. Technologická inovační rychlost v EU',
  'Energetická optimalizace datových center vs. Globální ekologický limit zdrojů',
  'Post-Kvantová migrace PQC vs. Odolnost stávající banking infrastruktury',
  'Kognitivní autonomie agentů vs. Deterministické brány Refusal Ladder (G1–G6)',
];

const NEXUS_AGENTS = [
  { id: 'ARCHITECT', label: 'Arch-Omega (Architektura)', x: 260, y: 70, color: '#00E5FF' },
  { id: 'SECURITY', label: 'Sec-Alpha (NIS2 & Crypto)', x: 430, y: 150, color: '#EF4444' },
  { id: 'REGULATOR', label: 'Regul-Gamma (EU AI Act)', x: 370, y: 290, color: '#60A5FA' },
  { id: 'ECONOMIST', label: 'Econ-Sigma (Tokeny & ROI)', x: 150, y: 290, color: '#FBBF24' },
  { id: 'ECOLOGIST', label: 'Eco-Leaf (Udržitelnost)', x: 90, y: 150, color: '#00FF80' },
];

export const DialecticArenaView: React.FC = () => {
  const {
    dialecticHistory,
    isDialecticRunning,
    runDialectic,
    language,
    setActiveTab,
    sendQuery,
  } = useOmnis();
  const isEn = language === 'EN';
  const [thesis, setThesis] = useState(DIALECTIC_PRESETS[0]);
  const latest = dialecticHistory[0] || null;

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
          {DIALECTIC_PRESETS.map((p) => (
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
        <div className="space-y-5">
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                {isEn ? 'Validated Dialectical Decision' : 'Validované dialektické rozhodnutí'}
              </h2>
              <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-300">
                <span>Resilience {(latest.systemicResilienceScore * 100).toFixed(0)}%</span>
                <span>Consensus {(latest.consensusIndex * 100).toFixed(0)}%</span>
                <span>Uncertainty {(latest.epistemicUncertainty * 100).toFixed(0)}%</span>
              </div>
            </div>
            <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
              {latest.synthesizedResolution}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('CHAT');
                  void sendQuery(`Rozpracuj implementační kroky pro dialektický závěr: ${latest.synthesizedResolution}`, true);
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
              {latest.perspectives.map((p) => (
                <div key={p.agentName} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-semibold text-white">{p.agentName}</div>
                    <span className="text-xs font-mono text-[#818CF8] tabular-nums">
                      div {(p.divergenceScore * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="text-xs text-slate-400">{p.roleTitle}</div>
                  <p className="text-xs text-slate-200 leading-relaxed pt-1">{p.viewpoint}</p>
                </div>
              ))}
            </div>
          )}
        </div>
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
  const { nexusHistory, isNexusRunning, runNexus, language } = useOmnis();
  const isEn = language === 'EN';
  const [selectedAgents, setSelectedAgents] = useState<string[]>([
    'ARCHITECT',
    'SECURITY',
    'REGULATOR',
  ]);
  const [query, setQuery] = useState('');

  const toggleAgent = (id: string) => {
    setSelectedAgents((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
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
                  {a.label}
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
            <div className="text-xs font-mono text-[#00E5FF]">O.M.N.I.S.-CORE Synthesis</div>
            <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
              {latest.coreSynthesis}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {latest.agentMessages.map((msg) => (
              <div key={msg.agentId} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-1.5">
                <div className="text-xs font-mono font-semibold text-[#818CF8]">{msg.agentId}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{msg.text}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
