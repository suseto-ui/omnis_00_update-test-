import React, { useState } from 'react';
import {
  Shield,
  Activity,
  Terminal,
  Trash2,
  Download,
  Loader2,
  Zap,
  RefreshCw,
  X,
} from 'lucide-react';
import { DOMAIN_KEYS, DOMAIN_META, recordToScores } from '../engine/akgeKernel';
import { useOmnis } from '../state/OmnisContext';
import { MarkdownOutput } from '../components/MarkdownOutput';
import type { DomainKey, OmnisTab } from '../types/omnis';

export const AdminHubView: React.FC<{ initialFocus?: OmnisTab }> = ({ initialFocus }) => {
  const {
    profile,
    allRecords,
    telemetry,
    clearTelemetry,
    analyzeTelemetryEvent,
    clearTelemetryAnalysis,
    isAnalyzingTelemetry,
    telemetryAnalysis,
    circuitBreaker,
    toggleCircuitBreaker,
    chaosMode,
    toggleChaosMode,
    outbox,
    triggerOutboxSync,
    purgeSyncedRecords,
    exportCertifiedAuditReport,
    systemPromptOverride,
    setSystemPromptOverride,
    simScores,
    setSimScores,
    logTelemetry,
    health,
    refreshHealth,
    modelsStatus,
    activeModel,
    isProbingModels,
    lastCascadePing,
    probeModels,
    selectModel,
    toggleAutoFallback,
    resetAllBreakers,
    runCascadePing,
    language,
    setActiveTab,
    sendQuery,
  } = useOmnis();

  const isEn = language === 'EN';

  const defaultSection =
    initialFocus === 'NODES'
      ? 'NODES'
      : initialFocus === 'TELEMETRY'
      ? 'TELEMETRY'
      : initialFocus === 'TEST_SEMANTIC'
      ? 'SEMANTIC'
      : initialFocus === 'DEV_PROMPT_LAB'
      ? 'PROMPT_LAB'
      : initialFocus === 'PRODUCTION_AUDIT'
      ? 'AUDIT'
      : initialFocus === 'APEX_DASHBOARD'
      ? 'APEX'
      : 'HEALTH';

  const [section, setSection] = useState<string>(defaultSection);

  if (profile?.role !== 'ADMIN_OPERATOR') {
    return (
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-10 text-center space-y-2">
        <div className="text-base font-semibold text-white">
          {isEn ? 'Access Denied: ADMIN_OPERATOR role required' : 'Přístup odepřen: Vyžadována role ADMIN_OPERATOR'}
        </div>
        <p className="text-xs text-slate-400">
          {isEn
            ? 'Switch workspace role in the sidebar or Profile view to unlock Operator Console.'
            : 'Přepněte roli v postranním panelu nebo v Profilu operátora.'}
        </p>
      </div>
    );
  }

  const syncedCount = allRecords.filter((r) => r.isSyncedToPostgres).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {isEn ? 'O.M.N.I.S. Admin Operator Console' : 'Administrační konzole O.M.N.I.S.'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Resilience controls, forensic AI telemetry analyzer, NIS2 audit export, and prompt lab.'
              : 'Řízení odolnosti, forenzní AI analyzátor telemetrie, certifikovaný NIS2 audit a prompt lab.'}
          </p>
        </div>

        <button
          type="button"
          onClick={exportCertifiedAuditReport}
          className="px-4 py-2 text-xs font-semibold bg-[#818CF8] text-[#050505] rounded-lg inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isEn ? 'Export Certified Audit' : 'Export certifikovaného auditu'}</span>
        </button>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#121212] border border-[#2A2A2A] rounded-xl">
        {[
          { id: 'HEALTH', label: 'DB & Sync Health' },
          { id: 'MODELS', label: 'Model Proxy & Vault' },
          { id: 'STABILITY', label: 'Circuit Breaker & Chaos' },
          { id: 'TELEMETRY', label: 'Forensic Telemetry' },
          { id: 'PROMPT_LAB', label: 'Dev Prompt Lab' },
          { id: 'SEMANTIC', label: 'Semantic Weights' },
          { id: 'NODES', label: 'Cognitive Nodes' },
          { id: 'AUDIT', label: 'NIS2 & AI Act Audit' },
          { id: 'APEX', label: 'APEX Telemetry' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`px-3 py-1.5 text-xs font-mono rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              section === tab.id ? 'bg-[#1E293B] text-[#00E5FF]' : 'text-slate-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {section === 'HEALTH' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
            <div className="text-sm font-semibold text-white">Local Store & Sync Outbox</div>
            <div className="grid grid-cols-3 gap-3 text-center font-mono tabular-nums text-xs">
              <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
                <div className="text-slate-400">Records</div>
                <div className="text-lg font-bold text-white">{allRecords.length}</div>
              </div>
              <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
                <div className="text-slate-400">Synced</div>
                <div className="text-lg font-bold text-[#00FF80]">{syncedCount}</div>
              </div>
              <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
                <div className="text-slate-400">Outbox</div>
                <div className="text-lg font-bold text-[#00E5FF]">{outbox.length}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={triggerOutboxSync}
                className="px-3.5 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
              >
                Flush Sync Queue
              </button>
              <button
                type="button"
                onClick={purgeSyncedRecords}
                className="px-3.5 py-2 text-xs border border-red-500/40 text-red-300 rounded-lg inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Prune Synced History</span>
              </button>
            </div>
          </div>

          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-white">Server Proxy Gateway</div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSection('MODELS')}
                  className="text-xs font-mono text-[#818CF8] hover:underline"
                >
                  Models Matrix →
                </button>
                <button
                  type="button"
                  onClick={() => void refreshHealth()}
                  className="text-xs font-mono text-[#00E5FF] inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
            </div>
            <div className="space-y-1.5 text-xs font-mono text-slate-300 tabular-nums">
              <div>Status: {health?.status || 'UNKNOWN'}</div>
              <div>Version: {health?.version || '4.5.0-GA'}</div>
              <div>Active Model: {health?.activeModel || activeModel}</div>
              <div>Auto-Fallback: {health?.autoFallback === false ? 'OFF' : 'ON'}</div>
              <div>Gemini Key Pool: {health?.keyPoolSize ?? 0} slot(s) ({health?.geminiConfigured ? 'CONFIGURED' : 'KEY_MISSING'})</div>
              <div>Server Circuit: {health?.circuitState || 'CLOSED'}</div>
              <div>Latency: {health?.latencyMs ?? '--'} ms</div>
            </div>
          </div>
        </div>
      )}

      {section === 'MODELS' && (
        <div className="space-y-5">
          {/* Controls Header */}
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-white">
                {isEn ? 'Server Vault Model Availability & Cascade Router' : 'Server Vault: Dostupnost modelů & kaskáda proxy'}
              </div>
              <div className="text-xs font-mono text-slate-400 tabular-nums">
                Active: <span className="text-[#00E5FF]">{modelsStatus?.activeModel || activeModel}</span> · Key Pool:{' '}
                {modelsStatus?.keyPoolSize ?? 0} · Server Breaker:{' '}
                <span className={modelsStatus?.breaker?.state === 'OPEN' ? 'text-red-400' : 'text-[#00FF80]'}>
                  {modelsStatus?.breaker?.state || 'CLOSED'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleAutoFallback()}
                className={`px-3 py-2 text-xs font-mono rounded-lg border ${
                  modelsStatus?.autoFallback !== false
                    ? 'border-[#00FF80]/50 text-[#00FF80]'
                    : 'border-[#2A2A2A] text-slate-400'
                }`}
              >
                Auto-Fallback: {modelsStatus?.autoFallback !== false ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                disabled={isProbingModels}
                onClick={() => void probeModels()}
                className="px-3.5 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {isProbingModels ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{isEn ? 'Probe All Models' : 'Otestovat všechny modely'}</span>
              </button>
              <button
                type="button"
                disabled={isProbingModels}
                onClick={() => void runCascadePing()}
                className="px-3.5 py-2 text-xs font-mono border border-[#818CF8]/60 text-[#818CF8] rounded-lg disabled:opacity-50"
              >
                {isEn ? 'Cascade Ping' : 'Ping Kaskády'}
              </button>
              <button
                type="button"
                onClick={() => void resetAllBreakers()}
                className="px-3 py-2 text-xs font-mono border border-[#2A2A2A] text-slate-300 rounded-lg"
              >
                {isEn ? 'Reset Breaker' : 'Reset Jističe'}
              </button>
            </div>
          </div>

          {lastCascadePing && (
            <div className="border border-[#00FF80]/40 bg-[#050505] rounded-xl p-4 text-xs font-mono space-y-2">
              <div className="text-[#00FF80]">
                LAST CASCADE PING OK · {lastCascadePing.model_used} · {lastCascadePing.key_slot_used} ({lastCascadePing.key_masked}) · {lastCascadePing.latency_ms} ms
              </div>
              <MarkdownOutput content={lastCascadePing.content} className="font-sans text-slate-300 text-xs" />
            </div>
          )}

          {/* Zero-Secret Key Slots */}
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
            <div className="text-sm font-semibold text-white">
              {isEn ? 'Zero-Secret Server Key Pool (Masked Previews Only)' : 'Zero-Secret klíčový pool serveru (pouze maskované náhledy)'}
            </div>
            {modelsStatus && modelsStatus.keySlots.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                {modelsStatus.keySlots.map((slot) => (
                  <div key={slot.slotName} className="p-3 bg-[#050505] border border-[#2A2A2A] rounded-lg space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-white font-semibold">{slot.slotName}</span>
                      <span
                        className={
                          slot.status === 'ACTIVE' || slot.status === 'READY'
                            ? 'text-[#00FF80]'
                            : slot.status === 'RATE_LIMITED'
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }
                      >
                        {slot.status}
                      </span>
                    </div>
                    <div className="text-slate-400">
                      {slot.envVar} · {slot.maskedPreview}
                    </div>
                    {slot.lastError && <div className="text-red-300 truncate">{slot.lastError}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs font-mono text-amber-300 bg-[#050505] border border-amber-500/30 rounded-lg p-3">
                {isEn
                  ? 'No GEMINI_API_KEY slots detected in server process.env. Add GEMINI_API_KEY (and optional GEMINI_API_KEY_1..3) to server environment.'
                  : 'V serverovém prostředí není nastaven žádný GEMINI_API_KEY. Doplňte GEMINI_API_KEY (případně GEMINI_API_KEY_1..3) na straně serveru.'}
              </div>
            )}
          </div>

          {/* Model Availability Matrix Table */}
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#2A2A2A] flex items-center justify-between">
              <div className="text-sm font-semibold text-white">
                {isEn ? 'Canonical Gemini Model Availability' : 'Kanonická dostupnost modelů Gemini'}
              </div>
              {modelsStatus?.discoveredUpstreamModels && modelsStatus.discoveredUpstreamModels.length > 0 && (
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  Upstream models.list(): {modelsStatus.discoveredUpstreamModels.length}
                </div>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead>
                  <tr className="border-b border-[#2A2A2A] text-slate-400">
                    <th className="py-2.5 px-4">Model ID</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">HTTP</th>
                    <th className="py-2.5 px-4 text-right">Latency</th>
                    <th className="py-2.5 px-4">Endpoint</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2A2A] tabular-nums">
                  {(modelsStatus?.models || []).map((m) => {
                    const isActive = m.id === (modelsStatus?.activeModel || activeModel);
                    const statusColor =
                      m.status === 'AVAILABLE'
                        ? 'text-[#00FF80]'
                        : m.status === 'RATE_LIMITED'
                        ? 'text-amber-400'
                        : m.status === 'UNPROBED'
                        ? 'text-slate-400'
                        : 'text-red-400';
                    return (
                      <tr key={m.id} className="hover:bg-[#131B2E]/40">
                        <td className="py-2.5 px-4">
                          <div className="text-white font-semibold">
                            {m.id}{' '}
                            {isActive && <span className="text-[#00E5FF]">[ACTIVE]</span>}
                          </div>
                          <div className="text-[11px] text-slate-400">{m.description}</div>
                          {m.error && <div className="text-[11px] text-red-300 mt-0.5">{m.error}</div>}
                        </td>
                        <td className={`py-2.5 px-4 font-semibold ${statusColor}`}>{m.status}</td>
                        <td className="py-2.5 px-4 text-right text-slate-300">{m.httpCode ?? '--'}</td>
                        <td className="py-2.5 px-4 text-right text-slate-300">
                          {m.latencyMs !== null ? `${m.latencyMs} ms` : '--'}
                        </td>
                        <td className="py-2.5 px-4 text-slate-400">{m.viaEndpoint || '--'}</td>
                        <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isProbingModels}
                            onClick={() => void probeModels(m.id)}
                            className="px-2.5 py-1 border border-[#2A2A2A] text-slate-200 hover:border-[#00E5FF] rounded"
                          >
                            Probe
                          </button>
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => void selectModel(m.id)}
                              className="px-2.5 py-1 bg-[#1E293B] text-[#00E5FF] rounded"
                            >
                              Use
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Ping Logs */}
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-[#2A2A2A] text-sm font-semibold text-white">
              {isEn ? 'Recent Proxy Probe & Inference Logs' : 'Historie sond a inferenčních volání proxy'}
            </div>
            <div className="divide-y divide-[#2A2A2A] text-xs font-mono max-h-64 overflow-y-auto tabular-nums">
              {modelsStatus && modelsStatus.pingLogs.length > 0 ? (
                modelsStatus.pingLogs.map((log) => (
                  <div key={log.id} className="px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-slate-400">{new Date(log.timestamp).toLocaleTimeString()}</span> ·{' '}
                      <span className="text-[#00E5FF]">{log.model}</span> ·{' '}
                      <span className="text-slate-300">{log.endpoint}</span> ·{' '}
                      <span className="text-slate-400">{log.details}</span>
                    </div>
                    <div className="shrink-0">
                      <span className={log.status === 'AVAILABLE' ? 'text-[#00FF80]' : 'text-amber-300'}>
                        {log.httpCode ?? '--'} ({log.latencyMs} ms)
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-5 py-4 text-slate-500">
                  {isEn ? 'No probe or proxy inference calls recorded yet.' : 'Zatím nebyly zaznamenány žádné sondy proxy.'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'STABILITY' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
            <div className="text-sm font-semibold text-white inline-flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#00E5FF]" />
              <span>Resilience Circuit Breaker</span>
            </div>
            <p className="text-xs text-slate-400">
              {isEn
                ? 'Manually open or close both client and server proxy circuit breakers.'
                : 'Ruční řízení klientského i serverového pojistného jističe inferenční kaskády.'}
            </p>
            <div className="text-xs font-mono text-slate-400 tabular-nums">
              Client: {circuitBreaker} · Server Proxy: {modelsStatus?.breaker?.state || health?.circuitState || 'CLOSED'}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={toggleCircuitBreaker}
                className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
              >
                {circuitBreaker === 'CLOSED' ? 'Trip Client Breaker (OPEN)' : 'Close Client Breaker'}
              </button>
              <button
                type="button"
                onClick={() => void resetAllBreakers()}
                className="px-4 py-2 text-xs font-mono border border-[#2A2A2A] text-slate-200 rounded-lg"
              >
                Reset Server & Client
              </button>
            </div>
          </div>

          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
            <div className="text-sm font-semibold text-white inline-flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Chaos Engineering Fault Injection</span>
            </div>
            <p className="text-xs text-slate-400">
              {isEn
                ? 'Simulates upstream 503 outage on inference endpoints to verify outbox queuing.'
                : 'Simuluje výpadek HTTP 503 na inferenčním API pro otestování záchytného outboxu.'}
            </p>
            <div className="flex items-center justify-between pt-2">
              <span className="font-mono text-sm text-white">Chaos Mode: {chaosMode ? 'ACTIVE' : 'OFF'}</span>
              <button
                type="button"
                onClick={toggleChaosMode}
                className={`px-4 py-2 text-xs font-semibold rounded-lg ${
                  chaosMode ? 'bg-red-500 text-white' : 'border border-[#2A2A2A] text-slate-200'
                }`}
              >
                {chaosMode ? 'Disable Chaos' : 'Enable Chaos'}
              </button>
            </div>
          </div>
        </div>
      )}

      {section === 'TELEMETRY' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-white">
              System Telemetry Logs ({telemetry.length})
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  logTelemetry(
                    'WARNING',
                    'DIAGNOSTIC_DRILL',
                    'Simulovaná odchylka harmonického prahu na uzlu ECO (0.34 < 0.38).'
                  )
                }
                className="px-3 py-1.5 text-xs border border-amber-500/40 text-amber-300 rounded-lg"
              >
                Simulate Diagnostic Warning
              </button>
              <button
                type="button"
                onClick={clearTelemetry}
                className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-300 rounded-lg"
              >
                Clear Logs
              </button>
            </div>
          </div>

          {telemetryAnalysis && (
            <div className="border border-[#818CF8]/50 bg-[#131B2E] rounded-xl p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="font-mono font-semibold text-[#818CF8]">
                  AI Forensic Root-Cause Diagnosis
                  {telemetryAnalysis.modelUsed ? ` · ${telemetryAnalysis.modelUsed}` : ''}
                </div>
                <button
                  type="button"
                  onClick={clearTelemetryAnalysis}
                  className="text-slate-400 hover:text-white p-0.5"
                  aria-label="Close diagnosis"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-white">Root Cause: {telemetryAnalysis.rootCause}</div>
              <div className="text-slate-300">Severity: {telemetryAnalysis.severityAssessment}</div>
              {telemetryAnalysis.remediationSteps.length > 0 && (
                <ul className="list-disc pl-5 text-slate-300 space-y-0.5">
                  {telemetryAnalysis.remediationSteps.map((s, idx) => (
                    <li key={`${idx}-${s.slice(0, 24)}`}>{s}</li>
                  ))}
                </ul>
              )}
              <div className="text-slate-400">Prevention: {telemetryAnalysis.preventionPolicy}</div>
            </div>
          )}

          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl divide-y divide-[#2A2A2A]">
            {telemetry.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {isEn
                  ? 'Telemetry log is empty. Trigger an action or simulate a diagnostic warning above.'
                  : 'Telemetrický deník je prázdný. Spusťte akci nebo nasimulujte diagnostické varování výše.'}
              </div>
            ) : (
              telemetry.slice(0, 25).map((ev) => (
                <div key={ev.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-mono text-slate-400 tabular-nums">
                      {ev.type} · {ev.component} · {new Date(ev.timestamp).toLocaleTimeString()}
                    </div>
                    <div className="text-slate-200 mt-0.5">{ev.message}</div>
                  </div>
                  <button
                    type="button"
                    disabled={isAnalyzingTelemetry}
                    onClick={() => void analyzeTelemetryEvent(ev)}
                    className="px-3 py-1.5 text-xs font-mono border border-[#2A2A2A] text-[#00E5FF] hover:border-[#00E5FF] rounded-lg inline-flex items-center gap-1.5 shrink-0"
                  >
                    {isAnalyzingTelemetry ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                    <span>AI Diagnose</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {section === 'PROMPT_LAB' && (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Terminal className="w-4 h-4 text-[#00E5FF]" />
            <span>System Instruction Override (Dev Prompt Lab)</span>
          </div>
          <p className="text-xs text-slate-400">
            {isEn
              ? 'Override the system instruction sent to /api/inference/synthesize for prompt engineering experiments.'
              : 'Přepište systémovou instrukci předávanou do /api/inference/synthesize pro experimentální ladění.'}
          </p>
          <textarea
            rows={5}
            value={systemPromptOverride}
            onChange={(e) => setSystemPromptOverride(e.target.value)}
            placeholder="Leave empty to use default O.M.N.I.S. APEX v4.5.0-GA AKGE-8D instruction..."
            className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#050505] border border-[#2A2A2A] rounded-lg text-white"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSystemPromptOverride('')}
              className="px-3.5 py-2 text-xs border border-[#2A2A2A] text-slate-300 rounded-lg"
            >
              Reset Default
            </button>
          </div>
        </div>
      )}

      {section === 'SEMANTIC' && (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
          <div className="text-sm font-semibold text-white">Test Semantic Weights Re-Synthesis</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {DOMAIN_KEYS.map((dom) => (
              <div key={dom} className="p-3 bg-[#050505] border border-[#2A2A2A] rounded-lg space-y-1.5">
                <div className="flex justify-between text-xs font-mono">
                  <span style={{ color: DOMAIN_META[dom].color }}>{dom}</span>
                  <span className="text-white tabular-nums">{Math.round(simScores[dom] * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.01}
                  value={simScores[dom]}
                  onChange={(e) => setSimScores({ ...simScores, [dom]: Number(e.target.value) })}
                  className="w-full accent-[#00E5FF]"
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveTab('CHAT');
              void sendQuery(`Re-syntéza sémantického kontextu s upravenými 8D vahami: ${JSON.stringify(simScores)}`, true);
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg"
          >
            Re-Synthesize Updated Tensor
          </button>
        </div>
      )}

      {section === 'NODES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {DOMAIN_KEYS.map((dom: DomainKey) => {
            const latestScore = allRecords.length > 0 ? recordToScores(allRecords[allRecords.length - 1])[dom] : simScores[dom];
            return (
              <div key={dom} className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between font-mono">
                  <span className="font-semibold text-sm" style={{ color: DOMAIN_META[dom].color }}>
                    {dom}
                  </span>
                  <span className="text-xs text-white tabular-nums">{Math.round(latestScore * 100)}%</span>
                </div>
                <div className="text-xs text-slate-400">{DOMAIN_META[dom].descCs}</div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('CHAT');
                    void sendQuery(`Diagnostika kognitivního uzlu ${dom}`, true);
                  }}
                  className="text-xs text-[#00E5FF] hover:underline pt-1"
                >
                  Inspect Node →
                </button>
              </div>
            );
          })}
        </div>
      )}

      {(section === 'AUDIT' || section === 'APEX') && (
        <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-6 space-y-4">
          <div className="text-base font-semibold text-white">
            {section === 'AUDIT'
              ? 'Production Compliance Audit (NIS2 & EU AI Act)'
              : 'APEX v4.5.0-GA System Telemetry Overview'}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono tabular-nums text-xs">
            <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
              <div className="text-slate-400">Gatekeeper Chain</div>
              <div className="text-base font-bold text-[#00FF80]">G1–G6 ACTIVE</div>
            </div>
            <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
              <div className="text-slate-400">Entropy Cap</div>
              <div className="text-base font-bold text-white">2.08 nats</div>
            </div>
            <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
              <div className="text-slate-400">CSR Percolation</div>
              <div className="text-base font-bold text-[#00E5FF]">p_c = 0.38</div>
            </div>
            <div className="p-3 bg-[#050505] rounded-lg border border-[#2A2A2A]">
              <div className="text-slate-400">Total Telemetry</div>
              <div className="text-base font-bold text-[#818CF8]">{telemetry.length}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={exportCertifiedAuditReport}
            className="px-4 py-2 text-xs font-semibold bg-[#00E5FF] text-[#050505] rounded-lg inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Certified Audit (.md)</span>
          </button>
        </div>
      )}
    </div>
  );
};
