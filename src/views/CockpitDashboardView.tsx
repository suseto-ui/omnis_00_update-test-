import React, { useEffect, useState } from 'react';
import {
  Send,
  ShieldAlert,
  ShieldCheck,
  GitBranch,
  Scale,
  Flag,
  Archive,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {
  compute28PairInteractions,
  computeAkge8dHarmonicComposite,
  computeSystemStress,
  DOMAIN_KEYS,
  DOMAIN_META,
  recordToScores,
} from '../engine/akgeKernel';
import { useOmnis } from '../state/OmnisContext';
import { OctagonChart } from '../components/OctagonChart';
import type { DomainKey } from '../types/omnis';

export const CockpitDashboardView: React.FC = () => {
  const {
    allRecords,
    goals,
    artifacts,
    telemetry,
    language,
    setActiveTab,
    sendQuery,
    createGoal,
    lastGateEvaluation,
    health,
    outbox,
    triggerOutboxSync,
  } = useOmnis();

  const isEn = language === 'EN';
  const [quickPrompt, setQuickPrompt] = useState('');
  const [selectedDim, setSelectedDim] = useState<DomainKey | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');

  useEffect(() => {
    if (!showGoalModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGoalModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showGoalModal]);

  const latestAssistant = [...allRecords].reverse().find((r) => r.role === 'assistant');
  const currentScores = recordToScores(latestAssistant);
  const sigma = computeSystemStress(currentScores);
  const composite = computeAkge8dHarmonicComposite(currentScores, sigma * 0.25);
  const metrics28 = compute28PairInteractions(currentScores);

  const lowestDim = DOMAIN_KEYS.reduce(
    (lowest, k) => (currentScores[k] < currentScores[lowest] ? k : lowest),
    DOMAIN_KEYS[0]
  );

  const pendingOutbox = outbox.filter((o) => o.status !== 'SYNCED').length;

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPrompt.trim()) return;
    const prompt = quickPrompt.trim();
    setQuickPrompt('');
    setActiveTab('CHAT');
    await sendQuery(prompt, true);
  };

  return (
    <div className="space-y-6">
      {/* Hero Split Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-[#2A2A2A] bg-[#131B2E] min-h-[240px] flex flex-col justify-end p-6">
          {!heroImgError && (
            <img
              src="/assets/images/hero_banner.jpg"
              alt="O.M.N.I.S. Cognitive Intelligence Matrix"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover opacity-40"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#050505] via-[#0B0F19]/75 to-transparent" />
          <div className="relative z-10 space-y-3">
            <div className="text-xs font-mono text-[#00E5FF]">
              AKGE-8D Cognitive Intelligence · {health?.activeModel || 'gemini-4-hydrogen'}
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-white leading-tight [text-wrap:balance]">
              {isEn
                ? 'Autonomous Multidisciplinary Control Plane'
                : 'Autonomní multidisciplinární řídicí kokpit'}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl">
              {isEn
                ? 'Real-time 8-domain harmonic composition, Gatekeeper G1–G6 regulatory safety, and Pearl causal interventions.'
                : 'Harmonická kompozice napříč 8 doménami, ochranné brány Gatekeeper G1–G6 a kauzální intervence do(X).'}
            </p>
            <div className="pt-2 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('CAUSAL_SIMULATOR')}
                className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg hover:bg-[#33ECFF] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>{isEn ? 'Open Causal Simulator' : 'Otevřít kauzální simulátor'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('DIALECTICS')}
                className="px-4 py-2 text-xs font-medium border border-[#2A2A2A] bg-[#121212]/90 text-white rounded-lg hover:border-slate-500 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Scale className="w-3.5 h-3.5 text-[#818CF8]" />
                <span>{isEn ? 'Dialectic Arena' : 'Dialektická aréna'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Interactive 8D Octagon Radar */}
        <div className="lg:col-span-5 border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                {isEn ? '8D Impact Octagon' : '8D Matice dopadů'}
              </h2>
              <p className="text-xs text-slate-400">
                {isEn ? 'Click any vertex to inspect or optimize' : 'Klikněte na vrchol pro analýzu domény'}
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-lg font-bold text-[#00E5FF]">{(composite * 100).toFixed(1)}%</div>
              <div className="text-[11px] text-slate-400">H_w composite</div>
            </div>
          </div>

          <OctagonChart
            scores={currentScores}
            selectedDomain={selectedDim}
            onSelectDomain={(dom) => {
              setSelectedDim(dom);
            }}
          />

          {selectedDim && (
            <div className="pt-2 border-t border-[#2A2A2A] flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-300 truncate">
                {isEn ? `Selected: ${selectedDim}` : `Vybráno: ${selectedDim}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('CHAT');
                  void sendQuery(
                    isEn
                      ? `Analyze and recommend optimizations for domain ${selectedDim}.`
                      : `Proveď analýzu a doporučení pro dimenzi ${selectedDim}.`,
                    true
                  );
                }}
                className="text-[#00E5FF] hover:underline font-medium whitespace-nowrap shrink-0"
              >
                {isEn ? 'Analyze in Chat →' : 'Analyzovat v Chatu →'}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4-Column KPI Strip (tabular numerals) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">{isEn ? 'Systemic Health (H_w)' : 'Systémová odolnost (H_w)'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">
            {(composite * 100).toFixed(1)}%
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            σ={sigma.toFixed(2)} · S={metrics28.shannonEntropy.toFixed(3)} nats
          </div>
        </div>

        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">{isEn ? '28-Pair Coupling (QEI)' : '28-párová provázanost'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-[#818CF8]">
            {(metrics28.quantumEntanglementIndex * 100).toFixed(0)}%
          </div>
          <div className="text-xs font-mono text-slate-400 tabular-nums">
            Self-healing {(metrics28.selfHealingConfidence * 100).toFixed(0)}%
          </div>
        </div>

        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">{isEn ? 'Gatekeeper G1–G6' : 'Ochranné brány G1–G6'}</div>
          <div className="flex items-center gap-2">
            {lastGateEvaluation && !lastGateEvaluation.approved ? (
              <>
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
                <span className="text-lg font-bold font-mono text-amber-400">
                  VETO ({lastGateEvaluation.refusingGate})
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-5 h-5 text-[#00FF80] shrink-0" />
                <span className="text-lg font-bold font-mono text-[#00FF80]">
                  {isEn ? 'VERIFIED' : 'OVĚŘENO'}
                </span>
              </>
            )}
          </div>
          <div className="text-xs font-mono text-slate-400">
            NIS2 & EU AI Act Art. 5/14
          </div>
        </div>

        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-400">{isEn ? 'Sync Outbox Queue' : 'Synchronizace Outbox'}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white">
            {pendingOutbox === 0 ? (isEn ? 'Synced' : 'Synchronizováno') : `${pendingOutbox} pending`}
          </div>
          <button
            type="button"
            onClick={triggerOutboxSync}
            className="text-xs font-mono text-[#00E5FF] hover:underline"
          >
            {isEn ? `Flush outbox (${telemetry.length} logs)` : `Synchronizovat (${telemetry.length} logů)`}
          </button>
        </div>
      </section>

      {/* Direct Cognitive Command Input + Lowest Dimension Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {isEn ? 'Quick Cognitive Command' : 'Rychlý kognitivní vstup'}
            </h2>
            <button
              type="button"
              onClick={() => setShowGoalModal(true)}
              className="text-xs text-amber-400 hover:underline inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              {isEn ? 'New Mission' : 'Nová mise'}
            </button>
          </div>
          <form onSubmit={handleQuickSend} className="flex gap-2">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder={
                isEn
                  ? 'Enter prompt for Gatekeeper G1–G6 & 8D synthesis...'
                  : 'Zadejte dotaz pro Gatekeeper G1–G6 a 8D syntézu...'
              }
              className="flex-1 px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
            />
            <button
              type="submit"
              disabled={!quickPrompt.trim()}
              className="px-4 py-2.5 bg-[#00E5FF] text-[#050505] font-semibold text-xs rounded-lg disabled:opacity-40 hover:bg-[#33ECFF] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isEn ? 'Run' : 'Odeslat'}</span>
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {(isEn
              ? [
                  'System integrity audit',
                  'Optimize 8D balance',
                  'Goal priority synthesis',
                  'NIS2 security verification',
                ]
              : [
                  'Audit integrity systému',
                  'Optimalizovat 8D matici',
                  'Syntéza priorit cílů',
                  'Bezpečnostní prověrka NIS2',
                ]
            ).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setQuickPrompt(tpl)}
                className="px-2.5 py-1 text-xs font-mono border border-[#2A2A2A] bg-[#050505] text-slate-300 hover:text-white hover:border-slate-500 rounded-md transition-colors"
              >
                {tpl}
              </button>
            ))}
          </div>
        </div>

        {/* Lowest Dimension Recommendation */}
        <div className="lg:col-span-5 border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-mono text-[#818CF8]">
              {isEn ? 'Lowest Dimension Spotlight' : 'Kognitivní radar · Nejnižší dimenze'}
            </div>
            <div className="text-base font-semibold text-white">
              {lowestDim} ({Math.round(currentScores[lowestDim] * 100)}%) —{' '}
              {isEn ? DOMAIN_META[lowestDim].labelEn : DOMAIN_META[lowestDim].labelCs}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isEn ? DOMAIN_META[lowestDim].descEn : DOMAIN_META[lowestDim].descCs}
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#2A2A2A]">
            <button
              type="button"
              onClick={() => setActiveTab('ANALYTICS')}
              className="text-xs text-slate-300 hover:text-white"
            >
              {isEn ? 'Inspect 8D Matrix' : 'Otevřít 8D matici'}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('CHAT');
                void sendQuery(
                  isEn
                    ? `Provide a transdisciplinary mitigation plan for dimension ${lowestDim} currently at ${Math.round(
                        currentScores[lowestDim] * 100
                      )}%.`
                    : `Proveď transdisciplinární analýzu a navrhni optimalizační plán pro dimenzi ${lowestDim}, která aktuálně dosahuje ${Math.round(
                        currentScores[lowestDim] * 100
                      )}%.`,
                  true
                );
              }}
              className="px-3 py-1.5 text-xs font-semibold border border-[#818CF8] text-[#818CF8] rounded-lg hover:bg-[#818CF8]/10 transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Mitigate Now' : 'Navrhnout řešení'}
            </button>
          </div>
        </div>
      </section>

      {/* Active Goals & Knowledge Artifacts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
              <Flag className="w-4 h-4 text-amber-400" />
              <span>{isEn ? 'Active Goals & Missions' : 'Aktivní mise & cíle'}</span>
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('GOALS')}
              className="text-xs font-mono text-[#00E5FF] hover:underline"
            >
              {isEn ? 'All Goals' : 'Všechny cíle'}
            </button>
          </div>
          {goals.length === 0 ? (
            <p className="text-xs text-slate-400">{isEn ? 'No active goals yet.' : 'Zatím nejsou definovány žádné cíle.'}</p>
          ) : (
            <div className="divide-y divide-[#2A2A2A]">
              {goals.slice(0, 4).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveTab('GOALS')}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#131B2E]/50 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{g.title}</div>
                    <div className="text-xs font-mono text-slate-400 tabular-nums">
                      {g.targetDomain} · {g.status} · {Math.round(g.progress * 100)}%
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white inline-flex items-center gap-2">
              <Archive className="w-4 h-4 text-[#00E5FF]" />
              <span>{isEn ? 'Knowledge Artifacts' : 'Uložené artefakty'}</span>
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('ARTIFACTS')}
              className="text-xs font-mono text-[#00E5FF] hover:underline"
            >
              {isEn ? 'Open Gallery' : 'Galerie artefaktů'}
            </button>
          </div>
          {artifacts.length === 0 ? (
            <p className="text-xs text-slate-400">{isEn ? 'No saved artifacts.' : 'Žádné uložené artefakty.'}</p>
          ) : (
            <div className="divide-y divide-[#2A2A2A]">
              {artifacts.slice(0, 4).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setActiveTab('ARTIFACTS')}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[#131B2E]/50 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{a.title}</div>
                    <div className="text-xs font-mono text-slate-400 tabular-nums">
                      {a.type} · {a.domain} · {a.hash.slice(0, 8)}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Quick Create Goal Modal */}
      {showGoalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowGoalModal(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!goalTitle.trim()) return;
              createGoal(goalTitle, goalDesc || goalTitle, lowestDim);
              setGoalTitle('');
              setGoalDesc('');
              setShowGoalModal(false);
            }}
            className="w-full max-w-md bg-[#121212] border border-[#2A2A2A] rounded-xl p-6 space-y-4"
          >
            <h3 className="text-base font-semibold text-white">
              {isEn ? 'Create Strategic Mission' : 'Vytvořit novou misi'}
            </h3>
            <div className="space-y-1.5">
              <label className="block text-xs font-mono text-slate-300">
                {isEn ? 'Mission Title' : 'Název mise'}
              </label>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-mono text-slate-300">
                {isEn ? 'Description' : 'Popis cíle'}
              </label>
              <textarea
                rows={3}
                value={goalDesc}
                onChange={(e) => setGoalDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGoalModal(false)}
                className="px-4 py-2 text-xs text-slate-300 border border-[#2A2A2A] rounded-lg"
              >
                {isEn ? 'Cancel' : 'Zrušit'}
              </button>
              <button
                type="submit"
                disabled={!goalTitle.trim()}
                className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg disabled:opacity-40"
              >
                {isEn ? 'Create' : 'Vytvořit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
