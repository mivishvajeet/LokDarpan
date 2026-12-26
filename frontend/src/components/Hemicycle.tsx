import React, { useMemo } from 'react';
import { PartyInfo } from '../types';
import { partyColor } from '../lib/constants';

interface HemicycleProps {
  seatCounts: { party: string; seats: number }[];
  houseSize: number;
  partyMap: Map<string, PartyInfo>;
  compact?: boolean;
}

/**
 * Editorial SVG parliamentary seat arc (hemicycle) showing majority threshold at a glance.
 */
export const Hemicycle: React.FC<HemicycleProps> = ({ seatCounts, houseSize, partyMap, compact = false }) => {
  const majority = Math.floor(houseSize / 2) + 1;

  const dots = useMemo(() => {
    // Expand party list in deterministic seat-size order
    const expanded: string[] = [];
    [...seatCounts]
      .filter((x) => x.seats > 0)
      .sort((a, b) => b.seats - a.seats)
      .forEach((x) => {
        for (let i = 0; i < x.seats; i++) expanded.push(x.party);
      });

    const total = expanded.length || houseSize;
    const rows = compact ? 5 : 7;
    const innerR = compact ? 52 : 66;
    const outerR = compact ? 104 : 138;
    const cx = compact ? 120 : 160;
    const cy = compact ? 112 : 148;

    // Distribute seats across concentric arcs proportional to radius
    const radii: number[] = [];
    for (let r = 0; r < rows; r++) {
      radii.push(innerR + ((outerR - innerR) * r) / (rows - 1));
    }
    const rSum = radii.reduce((a, b) => a + b, 0);
    const rowCounts = radii.map((rad) => Math.floor((rad / rSum) * total));
    let rem = total - rowCounts.reduce((a, b) => a + b, 0);
    for (let r = rows - 1; rem > 0; r = (r - 1 + rows) % rows) {
      rowCounts[r] += 1;
      rem -= 1;
    }

    // Generate all dot positions with polar angle so party blocks sweep cleanly left→right
    const pts: { x: number; y: number; angle: number; r: number }[] = [];
    rowCounts.forEach((cnt, rIdx) => {
      const rad = radii[rIdx];
      for (let i = 0; i < cnt; i++) {
        const t = cnt === 1 ? 0.5 : i / (cnt - 1);
        const angle = Math.PI - t * Math.PI; // PI (left) -> 0 (right)
        pts.push({
          x: cx + Math.cos(angle) * rad,
          y: cy - Math.sin(angle) * rad,
          angle,
          r: rad,
        });
      }
    });
    pts.sort((a, b) => b.angle - a.angle || a.r - b.r);

    return pts.map((p, idx) => ({
      ...p,
      party: expanded[idx] || 'OTH',
    }));
  }, [seatCounts, houseSize, compact]);

  const w = compact ? 240 : 320;
  const h = compact ? 122 : 160;
  const cx = w / 2;
  const cy = compact ? 112 : 148;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[340px] mx-auto overflow-visible" aria-label={`Hemicycle showing ${houseSize} seats`}>
      {/* Majority dashed vertical guide */}
      <line x1={cx} y1={8} x2={cx} y2={cy - (compact ? 42 : 56)} stroke="#171916" strokeWidth="1" strokeDasharray="3,2" opacity="0.45" />
      <text x={cx} y={6} textAnchor="middle" fontSize={compact ? 8 : 9} fill="#52504A" className="tabular">
        MAJ {majority}
      </text>
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={compact ? 2.9 : 3.6} fill={partyColor(d.party, partyMap)}>
          <title>{d.party}</title>
        </circle>
      ))}
      <text x={cx} y={cy - 10} textAnchor="middle" fontSize={compact ? 18 : 24} fontWeight={700} fill="#171916" className="tabular">
        {houseSize}
      </text>
      <text x={cx} y={cy + 3} textAnchor="middle" fontSize={compact ? 8 : 10} fill="#52504A" letterSpacing="0.06em">
        ELECTED SEATS
      </text>
    </svg>
  );
};
