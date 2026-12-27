import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pause, Play } from 'lucide-react';
import { PartiesBundle, PartyInfo } from '../types';
import { ELECTION_YEARS, partyColor } from '../lib/constants';
import { SourceTag } from './SourceTag';

interface PartySeatMatrixProps {
  bundle: PartiesBundle;
  partyMap: Map<string, PartyInfo>;
  selectedYear: number;
  onSelectYear: (yr: number) => void;
  onOpenPartyOnMap: (partyCode: string) => void;
}

const MATRIX_PARTIES = ['INC', 'BJP', 'SHS', 'NCP', 'SS-UBT', 'NCP-SP', 'PWPI', 'JNP', 'INC(U)', 'IND', 'MNS'];

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(23,25,22,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export const PartySeatMatrix: React.FC<PartySeatMatrixProps> = ({
  bundle,
  partyMap,
  selectedYear,
  onSelectYear,
  onOpenPartyOnMap,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState<'table' | 'cards' | 'race'>('table');
  const [focusParty, setFocusParty] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ party: string; year: number; won: number; votePct: number; contested: number } | null>(null);
  const [playing, setPlaying] = useState(false);

  // Build quick lookup: party -> year -> { won, votePct, contested, strike }
  const lookup = useMemo(() => {
    const m = new Map<string, Map<number, { won: number; votePct: number; contested: number; strike: number }>>();
    bundle.series.forEach((row) => {
      if (!MATRIX_PARTIES.includes(row.party)) return;
      if (!m.has(row.party)) m.set(row.party, new Map());
      m.get(row.party)!.set(row.year, {
        won: row.won,
        votePct: row.vote_share_pct,
        contested: row.contested,
        strike: row.strike_rate_pct,
      });
    });
    return m;
  }, [bundle.series]);

  const partyStats = useMemo(() => {
    return MATRIX_PARTIES.map((party) => {
      const yrMap = lookup.get(party);
      let totalWon = 0;
      let peakWon = 0;
      let peakYear = 1962;
      let activeCycles = 0;
      ELECTION_YEARS.forEach((yr) => {
        const d = yrMap?.get(yr);
        if (d) {
          totalWon += d.won;
          if (d.contested > 0 || d.won > 0) activeCycles += 1;
          if (d.won > peakWon) {
            peakWon = d.won;
            peakYear = yr;
          }
        }
      });
      return {
        party,
        name: partyMap.get(party)?.party_name || party,
        color: partyColor(party, partyMap),
        totalWon,
        peakWon,
        peakYear,
        activeCycles,
        yrMap,
      };
    });
  }, [lookup, partyMap]);

  const maxSeatsOverall = useMemo(
    () => Math.max(1, ...partyStats.flatMap((p) => ELECTION_YEARS.map((y) => p.yrMap?.get(y)?.won ?? 0))),
    [partyStats]
  );

  // Race bar auto-play timer
  useEffect(() => {
    if (!playing || view !== 'race') return;
    const t = window.setInterval(() => {
      const idx = ELECTION_YEARS.indexOf(selectedYear as (typeof ELECTION_YEARS)[number]);
      const next = (idx + 1) % ELECTION_YEARS.length;
      onSelectYear(ELECTION_YEARS[next]);
    }, 1150);
    return () => window.clearInterval(t);
  }, [playing, view, selectedYear, onSelectYear]);

  const raceRows = useMemo(() => {
    return partyStats
      .map((p) => ({
        party: p.party,
        name: p.name,
        color: p.color,
        won: p.yrMap?.get(selectedYear)?.won ?? 0,
        votePct: p.yrMap?.get(selectedYear)?.votePct ?? 0,
        contested: p.yrMap?.get(selectedYear)?.contested ?? 0,
      }))
      .filter((r) => r.won > 0 || r.contested > 0)
      .sort((a, b) => b.won - a.won || b.votePct - a.votePct);
  }, [partyStats, selectedYear]);

  const raceMax = Math.max(145, raceRows[0]?.won ?? 100);
  const selectedPartyObj = focusParty ? partyStats.find((p) => p.party === focusParty) || null : null;
  const yrIndex = ELECTION_YEARS.indexOf(selectedYear as (typeof ELECTION_YEARS)[number]);

  return (
    <section id="pf-seat-matrix" className="scroll-mt-16 rounded-md border border-[#E5E5E3] bg-white px-5 py-4 space-y-4">
      <div className={`flex flex-wrap items-center justify-between gap-3 ${expanded ? 'border-b border-[#E5E5E3] pb-3' : ''}`}>
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
            Every Election · Every Major Party
          </div>
          <h2 className="mt-0.5 font-editorial text-[20px] font-semibold text-[#171916]">
            Seats Won per Election (1962–2024)
          </h2>
          <p className="mt-0.5 text-[12px] text-[#52504A]">
            {expanded
              ? 'Click any party to highlight its full 62-year story, click any year column to jump the Snapshot, or press Play in Race mode.'
              : 'Full 11-party × 14-election heatmap table, mini sparklines & animated race bars.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {expanded && (
            <>
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                {(
                  [
                    ['table', 'Heatmap Table'],
                    ['cards', 'Mini Sparklines'],
                    ['race', 'Year Race Bars'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setView(k);
                      if (k !== 'race') setPlaying(false);
                    }}
                    className={`rounded px-2.5 py-1 font-medium transition-colors ${
                      view === k ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:text-[#171916]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <SourceTag label="Official TCPD / ECI" kind="official" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setExpanded((prev) => {
                if (prev) setPlaying(false);
                return !prev;
              });
            }}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-1.5 text-[11.5px] font-semibold text-[#171916] transition-colors hover:border-[#171916] hover:bg-white"
          >
            {expanded ? (
              <>
                Collapse <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                Expand <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <>

      {/* Live Hover / Focus Strip */}
      <div className="flex min-h-[34px] flex-wrap items-center justify-between gap-2 rounded border border-[#EFECE4] bg-[#FAF9F6] px-3 py-1.5 text-[11.5px]">
        {hoverCell ? (
          <div className="flex flex-wrap items-center gap-x-2 tabular">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: partyColor(hoverCell.party, partyMap) }} />
            <strong className="font-sans text-[#171916]">{hoverCell.party}</strong>
            <span className="text-[#68645C]">in <strong>{hoverCell.year}</strong>:</span>
            <strong className="text-[#171916]">{hoverCell.won} seats won</strong>
            <span className="text-[#68645C]">· {hoverCell.votePct.toFixed(1)}% vote share · {hoverCell.contested} contested</span>
          </div>
        ) : selectedPartyObj ? (
          <div className="flex flex-wrap items-center gap-x-3 tabular">
            <span className="inline-flex items-center gap-1.5 font-sans font-bold text-[#171916]">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: selectedPartyObj.color }} />
              {selectedPartyObj.name} ({selectedPartyObj.party})
            </span>
            <span className="text-[#52504A]">Peak: <strong>{selectedPartyObj.peakWon}</strong> in <strong>{selectedPartyObj.peakYear}</strong></span>
            <span className="text-[#52504A]">Total won: <strong>{selectedPartyObj.totalWon}</strong> seats across {selectedPartyObj.activeCycles} cycles</span>
          </div>
        ) : (
          <span className="text-[#68645C]">Hover any cell or card to inspect exact seats, vote share, and contested count.</span>
        )}
        <div className="flex items-center gap-2">
          {selectedPartyObj && (
            <>
              <button
                type="button"
                onClick={() => onOpenPartyOnMap(selectedPartyObj.party)}
                className="text-[11px] font-semibold text-[#A94332] hover:underline"
              >
                Show {selectedPartyObj.party} on map →
              </button>
              <button
                type="button"
                onClick={() => setFocusParty(null)}
                className="text-[11px] text-[#68645C] hover:text-[#171916]"
              >
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {/* VIEW 1: Interactive Heatmap Table (11 parties × 14 elections) */}
      {view === 'table' && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-center text-[11px] tabular">
            <thead>
              <tr className="border-b-2 border-[#171916]">
                <th className="sticky left-0 z-10 bg-white py-2 pr-3 text-left font-sans text-[10.5px] font-semibold uppercase tracking-wider text-[#52504A]">
                  Party
                </th>
                {ELECTION_YEARS.map((yr) => {
                  const isSel = yr === selectedYear;
                  return (
                    <th key={yr} className="px-0.5 py-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectYear(yr)}
                        className={`rounded px-1 py-0.5 font-mono text-[10.5px] font-semibold transition-colors ${
                          isSel ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:bg-[#EFECE4] hover:text-[#171916]'
                        }`}
                      >
                        {yr}
                      </button>
                    </th>
                  );
                })}
                <th className="py-2 pl-2 text-right font-sans text-[10px] font-semibold uppercase tracking-wider text-[#52504A]">
                  Total
                </th>
                <th className="py-2 pl-2 text-right font-sans text-[10px] font-semibold uppercase tracking-wider text-[#52504A]">
                  Peak
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA]">
              {partyStats.map((ps) => {
                const isDim = focusParty !== null && focusParty !== ps.party;
                const isSel = focusParty === ps.party;
                return (
                  <tr
                    key={ps.party}
                    className={`transition-opacity ${isDim ? 'opacity-30' : 'opacity-100'} ${isSel ? 'bg-[#F8EFEA]/45' : ''}`}
                  >
                    <td className="sticky left-0 z-10 bg-white py-1 pr-3 text-left">
                      <button
                        type="button"
                        onClick={() => setFocusParty((cur) => (cur === ps.party ? null : ps.party))}
                        className="inline-flex items-center gap-1.5 font-sans text-[11.5px] font-semibold text-[#171916] hover:text-[#A94332]"
                      >
                        <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: ps.color }} />
                        {ps.party}
                      </button>
                    </td>
                    {ELECTION_YEARS.map((yr) => {
                      const d = ps.yrMap?.get(yr);
                      const won = d?.won ?? 0;
                      const intensity = won > 0 ? Math.min(0.92, 0.14 + Math.sqrt(won / maxSeatsOverall) * 0.78) : 0;
                      const lightText = intensity >= 0.56;
                      return (
                        <td key={yr} className={`p-0.5 ${yr === selectedYear ? 'bg-[#171916]/[0.04]' : ''}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setFocusParty(ps.party);
                              onSelectYear(yr);
                            }}
                            onMouseEnter={() =>
                              setHoverCell(
                                d
                                  ? { party: ps.party, year: yr, won: d.won, votePct: d.votePct, contested: d.contested }
                                  : { party: ps.party, year: yr, won: 0, votePct: 0, contested: 0 }
                              )
                            }
                            onMouseLeave={() => setHoverCell(null)}
                            className="flex h-7 w-full items-center justify-center rounded-[3px] font-semibold transition-transform hover:scale-105 hover:ring-1 hover:ring-[#171916]"
                            style={{
                              backgroundColor: won > 0 ? hexWithAlpha(ps.color, intensity) : '#F6F5F1',
                              color: won > 0 ? (lightText ? '#FFFFFF' : '#171916') : '#C8C4BA',
                            }}
                          >
                            {won > 0 ? won : '·'}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-1 pl-2 text-right font-bold text-[#171916]">{ps.totalWon}</td>
                    <td className="py-1 pl-2 text-right text-[10px] text-[#52504A] whitespace-nowrap">
                      <strong className="text-[#171916]">{ps.peakWon}</strong> <span className="text-[#8B887F]">’{String(ps.peakYear).slice(2)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* VIEW 2: Interactive Mini Sparkline Cards */}
      {view === 'cards' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {partyStats.map((ps) => {
            const pts = ELECTION_YEARS.map((yr) => ps.yrMap?.get(yr)?.won ?? 0);
            const maxP = Math.max(1, ps.peakWon);
            const isSel = focusParty === ps.party;
            return (
              <div
                key={ps.party}
                onClick={() => setFocusParty((cur) => (cur === ps.party ? null : ps.party))}
                className={`cursor-pointer rounded-md border p-3.5 transition-colors ${
                  isSel ? 'border-[#171916] bg-[#F8EFEA]/55' : 'border-[#E5E5E3] bg-[#FAF9F6]/60 hover:border-[#171916]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[13px] text-[#171916]">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: ps.color }} />
                    {ps.party}
                  </div>
                  <div className="tabular text-[11px] text-[#52504A]">
                    Peak <strong className="text-[#171916]">{ps.peakWon}</strong> ({ps.peakYear})
                  </div>
                </div>
                <svg viewBox="0 0 280 56" className="mt-2 h-14 w-full">
                  {pts.map((val, i) => {
                    const barW = 16;
                    const x = i * 20 + 2;
                    const h = val > 0 ? Math.max(3, (val / maxP) * 44) : 1.5;
                    const yr = ELECTION_YEARS[i];
                    return (
                      <g
                        key={yr}
                        onMouseEnter={() => {
                          const d = ps.yrMap?.get(yr);
                          setHoverCell({ party: ps.party, year: yr, won: d?.won ?? 0, votePct: d?.votePct ?? 0, contested: d?.contested ?? 0 });
                        }}
                        onMouseLeave={() => setHoverCell(null)}
                      >
                        <rect
                          x={x}
                          y={50 - h}
                          width={barW}
                          height={h}
                          rx="2"
                          fill={val > 0 ? ps.color : '#E2DFD7'}
                          fillOpacity={yr === selectedYear ? 1 : val > 0 ? 0.72 : 1}
                          stroke={yr === selectedYear ? '#171916' : 'none'}
                          strokeWidth="1.2"
                        />
                      </g>
                    );
                  })}
                </svg>
                <div className="mt-1 flex items-center justify-between text-[10px] tabular text-[#68645C]">
                  <span>1962</span>
                  <span className="font-semibold text-[#171916]">{ps.totalWon} total seats won</span>
                  <span>2024</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: Animated Year Race Bars */}
      {view === 'race' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#171916] px-3 py-1.5 text-[12px] font-semibold text-white hover:opacity-90"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {playing ? 'Pause' : 'Play 1962–2024'}
              </button>
              <button
                type="button"
                disabled={yrIndex <= 0}
                onClick={() => onSelectYear(ELECTION_YEARS[Math.max(0, yrIndex - 1)])}
                className="rounded border border-[#D6D3CB] p-1.5 text-[#171916] hover:bg-[#FAF9F6] disabled:opacity-30"
                aria-label="Previous election year"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="font-editorial text-[26px] font-bold tabular leading-none text-[#171916] px-1">
                {selectedYear}
              </span>
              <button
                type="button"
                disabled={yrIndex >= ELECTION_YEARS.length - 1}
                onClick={() => onSelectYear(ELECTION_YEARS[Math.min(ELECTION_YEARS.length - 1, yrIndex + 1)])}
                className="rounded border border-[#D6D3CB] p-1.5 text-[#171916] hover:bg-[#FAF9F6] disabled:opacity-30"
                aria-label="Next election year"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="text-[11px] tabular text-[#68645C]">
              Majority line: <strong>{selectedYear === 1962 ? 133 : selectedYear <= 1972 ? 136 : 145}</strong> seats
            </div>
          </div>

          <div className="space-y-2 relative">
            {raceRows.map((r) => {
              const pct = Math.min(100, (r.won / raceMax) * 100);
              return (
                <button
                  key={r.party}
                  type="button"
                  onClick={() => onOpenPartyOnMap(r.party)}
                  className="group grid w-full grid-cols-[64px_1fr_92px] items-center gap-3 text-left"
                >
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#171916] group-hover:text-[#A94332]">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: r.color }} />
                    {r.party}
                  </span>
                  <span className="relative h-6 w-full overflow-hidden rounded bg-[#F1EFEA]">
                    <span
                      className="block h-full rounded transition-all duration-500 ease-out"
                      style={{ width: `${Math.max(r.won > 0 ? 1.5 : 0, pct)}%`, backgroundColor: r.color }}
                    />
                  </span>
                  <span className="text-right text-[11.5px] tabular">
                    <strong className="text-[#171916]">{r.won}</strong>
                    <span className="ml-1 text-[10px] text-[#77736A]">({r.votePct.toFixed(1)}%)</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
};
