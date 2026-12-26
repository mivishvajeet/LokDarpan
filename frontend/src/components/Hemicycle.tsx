import React, { useMemo, useState } from 'react';
import { ExternalLink, RotateCcw, Sparkles } from 'lucide-react';
import { PartyInfo } from '../types';
import { partyColor } from '../lib/constants';

export type HemicycleLayout = 'seats' | 'coalition' | 'rings';

export interface HemicyclePreset {
  id: string;
  label: string;
  parties: string[];
}

interface HemicycleProps {
  seatCounts: { party: string; seats: number; vote_share_pct?: number; delta_seats?: number | null }[];
  houseSize: number;
  year?: number;
  partyMap: Map<string, PartyInfo>;
  compact?: boolean;
  /** Controlled hover party (syncs with adjacent party table) */
  hoveredParty?: string | null;
  onHoverParty?: (party: string | null) => void;
  /** Controlled coalition selection (allows clicking table rows to build coalition) */
  selectedParties?: string[];
  onToggleParty?: (party: string) => void;
  onSetSelectedParties?: (parties: string[]) => void;
  presets?: HemicyclePreset[];
  onOpenPartyOnMap?: (party: string) => void;
}

/**
 * Interactive editorial SVG parliamentary hemicycle (Maharashtra Vidhan Sabha).
 * Supports hover focus, click-to-build coalition majority sandbox, 3 arc layouts,
 * historical presets, and cross-filtering with the Election Snapshot table.
 */
