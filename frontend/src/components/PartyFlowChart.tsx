import React, { useState } from 'react';
import { PartyInfo, PartyLineageEdge } from '../types';
import { partyColor } from '../lib/constants';

interface PartyFlowChartProps {
  edges: PartyLineageEdge[];
  partyMap: Map<string, PartyInfo>;
  onSelectParty: (code: string) => void;
}

/**
 * Editorial SVG lineage river diagram showing Maharashtra's key party splits and mergers (1960–2024).
 */
export const PartyFlowChart: React.FC<PartyFlowChartProps> = ({ partyMap, onSelectParty }) => {
  const [activeLane, setActiveLane] = useState<{ label: string; code: string; start: number; end: number } | null>(null);
  const x = (yr: number) => 60 + ((yr - 1960) / (2026 - 1960)) * 780;

  const lanes: { label: string; color: string; y: number; start: number; end: number; code: string }[] = [
    { label: 'INC', code: 'INC', color: partyColor('INC', partyMap), y: 70, start: 1960, end: 2026 },
    { label: 'IC(S)/U', code: 'INC(U)', color: partyColor('INC(U)', partyMap), y: 112, start: 1978, end: 1986 },
    { label: 'NCP', code: 'NCP', color: partyColor('NCP', partyMap), y: 132, start: 1999, end: 2026 },
    { label: 'NCP-SP', code: 'NCP-SP', color: partyColor('NCP-SP', partyMap), y: 170, start: 2023, end: 2026 },

    { label: 'Shiv Sena', code: 'SHS', color: partyColor('SHS', partyMap), y: 225, start: 1966, end: 2026 },
    { label: 'MNS', code: 'MNS', color: partyColor('MNS', partyMap), y: 264, start: 2006, end: 2026 },
    { label: 'SS-UBT', code: 'SS-UBT', color: partyColor('SS-UBT', partyMap), y: 296, start: 2022, end: 2026 },

    { label: 'BJS', code: 'BJS', color: partyColor('BJS', partyMap), y: 348, start: 1960, end: 1977 },
    { label: 'Janata', code: 'JNP', color: partyColor('JNP', partyMap), y: 348, start: 1977, end: 1988 },
    { label: 'BJP', code: 'BJP', color: partyColor('BJP', partyMap), y: 382, start: 1980, end: 2026 },
  ];

  const connectors: { x1: number; y1: number; x2: number; y2: number; color: string; tag: string }[] = [
    { x1: x(1978), y1: 70, x2: x(1978), y2: 112, color: partyColor('INC(U)', partyMap), tag: '1978 split' },
    { x1: x(1986), y1: 112, x2: x(1986), y2: 70, color: partyColor('INC', partyMap), tag: '1986 merge' },
    { x1: x(1999), y1: 70, x2: x(1999), y2: 132, color: partyColor('NCP', partyMap), tag: '1999 split' },
    { x1: x(2023), y1: 132, x2: x(2023), y2: 170, color: partyColor('NCP-SP', partyMap), tag: '2023 split' },
    { x1: x(2006), y1: 225, x2: x(2006), y2: 264, color: partyColor('MNS', partyMap), tag: '2006 split' },
    { x1: x(2022), y1: 225, x2: x(2022), y2: 296, color: partyColor('SS-UBT', partyMap), tag: '2022 split' },
    { x1: x(1980), y1: 348, x2: x(1980), y2: 382, color: partyColor('BJP', partyMap), tag: '1980 BJP' },
  ];

  const ticks = [1962, 1972, 1978, 1985, 1995, 1999, 2006, 2014, 2019, 2024];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox="0 0 900 420" className="min-w-[680px] w-full" aria-label="Party split and merger flow diagram 1960 to 2026">
        {/* Vertical year grid */}
        {ticks.map((yr) => (
          <g key={yr}>
            <line x1={x(yr)} y1={34} x2={x(yr)} y2={400} stroke="#E7E4DC" strokeWidth="1" strokeDasharray={yr === 2009 ? '4,3' : undefined} />
            <text x={x(yr)} y={24} textAnchor="middle" fontSize="10" fill="#52504A" className="tabular">
              {yr}
            </text>
          </g>
        ))}

        {/* Stream section labels */}
        <text x={14} y={73} fontSize="10" fontWeight={600} fill="#52504A">CONG</text>
        <text x={14} y={228} fontSize="10" fontWeight={600} fill="#52504A">SENA</text>
        <text x={14} y={365} fontSize="10" fontWeight={600} fill="#52504A">RIGHT</text>

        {/* Branching connectors */}
        {connectors.map((c, idx) => {
          const path = `M ${c.x1} ${c.y1} C ${c.x1 + 14} ${c.y1}, ${c.x2 - 14} ${c.y2}, ${c.x2 + 12} ${c.y2}`;
          return (
            <g key={idx}>
              <path d={path} fill="none" stroke={c.color} strokeWidth="2.4" opacity="0.65" />
              <circle cx={c.x1} cy={c.y1} r="4" fill="#FAF9F6" stroke={c.color} strokeWidth="2" />
              <text x={c.x1} y={(c.y1 + c.y2) / 2 + 1} textAnchor="middle" fontSize="9" fontWeight={600} fill="#171916">
                <tspan x={c.x1 + 4} dx="0">{c.tag}</tspan>
              </text>
            </g>
          );
        })}

        {/* Main horizontal party lanes */}
        {lanes.map((l) => (
          <g
            key={l.label}
            role="button"
            tabIndex={0}
            aria-label={`Select ${l.label}, active ${l.start} to ${l.end}`}
            aria-pressed={activeLane?.code === l.code}
            style={{ cursor: 'pointer', outline: 'none' }}
            onMouseEnter={() => setActiveLane(l)}
            onFocus={() => setActiveLane(l)}
            onMouseLeave={() => setActiveLane((current) => current?.code === l.code ? null : current)}
            onBlur={() => setActiveLane((current) => current?.code === l.code ? null : current)}
            onClick={() => { setActiveLane(l); onSelectParty(l.code); }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setActiveLane(l);
                onSelectParty(l.code);
              }
            }}
          >
            <line
              x1={x(l.start)}
              y1={l.y}
              x2={x(l.end)}
              y2={l.y}
              stroke={l.color}
              strokeWidth="8"
              strokeLinecap="round"
              opacity={activeLane?.code === l.code ? 1 : 0.78}
              strokeWidth={activeLane?.code === l.code ? 11 : 8}
            />
            <text
              x={l.end >= 2025 ? x(l.start) + 6 : x(l.start) + 4}
              y={l.y - 9}
              fontSize="10"
              fontWeight={700}
              fill="#171916"
            >
              {l.label}
            </text>
          </g>
        ))}

        <text x={60} y={415} fontSize="10" fill="#78716C">
          Click any party stream to filter its seats on the Map Explorer · Splits/mergers sourced from ECI Orders & Maharashtra Legislature.
        </text>
      </svg>
      {activeLane && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D6D3CB] bg-[#F7F5F0] px-3 py-2 text-[11px]" aria-live="polite">
          <div>
            <span className="font-semibold text-[#171916]">{activeLane.label}</span>
            <span className="ml-2 font-mono text-[#52504A]">{activeLane.start}–{activeLane.end}</span>
            <span className="ml-2 text-[#77736B]">{activeLane.end >= 2025 ? 'Shown as continuing through the current timeline' : 'Historical period shown in this lineage'}</span>
          </div>
          <span className="font-mono text-[10px] text-[#A94332]">Select to filter seats · {activeLane.code}</span>
        </div>
      )}
    </div>
  );
};
