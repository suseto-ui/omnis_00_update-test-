import React, { useState } from 'react';
import { DOMAIN_KEYS, DOMAIN_META, sanitizeUnitFloat } from '../engine/akgeKernel';
import type { DomainKey, DomainScores } from '../types/omnis';

interface OctagonChartProps {
  scores: DomainScores;
  comparisonScores?: DomainScores | null;
  size?: number;
  selectedDomain?: DomainKey | null;
  onSelectDomain?: (domain: DomainKey) => void;
}

export const OctagonChart: React.FC<OctagonChartProps> = ({
  scores,
  comparisonScores,
  size = 320,
  selectedDomain,
  onSelectDomain,
}) => {
  const [hovered, setHovered] = useState<DomainKey | null>(null);
  const center = size / 2;
  const maxRadius = size * 0.35;
  const rings = [0.25, 0.5, 0.75, 1.0];

  const getPoint = (index: number, value: number) => {
    const angle = (Math.PI * 2 * index) / DOMAIN_KEYS.length - Math.PI / 2;
    const safeVal = sanitizeUnitFloat(value, 0.5, 0.05, 1.25);
    const r = Math.max(0.05, Math.min(1.25, safeVal)) * maxRadius;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle),
    };
  };

  const primaryPoints = DOMAIN_KEYS.map((k, idx) => getPoint(idx, scores[k]));
  const primaryPolygon = primaryPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const comparePoints = comparisonScores
    ? DOMAIN_KEYS.map((k, idx) => getPoint(idx, comparisonScores[k]))
    : null;
  const comparePolygon = comparePoints
    ? comparePoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    : '';

  const activeKey = hovered || selectedDomain || null;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[340px] h-auto select-none"
        role="img"
        aria-label="AKGE-8D Octagon Tensor Chart"
      >
        <defs>
          <radialGradient id="omnis-oct-grad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#818CF8" stopOpacity="0.08" />
          </radialGradient>
        </defs>

        {/* Concentric grid rings */}
        {rings.map((ring) => {
          const pts = DOMAIN_KEYS.map((_, i) => {
            const p = getPoint(i, ring);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={ring}
              points={pts}
              fill="none"
              stroke={ring === 1.0 ? '#2A2A2A' : '#1E293B'}
              strokeWidth={ring === 1.0 ? 1.25 : 1}
              strokeDasharray={ring < 1.0 ? '3 3' : undefined}
            />
          );
        })}

        {/* Axis spokes */}
        {DOMAIN_KEYS.map((key, idx) => {
          const outer = getPoint(idx, 1.0);
          return (
            <line
              key={key}
              x1={center}
              y1={center}
              x2={outer.x}
              y2={outer.y}
              stroke="#1E293B"
              strokeWidth={1}
            />
          );
        })}

        {/* Optional comparison overlay */}
        {comparePolygon && (
          <polygon
            points={comparePolygon}
            fill="#818CF8"
            fillOpacity={0.14}
            stroke="#818CF8"
            strokeWidth={1.75}
            strokeDasharray="4 3"
          />
        )}

        {/* Primary 8D area */}
        <polygon
          points={primaryPolygon}
          fill="url(#omnis-oct-grad)"
          stroke="#00E5FF"
          strokeWidth={2}
        />

        {/* Vertices & interactive domain labels */}
        {DOMAIN_KEYS.map((key, idx) => {
          const pt = primaryPoints[idx];
          const labelPt = getPoint(idx, 1.19);
          const meta = DOMAIN_META[key];
          const isActive = activeKey === key;
          const pct = Math.round(sanitizeUnitFloat(scores[key]) * 100);

          return (
            <g
              key={key}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(key)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectDomain?.(key)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 6 : 4}
                fill={meta.color}
                stroke="#050505"
                strokeWidth={1.5}
              />
              <text
                x={labelPt.x}
                y={labelPt.y - 3}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={isActive ? meta.color : '#E2E8F0'}
                fontSize={10}
                fontWeight={700}
                fontFamily="JetBrains Mono, monospace"
              >
                {key}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 9}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#94A3B8"
                fontSize={9}
                fontFamily="JetBrains Mono, monospace"
              >
                {pct}%
              </text>
            </g>
          );
        })}
      </svg>

      {activeKey && (
        <div className="mt-2 text-center text-xs text-slate-300 font-mono tabular-nums">
          <span className="font-semibold" style={{ color: DOMAIN_META[activeKey].color }}>
            {activeKey}
          </span>
          <span className="mx-2 text-slate-500">·</span>
          <span>{DOMAIN_META[activeKey].descCs}</span>
          <span className="mx-2 text-slate-500">·</span>
          <span className="text-white">{Math.round(sanitizeUnitFloat(scores[activeKey]) * 100)}%</span>
        </div>
      )}
    </div>
  );
};
