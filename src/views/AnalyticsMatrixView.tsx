import React, { useState } from 'react';
import { Lock, Unlock, Loader2, GitCompare, Flag, MessageSquare, RotateCcw, Copy, Check } from 'lucide-react';
import {
  compute28PairInteractions,
  computeAkge8dHarmonicComposite,
  computeSystemStress,
  computeWeightedHarmonicMean,
  DEFAULT_DOMAIN_WEIGHTS,
  DOMAIN_KEYS,
  DOMAIN_META,
  recordToScores,
} from '../engine/akgeKernel';
import { useOmnis } from '../state/OmnisContext';
import { OctagonChart } from '../components/OctagonChart';
import { MarkdownOutput } from '../components/MarkdownOutput';
import type { DomainKey, PriorityProfile } from '../types/omnis';

export const AnalyticsMatrixView: React.FC = () => {
  const {
    simScores,
    setSimScores,
    fixedDomains,
    toggleDomainFix,
    allRecords,
    isComparing,
    comparisonResult,
    runRecordComparison,
    clearComparison,
    createGoal,
    setActiveTab,
    sendQuery,
    language,
    pushToast,
  } = useOmnis();

  const isEn = language === 'EN';
  const [profile, setProfile] = useState<PriorityProfile>('Balanced Core');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiedComp, setCopiedComp] = useState(false);

  const assistantRecords = allRecords.filter((r) => r.role === 'assistant');
  const validSelectedIds = selectedIds.filter((id) => assistantRecords.some((r) => r.id === id));
  const latestBaseline = assistantRecords[assistantRecords.length - 1];
  const baselineScores = latestBaseline ? recordToScores(latestBaseline) : DEFAULT_DOMAIN_WEIGHTS;

  const sigma = computeSystemStress(simScores);
  const canonicalHw = computeAkge8dHarmonicComposite(simScores, sigma * 0.25);
  const weightedHw = computeWeightedHarmonicMean(simScores, profile, sigma * 0.25);
  const tensor28 = compute28PairInteractions(simScores);

  const handleSliderChange = (domain: DomainKey, value: number) => {
    if (fixedDomains.includes(domain) || !Number.isFinite(value)) return;
    setSimScores({ ...simScores, [domain]: Math.min(1.0, Math.max(0.05, value)) });
  };

  const toggleRecordSelection = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {isEn ? '8D Impact Matrix & Sandbox' : '8D Matice dopadů & tenzorový sandbox'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Pin critical domains, tune 8D weights, inspect the 28-pair correlation tensor, and compare cognitive records.'
              : 'Fixujte klíčové domény, laďte váhy 8D vektoru, sledujte 28-párový tenzor a porovnávejte záznamy.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSimScores({ ...baselineScores })}
          className="px-3.5 py-2 text-xs border border-[#2A2A2A] text-slate-300 hover:text-white rounded-lg inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isEn ? 'Sync with Latest Record' : 'Synchronizovat s posledním záznamem'}</span>
        </button>
      </div>

      {/* Main Sandbox Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-mono text-slate-400">H_w Canonical / Profile</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#00E5FF]">
                {(canonicalHw * 100).toFixed(1)}% · {(weightedHw * 100).toFixed(1)}%
              </div>
            </div>
            <select
              value={profile}
              onChange={(e) => setProfile(e.target.value as PriorityProfile)}
              className="px-2.5 py-1.5 text-xs font-mono bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
            >
              <option value="Balanced Core">Balanced Core</option>
              <option value="High Sec & Phys">High Sec & Phys</option>
              <option value="Lean Econ">Lean Econ</option>
            </select>
          </div>

          <OctagonChart scores={simScores} comparisonScores={baselineScores} />

          <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums text-xs border-t border-[#2A2A2A] pt-3">
            <div>
              <div className="text-slate-400">Entropy S</div>
              <div className="text-white font-semibold">{tensor28.shannonEntropy.toFixed(4)}</div>
            </div>
            <div>
              <div className="text-slate-400">QEI</div>
              <div className="text-[#818CF8] font-semibold">
                {(tensor28.quantumEntanglementIndex * 100).toFixed(0)}%
              </div>
            </div>
            <div>
              <div className="text-slate-400">Stress σ</div>
              <div className="text-amber-400 font-semibold">{sigma.toFixed(2)}</div>
            </div>
          </div>
        </div>

        {/* 8D Interactive Sliders with Pinning */}
        <div className="lg:col-span-7 border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">
              {isEn ? 'Domain Weight Tuning & Fixation' : 'Ladění a fixace doménových vah'}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  createGoal(
                    isEn ? 'Optimize 8D matrix balance' : 'Optimalizovat vyváženost 8D matice',
                    isEn
                      ? `Target H_w=${(canonicalHw * 100).toFixed(1)}%, profile ${profile}.`
                      : `Cílové skóre H_w=${(canonicalHw * 100).toFixed(1)}%, profil ${profile}.`,
                    'SYS',
                    isEn
                      ? ['Strengthen weakest domain', 'Validate in Causal Simulator']
                      : ['Posílit nejslabší doménu', 'Ověřit v Kauzálním simulátoru']
                  )
                }
                className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-200 hover:text-amber-300 rounded-lg inline-flex items-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isEn ? 'Compensatory Goal' : 'Kompenzační cíl'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('CHAT');
                  void sendQuery(
                    isEn
                      ? `Propose mitigation steps for current 8D vector ${JSON.stringify(simScores)} (H_w=${canonicalHw}).`
                      : `Navrhni mitigaci pro aktuální 8D vektor ${JSON.stringify(simScores)} (H_w=${canonicalHw}).`,
                    true
                  );
                }}
                className="px-3 py-1.5 text-xs bg-[#00E5FF] text-[#050505] font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{isEn ? 'Mitigate' : 'Mitigovat'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DOMAIN_KEYS.map((dom) => {
              const pinned = fixedDomains.includes(dom);
              const val = simScores[dom];
              return (
                <div key={dom} className="p-3 rounded-lg bg-[#050505] border border-[#2A2A2A] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold" style={{ color: DOMAIN_META[dom].color }}>
                      {dom} · {isEn ? DOMAIN_META[dom].labelEn : DOMAIN_META[dom].labelCs}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono tabular-nums text-white">
                        {Math.round(val * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleDomainFix(dom)}
                        className={`p-1 rounded border ${
                          pinned ? 'border-amber-400 text-amber-400' : 'border-[#2A2A2A] text-slate-500 hover:text-white'
                        }`}
                        title={pinned ? 'Pinned' : 'Pin domain'}
                      >
                        {pinned ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={1.0}
                    step={0.01}
                    disabled={pinned}
                    value={val}
                    onChange={(e) => handleSliderChange(dom, Number(e.target.value))}
                    className="w-full accent-[#00E5FF] disabled:opacity-40"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Comparative Multi-Record Synthesis */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              {isEn ? 'Cross-Record Comparative Synthesis' : 'Srovnávací syntéza kognitivních záznamů'}
            </h2>
            <p className="text-xs text-slate-400">
              {isEn
                ? 'Select 2 or more records to synthesize structural trade-offs via /api/inference/compare.'
                : 'Vyberte alespoň 2 záznamy pro vyhodnocení strukturálních kompromisů přes /api/inference/compare.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {comparisonResult && (
              <button
                type="button"
                onClick={clearComparison}
                className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-300 rounded-lg"
              >
                {isEn ? 'Clear' : 'Zavřít výsledek'}
              </button>
            )}
            <button
              type="button"
              disabled={validSelectedIds.length < 2 || isComparing}
              onClick={() => void runRecordComparison(validSelectedIds)}
              className="px-4 py-2 text-xs font-semibold bg-[#818CF8] text-[#050505] rounded-lg disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              {isComparing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitCompare className="w-3.5 h-3.5" />}
              <span>
                {isEn ? `Compare (${validSelectedIds.length})` : `Porovnat vybrané (${validSelectedIds.length})`}
              </span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {assistantRecords.slice(0, 6).map((rec) => {
            const checked = validSelectedIds.includes(rec.id);
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => toggleRecordSelection(rec.id)}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  checked
                    ? 'border-[#818CF8] bg-[#818CF8]/10'
                    : 'border-[#2A2A2A] bg-[#050505] hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono text-slate-400 tabular-nums">
                  <span>{rec.domain} · H_w {(rec.compositeScore * 100).toFixed(1)}%</span>
                  <span className={checked ? 'text-[#818CF8]' : 'text-slate-500'}>
                    {checked ? 'SELECTED' : 'SELECT'}
                  </span>
                </div>
                <div className="text-xs text-slate-200 mt-1 line-clamp-2">{rec.content}</div>
              </button>
            );
          })}
        </div>

        {comparisonResult && (
          <div className="p-4 rounded-lg bg-[#050505] border border-[#233048] space-y-2">
            <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-2">
              <span className="text-xs font-mono text-[#818CF8]">
                {isEn ? '8D Comparative Synthesis Output' : 'Výstup srovnávací 8D syntézy'}
              </span>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(comparisonResult);
                    setCopiedComp(true);
                    pushToast('success', isEn ? 'Comparison copied.' : 'Srovnání zkopírováno.');
                    setTimeout(() => setCopiedComp(false), 1800);
                  } catch {
                    pushToast('error', isEn ? 'Clipboard unavailable.' : 'Schránka není dostupná.');
                  }
                }}
                className="p-1 border border-[#2A2A2A] text-slate-400 hover:text-[#00E5FF] rounded"
                title={isEn ? 'Copy comparison' : 'Kopírovat srovnání'}
              >
                {copiedComp ? <Check className="w-3.5 h-3.5 text-[#00FF80]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <MarkdownOutput content={comparisonResult} className="text-sm text-slate-200" />
          </div>
        )}
      </div>
    </div>
  );
};
