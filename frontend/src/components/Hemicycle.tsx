import React, { useMemo, useState } from 'react';
import { ExternalLink, RotateCcw, Sparkles, X } from 'lucide-react';
import { PartyInfo } from '../types';
import { partyColor } from '../lib/constants';

export type HemicycleLayout = 'seats' | 'coalition' | 'rings';
export type HemicycleMode = 'inspect' | 'coalition';

export interface HemicycleSeatEntry {
  party: string;
  seats: number;
  contested?: number;
  strike_rate_pct?: number;
  vote_share_pct?: number;
  delta_seats?: number | null;
}

export interface HemicyclePreset {
  id: string;
  label: string;
  parties: string[];
}

interface HemicycleProps {
  seatCounts: HemicycleSeatEntry[];
  houseSize: number;
  year?: number;
  prevYear?: number | null;
  partyMap: Map<string, PartyInfo>;
  compact?: boolean;
  /** Controlled mode & selections (sync cleanly with adjacent party table) */
  mode?: HemicycleMode;
  onModeChange?: (mode: HemicycleMode) => void;
  inspectedParty?: string | null;
  onInspectParty?: (party: string | null) => void;
  hoveredParty?: string | null;
  onHoverParty?: (party: string | null) => void;
  selectedParties?: string[];
  onToggleCoalitionParty?: (party: string) => void;
  onSetSelectedParties?: (parties: string[]) => void;
  presets?: HemicyclePreset[];
  onOpenPartyOnMap?: (party: string) => void;
}

/**
 * Refined, zero-layout-shift interactive SVG parliamentary hemicycle.
 * - Inspect mode (default): click any dot or chip to pin a party's full stats without reordering dots.
 * - Build Coalition mode: combine parties or apply historical presets against the MAJ threshold.
 * - Three arc layouts: By Seats, Alliance Split (with Coalition/Opposition labels), and Ring Bands.
 */
