import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { Download, ExternalLink, Grid, List, RotateCcw, Search, X } from 'lucide-react';
import { PartiesBundle, PartyInfo, StrongholdsBundle } from '../types';
import { REGIONS, partyColor } from '../lib/constants';
import { serializeCsv } from '../lib/runtime-utils.mjs';

export type BreakthroughYear = 2009 | 2014 | 2019 | 2024;
type OutcomeTab = 'all' | 'held' | 'gained' | 'lost';
type MapMetric = 'won' | 'gained' | 'lost';
type SortKey = 'status' | 'ac_no' | 'name' | 'district' | 'flips';

interface PartyBreakthroughProps {
  bundle: PartiesBundle;
  strongholds: StrongholdsBundle | null;
  distGeoJson: any;
  partyMap: Map<string, PartyInfo>;
  trackedParties: string[];
  onFilterPartyOnMap: (partyCode: string) => void;
  onJumpToSeat?: (year: number, acKey: string) => void;
}

interface SeatRecord {
  ac_key: string;
  ac_no: number;
  ac_name: string;
  district: string;
  region: string;
  prevParty: string | null;
  currParty: string;
  status: 'held' | 'gained' | 'lost';
  p2009: string;
  p2014: string;
  p2019: string;
  p2024: string;
  flips: number;
  unique_parties: number;
}

function downloadCsv(filename: string, csvText: string) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Interactive party-to-constituency breakthrough explorer (2009–2024 post-delimitation era).
 * Features:
 * - Clickable d3-geo 35-district mini-choropleth (Won / Gained / Lost modes)
 * - Outcome switcher (All Won / Held / Gained / Lost) with rival breakdown chips
 * - Clickable regional stacked bars
 * - Full searchable, sortable table (with 4-cycle colour spark-strip) & Tile Grid view
 * - Formula-safe CSV export & one-click jump into the main Atlas
 */
