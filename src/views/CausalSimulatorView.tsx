import React, { useMemo, useState } from 'react';
import { RotateCcw, AlertTriangle, CheckCircle2, Archive, Flag, MessageSquare } from 'lucide-react';
import {
  CAUSAL_EDGES,
  CAUSAL_NODES,
  CAUSAL_PRESETS,
  DOMAIN_META,
  PERCOLATION_CRITICAL_THRESHOLD,
  runCausalSimulation,
} from '../engine/akgeKernel';
import { useOmnis } from '../state/OmnisContext';
import type { DomainKey } from '../types/omnis';

export const CausalSimulatorView: React.FC = () => {
  const { allRecords, language, createArtifact, createGoal, setActiveTab, sendQuery } = useOmnis();
  const isEn = language === 'EN';

  const latestAssistant = [...allRecords].reverse().find((r) => r.role === 'assistant');
  const [interventions, setInterventions] = useState<Partial<Record<DomainKey, number>>>({
    LAW: 0.92,
  });
  const [selectedNode, setSelectedNode] = useState<DomainKey>('LAW');
  const [activePreset, setActivePreset] = useState<string | undefined>(undefined);

  const sim = useMemo(
    () => runCausalSimulation(latestAssistant, interventions, activePreset, language),
    [activePreset, interventions, language, latestAssistant]
  );

  const currentInterventionVal =
    interventions[selectedNode] ??
    sim.nodeResults.find((n) => n.nodeId === selectedNode)?.observedValue ??
    0.6;

  const setIntervention = (node: DomainKey, val: number) => {
    if (!Number.isFinite(val)) return;
    setActivePreset(undefined);
    setInterventions((prev) => ({ ...prev, [node]: Math.min(1.0, Math.max(0.05, val)) }));
  };

  const removeIntervention = (node: DomainKey) => {
    setActivePreset(undefined);
    setInterventions((prev) => {
      const next = { ...prev };
      delete next[node];
      return next;
    });
  };

  const svgWidth = 640;
  const svgHeight = 380;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">
            {isEn ? 'Pearl Causal Do-Calculus Simulator' : 'Kauzální simulátor Judea Pearla do(X)'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isEn
              ? 'Graph surgery severs incoming parent edges on intervened nodes and computes CSR percolation risk (p_c = 0.38).'
              : 'Grafová chirurgie přeruší příchozí hrany intervenovaných uzlů a vyhodnotí perkolační práh p_c = 0.38.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setInterventions({});
            setActivePreset(undefined);
          }}
          className="px-3.5 py-2 text-xs border border-[#2A2A2A] text-slate-300 hover:text-white rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isEn ? 'Reset Interventions' : 'Resetovat intervence'}</span>
        </button>
      </div>

      {/* Presets Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {CAUSAL_PRESETS.map((preset) => {
          const active = activePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setInterventions({ ...preset.interventions });
                setActivePreset(preset.id);
              }}
              className={`p-4 text-left rounded-xl border transition-colors ${
                active
                  ? 'border-[#00E5FF] bg-[#131B2E]'
                  : 'border-[#2A2A2A] bg-[#121212] hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold text-white">
                {isEn ? preset.titleEn : preset.titleCs}
              </div>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                {isEn ? preset.descEn : preset.descCs}
              </p>
            </button>
          );
        })}
      </div>

      {/* Interactive SVG Causal DAG + Node Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[#2A2A2A] bg-[#0B0F19] rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono text-slate-400">
            <span>{isEn ? 'Structural Causal Model (SCM) DAG' : 'Strukturální kauzální model (DAG)'}</span>
            <span>
              {sim.severedEdges.length} {isEn ? 'severed edges' : 'přerušených hran'}
            </span>
          </div>

          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto select-none">
            <defs>
              <marker id="arrow-normal" markerWidth="8" markerHeight="6" refX="20" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#475569" />
              </marker>
              <marker id="arrow-pos" markerWidth="8" markerHeight="6" refX="20" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#00FF80" />
              </marker>
              <marker id="arrow-neg" markerWidth="8" markerHeight="6" refX="20" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill="#EF4444" />
              </marker>
            </defs>

            {CAUSAL_EDGES.map((edge) => {
              const src = CAUSAL_NODES.find((n) => n.id === edge.sourceId)!;
              const dst = CAUSAL_NODES.find((n) => n.id === edge.targetId)!;
              const x1 = src.x * svgWidth;
              const y1 = src.y * svgHeight;
              const x2 = dst.x * svgWidth;
              const y2 = dst.y * svgHeight;
              const edgeKey = `${edge.sourceId}->${edge.targetId}`;
              const isSevered = sim.severedEdges.includes(edgeKey);
              const stroke = isSevered
                ? '#EF4444'
                : edge.weight >= 0
                ? '#00E5FF88'
                : '#FBBF2499';

              return (
                <g key={edgeKey}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={stroke}
                    strokeWidth={isSevered ? 1.5 : 2}
                    strokeDasharray={isSevered ? '5 4' : undefined}
                    markerEnd={
                      isSevered
                        ? 'url(#arrow-neg)'
                        : edge.weight >= 0
                        ? 'url(#arrow-pos)'
                        : 'url(#arrow-normal)'
                    }
                  />
                  <text
                    x={(x1 + x2) / 2}
                    y={(y1 + y2) / 2 - 4}
                    fill={isSevered ? '#EF4444' : '#94A3B8'}
                    fontSize={9}
                    textAnchor="middle"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isSevered ? 'SEVERED' : edge.weight > 0 ? `+${edge.weight}` : `${edge.weight}`}
                  </text>
                </g>
              );
            })}

            {CAUSAL_NODES.map((node) => {
              const res = sim.nodeResults.find((r) => r.nodeId === node.id)!;
              const cx = node.x * svgWidth;
              const cy = node.y * svgHeight;
              const isSelected = selectedNode === node.id;

              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedNode(node.id)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 26 : 22}
                    fill="#121212"
                    stroke={res.isDirectlyIntervened ? '#00E5FF' : node.color}
                    strokeWidth={isSelected ? 3 : res.isDirectlyIntervened ? 2.5 : 1.5}
                  />
                  <text
                    x={cx}
                    y={cy - 2}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={10}
                    fontWeight={700}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.id}
                  </text>
                  <text
                    x={cx}
                    y={cy + 10}
                    textAnchor="middle"
                    fill={node.color}
                    fontSize={9}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {Math.round(res.interventionalValue * 100)}%
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Intervention Control & CSR Percolation Metrics */}
        <div className="lg:col-span-5 space-y-4">
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  do({selectedNode} = {currentInterventionVal.toFixed(2)})
                </h2>
                <p className="text-xs text-slate-400">
                  {isEn ? DOMAIN_META[selectedNode].descEn : DOMAIN_META[selectedNode].descCs}
                </p>
              </div>
              {interventions[selectedNode] !== undefined && (
                <button
                  type="button"
                  onClick={() => removeIntervention(selectedNode)}
                  className="text-xs font-mono text-red-400 hover:underline"
                >
                  {isEn ? 'Remove do()' : 'Zrušit do()'}
                </button>
              )}
            </div>

            <input
              type="range"
              min={0.05}
              max={1.0}
              step={0.01}
              value={currentInterventionVal}
              onChange={(e) => setIntervention(selectedNode, Number(e.target.value))}
              className="w-full accent-[#00E5FF]"
            />

            <div className="flex flex-wrap gap-1.5">
              {CAUSAL_NODES.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedNode(n.id)}
                  className={`px-2.5 py-1 text-xs font-mono rounded-md border ${
                    selectedNode === n.id
                      ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF]'
                      : interventions[n.id] !== undefined
                      ? 'border-[#818CF8] bg-[#818CF8]/10 text-[#818CF8]'
                      : 'border-[#2A2A2A] bg-[#050505] text-slate-400'
                  }`}
                >
                  {n.id}
                </button>
              ))}
            </div>
          </div>

          {/* Percolation & Resilience Summary */}
          <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl p-5 space-y-3">
            <div className="grid grid-cols-3 gap-3 text-center font-mono tabular-nums">
              <div className="p-2.5 bg-[#050505] rounded-lg border border-[#2A2A2A]">
                <div className="text-[11px] text-slate-400">Resilience</div>
                <div className="text-base font-bold text-[#00E5FF]">
                  {(sim.systemicResilienceScore * 100).toFixed(1)}%
                </div>
              </div>
              <div className="p-2.5 bg-[#050505] rounded-lg border border-[#2A2A2A]">
                <div className="text-[11px] text-slate-400">Cascade Risk</div>
                <div className="text-base font-bold text-amber-400">
                  {(sim.cascadeRiskIndex * 100).toFixed(1)}%
                </div>
              </div>
              <div className="p-2.5 bg-[#050505] rounded-lg border border-[#2A2A2A]">
                <div className="text-[11px] text-slate-400">Percolation</div>
                <div
                  className={`text-base font-bold ${
                    sim.isCriticalThresholdTripped ? 'text-red-400' : 'text-[#00FF80]'
                  }`}
                >
                  {sim.percolationScore.toFixed(2)}
                </div>
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
                sim.isCriticalThresholdTripped
                  ? 'border-red-500/50 bg-red-500/10 text-red-200'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {sim.isCriticalThresholdTripped ? (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <span>
                {sim.isCriticalThresholdTripped
                  ? isEn
                    ? `Critical percolation threshold exceeded (${sim.percolationScore.toFixed(
                        2
                      )} >= ${PERCOLATION_CRITICAL_THRESHOLD}). Activate Eco 1-Call & KeyStore rotation bypasses.`
                    : `Překročen kritický perkolační práh (${sim.percolationScore.toFixed(
                        2
                      )} >= ${PERCOLATION_CRITICAL_THRESHOLD}). Aktivujte autonomní bypassy (Eco Mode & KeyStore rotace).`
                  : isEn
                  ? `Topology below critical threshold p_c = ${PERCOLATION_CRITICAL_THRESHOLD}.`
                  : `Topologie je stabilní pod perkolačním prahem p_c = ${PERCOLATION_CRITICAL_THRESHOLD}.`}
              </span>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const report = sim.nodeResults
                    .map(
                      (r) =>
                        `- **${r.nodeId}**: obs ${(r.observedValue * 100).toFixed(0)}% -> do() ${(
                          r.interventionalValue * 100
                        ).toFixed(0)}% (${r.delta >= 0 ? '+' : ''}${(r.delta * 100).toFixed(1)}%) — ${r.impactClassification}`
                    )
                    .join('\n');
                  createArtifact(
                    `Kauzální simulace (${Object.keys(interventions).join(', ') || 'Baseline'})`,
                    'CAUSAL_REPORT',
                    selectedNode,
                    `Resilience: ${(sim.systemicResilienceScore * 100).toFixed(1)}% · Percolation: ${sim.percolationScore.toFixed(2)}\n\n${report}`
                  );
                }}
                className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-200 hover:text-[#00E5FF] rounded-lg inline-flex items-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{isEn ? 'Save Artifact' : 'Uložit artefakt'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  createGoal(
                    `Stabilizovat kauzální dopad pro ${selectedNode}`,
                    `Cílová odolnost ${(sim.systemicResilienceScore * 100).toFixed(1)}%, perkolace ${sim.percolationScore.toFixed(2)}.`,
                    selectedNode
                  )
                }
                className="px-3 py-1.5 text-xs border border-[#2A2A2A] text-slate-200 hover:text-amber-300 rounded-lg inline-flex items-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{isEn ? 'Create Goal' : 'Vytvořit cíl'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('CHAT');
                  void sendQuery(
                    `Analyzuj kauzální intervenci ${JSON.stringify(interventions)} s výsledným skóre odolnosti ${(
                      sim.systemicResilienceScore * 100
                    ).toFixed(1)}% a perkolačním indexem ${sim.percolationScore.toFixed(2)}.`,
                    true
                  );
                }}
                className="px-3 py-1.5 text-xs bg-[#00E5FF] text-[#050505] font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{isEn ? 'Discuss in Chat' : 'Odeslat do Chatu'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Counterfactual Table P(Y|X) vs P(Y|do(X)) */}
      <div className="border border-[#2A2A2A] bg-[#121212] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#2A2A2A] text-sm font-semibold text-white">
          {isEn ? 'Counterfactual Impact Table P(Y|X) → P(Y|do(X))' : 'Kontrafaktuální tabulka dopadů P(Y|X) → P(Y|do(X))'}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#2A2A2A] text-slate-400 font-mono">
                <th className="py-2.5 px-4">Node</th>
                <th className="py-2.5 px-4 text-right">P(Y|X)</th>
                <th className="py-2.5 px-4 text-right">P(Y|do(X))</th>
                <th className="py-2.5 px-4 text-right">Delta</th>
                <th className="py-2.5 px-4">{isEn ? 'Classification' : 'Klasifikace'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2A2A]">
              {sim.nodeResults.map((row) => (
                <tr key={row.nodeId} className="hover:bg-[#131B2E]/60">
                  <td className="py-2.5 px-4 font-mono font-semibold" style={{ color: row.color }}>
                    {row.nodeId} · {row.nodeName}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-300">
                    {(row.observedValue * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-white font-semibold">
                    {(row.interventionalValue * 100).toFixed(1)}%
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                      row.delta > 0.01
                        ? 'text-[#00FF80]'
                        : row.delta < -0.01
                        ? 'text-red-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {row.delta >= 0 ? '+' : ''}
                    {(row.delta * 100).toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-4 text-slate-300">{row.impactClassification}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