export const Hemicycle: React.FC<HemicycleProps> = ({
  seatCounts,
  houseSize,
  year,
  partyMap,
  compact = false,
  hoveredParty: extHoveredParty,
  onHoverParty,
  selectedParties: extSelectedParties,
  onToggleParty,
  onSetSelectedParties,
  presets = [],
  onOpenPartyOnMap,
}) => {
  const [localHover, setLocalHover] = useState<string | null>(null);
  const [localSelected, setLocalSelected] = useState<string[]>([]);
  const [layout, setLayout] = useState<HemicycleLayout>('seats');

  const hoveredParty = extHoveredParty !== undefined ? extHoveredParty : localHover;
  const setHover = (p: string | null) => {
    if (onHoverParty) onHoverParty(p);
    else setLocalHover(p);
  };

  const selectedParties = extSelectedParties !== undefined ? extSelectedParties : localSelected;
  const toggleParty = (p: string) => {
    if (onToggleParty) onToggleParty(p);
    else {
      setLocalSelected((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
    }
  };
  const setSelected = (ps: string[]) => {
    if (onSetSelectedParties) onSetSelectedParties(ps);
    else setLocalSelected(ps);
  };

  const majority = Math.floor(houseSize / 2) + 1;
  const seatLookup = useMemo(() => {
    const m = new Map<string, { party: string; seats: number; vote_share_pct?: number; delta_seats?: number | null }>();
    seatCounts.forEach((s) => m.set(s.party, s));
    return m;
  }, [seatCounts]);

  const coalitionSeats = useMemo(
    () => selectedParties.reduce((sum, p) => sum + (seatLookup.get(p)?.seats || 0), 0),
    [selectedParties, seatLookup]
  );
  const hasMajority = coalitionSeats >= majority;
  const coalitionDiff = coalitionSeats - majority;

  const sortedParties = useMemo(() => {
    const base = [...seatCounts].filter((x) => x.seats > 0).sort((a, b) => b.seats - a.seats);
    if (layout === 'coalition' && selectedParties.length > 0) {
      const inC = base.filter((x) => selectedParties.includes(x.party));
      const outC = base.filter((x) => !selectedParties.includes(x.party));
      return [...inC, ...outC];
    }
    return base;
  }, [seatCounts, layout, selectedParties]);

  const dots = useMemo(() => {
    const expanded: { party: string; seatIndex: number; partyTotal: number }[] = [];
    sortedParties.forEach((x) => {
      for (let i = 0; i < x.seats; i++) {
        expanded.push({ party: x.party, seatIndex: i + 1, partyTotal: x.seats });
      }
    });

    const total = expanded.length || houseSize;
    const rows = compact ? 5 : 7;
    const innerR = compact ? 52 : 76;
    const outerR = compact ? 104 : 158;
    const cx = compact ? 120 : 190;
    const cy = compact ? 112 : 186;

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

    const pts: { x: number; y: number; angle: number; r: number; rIdx: number }[] = [];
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
          rIdx,
        });
      }
    });

    if (layout === 'rings') {
      // Fill inner concentric arcs first so largest parties form architectural rings
      pts.sort((a, b) => a.rIdx - b.rIdx || b.angle - a.angle);
    } else {
      // Sweep cleanly left -> right across angular wedges
      pts.sort((a, b) => b.angle - a.angle || a.r - b.r);
    }

    return pts.map((p, idx) => ({
      ...p,
      party: expanded[idx]?.party || 'OTH',
      seatIndex: expanded[idx]?.seatIndex || idx + 1,
      partyTotal: expanded[idx]?.partyTotal || 0,
    }));
  }, [sortedParties, houseSize, compact, layout]);

  const w = compact ? 240 : 380;
  const h = compact ? 122 : 206;
  const cx = w / 2;
  const cy = compact ? 112 : 186;
  const majAngle = useMemo(() => {
    if (layout === 'coalition' && selectedParties.length > 0 && coalitionSeats > 0 && dots.length > 0) {
      return Math.PI - (Math.min(houseSize, coalitionSeats) / houseSize) * Math.PI;
    }
    return Math.PI / 2;
  }, [layout, selectedParties, coalitionSeats, houseSize, dots.length]);

  const activeInfo = hoveredParty ? seatLookup.get(hoveredParty) || null : null;
  const activeColor = activeInfo ? partyColor(activeInfo.party, partyMap) : null;
  const coalitionPct = Math.min(100, (coalitionSeats / houseSize) * 100);
  const majPct = (majority / houseSize) * 100;

  if (compact) {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[340px] mx-auto overflow-visible" aria-label={`Hemicycle showing ${houseSize} seats`}>
        <line x1={cx} y1={8} x2={cx} y2={cy - 42} stroke="#171916" strokeWidth="1" strokeDasharray="3,2" opacity="0.45" />
        <text x={cx} y={6} textAnchor="middle" fontSize={8} fill="#52504A" className="tabular">
          MAJ {majority}
        </text>
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={2.9} fill={partyColor(d.party, partyMap)}>
            <title>{d.party}</title>
          </circle>
        ))}
        <text x={cx} y={cy - 10} textAnchor="middle" fontSize={18} fontWeight={700} fill="#171916" className="tabular">
          {houseSize}
        </text>
        <text x={cx} y={cy + 3} textAnchor="middle" fontSize={8} fill="#52504A" letterSpacing="0.06em">
          ELECTED SEATS
        </text>
      </svg>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] p-3.5">
      {/* Top interactive mode bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded border border-[#D6D3CB] bg-white p-0.5 text-[10px]">
          {(
            [
              ['seats', 'By Seats'],
              ['coalition', 'Alliance Split'],
              ['rings', 'Ring Bands'],
            ] as [HemicycleLayout, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLayout(id)}
              className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                layout === id ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:text-[#171916]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        {selectedParties.length > 0 && (
          <button
            type="button"
            onClick={() => setSelected([])}
            className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2 py-0.5 text-[10px] font-medium text-[#52504A] hover:border-[#171916] hover:text-[#171916]"
          >
            <RotateCcw className="h-2.5 w-2.5" /> Clear ({selectedParties.length})
          </button>
        )}
      </div>

      {/* Interactive SVG Hemicycle */}
      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full max-w-[420px] mx-auto overflow-visible select-none"
          role="img"
          aria-label={`Interactive ${year ?? ''} Vidhan Sabha hemicycle showing ${houseSize} seats, majority ${majority}`}
          onMouseLeave={() => setHover(null)}
        >
          {/* Subtle amphitheatre backdrop arcs */}
          <path
            d={`M ${cx - 166} ${cy} A 166 166 0 0 1 ${cx + 166} ${cy}`}
            fill="none"
            stroke="#E5E0D6"
            strokeWidth={1}
          />
          <path
            d={`M ${cx - 68} ${cy} A 68 68 0 0 1 ${cx + 68} ${cy}`}
            fill="#F4F1E9"
            fillOpacity={0.7}
            stroke="#E5E0D6"
            strokeWidth={1}
          />

          {/* Majority vertical needle (turns Forest green when coalition reaches MAJ!) */}
          <line
            x1={cx}
            y1={16}
            x2={cx}
            y2={cy - 68}
            stroke={selectedParties.length > 0 && hasMajority ? '#496B58' : '#171916'}
            strokeWidth={selectedParties.length > 0 && hasMajority ? 1.8 : 1.1}
            strokeDasharray="3.5,2.5"
            opacity={selectedParties.length > 0 && hasMajority ? 0.9 : 0.45}
          />
          <rect
            x={cx - 26}
            y={2}
            width={52}
            height={14}
            rx={3}
            fill={selectedParties.length > 0 && hasMajority ? '#496B58' : '#EFECE4'}
          />
          <text
            x={cx}
            y={12}
            textAnchor="middle"
            fontSize={8.2}
            fontWeight={700}
            fill={selectedParties.length > 0 && hasMajority ? '#FAF9F6' : '#52504A'}
            className="tabular"
          >
            MAJ {majority}
          </text>

          {/* Optional live coalition boundary line in Alliance Split view */}
          {layout === 'coalition' && selectedParties.length > 0 && coalitionSeats > 0 && coalitionSeats < houseSize && (
            <line
              x1={cx + Math.cos(majAngle) * 70}
              y1={cy - Math.sin(majAngle) * 70}
              x2={cx + Math.cos(majAngle) * 168}
              y2={cy - Math.sin(majAngle) * 168}
              stroke={hasMajority ? '#496B58' : '#A94332'}
              strokeWidth={1.6}
              strokeDasharray="2,2"
            />
          )}

          {/* Interactive Seat Dots */}
          {dots.map((d, i) => {
            const col = partyColor(d.party, partyMap);
            const inCoalition = selectedParties.includes(d.party);
            const isHovered = hoveredParty === d.party;
            const dimmed =
              (hoveredParty != null && !isHovered) ||
              (hoveredParty == null && selectedParties.length > 0 && !inCoalition);
            const r = isHovered ? 5.1 : inCoalition && selectedParties.length > 0 ? 4.4 : 4.0;
            return (
              <circle
                key={`${d.party}-${d.seatIndex}-${i}`}
                cx={d.x}
                cy={d.y}
                r={r}
                fill={col}
                fillOpacity={dimmed ? 0.2 : 1}
                stroke={isHovered ? '#171916' : inCoalition ? '#FFFFFF' : 'transparent'}
                strokeWidth={isHovered ? 1.2 : inCoalition ? 1.1 : 0}
                className="cursor-pointer transition-[fill-opacity,r] duration-150"
                onMouseEnter={() => setHover(d.party)}
                onClick={() => toggleParty(d.party)}
              >
                <title>
                  {d.party} — seat {d.seatIndex} of {d.partyTotal} (click to toggle in coalition)
                </title>
              </circle>
            );
          })}

          {/* Dynamic Center Readout */}
          {activeInfo ? (
            <>
              <text
                x={cx}
                y={cy - 34}
                textAnchor="middle"
                fontSize={10}
                fontWeight={700}
                fill={activeColor || '#171916'}
                letterSpacing="0.06em"
              >
                {activeInfo.party}
              </text>
              <text
                x={cx}
                y={cy - 10}
                textAnchor="middle"
                fontSize={27}
                fontWeight={700}
                fill="#171916"
                className="tabular"
              >
                {activeInfo.seats}
              </text>
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={8.5} fill="#52504A" className="tabular">
                {((activeInfo.seats / houseSize) * 100).toFixed(1)}% of house
                {activeInfo.delta_seats != null
                  ? ` · ${activeInfo.delta_seats > 0 ? '+' : ''}${activeInfo.delta_seats}`
                  : ''}
              </text>
            </>
          ) : selectedParties.length > 0 ? (
            <>
              <text
                x={cx}
                y={cy - 34}
                textAnchor="middle"
                fontSize={9}
                fontWeight={700}
                fill={hasMajority ? '#496B58' : '#A94332'}
                letterSpacing="0.08em"
              >
                {hasMajority ? 'MAJORITY REACHED' : `${Math.abs(coalitionDiff)} SHORT OF MAJ`}
              </text>
              <text
                x={cx}
                y={cy - 10}
                textAnchor="middle"
                fontSize={27}
                fontWeight={700}
                fill={hasMajority ? '#2F5D4B' : '#171916'}
                className="tabular"
              >
                {coalitionSeats}
              </text>
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={8.5} fill="#52504A" className="tabular">
                {selectedParties.length} part{selectedParties.length === 1 ? 'y' : 'ies'} · {coalitionPct.toFixed(1)}%
              </text>
            </>
          ) : (
            <>
              <text x={cx} y={cy - 12} textAnchor="middle" fontSize={29} fontWeight={700} fill="#171916" className="tabular">
                {houseSize}
              </text>
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={8.5} fill="#52504A" letterSpacing="0.1em">
                ELECTED SEATS
              </text>
            </>
          )}
        </svg>

        {activeInfo && onOpenPartyOnMap && (
          <div className="mt-1 flex justify-center">
            <button
              type="button"
              onClick={() => onOpenPartyOnMap(activeInfo.party)}
              className="inline-flex items-center gap-1 rounded-full border border-[#D6D3CB] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#171916] hover:border-[#171916]"
            >
              Highlight {activeInfo.party} on map <ExternalLink className="h-2.5 w-2.5" />
            </button>
          </div>
        )}
      </div>

      {/* Live Coalition Majority Progress Gauge */}
      <div className="rounded-md border border-[#E5E0D6] bg-white px-3 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="inline-flex items-center gap-1 font-semibold text-[#171916]">
            <Sparkles className="h-3 w-3 text-[#A58A52]" />
            {selectedParties.length > 0 ? 'Custom Coalition Meter' : 'Click dots or parties to build a coalition'}
          </span>
          <span
            className={`font-mono font-bold tabular ${
              selectedParties.length === 0
                ? 'text-[#77736B]'
                : hasMajority
                ? 'text-[#496B58]'
                : 'text-[#A94332]'
            }`}
          >
            {selectedParties.length > 0
              ? `${coalitionSeats} / ${majority} (${coalitionDiff >= 0 ? `+${coalitionDiff}` : coalitionDiff})`
              : `Maj ${majority}`}
          </span>
        </div>

        {/* Stacked party progress bar with MAJ needle */}
        <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#EFECE4]">
          <div className="flex h-full w-full">
            {selectedParties
              .map((p) => seatLookup.get(p))
              .filter((x): x is NonNullable<typeof x> => Boolean(x))
              .sort((a, b) => b.seats - a.seats)
              .map((p) => (
                <div
                  key={p.party}
                  title={`${p.party}: ${p.seats} seats`}
                  style={{
                    width: `${(p.seats / houseSize) * 100}%`,
                    backgroundColor: partyColor(p.party, partyMap),
                  }}
                  className="h-full border-r border-white/70 last:border-0 transition-all duration-200"
                />
              ))}
          </div>
          {/* Majority tick marker */}
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-[#171916]"
            style={{ left: `${majPct}%` }}
            title={`Majority threshold: ${majority} seats`}
          />
        </div>

        {/* Historical / One-Click Coalition Presets */}
        {presets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#77736B] mr-0.5">Try:</span>
            {presets.map((pr) => {
              const prActive =
                pr.parties.length === selectedParties.length &&
                pr.parties.every((p) => selectedParties.includes(p));
              const prSeats = pr.parties.reduce((acc, p) => acc + (seatLookup.get(p)?.seats || 0), 0);
              if (prSeats === 0) return null;
              return (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => {
                    setSelected(prActive ? [] : pr.parties);
                    if (!prActive) setLayout('coalition');
                  }}
                  className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold transition-colors ${
                    prActive
                      ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                      : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#171916] hover:border-[#171916]'
                  }`}
                >
                  {pr.label} <span className="tabular opacity-75">{prSeats}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Party Legend Chips (click to add/remove, hover to spotlight) */}
      <div className="flex flex-wrap gap-1">
        {[...seatCounts]
          .filter((s) => s.seats > 0)
          .sort((a, b) => b.seats - a.seats)
          .slice(0, 9)
          .map((s) => {
            const on = selectedParties.includes(s.party);
            const hvr = hoveredParty === s.party;
            return (
              <button
                key={s.party}
                type="button"
                onMouseEnter={() => setHover(s.party)}
                onMouseLeave={() => setHover(null)}
                onClick={() => toggleParty(s.party)}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-all ${
                  on
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : hvr
                    ? 'border-[#171916] bg-white text-[#171916]'
                    : 'border-[#D6D3CB] bg-white text-[#171916] hover:border-[#171916]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: partyColor(s.party, partyMap) }}
                />
                <span>{s.party}</span>
                <span className="tabular opacity-75">{s.seats}</span>
              </button>
            );
          })}
      </div>
    </div>
  );
};