export const PartyBreakthrough: React.FC<PartyBreakthroughProps> = ({
  bundle,
  strongholds,
  distGeoJson,
  partyMap,
  trackedParties,
  onFilterPartyOnMap,
  onJumpToSeat,
}) => {
  const [year, setYear] = useState<BreakthroughYear>(2024);
  const [party, setParty] = useState<string>('BJP');
  const [outcome, setOutcome] = useState<OutcomeTab>('all');
  const [mapMetric, setMapMetric] = useState<MapMetric>('won');
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [rivalFilter, setRivalFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [sortKey, setSortKey] = useState<SortKey>('status');
  const [showAll, setShowAll] = useState(false);
  const [hoveredDist, setHoveredDist] = useState<{
    x: number;
    y: number;
    name: string;
    won: number;
    gained: number;
    lost: number;
    total: number;
  } | null>(null);

  const prevYear: BreakthroughYear | null =
    year === 2009 ? null : year === 2014 ? 2009 : year === 2019 ? 2014 : 2019;

  const pColor = partyColor(party, partyMap);

  const selectYear = (yr: BreakthroughYear) => {
    setYear(yr);
    setRivalFilter(null);
    if (yr === 2009 && (outcome === 'gained' || outcome === 'lost' || outcome === 'held')) {
      setOutcome('all');
    }
    if (yr === 2009 && mapMetric !== 'won') {
      setMapMetric('won');
    }
  };

  const selectParty = (p: string) => {
    setParty(p);
    setRivalFilter(null);
    setShowAll(false);
  };

  const clearFilters = () => {
    setOutcome('all');
    setSelectedDistrict(null);
    setSelectedRegion(null);
    setRivalFilter(null);
    setSearchQuery('');
    setShowAll(false);
  };

  const hasFilters = Boolean(
    outcome !== 'all' || selectedDistrict || selectedRegion || rivalFilter || searchQuery.trim()
  );

  // Build full won / held / gained / lost records for (party, year)
  const { allWon, held, gained, lost, statewideWon } = useMemo(() => {
    const sw = bundle.series.find((r) => r.year === year && r.party === party)?.won ?? null;
    if (!strongholds) {
      return { allWon: [] as SeatRecord[], held: [] as SeatRecord[], gained: [] as SeatRecord[], lost: [] as SeatRecord[], statewideWon: sw };
    }
    const currKey = `p${year}` as 'p2009' | 'p2014' | 'p2019' | 'p2024';
    const prevKey = prevYear ? (`p${prevYear}` as 'p2009' | 'p2014' | 'p2019') : null;

    const wonList: SeatRecord[] = [];
    const heldList: SeatRecord[] = [];
    const gainList: SeatRecord[] = [];
    const lostList: SeatRecord[] = [];

    for (const s of strongholds.seats) {
      const currP = s[currKey];
      const prevP = prevKey ? s[prevKey] : null;
      const base = {
        ac_key: s.ac_key,
        ac_no: s.ac_no,
        ac_name: s.ac_name,
        district: s.district || 'Unknown',
        region: s.region || 'Other',
        prevParty: prevP,
        currParty: currP,
        p2009: s.p2009,
        p2014: s.p2014,
        p2019: s.p2019,
        p2024: s.p2024,
        flips: s.flips,
        unique_parties: s.unique_parties,
      };
      if (currP === party) {
        const status: 'held' | 'gained' = prevP && prevP !== party ? 'gained' : 'held';
        const rec: SeatRecord = { ...base, status };
        wonList.push(rec);
        if (status === 'gained') gainList.push(rec);
        else heldList.push(rec);
      } else if (prevP === party) {
        lostList.push({ ...base, status: 'lost' });
      }
    }

    return {
      allWon: wonList,
      held: heldList,
      gained: gainList,
      lost: lostList,
      statewideWon: sw ?? wonList.length,
    };
  }, [strongholds, bundle.series, year, prevYear, party]);

  // Rival breakdown chips (who we gained from / who we lost to)
  const rivalBreakdown = useMemo(() => {
    if (prevYear == null) return [];
    const counts = new Map<string, number>();
    if (outcome === 'lost') {
      lost.forEach((s) => counts.set(s.currParty, (counts.get(s.currParty) || 0) + 1));
    } else {
      gained.forEach((s) => {
        if (s.prevParty) counts.set(s.prevParty, (counts.get(s.prevParty) || 0) + 1);
      });
    }
    return Array.from(counts.entries())
      .map(([rival, count]) => ({ rival, count }))
      .sort((a, b) => b.count - a.count);
  }, [outcome, gained, lost, prevYear]);

  // District stats for mini choropleth
  const districtStats = useMemo(() => {
    const m = new Map<string, { won: number; gained: number; lost: number; total: number }>();
    if (!strongholds) return m;
    for (const s of strongholds.seats) {
      const d = s.district || 'Unknown';
      const cur = m.get(d) || { won: 0, gained: 0, lost: 0, total: 0 };
      cur.total += 1;
      m.set(d, cur);
    }
    allWon.forEach((s) => {
      const cur = m.get(s.district);
      if (cur) {
        cur.won += 1;
        if (s.status === 'gained') cur.gained += 1;
      }
    });
    lost.forEach((s) => {
      const cur = m.get(s.district);
      if (cur) cur.lost += 1;
    });
    return m;
  }, [strongholds, allWon, lost]);

  // Regional stacked bars
  const regionStats = useMemo(() => {
    return REGIONS.map((reg) => {
      const rWon = allWon.filter((s) => s.region === reg);
      const rHeld = rWon.filter((s) => s.status === 'held').length;
      const rGain = rWon.filter((s) => s.status === 'gained').length;
      const rLost = lost.filter((s) => s.region === reg).length;
      return { region: reg, short: reg.replace(' and Mumbai MMR', ' & MMR'), won: rWon.length, held: rHeld, gained: rGain, lost: rLost };
    });
  }, [allWon, lost]);

  const maxRegionTotal = useMemo(
    () => Math.max(1, ...regionStats.map((r) => (outcome === 'lost' ? r.lost : r.won))),
    [regionStats, outcome]
  );

  // Crisp d3-geo 35-district mini-choropleth
  const mapPaths = useMemo(() => {
    if (!distGeoJson?.features?.length) return [];
    const projection = d3.geoMercator().fitExtent(
      [
        [10, 10],
        [342, 236],
      ],
      distGeoJson
    );
    const pathGen = d3.geoPath().projection(projection);
    const maxVal = Math.max(
      1,
      ...Array.from(districtStats.values()).map((v) =>
        mapMetric === 'won' ? v.won : mapMetric === 'gained' ? v.gained : v.lost
      )
    );
    return distGeoJson.features.map((f: any) => {
      const dname = String(f.properties?.district || '');
      const st = districtStats.get(dname) || { won: 0, gained: 0, lost: 0, total: 0 };
      const val = mapMetric === 'won' ? st.won : mapMetric === 'gained' ? st.gained : st.lost;
      let fill = '#ECE8DE';
      let opacity = 1;
      if (val > 0) {
        const t = Math.min(1, val / maxVal);
        if (mapMetric === 'lost') {
          fill = '#A94332';
          opacity = 0.28 + t * 0.72;
        } else if (mapMetric === 'gained') {
          fill = '#A58A52';
          opacity = 0.3 + t * 0.7;
        } else {
          fill = pColor;
          opacity = 0.25 + t * 0.75;
        }
      }
      return {
        district: dname,
        d: pathGen(f) || '',
        fill,
        opacity,
        ...st,
      };
    });
  }, [distGeoJson, districtStats, mapMetric, pColor]);

  // Filtered & sorted seat list
  const filteredSeats = useMemo(() => {
    let base =
      outcome === 'held'
        ? held
        : outcome === 'gained'
        ? gained
        : outcome === 'lost'
        ? lost
        : allWon;

    if (selectedDistrict) {
      base = base.filter((s) => s.district === selectedDistrict);
    }
    if (selectedRegion) {
      base = base.filter((s) => s.region === selectedRegion);
    }
    if (rivalFilter) {
      base = base.filter((s) =>
        outcome === 'lost' ? s.currParty === rivalFilter : s.prevParty === rivalFilter
      );
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      base = base.filter(
        (s) =>
          s.ac_name.toLowerCase().includes(q) ||
          s.district.toLowerCase().includes(q) ||
          String(s.ac_no).includes(q)
      );
    }

    const sorted = [...base];
    sorted.sort((a, b) => {
      if (sortKey === 'ac_no') return a.ac_no - b.ac_no;
      if (sortKey === 'name') return a.ac_name.localeCompare(b.ac_name);
      if (sortKey === 'district') return a.district.localeCompare(b.district) || a.ac_no - b.ac_no;
      if (sortKey === 'flips') return b.flips - a.flips || a.ac_no - b.ac_no;
      // default: gains first, then ac_no
      const rank = (s: SeatRecord) => (s.status === 'gained' ? 0 : s.status === 'lost' ? 1 : 2);
      return rank(a) - rank(b) || a.ac_no - b.ac_no;
    });
    return sorted;
  }, [outcome, held, gained, lost, allWon, selectedDistrict, selectedRegion, rivalFilter, searchQuery, sortKey]);

  const visibleSeats = showAll ? filteredSeats : filteredSeats.slice(0, viewMode === 'grid' ? 36 : 16);

  const handleExportCsv = () => {
    const headers = ['ac_no', 'ac_name', 'district', 'region', 'outcome', 'previous_party', 'current_party', 'p2009', 'p2014', 'p2019', 'p2024', 'flips'];
    const rows = filteredSeats.map((s) => [
      s.ac_no,
      s.ac_name,
      s.district,
      s.region,
      s.status.toUpperCase(),
      s.prevParty || 'Baseline',
      s.currParty,
      s.p2009,
      s.p2014,
      s.p2019,
      s.p2024,
      s.flips,
    ]);
    downloadCsv(`sattagraph_${party.toLowerCase()}_${year}_${outcome}.csv`, serializeCsv(headers, rows));
  };

  const netChange = prevYear != null ? gained.length - lost.length : null;

  return (
    <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
      {/* Header + Year Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#EFECE4] pb-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#78716C]">
            From statewide trend to constituency record · Interactive Breakthrough Studio
          </div>
          <h2 className="font-editorial text-[24px] font-semibold text-[#171916] leading-tight">
            Where did the party win — and where did it break through?
          </h2>
          <p className="mt-1 text-[12px] text-[#52504A]">
            Click any district on the map, region bar, rival chip, or outcome pill to filter all {allWon.length + lost.length} connected seats across 2009–2024.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
            {([2009, 2014, 2019, 2024] as BreakthroughYear[]).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => selectYear(yr)}
                className={`rounded px-2.5 py-1 font-semibold tabular transition-colors ${
                  year === yr ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:text-[#171916]'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onFilterPartyOnMap(party)}
            className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171916] hover:border-[#171916]"
          >
            Full map <ExternalLink className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Party Picker Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] mr-1">Party:</span>
        {trackedParties.map((p) => {
          const active = party === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => selectParty(p)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
                active ? 'border-transparent text-white' : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A] hover:border-[#171916]'
              }`}
              style={active ? { backgroundColor: partyColor(p, partyMap) } : undefined}
            >
              {p}
            </button>
          );
        })}
        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="ml-auto inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2 py-0.5 text-[10.5px] font-medium text-[#A94332] hover:border-[#A94332]"
          >
            <RotateCcw className="h-3 w-3" /> Clear filters
          </button>
        )}
      </div>

      {/* Interactive Outcome Cards (clickable tabs!) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(
          [
            { id: 'all', label: `All Won · ${year}`, value: allWon.length, hint: `Statewide series: ${statewideWon ?? allWon.length}`, accent: pColor, disabled: false },
            { id: 'held', label: 'Held / Retained', value: prevYear ? held.length : '—', hint: prevYear ? `Same winner as ${prevYear}` : 'Baseline election', accent: '#496B58', disabled: !prevYear },
            { id: 'gained', label: 'Gained (Breakthrough)', value: prevYear ? `+${gained.length}` : '—', hint: prevYear ? `Flipped from rival since ${prevYear}` : 'No prior comparable era', accent: '#A58A52', disabled: !prevYear },
            { id: 'lost', label: 'Lost to Rivals', value: prevYear ? `−${lost.length}` : '—', hint: prevYear ? `Net: ${netChange! >= 0 ? `+${netChange}` : netChange} vs ${prevYear}` : 'No prior comparable era', accent: '#A94332', disabled: !prevYear },
          ] as { id: OutcomeTab; label: string; value: string | number; hint: string; accent: string; disabled: boolean }[]
        ).map((card) => {
          const active = outcome === card.id;
          return (
            <button
              key={card.id}
              type="button"
              disabled={card.disabled}
              onClick={() => {
                setOutcome(card.id);
                setRivalFilter(null);
                if (card.id === 'gained') setMapMetric('gained');
                else if (card.id === 'lost') setMapMetric('lost');
                else setMapMetric('won');
                setShowAll(false);
              }}
              className={`rounded-md border p-3 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
                active
                  ? 'border-[#171916] bg-[#FAF9F6] ring-1 ring-[#171916]'
                  : 'border-[#D6D3CB] bg-white hover:border-[#8B857A]'
              }`}
              style={{ borderTopWidth: 3, borderTopColor: card.disabled ? '#D6D3CB' : card.accent }}
            >
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#78716C]">{card.label}</div>
              <div className="mt-0.5 text-[24px] font-bold tabular text-[#171916] leading-tight">{card.value}</div>
              <div className="mt-0.5 text-[10px] text-[#52504A]">{card.hint}</div>
            </button>
          );
        })}
      </div>

      {/* Rival Gain/Loss Breakdown Chips */}
      {prevYear != null && rivalBreakdown.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-[#EFECE4] bg-[#FAF9F6] px-3 py-2 text-[11px]">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#52504A] mr-1">
            {outcome === 'lost' ? `Seats lost to (${lost.length}):` : `Gains taken from (${gained.length}):`}
          </span>
          {rivalBreakdown.map((rb) => {
            const on = rivalFilter === rb.rival;
            return (
              <button
                key={rb.rival}
                type="button"
                onClick={() => {
                  if (outcome === 'all' || outcome === 'held') setOutcome('gained');
                  setRivalFilter(on ? null : rb.rival);
                  setShowAll(false);
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-all ${
                  on
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : 'border-[#D6D3CB] bg-white text-[#171916] hover:border-[#171916]'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: partyColor(rb.rival, partyMap) }}
                />
                <span>{rb.rival}</span>
                <span className="tabular opacity-75">{rb.count}</span>
              </button>
            );
          })}
          {rivalFilter && (
            <button
              type="button"
              onClick={() => setRivalFilter(null)}
              className="ml-1 inline-flex items-center gap-0.5 text-[10px] text-[#78716C] hover:text-[#171916]"
            >
              <X className="h-3 w-3" /> clear
            </button>
          )}
        </div>
      )}

      {/* Middle Split: Interactive Mini District Choropleth + Regional Stacked Bars */}
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* d3-geo 35-district mini map */}
        <div className="rounded-md border border-[#E5E0D6] bg-[#FAF9F6] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#52504A] whitespace-nowrap" title="Click any district to filter">
              District Footprint
            </span>
            <div className="inline-flex rounded border border-[#D6D3CB] bg-white p-0.5 text-[9.5px]">
              {(['won', 'gained', 'lost'] as MapMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!prevYear && m !== 'won'}
                  onClick={() => setMapMetric(m)}
                  className={`rounded px-1.5 py-0.5 font-semibold capitalize disabled:opacity-40 ${
                    mapMetric === m ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-[244px] w-full overflow-hidden rounded border border-[#E5E0D6] bg-[#F4F1E9]">
            <svg
              viewBox="0 0 352 246"
              preserveAspectRatio="xMidYMid meet"
              className="h-full w-full"
              role="img"
              aria-label={`${party} district ${mapMetric} map for ${year}`}
              onMouseLeave={() => setHoveredDist(null)}
            >
              {mapPaths.map((mp: any) => {
                const isSel = selectedDistrict === mp.district;
                return (
                  <path
                    key={mp.district}
                    d={mp.d}
                    fill={mp.fill}
                    fillOpacity={selectedDistrict && !isSel ? mp.opacity * 0.45 : mp.opacity}
                    stroke={isSel ? '#171916' : '#FAF9F6'}
                    strokeWidth={isSel ? 1.8 : 0.85}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                    onClick={() => {
                      setSelectedDistrict((prev) => (prev === mp.district ? null : mp.district));
                      setShowAll(false);
                    }}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                      if (!rect) return;
                      setHoveredDist({
                        x: e.clientX - rect.left,
                        y: e.clientY - rect.top,
                        name: mp.district,
                        won: mp.won,
                        gained: mp.gained,
                        lost: mp.lost,
                        total: mp.total,
                      });
                    }}
                  />
                );
              })}
            </svg>

            {hoveredDist && (
              <div
                className="pointer-events-none absolute z-20 rounded border border-[#D6D3CB] bg-[#FAF9F6]/97 px-2 py-1 text-[10px] shadow"
                style={{
                  left: Math.min(hoveredDist.x + 10, 195),
                  top: Math.max(8, hoveredDist.y - 38),
                }}
              >
                <div className="font-bold text-[#171916]">{hoveredDist.name}</div>
                <div className="tabular text-[#52504A]">
                  Won: <strong>{hoveredDist.won}/{hoveredDist.total}</strong>
                  {prevYear && (
                    <>
                      {' · '}<span className="text-[#7C5B1A]">+{hoveredDist.gained}</span>
                      {' · '}<span className="text-[#A94332]">−{hoveredDist.lost}</span>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[9.5px] text-[#77736B]">
            <span>
              {selectedDistrict ? (
                <>
                  District: <strong className="text-[#171916]">{selectedDistrict}</strong>{' '}
                  <button
                    type="button"
                    onClick={() => setSelectedDistrict(null)}
                    className="ml-1 font-semibold text-[#A94332] hover:underline"
                  >
                    clear
                  </button>
                </>
              ) : (
                `Darker shade = more ${mapMetric} seats`
              )}
            </span>
            <span>Census 2011 dists</span>
          </div>
        </div>

        {/* Regional Breakdown Bars (clickable to filter!) */}
        <div className="rounded-md border border-[#E5E0D6] bg-[#FAF9F6] p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#52504A]">
                Regional Footprint · {outcome === 'lost' ? 'Losses' : 'Held vs Gained'}
              </div>
              <div className="text-[11px] text-[#78716C]">Click any region bar to isolate its constituencies</div>
            </div>
            {selectedRegion && (
              <button
                type="button"
                onClick={() => setSelectedRegion(null)}
                className="text-[10px] font-semibold text-[#A94332] hover:underline"
              >
                Clear region
              </button>
            )}
          </div>

          <div className="space-y-2.5 flex-1 flex flex-col justify-center">
            {regionStats.map((r) => {
              const active = selectedRegion === r.region;
              const dimmed = selectedRegion != null && !active;
              const dispVal = outcome === 'lost' ? r.lost : r.won;
              const heldW = outcome === 'lost' ? 0 : (r.held / maxRegionTotal) * 100;
              const gainW = outcome === 'lost' ? 0 : (r.gained / maxRegionTotal) * 100;
              const lostW = outcome === 'lost' ? (r.lost / maxRegionTotal) * 100 : 0;
              return (
                <button
                  key={r.region}
                  type="button"
                  onClick={() => {
                    setSelectedRegion((prev) => (prev === r.region ? null : r.region));
                    setShowAll(false);
                  }}
                  className={`w-full rounded px-2 py-1.5 text-left transition-all ${
                    active ? 'bg-white ring-1 ring-[#171916]' : 'hover:bg-white/80'
                  } ${dimmed ? 'opacity-45' : 'opacity-100'}`}
                >
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#171916]">{r.short}</span>
                    <span className="tabular font-mono text-[10.5px] text-[#52504A]">
                      <strong className="text-[#171916]">{dispVal}</strong>
                      {prevYear != null && outcome !== 'lost' && (
                        <>
                          {' '}
                          <span className="text-[#496B58]">({r.held} held</span>
                          {r.gained > 0 && <span className="text-[#7C5B1A]"> · +{r.gained}</span>}
                          {r.lost > 0 && <span className="text-[#A94332]"> · −{r.lost}</span>}
                          <span className="text-[#496B58]">)</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-sm bg-[#E5E0D6] flex">
                    {outcome === 'lost' ? (
                      <div className="h-full bg-[#A94332]" style={{ width: `${lostW}%` }} />
                    ) : (
                      <>
                        <div className="h-full" style={{ width: `${heldW}%`, backgroundColor: pColor }} />
                        <div className="h-full bg-[#A58A52]" style={{ width: `${gainW}%` }} title={`Gained: ${r.gained}`} />
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-[#E5E0D6] pt-2 text-[10px] text-[#52504A]">
            {outcome === 'lost' ? (
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#A94332]" /> Lost since {prevYear}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: pColor }} /> Held / Retained
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#A58A52]" /> Gained from rival
                </span>
              </>
            )}
            <span className="ml-auto text-[#77736B]">Palghar grouped in Thane (2011 dists)</span>
          </div>
        </div>
      </div>

      {/* Search / Sort / View Toggle / Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#77736B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter constituency, district or AC #…"
              aria-label="Filter seats"
              className="h-7 w-56 rounded border border-[#D6D3CB] bg-[#FAF9F6] pl-7 pr-6 text-[11px] text-[#171916] placeholder:text-[#969187] focus:border-[#171916] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear seat filter"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#77736B] hover:text-[#171916]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            aria-label="Sort constituencies"
            className="h-7 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2 text-[11px] font-medium text-[#171916]"
          >
            <option value="status">Sort: Gains first</option>
            <option value="ac_no">Sort: AC #</option>
            <option value="name">Sort: Name (A–Z)</option>
            <option value="district">Sort: District</option>
            <option value="flips">Sort: Most flips (09–24)</option>
          </select>
          <span className="text-[11px] tabular text-[#52504A]">
            <strong>{filteredSeats.length}</strong> seat{filteredSeats.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[10.5px]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium ${
                viewMode === 'table' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A]'
              }`}
            >
              <List className="h-3 w-3" /> Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium ${
                viewMode === 'grid' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A]'
              }`}
            >
              <Grid className="h-3 w-3" /> Tiles
            </button>
          </div>
          <button
            type="button"
            disabled={filteredSeats.length === 0}
            onClick={handleExportCsv}
            className="inline-flex h-7 items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2.5 text-[10.5px] font-semibold text-[#171916] hover:border-[#171916] disabled:opacity-40"
          >
            <Download className="h-3 w-3" /> CSV
          </button>
        </div>
      </div>

      {/* Results: Table (with 4-cycle spark strip!) OR Interactive Tile Grid */}
      {filteredSeats.length === 0 ? (
        <div className="rounded-md border border-dashed border-[#D6D3CB] bg-[#FAF9F6] py-8 text-center text-[12px] text-[#78716C]">
          No constituencies match your current filters.{' '}
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="font-semibold text-[#A94332] hover:underline">
              Reset filters
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-[#D6D3CB] text-[#52504A]">
              <tr>
                <th className="py-2 pr-2">AC</th>
                <th className="py-2 px-2">Constituency</th>
                <th className="py-2 px-2">District · Region</th>
                <th className="py-2 px-2">09 → 14 → 19 → 24</th>
                <th className="py-2 px-2">Outcome</th>
                <th className="py-2 pl-2 text-right">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA]">
              {visibleSeats.map((s) => (
                <tr key={s.ac_key} className="hover:bg-[#FAF9F6]">
                  <td className="py-2 pr-2 font-mono text-[10.5px] text-[#78716C] tabular">#{s.ac_no}</td>
                  <td className="py-2 px-2 font-semibold text-[#171916]">{s.ac_name}</td>
                  <td className="py-2 px-2 text-[#52504A]">
                    {s.district} <span className="text-[#969187]">· {s.region.replace(' and Mumbai MMR', ' & MMR')}</span>
                  </td>
                  <td className="py-2 px-2">
                    <div className="inline-flex items-center gap-1" title={`2009: ${s.p2009} → 2014: ${s.p2014} → 2019: ${s.p2019} → 2024: ${s.p2024}`}>
                      {([
                        ['09', s.p2009, 2009],
                        ['14', s.p2014, 2014],
                        ['19', s.p2019, 2019],
                        ['24', s.p2024, 2024],
                      ] as [string, string, number][]).map(([yrLbl, pCode, yrNum]) => (
                        <span
                          key={yrLbl}
                          className={`rounded px-1 py-0.5 text-[9px] font-bold text-white ${
                            yrNum === year ? 'ring-1 ring-[#171916] ring-offset-1' : 'opacity-85'
                          }`}
                          style={{ backgroundColor: partyColor(pCode, partyMap) }}
                        >
                          {pCode}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-2 px-2">
                    {s.status === 'gained' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#F3E8D5] px-1.5 py-0.5 text-[9.5px] font-bold text-[#7C4A16]">
                        GAIN · from {s.prevParty}
                      </span>
                    ) : s.status === 'lost' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[#F8E5E2] px-1.5 py-0.5 text-[9.5px] font-bold text-[#8E2A1B]">
                        LOST · to {s.currParty}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-[#E9EFEA] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#2F5D4B]">
                        HELD
                      </span>
                    )}
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => onJumpToSeat?.(year, s.ac_key)}
                      className="font-semibold text-teal-800 hover:underline whitespace-nowrap"
                    >
                      Open map ↗
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-1.5 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {visibleSeats.map((s) => {
            const bg = s.status === 'gained' ? '#FBF5E9' : s.status === 'lost' ? '#FDF1EF' : '#F4F7F4';
            const border = s.status === 'gained' ? '#A58A52' : s.status === 'lost' ? '#A94332' : '#496B58';
            return (
              <button
                key={s.ac_key}
                type="button"
                onClick={() => onJumpToSeat?.(year, s.ac_key)}
                title={`Click to open ${s.ac_name} (${year}) on the Atlas · 2009→24: ${s.p2009}→${s.p2014}→${s.p2019}→${s.p2024}`}
                className="rounded border-l-[3px] border border-[#E5E0D6] p-2 text-left transition-transform hover:-translate-y-0.5 hover:border-[#171916]"
                style={{ backgroundColor: bg, borderLeftColor: border }}
              >
                <div className="flex items-center justify-between text-[9px] font-mono tabular">
                  <span className="text-[#78716C]">#{s.ac_no}</span>
                  <span className="font-bold uppercase" style={{ color: border }}>
                    {s.status === 'gained' ? 'GAIN' : s.status === 'lost' ? 'LOST' : 'HELD'}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] font-semibold text-[#171916]">{s.ac_name}</div>
                <div className="truncate text-[9.5px] text-[#52504A]">{s.district}</div>
                <div className="mt-1 flex gap-0.5">
                  {[s.p2009, s.p2014, s.p2019, s.p2024].map((pCode, idx) => (
                    <span
                      key={idx}
                      className="h-1.5 flex-1 rounded-[1px]"
                      style={{ backgroundColor: partyColor(pCode, partyMap) }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Expand / Collapse Pagination */}
      {filteredSeats.length > (viewMode === 'grid' ? 36 : 16) && (
        <div className="flex items-center justify-between border-t border-[#EFECE4] pt-2 text-[11px]">
          <span className="text-[#78716C]">
            Showing {visibleSeats.length} of {filteredSeats.length} constituencies
          </span>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-1 font-semibold text-[#171916] hover:border-[#171916]"
          >
            {showAll ? 'Show fewer' : `Show all ${filteredSeats.length}`}
          </button>
        </div>
      )}

      {prevYear != null && (
        <p className="border-t border-[#EFECE4] pt-2 text-[10px] text-[#78716C]">
          <strong>Method note:</strong> “Held”, “Gained”, and “Lost” compare winning party labels on identical post-2008 boundaries ({prevYear} → {year}). Split factions (SHS vs SS-UBT; NCP vs NCP-SP) are kept strictly distinct — seat flips indicate winning-party change, not individual voter swing or causality.
        </p>
      )}
    </section>
  );
};
