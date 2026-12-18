import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Upload,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Trash2,
  X,
  Loader2,
  Archive,
} from 'lucide-react';
import { DOMAIN_KEYS, DOMAIN_META, recordToScores } from '../engine/akgeKernel';
import { useOmnis } from '../state/OmnisContext';
import { MarkdownOutput, stripMarkdownForSpeech } from '../components/MarkdownOutput';
import type { DomainKey, OmnisRecord } from '../types/omnis';

export const CognitiveChatView: React.FC = () => {
  const {
    profile,
    activeThreadRecords,
    threads,
    activeThreadId,
    isSynthesizing,
    inputQuery,
    setInputQuery,
    selectedDomain,
    setSelectedDomain,
    sendQuery,
    pendingGatewayReview,
    confirmGatewayReview,
    dismissGatewayReview,
    lastGateEvaluation,
    overrideRefusedGate,
    runOcrFromFile,
    clearHistory,
    createArtifact,
    language,
    promptGatewayEnabled,
    togglePromptGateway,
    activeModel,
    modelsStatus,
    selectModel,
    pushToast,
  } = useOmnis();

  const isEn = language === 'EN';
  const [expandedProcess, setExpandedProcess] = useState<Record<string, boolean>>({});
  const [inspectedRecord, setInspectedRecord] = useState<OmnisRecord | null>(null);
  const [reviewText, setReviewText] = useState('');
  const [ocrLoading, setOcrLoading] = useState(false);
  const [speakingRecordId, setSpeakingRecordId] = useState<string | null>(null);
  const [copiedRecordId, setCopiedRecordId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeThread = threads.find((t) => t.id === activeThreadId);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore unmount cleanup error
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!pendingGatewayReview && !inspectedRecord) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedRecord(null);
        setReviewText('');
        dismissGatewayReview();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dismissGatewayReview, inspectedRecord, pendingGatewayReview]);

  const handleOcrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (file.type && !file.type.startsWith('image/')) {
      pushToast('error', isEn ? 'Please select an image file for OCR.' : 'Vyberte prosím obrázek pro OCR extrakci.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      pushToast('error', isEn ? 'Image exceeds 8 MB limit.' : 'Obrázek překračuje limit 8 MB.');
      return;
    }

    setOcrLoading(true);
    try {
      const extracted = await runOcrFromFile(file);
      if (extracted) {
        setInputQuery(inputQuery ? `${inputQuery}\n\n[OCR]: ${extracted}` : extracted);
        pushToast('success', isEn ? 'OCR text extracted into prompt.' : 'OCR text vložen do vstupního pole.');
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'OCR processing error');
    } finally {
      setOcrLoading(false);
    }
  };

  const toggleSpeakRecord = (rec: OmnisRecord) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      pushToast('warning', isEn ? 'Speech synthesis unavailable in this browser.' : 'Hlasový výstup není v tomto prohlížeči podporován.');
      return;
    }
    try {
      if (speakingRecordId === rec.id) {
        window.speechSynthesis.cancel();
        setSpeakingRecordId(null);
        return;
      }
      const cleanText = stripMarkdownForSpeech(rec.content);
      if (!cleanText) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.lang = isEn ? 'en-US' : 'cs-CZ';
      utter.onend = () => setSpeakingRecordId((cur) => (cur === rec.id ? null : cur));
      utter.onerror = () => setSpeakingRecordId((cur) => (cur === rec.id ? null : cur));
      setSpeakingRecordId(rec.id);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingRecordId(null);
      pushToast('warning', isEn ? 'Speech synthesis failed to start.' : 'Nepodařilo se spustit hlasové čtení.');
    }
  };

  const copyRecordOutput = async (rec: OmnisRecord) => {
    try {
      await navigator.clipboard.writeText(rec.content);
      setCopiedRecordId(rec.id);
      pushToast('success', isEn ? 'Response copied to clipboard.' : 'Výstup zkopírován do schránky.');
      setTimeout(() => setCopiedRecordId((cur) => (cur === rec.id ? null : cur)), 1800);
    } catch {
      pushToast('error', isEn ? 'Clipboard access failed.' : 'Kopírování do schránky se nezdařilo.');
    }
  };

  const openGatewayText = pendingGatewayReview
    ? reviewText || pendingGatewayReview.optimizedQuery
    : '';

  return (
    <div className="space-y-5">
      {/* Header & Domain Focus Selector */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold text-white">
            {activeThread?.title || (isEn ? 'Cognitive Chat' : 'Kognitivní konverzace')}
          </h1>
          <div className="text-xs font-mono text-slate-400">
            {activeThreadRecords.length} {isEn ? 'messages' : 'zpráv'} ·{' '}
            {promptGatewayEnabled ? 'Prompt Gateway ON' : 'Prompt Gateway OFF'} ·{' '}
            <span className="text-[#00E5FF]">{activeModel}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {modelsStatus && modelsStatus.models.length > 0 && (
            <select
              aria-label={isEn ? 'Active Proxy Model' : 'Aktivní model proxy'}
              value={activeModel}
              onChange={(e) => void selectModel(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono bg-[#050505] border border-[#2A2A2A] text-[#00E5FF] rounded-lg"
            >
              {modelsStatus.models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                  {m.status === 'AVAILABLE'
                    ? ' (OK)'
                    : m.status === 'RATE_LIMITED'
                    ? ' (429)'
                    : m.status === 'UNAVAILABLE'
                    ? ' (N/A)'
                    : ''}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={togglePromptGateway}
            className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              promptGatewayEnabled
                ? 'border-[#00E5FF]/50 bg-[#00E5FF]/10 text-[#00E5FF]'
                : 'border-[#2A2A2A] bg-[#050505] text-slate-400'
            }`}
          >
            {promptGatewayEnabled ? 'Pre-Flight Review: ON' : 'Pre-Flight Review: OFF'}
          </button>
          <button
            type="button"
            onClick={clearHistory}
            className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-300 hover:text-red-400 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Clear Thread' : 'Vymazat vlákno'}</span>
          </button>
        </div>
      </div>

      {/* Refusal Ladder Banner when Gatekeeper blocked a query */}
      {lastGateEvaluation && !lastGateEvaluation.approved && (
        <div className="border border-amber-500/50 bg-amber-500/10 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="font-mono font-semibold text-amber-300">
                Gatekeeper {lastGateEvaluation.refusingGate} Refusal
              </div>
              <div className="text-slate-200">{lastGateEvaluation.refusalReason}</div>
            </div>
          </div>
          {profile?.role === 'ADMIN_OPERATOR' && (
            <button
              type="button"
              onClick={overrideRefusedGate}
              className="px-3 py-1.5 text-xs font-mono font-semibold bg-amber-400 text-[#050505] rounded-lg whitespace-nowrap shrink-0"
            >
              Executive Override
            </button>
          )}
        </div>
      )}

      {/* Domain Focus Segmented Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {DOMAIN_KEYS.map((dom) => {
          const active = selectedDomain === dom;
          return (
            <button
              key={dom}
              type="button"
              onClick={() => setSelectedDomain(dom)}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                  : 'border-[#2A2A2A] bg-[#121212] text-slate-400 hover:text-white'
              }`}
            >
              {dom}
            </button>
          );
        })}
      </div>

      {/* Messages Feed */}
      <div className="space-y-4">
        {activeThreadRecords.length === 0 ? (
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-10 text-center space-y-2">
            <div className="text-sm font-medium text-white">
              {isEn ? 'No cognitive records in this thread yet' : 'V tomto vlákně zatím nejsou žádné záznamy'}
            </div>
            <p className="text-xs text-slate-400">
              {isEn
                ? 'Submit a prompt below or upload an image for OCR semantic extraction.'
                : 'Odešlete dotaz níže nebo nahrajte obrázek pro sémantickou OCR extrakci.'}
            </p>
          </div>
        ) : (
          activeThreadRecords.map((rec) => {
            const isUser = rec.role === 'user';
            const processOpen = Boolean(expandedProcess[rec.id]);
            const scores = recordToScores(rec);

            return (
              <article
                key={rec.id}
                className={`border rounded-xl p-5 space-y-3 ${
                  isUser ? 'border-[#233048] bg-[#131B2E]' : 'border-[#2A2A2A] bg-[#121212]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400 tabular-nums">
                    <span className={isUser ? 'text-[#00E5FF] font-semibold' : 'text-[#818CF8] font-semibold'}>
                      {isUser ? profile?.username || 'Operator' : 'O.M.N.I.S. APEX'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{rec.domain}</span>
                    <span aria-hidden="true">·</span>
                    <span>H_w {(rec.compositeScore * 100).toFixed(1)}%</span>
                    {rec.modelUsed ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#00E5FF]">{rec.modelUsed}</span>
                      </>
                    ) : null}
                    {rec.latencyMs ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{rec.latencyMs} ms</span>
                      </>
                    ) : null}
                  </div>

                  {!isUser && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyRecordOutput(rec)}
                        className="p-1.5 text-slate-400 hover:text-[#00E5FF] border border-[#2A2A2A] rounded-md"
                        title={isEn ? 'Copy response' : 'Kopírovat odpověď'}
                      >
                        {copiedRecordId === rec.id ? (
                          <Check className="w-3.5 h-3.5 text-[#00FF80]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSpeakRecord(rec)}
                        className={`p-1.5 border rounded-md ${
                          speakingRecordId === rec.id
                            ? 'text-[#00E5FF] border-[#00E5FF]/50 bg-[#00E5FF]/10'
                            : 'text-slate-400 hover:text-white border-[#2A2A2A]'
                        }`}
                        title={
                          speakingRecordId === rec.id
                            ? isEn
                              ? 'Stop reading'
                              : 'Zastavit čtení'
                            : isEn
                            ? 'Read aloud'
                            : 'Přečíst nahlas'
                        }
                      >
                        {speakingRecordId === rec.id ? (
                          <VolumeX className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          createArtifact(
                            isEn
                              ? `Synthesis ${rec.domain} (${new Date(rec.timestamp).toLocaleTimeString()})`
                              : `Syntéza ${rec.domain} (${new Date(rec.timestamp).toLocaleTimeString()})`,
                            'STRATEGY',
                            (DOMAIN_KEYS.includes(rec.domain as DomainKey) ? rec.domain : 'SYS') as DomainKey,
                            rec.content
                          )
                        }
                        className="p-1.5 text-slate-400 hover:text-[#00E5FF] border border-[#2A2A2A] rounded-md"
                        title={isEn ? 'Save as Artifact' : 'Uložit jako artefakt'}
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setInspectedRecord(rec)}
                        className="px-2.5 py-1 text-xs font-mono border border-[#2A2A2A] text-slate-300 hover:text-[#00E5FF] rounded-md whitespace-nowrap shrink-0"
                      >
                        {isEn ? '8D Breakdown' : '8D Vektor'}
                      </button>
                    </div>
                  )}
                </div>

                {isUser ? (
                  <div className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                    {rec.content}
                  </div>
                ) : (
                  <MarkdownOutput content={rec.content} className="text-sm text-slate-100" />
                )}

                {/* Mini 8D Vector Strip */}
                {!isUser && (
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 pt-2 border-t border-[#2A2A2A]">
                    {DOMAIN_KEYS.map((k) => (
                      <div key={k} className="text-center font-mono tabular-nums">
                        <div className="text-[10px] text-slate-400">{k}</div>
                        <div className="text-xs font-semibold" style={{ color: DOMAIN_META[k].color }}>
                          {Math.round(scores[k] * 100)}%
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {rec.cognitiveProcess && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedProcess((prev) => ({ ...prev, [rec.id]: !prev[rec.id] }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 hover:text-white"
                    >
                      {processOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{isEn ? 'Cognitive Reasoning Trace' : 'Kognitivní proces odůvodnění'}</span>
                    </button>
                    {processOpen && (
                      <pre className="mt-2 p-3 bg-[#050505] border border-[#2A2A2A] rounded-lg text-xs font-mono text-slate-300 whitespace-pre-wrap">
                        {rec.cognitiveProcess}
                      </pre>
                    )}
                  </div>
                )}

                {rec.followUpQuestions && rec.followUpQuestions.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {rec.followUpQuestions.map((fq, idx) => (
                      <button
                        key={`${idx}-${fq}`}
                        type="button"
                        onClick={() => void sendQuery(fq, true)}
                        className="px-2.5 py-1 text-xs border border-[#2A2A2A] bg-[#050505] text-slate-300 hover:text-[#00E5FF] rounded-md text-left"
                      >
                        {fq}
                      </button>
                    ))}
                  </div>
                )}

                {rec.zkCommitmentHash && (
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    ZK-SHA256: {rec.zkCommitmentHash}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {/* Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuery();
        }}
        className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-3"
      >
        <textarea
          rows={3}
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          placeholder={
            isEn
              ? `Ask O.M.N.I.S. (focus domain ${selectedDomain})...`
              : `Zadejte dotaz pro O.M.N.I.S. (aktivní doména ${selectedDomain})...`
          }
          className="w-full px-3.5 py-2.5 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleOcrFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={ocrLoading}
              className="px-3 py-2 text-xs border border-[#2A2A2A] text-slate-300 hover:text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {ocrLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{isEn ? 'OCR Image Upload' : 'Nahrát obrázek (OCR)'}</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={!inputQuery.trim() || isSynthesizing}
            className="px-5 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg hover:bg-[#33ECFF] disabled:opacity-40 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {isSynthesizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{isSynthesizing ? (isEn ? 'Synthesizing...' : 'Syntetizuji...') : isEn ? 'Send Query' : 'Odeslat dotaz'}</span>
          </button>
        </div>
      </form>

      {/* Pre-Flight Prompt Gateway Review Modal */}
      {pendingGatewayReview && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#121212] border border-[#2A2A2A] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-[#00FF80]" />
                <span>{isEn ? 'Prompt Gateway G1–G6 Verification' : 'Kontrola Prompt Gateway G1–G6'}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReviewText('');
                  dismissGatewayReview();
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs font-mono text-slate-400 tabular-nums">
              Entropy S = {pendingGatewayReview.evaluation.shannonEntropy.toFixed(4)} nats · Chain{' '}
              {pendingGatewayReview.evaluation.chainCommitmentHash}
            </div>

            <textarea
              rows={4}
              value={openGatewayText}
              onChange={(e) => setReviewText(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#050505] border border-[#2A2A2A] rounded-lg text-white focus:outline-none focus:border-[#00E5FF]"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReviewText('');
                  dismissGatewayReview();
                }}
                className="px-4 py-2 text-xs border border-[#2A2A2A] text-slate-300 rounded-lg"
              >
                {isEn ? 'Cancel' : 'Zrušit'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalPrompt = openGatewayText;
                  setReviewText('');
                  void confirmGatewayReview(finalPrompt);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
              >
                {isEn ? 'Confirm & Synthesize' : 'Potvrdit a odeslat'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8D Record Breakdown Modal */}
      {inspectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setInspectedRecord(null)}
        >
          <div
            className="w-full max-w-lg bg-[#121212] border border-[#2A2A2A] rounded-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">
                {isEn ? '8D Tensor Vector Breakdown' : 'Detailní rozpad 8D tenzoru'}
              </h3>
              <button
                type="button"
                onClick={() => setInspectedRecord(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {DOMAIN_KEYS.map((dom) => {
                const val = recordToScores(inspectedRecord)[dom];
                return (
                  <div key={dom} className="space-y-1">
                    <div className="flex justify-between text-xs font-mono tabular-nums">
                      <span style={{ color: DOMAIN_META[dom].color }}>
                        {dom} · {isEn ? DOMAIN_META[dom].labelEn : DOMAIN_META[dom].labelCs}
                      </span>
                      <span className="text-white">{Math.round(val * 100)}%</span>
                    </div>
                    <div className="h-1.5 bg-[#050505] rounded overflow-hidden">
                      <div
                        className="h-full rounded"
                        style={{ width: `${Math.round(val * 100)}%`, backgroundColor: DOMAIN_META[dom].color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