export const Hemicycle: React.FC<HemicycleProps> = ({
  seatCounts,
  houseSize,
  year,
  prevYear = null,
  partyMap,
  compact = false,
  mode: extMode,
  onModeChange,
  inspectedParty: extInspected,
  onInspectParty,
  hoveredParty: extHovered,
  onHoverParty,
  selectedParties: extSelected,
  onToggleCoalitionParty,
  onSetSelectedParties,
  presets = [],
  onOpenPartyOnMap,
}) => {
  const [localMode, setLocalMode] = useState<HemicycleMode>('inspect');
  const [localInspected, setLocalInspected] = useState<string | null>(null);
  const [localHover, setLocalHover] = useState<string | null>(null);
  const [localSelected, setLocalSelected] = useState<string[]>([]);
  const [layout, setLayout] = useState<HemicycleLayout>('seats');
  const [showAllChips, setShowAllChips] = useState(false);

  const mode = extMode ?? localMode;
  const setMode = (m: HemicycleMode) => {
    if (onModeChange) onModeChange(m);
    else setLocalMode(m);
  };

  const inspectedParty = extInspected !== undefined ? extInspected : localInspected;
  const setInspected = (p: string | null) => {
    if (onInspectParty) onInspectParty(p);
    else setLocalInspected(p);
  };

  const hoveredParty = extHovered !== undefined ? extHovered : localHover;
  const setHover = (p: string | null) => {
    if (onHoverParty) onHoverParty(p);
    else setLocalHover(p);
  };

  const selectedParties = extSelected !== undefined ? extSelected : localSelected;
  const toggleCoalition = (p: string) => {
    if (onToggleCoalitionParty) onToggleCoalitionParty(p);
    else setLocalSelected((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };
  const setSelected = (ps: string[]) => {
    if (onSetSelectedParties) onSetSelectedParties(ps);
    else setLocalSelected(ps);
  };

  const handlePartyClick = (party: string) => {
    if (mode === 'coalition') {
      toggleCoalition(party);
    } else {
      setInspected(inspectedParty === party ? null : party);
    }
  };

  const majority = Math.floor(houseSize / 2) + 1;

  const allParties = useMemo(
    () => [...seatCounts].filter((x) => x.seats > 0).sort((a, b) => b.seats - a.seats),
    [seatCounts]
  );

  const seatLookup = useMemo(() => {
    const m = new Map<string, HemicycleSeatEntry>();
    allParties.forEach((s) => m.set(s.party, s));
    return m;
  }, [allParties]);

  const coalitionSeats = useMemo(
    () => selectedParties.reduce((sum, p) => sum + (seatLookup.get(p)?.seats || 0), 0),
    [selectedParties, seatLookup]
  );
  const hasMajority = coalitionSeats >= majority;
  const coalitionDiff = coalitionSeats - majority;
  const coalitionPct = Math.min(100, (coalitionSeats / houseSize) * 100);
  const majPct = (majority / houseSize) * 100;

  // Only reorder into coalition-left / opposition-right when explicitly in Alliance Split + Coalition mode with selections
  const orderedParties = useMemo(() => {
    if (layout === 'coalition' && mode === 'coalition' && selectedParties.length > 0) {
      const inC = allParties.filter((x) => selectedParties.includes(x.party));
      const outC = allParties.filter((x) => !selectedParties.includes(x.party));
      return [...inC, ...outC];
    }
    return allParties;
  }, [allParties, layout, mode, selectedParties]);

  const w = compact ? 240 : 380;
  const h = compact ? 122 : 210;
  const cx = w / 2;
  const cy = compact ? 112 : 188;

  const dots = useMemo(() => {
    const expanded: { party: string; seatIndex: number; partyTotal: number }[] = [];
    orderedParties.forEach((x) => {
      for (let i = 0; i < x.seats; i++) {
        expanded.push({ party: x.party, seatIndex: i + 1, partyTotal: x.seats });
      }
    });

    const total = expanded.length || houseSize;
    const rows = compact ? 5 : 7;
    const innerR = compact ? 52 : 76;
    const outerR = compact ? 104 : 158;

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
        const angle = Math.PI - t * Math.PI;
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
      pts.sort((a, b) => a.rIdx - b.rIdx || b.angle - a.angle);
    } else {
      pts.sort((a, b) => b.angle - a.angle || a.r - b.r);
    }

    return pts.map((p, idx) => ({
      ...p,
      idx,
      party: expanded[idx]?.party || 'OTH',
      seatIndex: expanded[idx]?.seatIndex || idx + 1,
      partyTotal: expanded[idx]?.partyTotal || 0,
    }));
  }, [orderedParties, houseSize, compact, layout, cx, cy]);

  const splitRayAngle = useMemo(() => {
    if (layout !== 'coalition' || mode !== 'coalition' || selectedParties.length === 0 || coalitionSeats === 0 || coalitionSeats >= houseSize) {
      return null;
    }
    return Math.PI - (coalitionSeats / houseSize) * Math.PI;
  }, [layout, mode, selectedParties.length, coalitionSeats, houseSize]);

  // Which party is currently highlighted in the center readout?
  const focusParty = hoveredParty ?? (mode === 'inspect' ? inspectedParty : null);
  const focusInfo = focusParty ? seatLookup.get(focusParty) || null : null;
  const focusColor = focusInfo ? partyColor(focusInfo.party, partyMap) : null;

  const chipsToShow = showAllChips ? allParties : allParties.slice(0, 8);
  const hiddenChipCount = allParties.length - chipsToShow.length;

  if (compact) {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full max-w-[340px] mx-auto overflow-visible" aria-label={`Hemicycle showing ${houseSize} seats`}>
        <line x1={cx} y1={8} x2={cx} y2={cy - 42} stroke="#171916" strokeWidth="1" strokeDasharray="3,2" opacity="0.45" />
        <text x={cx} y={6} textAnchor="middle" fontSize={8} fill="#52504A" className="tabular">
          MAJ {majority}
        </text>
        {dots.map((d) => (
          <circle key={d.idx} cx={d.x} cy={d.y} r={2.9} fill={partyColor(d.party, partyMap)}>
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
      {/* Row 1: Clear 2-mode pill (Inspect vs Build Coalition) + Layout switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded border border-[#D6D3CB] bg-white p-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => {
              setMode('inspect');
              if (layout === 'coalition') setLayout('seats');
            }}
            aria-pressed={mode === 'inspect'}
            className={`rounded px-2 py-0.5 font-semibold transition-colors ${
              mode === 'inspect' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:text-[#171916]'
            }`}
          >
            Inspect
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('coalition');
              setInspected(null);
            }}
            aria-pressed={mode === 'coalition'}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold transition-colors ${
              mode === 'coalition' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:text-[#171916]'
            }`}
          >
            <Sparkles className="h-2.5 w-2.5" /> Coalition
          </button>
        </div>

        <div className="inline-flex rounded border border-[#D6D3CB] bg-white p-0.5 text-[10px]">
          {(
            [
              ['seats', 'Wedges'],
              ['coalition', 'Split'],
              ['rings', 'Rings'],
            ] as [HemicycleLayout, string][]
          ).map(([id, lbl]) => {
            const disabled = id === 'coalition' && mode !== 'coalition';
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                title={disabled ? 'Switch to Coalition mode to split coalition vs opposition' : undefined}
                onClick={() => setLayout(id)}
                className={`rounded px-2 py-0.5 font-semibold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                  layout === id ? 'bg-[#EAE5DA] text-[#171916]' : 'text-[#52504A] hover:text-[#171916]'
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      </div>

      {/* SVG Hemicycle (smooth, gap-free hit targets, zero reordering in Inspect mode!) */}
      <div className="relative">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full max-w-[420px] mx-auto overflow-visible select-none"
          role="img"
          aria-label={`Interactive ${year ?? ''} Vidhan Sabha hemicycle showing ${houseSize} seats, majority ${majority}`}
          onMouseLeave={() => setHover(null)}
        >
          {/* Amphitheatre backdrop arcs */}
          <path d={`M ${cx - 166} ${cy} A 166 166 0 0 1 ${cx + 166} ${cy}`} fill="none" stroke="#E5E0D6" strokeWidth={1} />
          <path d={`M ${cx - 68} ${cy} A 68 68 0 0 1 ${cx + 68} ${cy}`} fill="#F4F1E9" fillOpacity={0.75} stroke="#E5E0D6" strokeWidth={1} />

          {/* Majority threshold line & badge */}
          <line
            x1={cx}
            y1={17}
            x2={cx}
            y2={cy - 68}
            stroke={mode === 'coalition' && selectedParties.length > 0 && hasMajority ? '#496B58' : '#171916'}
            strokeWidth={mode === 'coalition' && selectedParties.length > 0 && hasMajority ? 1.8 : 1.1}
            strokeDasharray="3.5,2.5"
            opacity={mode === 'coalition' && selectedParties.length > 0 && hasMajority ? 0.92 : 0.4}
          />
          <rect
            x={cx - 28}
            y={2}
            width={56}
            height={15}
            rx={3}
            fill={mode === 'coalition' && selectedParties.length > 0 && hasMajority ? '#496B58' : '#EFECE4'}
          />
          <text
            x={cx}
            y={12.5}
            textAnchor="middle"
            fontSize={8.2}
            fontWeight={700}
            fill={mode === 'coalition' && selectedParties.length > 0 && hasMajority ? '#FAF9F6' : '#52504A'}
            className="tabular"
          >
            MAJ {majority}
          </text>

          {/* Split dividing ray when in Coalition + Split layout */}
          {splitRayAngle != null && (
            <line
              x1={cx + Math.cos(splitRayAngle) * 70}
              y1={cy - Math.sin(splitRayAngle) * 70}
              x2={cx + Math.cos(splitRayAngle) * 168}
              y2={cy - Math.sin(splitRayAngle) * 168}
              stroke={hasMajority ? '#496B58' : '#A94332'}
              strokeWidth={1.8}
              strokeDasharray="2.5,2"
            />
          )}

          {/* Left/Right arc labels in Coalition Split mode */}
          {layout === 'coalition' && mode === 'coalition' && selectedParties.length > 0 && (
            <>
              <text x={24} y={cy + 14} fontSize={8} fontWeight={700} fill={hasMajority ? '#496B58' : '#A94332'} letterSpacing="0.08em">
                COALITION ({coalitionSeats})
              </text>
              <text x={w - 24} y={cy + 14} textAnchor="end" fontSize={8} fontWeight={700} fill="#77736B" letterSpacing="0.08em">
                OPPOSITION ({Math.max(0, houseSize - coalitionSeats)})
              </text>
            </>
          )}

          {/* Seat dots — each paired with a seamless r=5.6 hit circle to stop hover flicker */}
          {dots.map((d) => {
            const col = partyColor(d.party, partyMap);
            const inCoalition = mode === 'coalition' && selectedParties.includes(d.party);
            const isFocused = focusParty === d.party;
            const dimmed =
              focusParty != null
                ? !isFocused
                : mode === 'coalition' && selectedParties.length > 0 && !inCoalition;
            const r = isFocused ? 4.8 : inCoalition ? 4.3 : 3.9;
            return (
              <g
                key={d.idx}
                className="cursor-pointer"
                onMouseEnter={() => setHover(d.party)}
                onClick={() => handlePartyClick(d.party)}
              >
                <circle cx={d.x} cy={d.y} r={5.8} fill="transparent" />
                <circle
                  cx={d.x}
                  cy={d.y}
                  r={r}
                  fill={col}
                  fillOpacity={dimmed ? 0.16 : 1}
                  stroke={isFocused ? '#171916' : inCoalition ? '#FFFFFF' : 'transparent'}
                  strokeWidth={isFocused ? 1.1 : inCoalition ? 0.9 : 0}
                  style={{ transition: 'fill-opacity 120ms ease, r 120ms ease' }}
                />
                <title>
                  {d.party} · {d.partyTotal} seat{d.partyTotal === 1 ? '' : 's'} (#{d.seatIndex} of {d.partyTotal})
                </title>
              </g>
            );
          })}

          {/* Center Readout */}
          {focusInfo ? (
            <>
              <text x={cx} y={cy - 36} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={focusColor || '#171916'} letterSpacing="0.06em">
                {focusInfo.party}
              </text>
              <text x={cx} y={cy - 11} textAnchor="middle" fontSize={28} fontWeight={700} fill="#171916" className="tabular">
                {focusInfo.seats}
              </text>
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={8.5} fill="#52504A" className="tabular">
                {((focusInfo.seats / houseSize) * 100).toFixed(1)}% seats
                {focusInfo.vote_share_pct != null ? ` · ${focusInfo.vote_share_pct.toFixed(1)}% vote` : ''}
              </text>
            </>
          ) : mode === 'coalition' && selectedParties.length > 0 ? (
            <>
              <text
                x={cx}
                y={cy - 36}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={700}
                fill={hasMajority ? '#496B58' : '#A94332'}
                letterSpacing="0.08em"
              >
                {hasMajority ? 'MAJORITY REACHED' : `${Math.abs(coalitionDiff)} SHORT OF MAJ`}
              </text>
              <text x={cx} y={cy - 11} textAnchor="middle" fontSize={28} fontWeight={700} fill={hasMajority ? '#2F5D4B' : '#171916'} className="tabular">
                {coalitionSeats}
              </text>
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={8.5} fill="#52504A" className="tabular">
                {selectedParties.length} part{selectedParties.length === 1 ? 'y' : 'ies'} · {coalitionPct.toFixed(1)}% of house
              </text>
            </>
          ) : (
            <>
              <text x={cx} y={cy - 13} textAnchor="middle" fontSize={30} fontWeight={700} fill="#171916" className="tabular">
                {houseSize}
              </text>
              <text x={cx} y={cy + 3} textAnchor="middle" fontSize={8.5} fill="#52504A" letterSpacing="0.1em">
                ELECTED SEATS
              </text>
            </>
          )}
        </svg>
      </div>

      {/* Fixed-height Detail / Action Strip (ZERO layout shift on hover!) */}
      <div className="min-h-[60px] rounded-md border border-[#E5E0D6] bg-white px-3 py-2 flex flex-col justify-center">
        {mode === 'inspect' ? (
          focusInfo ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: focusColor || '#52504A' }} />
                  <span className="font-bold text-[12.5px] text-[#171916]">{focusInfo.party}</span>
                  {inspectedParty === focusInfo.party && (
                    <span className="rounded bg-[#EAE5DA] px-1 py-0 text-[8.5px] font-bold uppercase text-[#52504A]">Pinned</span>
                  )}
                  {focusInfo.delta_seats != null && (
                    <span
                      className={`font-mono text-[10.5px] font-bold tabular ${
                        focusInfo.delta_seats > 0 ? 'text-[#496B58]' : focusInfo.delta_seats < 0 ? 'text-[#A94332]' : 'text-[#77736B]'
                      }`}
                    >
                      {focusInfo.delta_seats > 0 ? `+${focusInfo.delta_seats}` : focusInfo.delta_seats} vs {prevYear}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[10.5px] text-[#52504A] tabular">
                  <strong>{focusInfo.seats}</strong> / {houseSize} seats
                  {focusInfo.contested != null && <> · {focusInfo.contested} contested</>}
                  {focusInfo.strike_rate_pct != null && <> · {focusInfo.strike_rate_pct.toFixed(1)}% strike</>}
                  {focusInfo.vote_share_pct != null && <> · {focusInfo.vote_share_pct.toFixed(2)}% vote</>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {onOpenPartyOnMap && (
                  <button
                    type="button"
                    onClick={() => onOpenPartyOnMap(focusInfo.party)}
                    className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2 py-1 text-[10px] font-semibold text-[#171916] hover:border-[#171916]"
                  >
                    Map <ExternalLink className="h-2.5 w-2.5" />
                  </button>
                )}
                {inspectedParty === focusInfo.party && (
                  <button
                    type="button"
                    onClick={() => setInspected(null)}
                    aria-label="Unpin party"
                    className="rounded p-1 text-[#77736B] hover:bg-[#EFECE4] hover:text-[#171916]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center text-[11px] text-[#77736B]">
              Hover or click any seat dot, chip, or table row to pin a party’s full snapshot.
            </div>
          )
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-[#171916]">
                {selectedParties.length > 0 ? selectedParties.join(' + ') : 'Select parties to test majority'}
              </span>
              <div className="flex items-center gap-2">
                <span className={`font-mono font-bold tabular ${selectedParties.length === 0 ? 'text-[#77736B]' : hasMajority ? 'text-[#496B58]' : 'text-[#A94332]'}`}>
                  {selectedParties.length > 0 ? `${coalitionSeats} / ${majority} (${coalitionDiff >= 0 ? `+${coalitionDiff}` : coalitionDiff})` : `Maj ${majority}`}
                </span>
                {selectedParties.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelected([]);
                      setLayout('seats');
                    }}
                    className="inline-flex items-center gap-0.5 text-[9.5px] font-medium text-[#77736B] hover:text-[#A94332]"
                  >
                    <RotateCcw className="h-2.5 w-2.5" /> Clear
                  </button>
                )}
              </div>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#EFECE4]">
              <div className="flex h-full w-full">
                {selectedParties
                  .map((p) => seatLookup.get(p))
                  .filter((x): x is HemicycleSeatEntry => Boolean(x))
                  .sort((a, b) => b.seats - a.seats)
                  .map((p) => (
                    <div
                      key={p.party}
                      title={`${p.party}: ${p.seats} seats`}
                      style={{
                        width: `${(p.seats / houseSize) * 100}%`,
                        backgroundColor: partyColor(p.party, partyMap),
                      }}
                      className="h-full border-r border-white/70 last:border-0"
                    />
                  ))}
              </div>
              <div className="absolute top-0 bottom-0 w-[2px] bg-[#171916]" style={{ left: `${majPct}%` }} title={`Majority: ${majority}`} />
            </div>
          </div>
        )}
      </div>

      {/* One-Click Historical Coalition Presets (always visible — cleanly switches into Coalition mode!) */}
      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-[#77736B] mr-0.5">Alliances:</span>
          {presets.map((pr) => {
            const prActive =
              mode === 'coalition' &&
              pr.parties.length === selectedParties.length &&
              pr.parties.every((p) => selectedParties.includes(p));
            const prSeats = pr.parties.reduce((acc, p) => acc + (seatLookup.get(p)?.seats || 0), 0);
            if (prSeats === 0) return null;
            return (
              <button
                key={pr.id}
                type="button"
                onClick={() => {
                  if (prActive) {
                    setSelected([]);
                    setLayout('seats');
                  } else {
                    setMode('coalition');
                    setInspected(null);
                    setSelected(pr.parties);
                    setLayout('coalition');
                  }
                }}
                aria-pressed={prActive}
                className={`rounded-full border px-2 py-0.5 text-[9.5px] font-semibold transition-colors ${
                  prActive
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : 'border-[#D6D3CB] bg-white text-[#171916] hover:border-[#171916]'
                }`}
              >
                {pr.label} <span className="tabular opacity-75">{prSeats}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ALL Winning Party Chips (expandable — never silently hides smaller parties!) */}
      <div className="flex flex-wrap gap-1 border-t border-[#E5E0D6] pt-2">
        {chipsToShow.map((s) => {
          const isSelected = mode === 'coalition' ? selectedParties.includes(s.party) : inspectedParty === s.party;
          const isHvr = hoveredParty === s.party;
          return (
            <button
              key={s.party}
              type="button"
              aria-pressed={isSelected}
              onMouseEnter={() => setHover(s.party)}
              onMouseLeave={() => setHover(null)}
              onClick={() => handlePartyClick(s.party)}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                isSelected
                  ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                  : isHvr
                  ? 'border-[#171916] bg-white text-[#171916]'
                  : 'border-[#D6D3CB] bg-white text-[#171916] hover:border-[#171916]'
              }`}
            >
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: partyColor(s.party, partyMap) }} />
              <span>{s.party}</span>
              <span className="tabular opacity-75">{s.seats}</span>
            </button>
          );
        })}
        {hiddenChipCount > 0 && (
          <button
            type="button"
            onClick={() => setShowAllChips(true)}
            className="rounded border border-dashed border-[#B8B1A4] bg-[#F4F1E9] px-1.5 py-0.5 text-[10px] font-semibold text-[#52504A] hover:border-[#171916] hover:text-[#171916]"
          >
            +{hiddenChipCount} more
          </button>
        )}
        {showAllChips && allParties.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAllChips(false)}
            className="rounded border border-dashed border-[#B8B1A4] bg-[#F4F1E9] px-1.5 py-0.5 text-[10px] font-semibold text-[#52504A] hover:border-[#171916] hover:text-[#171916]"
          >
            Show less
          </button>
        )}
      </div>
    </div>
  );
};
