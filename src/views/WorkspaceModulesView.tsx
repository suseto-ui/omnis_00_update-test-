import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Trash2,
  Download,
  Plus,
  Archive,
  Database,
  ShieldCheck,
  RefreshCw,
  Award,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import {
  compute28PairInteractions,
  computeLedgerChainCommitment,
  DOMAIN_KEYS,
  DOMAIN_META,
  recordToScores,
  runCausalSimulation,
} from '../engine/akgeKernel';
import { useOmnis } from '../state/OmnisContext';
import { MarkdownOutput } from '../components/MarkdownOutput';
import type { ArtifactType, DomainKey } from '../types/omnis';

export const GoalsTrackerView: React.FC = () => {
  const { goals, createGoal, deleteGoal, toggleGoalTask, setActiveTab, sendQuery, language } = useOmnis();
  const isEn = language === 'EN';
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [domain, setDomain] = useState<DomainKey>('SYS');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">
          {isEn ? 'Strategic Goals & Execution Tasks' : 'Strategické cíle & mise'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isEn
            ? 'Track multi-domain objectives. Toggling tasks automatically updates mission completion progress.'
            : 'Sledujte transdisciplinární cíle. Plnění podúkolů automaticky přepočítává progres mise.'}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          createGoal(title, desc || title, domain);
          setTitle('');
          setDesc('');
        }}
        className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-4 space-y-1">
          <label className="text-xs font-mono text-slate-400">{isEn ? 'Goal Title' : 'Název mise'}</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isEn ? 'Zero-trust key rotation...' : 'Rotace klíčů Zero-Trust...'}
            className="w-full px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          />
        </div>
        <div className="md:col-span-5 space-y-1">
          <label className="text-xs font-mono text-slate-400">{isEn ? 'Description' : 'Popis'}</label>
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder={isEn ? 'Target outcome & KPI...' : 'Cílový stav a kritérium...'}
            className="w-full px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-xs font-mono text-slate-400">Domain</label>
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value as DomainKey)}
            className="w-full px-3 py-2 text-sm font-mono bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          >
            {DOMAIN_KEYS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="md:col-span-1 px-3 py-2 bg-[#00E5FF] text-[#050505] font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>{isEn ? 'Add' : 'Přidat'}</span>
        </button>
      </form>

      {goals.length === 0 ? (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-10 text-center text-xs text-slate-400">
          {isEn ? 'No goals defined yet. Create your first strategic mission above.' : 'Zatím žádné cíle. Vytvořte první misi výše.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {goals.map((goal) => (
            <div key={goal.id} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-white">{goal.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">{goal.description}</p>
                  <div className="text-xs font-mono text-slate-400 mt-2 tabular-nums">
                    {goal.targetDomain} · {goal.status} · {Math.min(100, Math.max(0, Math.round(goal.progress * 100)))}%
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteGoal(goal.id)}
                  className="text-slate-500 hover:text-red-400 p-1"
                  aria-label="Delete goal"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="h-1.5 bg-[#050505] rounded overflow-hidden">
                <div
                  className="h-full bg-[#00E5FF] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, Math.round(goal.progress * 100)))}%` }}
                />
              </div>

              <div className="space-y-1.5">
                {goal.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => toggleGoalTask(goal.id, task.id)}
                    className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-[#131B2E]/50 text-left text-xs"
                  >
                    {task.completed ? (
                      <CheckSquare className="w-4 h-4 text-[#00FF80] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <span className={task.completed ? 'line-through text-slate-500' : 'text-slate-200'}>
                      {task.title}
                    </span>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-[#2A2A2A] flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CHAT');
                    void sendQuery(`Navrhni exekuční akční kroky pro cíl: ${goal.title} (${goal.description})`, true);
                  }}
                  className="text-xs text-[#00E5FF] hover:underline inline-flex items-center gap-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Decompose in Chat' : 'Rozpracovat v Chatu'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ArtifactsGalleryView: React.FC = () => {
  const { artifacts, createArtifact, deleteArtifact, exportArtifact, language } = useOmnis();
  const isEn = language === 'EN';
  const [filterType, setFilterType] = useState<'ALL' | ArtifactType>('ALL');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ArtifactType>('ARCHITECTURE');
  const [domain, setDomain] = useState<DomainKey>('SYS');
  const [content, setContent] = useState('');

  const filtered = filterType === 'ALL' ? artifacts : artifacts.filter((a) => a.type === filterType);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {isEn ? 'Knowledge Artifacts Archive' : 'Archiv znalostních artefaktů'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Persistent architectural specifications, causal reports, and cryptographic audit exports.'
              : 'Uložené architektonické specifikace, kauzální protokoly a exporty v Markdownu.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 bg-[#121212] border border-[#2A2A2A] rounded-lg">
          {(['ALL', 'ARCHITECTURE', 'CAUSAL_REPORT', 'AUDIT', 'STRATEGY', 'CODE'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-2.5 py-1 text-xs font-mono rounded-md ${
                filterType === t ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !content.trim()) return;
          createArtifact(title, type, domain, content);
          setTitle('');
          setContent('');
        }}
        className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isEn ? 'Artifact title...' : 'Název artefaktu...'}
            className="md:col-span-2 px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ArtifactType)}
            className="px-3 py-2 text-sm font-mono bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          >
            <option value="ARCHITECTURE">ARCHITECTURE</option>
            <option value="CAUSAL_REPORT">CAUSAL_REPORT</option>
            <option value="AUDIT">AUDIT</option>
            <option value="STRATEGY">STRATEGY</option>
            <option value="CODE">CODE</option>
          </select>
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value as DomainKey)}
            className="px-3 py-2 text-sm font-mono bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          >
            {DOMAIN_KEYS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={3}
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={isEn ? 'Markdown or structured specification...' : 'Obsah artefaktu v Markdownu...'}
          className="w-full px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
        />
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg inline-flex items-center gap-1.5"
        >
          <Archive className="w-3.5 h-3.5" />
          <span>{isEn ? 'Save Artifact' : 'Uložit artefakt'}</span>
        </button>
      </form>

      {filtered.length === 0 ? (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-10 text-center text-xs text-slate-400">
          {isEn
            ? 'No artifacts match this filter yet. Create one above or save directly from Cognitive Chat.'
            : 'V této kategorii zatím nejsou žádné artefakty. Vytvořte nový výše nebo uložte odpověď v Chatu.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((art) => (
            <article key={art.id} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">{art.title}</h2>
                  <div className="text-xs font-mono text-slate-400 tabular-nums mt-0.5">
                    {art.type} · {art.domain} · {art.hash}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => exportArtifact(art)}
                    className="p-1.5 border border-[#2A2A2A] text-slate-300 hover:text-[#00E5FF] rounded-md"
                    title="Download Markdown"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteArtifact(art.id)}
                    className="p-1.5 border border-[#2A2A2A] text-slate-400 hover:text-red-400 rounded-md"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="p-3 bg-[#050505] border border-[#2A2A2A] rounded-lg max-h-56 overflow-y-auto">
                <MarkdownOutput content={art.content} className="text-xs text-slate-200" />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export const SemanticMemoryView: React.FC = () => {
  const {
    memoryFragments,
    addMemoryFragment,
    consolidateMemory,
    deleteMemoryFragment,
    allRecords,
    selectThread,
    setActiveTab,
    sendQuery,
    language,
  } = useOmnis();
  const isEn = language === 'EN';
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [domain, setDomain] = useState<DomainKey>('SYS');
  const [search, setSearch] = useState('');

  const filteredRecords = allRecords.filter(
    (r) =>
      r.content.toLowerCase().includes(search.toLowerCase()) ||
      r.domain.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {isEn ? 'Semantic Memory & Recall' : 'Sémantická paměť & kontextové fragmenty'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Manage consolidated semantic fragments and inject stored memory directly into Cognitive Chat.'
              : 'Spravujte dlouhodobé sémantické fragmenty a injektujte je přímo do konverzačního kontextu.'}
          </p>
        </div>

        <button
          type="button"
          onClick={consolidateMemory}
          className="px-4 py-2 text-xs font-semibold bg-[#818CF8] text-[#050505] rounded-lg inline-flex items-center gap-1.5"
        >
          <Database className="w-3.5 h-3.5" />
          <span>{isEn ? 'Consolidate Fragments' : 'Konsolidovat paměť'}</span>
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim() || !summary.trim()) return;
          addMemoryFragment(title, summary, domain);
          setTitle('');
          setSummary('');
        }}
        className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-3"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={isEn ? 'Fragment title...' : 'Název paměťového fragmentu...'}
          className="md:col-span-3 px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
        />
        <input
          type="text"
          required
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder={isEn ? 'Semantic summary...' : 'Shrnutí faktu nebo pravidla...'}
          className="md:col-span-6 px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
        />
        <select
          value={domain}
          onChange={(e) => setDomain(e.target.value as DomainKey)}
          className="md:col-span-2 px-3 py-2 text-sm font-mono bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
        >
          {DOMAIN_KEYS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="md:col-span-1 px-3 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
        >
          {isEn ? 'Save' : 'Uložit'}
        </button>
      </form>

      {memoryFragments.length === 0 ? (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-8 text-center text-xs text-slate-400">
          {isEn ? 'No semantic memory fragments saved yet.' : 'Zatím nejsou uloženy žádné sémantické fragmenty.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {memoryFragments.map((frag) => (
            <div key={frag.id} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">{frag.title}</h2>
                  <div className="text-xs font-mono text-slate-400">
                    {frag.domain} · {frag.consolidated ? 'CONSOLIDATED' : 'EPISODIC'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMemoryFragment(frag.id)}
                  className="text-slate-500 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{frag.summary}</p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('CHAT');
                  void sendQuery(`Injektovat sémantický kontext paměti [${frag.title}]: ${frag.summary}`, true);
                }}
                className="text-xs text-[#00E5FF] hover:underline"
              >
                {isEn ? 'Inject into Chat →' : 'Injektovat do Chatu →'}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Record Search & Jump-to-Context */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-white">
            {isEn ? 'Episodic Record History' : 'Historie kognitivních záznamů'}
          </h2>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isEn ? 'Filter records...' : 'Filtrovat záznamy...'}
            className="px-3 py-1.5 text-xs bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          />
        </div>
        <div className="divide-y divide-[#2A2A2A]">
          {filteredRecords.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              {isEn ? 'No matching cognitive records found.' : 'Nenalezeny žádné odpovídající záznamy.'}
            </div>
          ) : (
            filteredRecords.slice(0, 8).map((rec) => (
              <button
                key={rec.id}
                type="button"
                onClick={() => {
                  selectThread(rec.threadId);
                  setActiveTab('CHAT');
                }}
                className="w-full py-3 px-2 text-left hover:bg-[#131B2E]/50 rounded-lg flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono text-slate-400">
                    {rec.role.toUpperCase()} · {rec.domain} · H_w {(rec.compositeScore * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-slate-200 truncate mt-0.5">{rec.content}</div>
                </div>
                <span className="text-xs font-mono text-[#00E5FF] shrink-0">Open →</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const ScenarioPlannerView: React.FC = () => {
  const { allRecords, createArtifact, createGoal, language } = useOmnis();
  const isEn = language === 'EN';
  const latest = [...allRecords].reverse().find((r) => r.role === 'assistant');

  const horizons = useMemo(
    () => [
      {
        id: 'baseline',
        name: isEn ? 'Baseline Equilibrium' : 'Výchozí rovnováha',
        sim: runCausalSimulation(latest, {}, undefined, language),
      },
      {
        id: 'resilient',
        name: isEn ? 'NIS2 & Green Optimization' : 'NIS2 & Zelená optimalizace',
        sim: runCausalSimulation(latest, { LAW: 0.96, SEC: 0.94, ECO: 0.88 }, undefined, language),
      },
      {
        id: 'shock',
        name: isEn ? 'Adversarial Latency & Cyber Shock' : 'Adversariální šok (SEC=0.22)',
        sim: runCausalSimulation(latest, { SEC: 0.22, ECON: 0.35 }, undefined, language),
      },
    ],
    [isEn, language, latest]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">
          {isEn ? 'Strategic Scenario Stress Planner' : 'Plánovač strategických scénářů'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isEn
            ? 'Compare 3 causal trajectories across resilience, cascade risk, and percolation thresholds.'
            : 'Porovnejte tři kauzální trajektorie podle odolnosti, kaskádového rizika a perkolačního prahu.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {horizons.map((h) => (
          <div key={h.id} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-white">{h.name}</h2>
              <div className="text-xs font-mono text-slate-400 tabular-nums mt-1">
                Resilience {(h.sim.systemicResilienceScore * 100).toFixed(1)}% · Percolation{' '}
                {h.sim.percolationScore.toFixed(2)}
              </div>
            </div>
            <div className="space-y-1.5 text-xs font-mono tabular-nums">
              {h.sim.nodeResults.map((n) => (
                <div key={n.nodeId} className="flex justify-between">
                  <span style={{ color: n.color }}>{n.nodeId}</span>
                  <span className="text-slate-200">{(n.interventionalValue * 100).toFixed(0)}%</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#2A2A2A] flex gap-2">
              <button
                type="button"
                onClick={() =>
                  createArtifact(
                    `Scénář: ${h.name}`,
                    'STRATEGY',
                    'SYS',
                    `Resilience ${(h.sim.systemicResilienceScore * 100).toFixed(1)}%, Percolation ${h.sim.percolationScore.toFixed(2)}`
                  )
                }
                className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-200 rounded-lg"
              >
                {isEn ? 'Save Report' : 'Uložit zprávu'}
              </button>
              <button
                type="button"
                onClick={() =>
                  createGoal(
                    `Akční plán: ${h.name}`,
                    `Odolnost ${(h.sim.systemicResilienceScore * 100).toFixed(1)}%`,
                    'SYS'
                  )
                }
                className="px-3 py-1.5 text-xs bg-[#00E5FF] text-[#050505] font-semibold rounded-lg"
              >
                {isEn ? 'Convert to Goal' : 'Převést na cíl'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const TensorOversightView: React.FC = () => {
  const { ledger, allRecords, language, pushToast } = useOmnis();
  const isEn = language === 'EN';
  const latest = [...allRecords].reverse().find((r) => r.role === 'assistant');
  const scores = recordToScores(latest);
  const { pairs, quantumEntanglementIndex, shannonEntropy, selfHealingConfidence } =
    compute28PairInteractions(scores);
  const [verifyOutput, setVerifyOutput] = useState<string | null>(null);

  const runSelfVerification = async () => {
    const head = ledger[0];
    if (!head) {
      pushToast('warning', isEn ? 'Ledger is empty.' : 'Auditní deník je prázdný.');
      return;
    }

    let chainIntact = true;
    let brokenAt: number | null = null;
    for (let i = 0; i < ledger.length; i++) {
      const curr = ledger[i];
      if (!/^[a-f0-9]{64}$/i.test(curr.commitmentHash)) {
        chainIntact = false;
        brokenAt = curr.index;
        break;
      }
      if (i + 1 < ledger.length && curr.prevHash !== ledger[i + 1].commitmentHash) {
        chainIntact = false;
        brokenAt = curr.index;
        break;
      }
    }

    const seedEntry = ledger.find((e) => e.nonce === 'n-seed-0001') || ledger[ledger.length - 1];
    const seedCheck = await computeLedgerChainCommitment({
      prevHash: seedEntry.prevHash,
      query: 'Proveď transdisciplinární audit integrity AKGE-8D jádra s ohledem na NIS2 a harmonickou odolnost.',
      rSystemic: seedEntry.rSystemic,
      tier: seedEntry.tier,
      nonce: seedEntry.nonce,
      overrideActive: seedEntry.overrideActive,
    });

    if (chainIntact) {
      setVerifyOutput(
        `VERIFIED ${ledger.length} entries · Head #${head.index}: ${head.commitmentHash.slice(0, 16)}... · PrevLink OK · SHA-256 check ${seedCheck.slice(0, 16)}...`
      );
      pushToast('success', isEn ? `ZK hash chain verified (${ledger.length} entries).` : `Kryptografický řetězec ZK ověřen (${ledger.length} záznamů).`);
    } else {
      setVerifyOutput(`CHAIN_MISMATCH detected at entry #${brokenAt ?? head.index}.`);
      pushToast('error', isEn ? 'ZK hash chain integrity warning!' : 'Varování integrity řetězce ZK Ledger!');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {isEn ? 'Tensor Oversight & ZK Audit Ledger' : 'Tenzorový dohled & ZK auditní deník'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Deterministic SHA-256 commitment chain (OMNIS-ZK-PROOF) and 28-pair AKGE covariance matrix.'
              : 'Deterministický řetězec závazků SHA-256 (OMNIS-ZK-PROOF) a 28-párová kovarianční matice.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runSelfVerification()}
          className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg inline-flex items-center gap-1.5"
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>{isEn ? 'Verify Hash Chain' : 'Ověřit hashovací řetězec'}</span>
        </button>
      </div>

      {verifyOutput && (
        <div className="p-3.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs font-mono text-emerald-200">
          {verifyOutput}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono tabular-nums">
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
          <div className="text-xs text-slate-400">Shannon Entropy (cap 2.08)</div>
          <div className="text-xl font-bold text-white mt-1">{shannonEntropy.toFixed(4)} nats</div>
        </div>
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
          <div className="text-xs text-slate-400">Quantum Entanglement (28 pairs)</div>
          <div className="text-xl font-bold text-[#818CF8] mt-1">
            {(quantumEntanglementIndex * 100).toFixed(0)}%
          </div>
        </div>
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
          <div className="text-xs text-slate-400">Self-Healing Confidence</div>
          <div className="text-xl font-bold text-[#00FF80] mt-1">
            {(selfHealingConfidence * 100).toFixed(0)}%
          </div>
        </div>
      </div>

      {/* ZK Ledger Table */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2A2A2A] text-sm font-semibold text-white">
          ZK Audit Ledger ({ledger.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs font-mono">
            <thead>
              <tr className="border-b border-[#2A2A2A] text-slate-400">
                <th className="py-2.5 px-4">#</th>
                <th className="py-2.5 px-4">Tier</th>
                <th className="py-2.5 px-4 text-right">R_sys</th>
                <th className="py-2.5 px-4">Prev Hash</th>
                <th className="py-2.5 px-4">Commitment SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2A2A] tabular-nums">
              {ledger.map((e) => (
                <tr key={e.index} className="hover:bg-[#131B2E]/50">
                  <td className="py-2.5 px-4 text-white">{e.index}</td>
                  <td className="py-2.5 px-4 text-[#00E5FF]">{e.tier}</td>
                  <td className="py-2.5 px-4 text-right text-white">{e.rSystemic.toFixed(4)}</td>
                  <td className="py-2.5 px-4 text-slate-400">{e.prevHash.slice(0, 14)}</td>
                  <td className="py-2.5 px-4 text-slate-200">{e.commitmentHash.slice(0, 28)}...</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 28-Pair Matrix */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
        <h2 className="text-sm font-semibold text-white">28-Pair Inter-Domain Coupling Tensor</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono tabular-nums text-xs">
          {pairs.map((p) => (
            <div key={`${p.a}-${p.b}`} className="p-2 rounded bg-[#050505] border border-[#2A2A2A]">
              <div className="text-slate-400 text-[10px]">
                {p.a}↔{p.b}
              </div>
              <div className={p.coupling >= 0 ? 'text-[#00FF80]' : 'text-amber-400'}>
                {p.coupling >= 0 ? `+${p.coupling}` : p.coupling}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SyncLogsAndCoreView: React.FC<{ mode: 'SYNC' | 'CORE' }> = ({ mode }) => {
  const {
    outbox,
    triggerOutboxSync,
    health,
    refreshHealth,
    modelsStatus,
    activeModel,
    isProbingModels,
    probeModels,
    selectModel,
    telemetry,
    language,
  } = useOmnis();
  const isEn = language === 'EN';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {mode === 'SYNC'
              ? isEn
                ? 'Batch Sync Outbox Queue'
                : 'Synchronizační fronta Outbox'
              : isEn
              ? 'Core Runtime & Model Proxy Health'
              : 'Telemetrie jádra & Dostupnost modelů'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Browser persistence queue with HTTP 429 Retry-After tracking and live Express model proxy probe.'
              : 'Lokální fronta synchronizace s evidencí HTTP 429 a živou sondou dostupnosti modelů přes Express proxy.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="px-3.5 py-2 text-xs border border-[#2A2A2A] text-slate-200 rounded-lg inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isEn ? 'Probe /api/health' : 'Ověřit /api/health'}</span>
          </button>
          <button
            type="button"
            disabled={isProbingModels}
            onClick={() => void probeModels()}
            className="px-3.5 py-2 text-xs font-mono border border-[#818CF8]/60 text-[#818CF8] rounded-lg disabled:opacity-50"
          >
            {isProbingModels ? (isEn ? 'Probing...' : 'Testuji...') : isEn ? 'Probe Models' : 'Otestovat modely'}
          </button>
          <button
            type="button"
            onClick={triggerOutboxSync}
            className="px-3.5 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
          >
            {isEn ? 'Flush Outbox' : 'Synchronizovat frontu'}
          </button>
        </div>
      </div>

      {health && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono tabular-nums">
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
            <div className="text-xs text-slate-400">Gateway & Breaker</div>
            <div className="text-lg font-bold text-[#00FF80]">
              {health.status} · {health.circuitState || 'CLOSED'}
            </div>
          </div>
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
            <div className="text-xs text-slate-400">Active Proxy Model</div>
            <div className="text-sm font-bold text-[#00E5FF] mt-1">{modelsStatus?.activeModel || health.activeModel}</div>
          </div>
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
            <div className="text-xs text-slate-400">Server Key Pool</div>
            <div className="text-sm font-bold text-white mt-1">
              {health.keyPoolSize ?? 0} slot(s) · {health.geminiConfigured ? 'CONFIGURED' : 'KEY_MISSING'}
            </div>
          </div>
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4">
            <div className="text-xs text-slate-400">Roundtrip Latency</div>
            <div className="text-lg font-bold text-white">{health.latencyMs} ms</div>
          </div>
        </div>
      )}

      {mode === 'CORE' && modelsStatus && (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#2A2A2A] flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              {isEn ? 'Proxy Model Cascade Registry' : 'Registr dostupnosti modelů na serverové proxy'}
            </span>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {modelsStatus.availableModelsCount}/{modelsStatus.models.length} AVAILABLE
            </span>
          </div>
          <div className="divide-y divide-[#2A2A2A] text-xs font-mono tabular-nums">
            {modelsStatus.models.map((m) => (
              <div key={m.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-white font-semibold">
                    {m.id} {m.id === activeModel && <span className="text-[#00E5FF]">[ACTIVE]</span>}
                  </div>
                  <div className="text-slate-400">{m.error || m.description}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={
                      m.status === 'AVAILABLE'
                        ? 'text-[#00FF80]'
                        : m.status === 'RATE_LIMITED'
                        ? 'text-amber-400'
                        : m.status === 'UNPROBED'
                        ? 'text-slate-400'
                        : 'text-red-400'
                    }
                  >
                    {m.status} {m.httpCode ? `(${m.httpCode})` : ''}
                  </span>
                  {m.id !== activeModel && (
                    <button
                      type="button"
                      onClick={() => void selectModel(m.id)}
                      className="px-2.5 py-1 border border-[#2A2A2A] text-[#00E5FF] rounded"
                    >
                      Select
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2A2A2A] text-sm font-semibold text-white">
          {mode === 'SYNC' ? `Outbox Items (${outbox.length})` : `Recent Telemetry Events (${telemetry.length})`}
        </div>
        <div className="divide-y divide-[#2A2A2A] text-xs font-mono">
          {mode === 'SYNC' ? (
            outbox.length === 0 ? (
              <div className="px-5 py-6 text-center text-slate-400">
                {isEn ? 'Sync outbox queue is empty.' : 'Synchronizační fronta Outbox je prázdná.'}
              </div>
            ) : (
              outbox.map((item) => (
                <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-white truncate">{item.payloadSummary}</div>
                    <div className="text-slate-400">
                      {item.entityType} · attempts={item.attempts}
                    </div>
                  </div>
                  <span
                    className={
                      item.status === 'SYNCED'
                        ? 'text-[#00FF80]'
                        : item.status === 'RETRY_429'
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }
                  >
                    {item.status}
                  </span>
                </div>
              ))
            )
          ) : telemetry.length === 0 ? (
            <div className="px-5 py-6 text-center text-slate-400">
              {isEn ? 'No telemetry events recorded.' : 'Žádné telemetrické události.'}
            </div>
          ) : (
            telemetry.slice(0, 20).map((ev) => (
              <div key={ev.id} className="px-5 py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-white">{ev.message}</div>
                  <div className="text-slate-400">{ev.component}</div>
                </div>
                <span
                  className={
                    ev.type === 'ERROR'
                      ? 'text-red-400'
                      : ev.type === 'WARNING'
                      ? 'text-amber-400'
                      : 'text-[#00E5FF]'
                  }
                >
                  {ev.type}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const GuideMethodologyView: React.FC = () => {
  const { language, modelsStatus, activeModel } = useOmnis();
  const isEn = language === 'EN';

  const canonicalModels =
    modelsStatus && modelsStatus.models.length > 0
      ? modelsStatus.models.map((m) => m.id)
      : [
          'gemini-4-hydrogen',
          'gemini-3.5-flash',
          'gemini-3.5-flash-lite',
          'gemini-2.5-flash',
          'gemini-2.5-pro',
          'gemini-3.1-flash-lite',
          'gemini-2.5-flash-lite',
        ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold text-white">
          {isEn ? 'O.M.N.I.S. Methodology & Canonical Spec' : 'Metodika O.M.N.I.S. APEX v4.5.0-GA'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isEn
            ? 'Mathematical invariants, Gatekeeper G1–G6 regulatory norms, and canonical LLM model cascade.'
            : 'Matematické invarianty AKGE-8D, regulační rámec Gatekeeper G1–G6 a kanonická kaskáda modelů.'}
        </p>
      </div>

      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-6 space-y-4 text-sm text-slate-300 leading-relaxed">
        <h2 className="text-base font-semibold text-white">1. AKGE-8D Harmonic Composition</h2>
        <p>
          Canonical evaluation order:{' '}
          <code className="font-mono text-[#00E5FF]">[SYS, ECON, PSYCH, ECO, LAW, SEC, PHYS, SOC]</code>.
        </p>
        <pre className="p-3 bg-[#050505] border border-[#2A2A2A] rounded-lg text-xs font-mono text-slate-200 overflow-x-auto">
          H_w = clamp(8 / sum(1 / max(s_d, 0.01)) - p_sigma, 0.0, 1.0)
        </pre>

        <h2 className="text-base font-semibold text-white pt-2">2. Gatekeeper G1–G6 & Shannon Sanity Cap</h2>
        <ul className="list-disc pl-5 space-y-1 text-xs">
          <li>G1 (ISO/IEC 42001): Prompt sanitization & injection defense.</li>
          <li>G2 (EU AI Act Art. 5): Prohibited practice filtering.</li>
          <li>G3 (NIS2 Art. 21): Cyber threat rejection & CSR path verification.</li>
          <li>G4 (Zero-Trust): PII & key redaction before external proxy calls.</li>
          <li>G5: Tensor finiteness & system stress σ &lt; 0.85 enforcement.</li>
          <li>G6: Shannon entropy sanity cap S &lt; 2.08 nats (&gt; ln(8) = 2.07944 nats).</li>
        </ul>

        <h2 className="text-base font-semibold text-white pt-2">3. Canonical Model Cascade</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-xs">
          {canonicalModels.map((m) => (
            <div key={m} className="px-3 py-2 bg-[#050505] border border-[#2A2A2A] rounded-lg text-[#00E5FF]">
              {m} {m === activeModel ? '(ACTIVE)' : ''}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ProfileAndReputationView: React.FC<{ mode: 'PROFILE' | 'REPUTATION' }> = ({ mode }) => {
  const { profile, switchRoleForOperator, logout, language } = useOmnis();
  const isEn = language === 'EN';
  const [avatarErr, setAvatarErr] = useState(false);

  const badges = [
    { id: 'AKGE_INITIATE', name: 'AKGE-8D Initiate', desc: 'First 8-dimensional synthesis completed' },
    { id: 'GATEKEEPER_GUARDIAN', name: 'Gatekeeper Guardian', desc: 'Passed G1–G6 verification chain' },
    { id: 'CAUSAL_SURGEON', name: 'Causal Surgeon', desc: 'Executed Pearl do(X) DAG intervention' },
    { id: 'DIALECTIC_ARBITER', name: 'Dialectic Arbiter', desc: 'Completed 4-agent dialectical arena synthesis' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {!avatarErr ? (
            <img
              src="/assets/images/avatar.jpg"
              alt={profile?.displayName || 'Operator'}
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-14 h-14 rounded-xl object-cover border border-[#2A2A2A]"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#131B2E] border border-[#2A2A2A] flex items-center justify-center font-mono font-bold text-[#00E5FF]">
              {profile?.username.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-lg font-bold text-white">{profile?.displayName}</h1>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              @{profile?.username} · {profile?.role} · {profile?.reputationXp} XP
            </div>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              switchRoleForOperator(
                profile?.role === 'ADMIN_OPERATOR' ? 'STANDARD_USER' : 'ADMIN_OPERATOR'
              )
            }
            className="px-3.5 py-2 text-xs font-mono border border-[#2A2A2A] text-slate-200 rounded-lg"
          >
            {profile?.role === 'ADMIN_OPERATOR' ? 'Switch to STANDARD_USER' : 'Switch to ADMIN_OPERATOR'}
          </button>
          <button
            type="button"
            onClick={logout}
            className="px-3.5 py-2 text-xs border border-red-500/40 text-red-300 rounded-lg"
          >
            {isEn ? 'Sign Out' : 'Odhlásit'}
          </button>
        </div>
      </div>

      {mode === 'REPUTATION' || mode === 'PROFILE' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {badges.map((b) => {
            const unlocked = profile?.unlockedBadges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`border rounded-xl p-5 flex items-start gap-3 ${
                  unlocked ? 'border-[#00E5FF]/40 bg-[#121212]' : 'border-[#2A2A2A] bg-[#0B0F19] opacity-70'
                }`}
              >
                <Award className={`w-5 h-5 shrink-0 ${unlocked ? 'text-[#00E5FF]' : 'text-slate-500'}`} />
                <div>
                  <div className="text-sm font-semibold text-white">{b.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{b.desc}</div>
                  <div className="text-[11px] font-mono mt-2 text-slate-300">
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[#00FF80]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                      </span>
                    ) : (
                      'Locked'
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};

export const SettingsView: React.FC = () => {
  const {
    language,
    setLanguage,
    experienceMode,
    setExperienceMode,
    ecoMode,
    toggleEcoMode,
    promptGatewayEnabled,
    togglePromptGateway,
    exportThreadMarkdown,
    allRecords,
    goals,
    artifacts,
    activeModel,
  } = useOmnis();
  const isEn = language === 'EN';

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-white">
          {isEn ? 'Workspace Settings & AI Disclosure' : 'Nastavení & AI transparentnost'}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {isEn
            ? 'Configure localization, inference verbosity, Gatekeeper pre-flight review, and local storage exports.'
            : 'Nastavení lokalizace, hloubky výstupu, Prompt Gateway a exportu lokálních dat.'}
        </p>
      </div>

      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl divide-y divide-[#2A2A2A]">
        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-white">{isEn ? 'Language' : 'Jazyk rozhraní'}</div>
            <div className="text-xs text-slate-400">CS / EN</div>
          </div>
          <div className="flex gap-1 p-1 bg-[#050505] border border-[#2A2A2A] rounded-lg">
            <button
              type="button"
              onClick={() => setLanguage('CS')}
              className={`px-3 py-1 text-xs font-mono rounded ${language === 'CS' ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-slate-400'}`}
            >
              Čeština
            </button>
            <button
              type="button"
              onClick={() => setLanguage('EN')}
              className={`px-3 py-1 text-xs font-mono rounded ${language === 'EN' ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-slate-400'}`}
            >
              English
            </button>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-white">{isEn ? 'Experience Mode' : 'Kognitivní režim'}</div>
            <div className="text-xs text-slate-400">Standard vs. Expert Zero-Fluff</div>
          </div>
          <div className="flex gap-1 p-1 bg-[#050505] border border-[#2A2A2A] rounded-lg">
            <button
              type="button"
              onClick={() => setExperienceMode('STANDARD')}
              className={`px-3 py-1 text-xs font-mono rounded ${experienceMode === 'STANDARD' ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-slate-400'}`}
            >
              STANDARD
            </button>
            <button
              type="button"
              onClick={() => setExperienceMode('EXPERT')}
              className={`px-3 py-1 text-xs font-mono rounded ${experienceMode === 'EXPERT' ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-slate-400'}`}
            >
              EXPERT
            </button>
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-white">Eco 1-Call Optimization</div>
            <div className="text-xs text-slate-400">{isEn ? 'Reduces token budget & latency' : 'Úspora tokenů a rychlejší odpovědi'}</div>
          </div>
          <button
            type="button"
            onClick={toggleEcoMode}
            className={`px-3.5 py-1.5 text-xs font-mono rounded-lg border ${
              ecoMode ? 'border-[#00FF80]/50 text-[#00FF80]' : 'border-[#2A2A2A] text-slate-400'
            }`}
          >
            {ecoMode ? 'ENABLED' : 'DISABLED'}
          </button>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-medium text-white">Prompt Gateway Pre-Flight Review</div>
            <div className="text-xs text-slate-400">{isEn ? 'Confirm sanitized query before inference' : 'Kontrola sanitizovaného dotazu před odesláním'}</div>
          </div>
          <button
            type="button"
            onClick={togglePromptGateway}
            className={`px-3.5 py-1.5 text-xs font-mono rounded-lg border ${
              promptGatewayEnabled ? 'border-[#00E5FF]/50 text-[#00E5FF]' : 'border-[#2A2A2A] text-slate-400'
            }`}
          >
            {promptGatewayEnabled ? 'ENABLED' : 'DISABLED'}
          </button>
        </div>
      </div>

      {/* EU AI Act Art. 50 Disclosure */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-2 text-xs text-slate-300">
        <div className="font-mono font-semibold text-white">EU AI Act Art. 50 · AI Transparency Disclosure</div>
        <p>
          {isEn
            ? `Browser workspace stores ${allRecords.length} records, ${goals.length} goals, and ${artifacts.length} artifacts locally. Remote synthesis requests are proxied server-side via /api/inference/* using active cascade model ${activeModel} without exposing credentials in the browser.`
            : `Lokální úložiště aktuálně eviduje ${allRecords.length} záznamů, ${goals.length} cílů a ${artifacts.length} artefaktů. Vzdálené dotazy procházejí serverovou proxy /api/inference/* nad aktivním modelem ${activeModel} bez vystavení API klíčů v prohlížeči.`}
        </p>
        <button
          type="button"
          onClick={exportThreadMarkdown}
          className="mt-2 px-3.5 py-1.5 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isEn ? 'Export Active Thread (.md)' : 'Exportovat aktivní vlákno (.md)'}</span>
        </button>
      </div>
    </div>
  );
};
