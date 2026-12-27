import React, { useMemo } from 'react';
import { PartyInfo, SeatResult } from '../types';
import { fmtPct, partyColor } from '../lib/constants';

interface MaharashtraCartogramProps {
  seats: SeatResult[];
  partyMap: Map<string, PartyInfo>;
  metric?: 'party' | 'turnout';
  hoverSeatKey?: string | null;
  highlightDistrict?: string | null;
  spotlightParty?: string | null;
  onHoverSeat?: (seat: SeatResult | null) => void;
  onSelectSeat: (seat: SeatResult) => void;
}

const REGION_META: { region: string; short: string; cols: number }[] = [
  { region: 'Konkan and Mumbai MMR', short: 'Konkan & MMR', cols: 5 },
  { region: 'North Maharashtra', short: 'North Maharashtra', cols: 5 },
  { region: 'Western Maharashtra', short: 'Western Maharashtra', cols: 7 },
  { region: 'Marathwada', short: 'Marathwada', cols: 6 },
  { region: 'Vidarbha', short: 'Vidarbha', cols: 7 },
];

export function turnoutColor(pct: number | null): string {
  if (pct == null) return '#E5E3DD';
  if (pct < 55) return '#EDE0D4';
  if (pct < 60) return '#E6C2A8';
  if (pct < 65) return '#D9936D';
  if (pct < 70) return '#C2613F';
  return '#8C331E';
}

/**
 * Equal-area 288-constituency cartogram grouped by Maharashtra's 5 macro-regions.
 * Every tile represents exactly 1 MLA constituency, neutralizing urban polygon distortion
 * in Mumbai, Thane, and Pune.
 */
export const MaharashtraCartogram: React.FC<MaharashtraCartogramProps> = ({
  seats,
  partyMap,
  metric = 'party',
  hoverSeatKey = null,
  highlightDistrict = null,
  spotlightParty = null,
  onHoverSeat,
  onSelectSeat,
}) => {
  const grouped = useMemo(() => {
    const byReg = new Map<string, SeatResult[]>();
    seats.forEach((s) => {
      const r = s.region || 'Western Maharashtra';
      const arr = byReg.get(r) || [];
      arr.push(s);
      byReg.set(r, arr);
    });
    return REGION_META.map((rm) => {
      const list = (byReg.get(rm.region) || []).sort((a, b) => {
        if (metric === 'turnout') return (b.turnout_pct ?? 0) - (a.turnout_pct ?? 0);
        const dc = (a.district || '').localeCompare(b.district || '');
        return dc !== 0 ? dc : a.ac_no - b.ac_no;
      });
      return { ...rm, list };
    });
  }, [seats, metric]);

  const tileGrid = (g: (typeof grouped)[number]) => (
    <div key={g.region} className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-bold tracking-[-0.01em] text-[#171916]">{g.short}</span>
        <span className="text-[10px] tabular text-[#77736A]">{g.list.length}</span>
      </div>
      <div
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))` }}
      >
        {g.list.map((s) => {
          const fill =
            metric === 'turnout' ? turnoutColor(s.turnout_pct) : partyColor(s.winner_party, partyMap);
          const isHover = hoverSeatKey === s.ac_key;
          const isDistMatch = !highlightDistrict || s.district === highlightDistrict;
          const isPartyMatch = !spotlightParty || s.winner_party === spotlightParty;
          const dim =
            (hoverSeatKey != null && !isHover) ||
            (highlightDistrict != null && !isDistMatch) ||
            (spotlightParty != null && !isPartyMatch);
          return (
            <button
              key={s.ac_key}
              type="button"
              onClick={() => onSelectSeat(s)}
              onMouseEnter={() => onHoverSeat?.(s)}
              onMouseLeave={() => onHoverSeat?.(null)}
              title={`#${s.ac_no} ${s.ac_name} (${s.district}) — ${s.winner_party} ${fmtPct(s.winner_vote_pct)} · Turnout ${fmtPct(s.turnout_pct)}`}
              aria-label={`${s.ac_name}, ${s.district}, ${s.winner_party}`}
              className="aspect-square w-full rounded-[2px] transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-[#171916]"
              style={{
                backgroundColor: fill,
                opacity: dim ? 0.35 : 0.94,
                transform: isHover ? 'scale(1.25)' : undefined,
                boxShadow: isHover ? '0 0 0 1.5px #171916' : undefined,
                zIndex: isHover ? 10 : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );

  // Geographic west-to-east arrangement:
  // Col 1: Konkan & Mumbai MMR (west)
  // Col 2: North MH (top) + Western MH (bottom)
  // Col 3: Marathwada (center-east)
  // Col 4: Vidarbha (east)
  return (
    <div
      className="grid w-full gap-4 p-3 sm:grid-cols-2 lg:grid-cols-[0.82fr_1.05fr_0.92fr_1.05fr] items-start"
      onMouseLeave={() => onHoverSeat?.(null)}
      role="region"
      aria-label="Equal-area 288-seat Maharashtra cartogram"
    >
      <div>{tileGrid(grouped[0])}</div>
      <div className="space-y-4">
        {tileGrid(grouped[1])}
        {tileGrid(grouped[2])}
      </div>
      <div>{tileGrid(grouped[3])}</div>
      <div>{tileGrid(grouped[4])}</div>
    </div>
  );
};
