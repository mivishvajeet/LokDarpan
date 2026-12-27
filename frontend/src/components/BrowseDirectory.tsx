import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronRight,
  Download,
  ExternalLink,
  Search,
  X,
} from 'lucide-react';
import {
  CensusPcaBundle,
  DistrictMatrixBundle,
  MetaBundle,
  PartyInfo,
  SeatResult,
  StrongholdsBundle,
  SugarEconomyBundle,
  YearBundle,
} from '../types';
import { REGIONS, fmtPct, partyColor } from '../lib/constants';
import { serializeCsv } from '../lib/runtime-utils.mjs';

interface BrowseDirectoryProps {
  meta: MetaBundle;
  partyMap: Map<string, PartyInfo>;
  acGeoJson: any;
  distGeoJson: any;
  yearData: YearBundle | null;
  selectedYear: number | 'current';
  censusPca?: CensusPcaBundle | null;
  districtMatrix?: DistrictMatrixBundle | null;
  sugarBundle?: SugarEconomyBundle | null;
  strongholds?: StrongholdsBundle | null;
  initialDistrict?: string | null;
  onDistrictUrlChange?: (district: string | null) => void;
  onSelectSeat: (year: number, seat: SeatResult) => void;
  onOpenDistrictInAtlas: (district: string, year: number) => void;
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const BROWSE_YEARS = [2024, 2019, 2014, 2009] as const;

function median(vals: number[]): number | null {
  const clean = vals.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (clean.length === 0) return null;
  const mid = Math.floor(clean.length / 2);
  return clean.length % 2 === 0 ? (clean[mid - 1] + clean[mid]) / 2 : clean[mid];
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Tiny Maharashtra locator silhouette (Swiss civic-editorial style) */
const MhLocator: React.FC<{
  distGeoJson: any;
  highlightDistrict?: string | null;
  highlightRegion?: string | null;
  width?: number;
  height?: number;
}> = ({ distGeoJson, highlightDistrict, highlightRegion, width = 88, height = 66 }) => {
  const paths = useMemo(() => {
    if (!distGeoJson?.features?.length) return [];
    const proj = geoMercator().fitExtent(
      [
        [3, 3],
        [width - 3, height - 3],
      ],
      distGeoJson
    );
    const pg = geoPath(proj);
    return distGeoJson.features.map((f: any) => ({
      d: pg(f) || '',
      district: String(f.properties?.district || ''),
      region: String(f.properties?.region || ''),
    }));
  }, [distGeoJson, width, height]);

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="shrink-0">
      {paths.map((p: any) => {
        const hi = highlightDistrict
          ? p.district === highlightDistrict
          : highlightRegion && highlightRegion !== 'ALL'
          ? p.region === highlightRegion
          : true;
        return (
          <path
            key={p.district}
            d={p.d}
            fill={hi ? '#A94332' : '#E5E3DD'}
            stroke="#FFFFFF"
            strokeWidth={0.45}
          />
        );
      })}
    </svg>
  );
};

/** Compact peer dot-strip benchmark plot (peers = soft gray, median = crisp black tick, current = vermilion) */
const DotStrip: React.FC<{
  label: string;
  unit?: string;
  value: number | null;
  peers: number[];
  format?: (n: number) => string;
}> = ({ label, unit = '%', value, peers, format }) => {
  const valid = peers.filter((v) => Number.isFinite(v));
  const min = valid.length ? Math.min(...valid) : 0;
  const max = valid.length ? Math.max(...valid) : 100;
  const span = max - min || 1;
  const med = median(valid);
  const pos = (v: number) => `${Math.max(2, Math.min(98, ((v - min) / span) * 100))}%`;
  const fmt = (v: number | null) =>
    v == null ? '—' : format ? format(v) : `${v.toFixed(1)}${unit}`;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-[11.5px]">
        <span className="font-medium text-[#171916]">{label}</span>
        <span className="tabular font-semibold text-[#171916]">
          {fmt(value)}
          {med != null && (
            <span className="ml-2 font-normal text-[#68645C] text-[10.5px]">med. {fmt(med)}</span>
          )}
        </span>
      </div>
      <div className="relative h-5 flex items-center">
        <div className="h-[2px] w-full bg-[#E6E4DF]" />
        {valid.slice(0, 60).map((pv, idx) => (
          <span
            key={idx}
            className="absolute h-2 w-2 -translate-x-1/2 rounded-full bg-[#C9C5BC]/70"
            style={{ left: pos(pv) }}
          />
        ))}
        {med != null && (
          <span
            className="absolute h-3.5 w-[2px] -translate-x-1/2 bg-[#171916]"
            style={{ left: pos(med) }}
            title={`Maharashtra median: ${fmt(med)}`}
          />
        )}
        {value != null && (
          <span
            className="absolute h-3 w-3 -translate-x-1/2 rounded-full border-[1.5px] border-[#171916] bg-[#A94332]"
            style={{ left: pos(value) }}
            title={`This district: ${fmt(value)}`}
          />
        )}
      </div>
      <div className="flex justify-between text-[9.5px] tabular text-[#77736A]">
        <span>{fmt(min)}</span>
        <span>{fmt(max)}</span>
      </div>
    </div>
  );
};

export const BrowseDirectory: React.FC<BrowseDirectoryProps> = ({
  meta,
  partyMap,
  acGeoJson,
  distGeoJson,
  yearData: propYearData,
  selectedYear: propYear,
  censusPca,
  districtMatrix,
  sugarBundle,
  strongholds,
  initialDistrict = null,
  onDistrictUrlChange,
  onSelectSeat,
  onOpenDistrictInAtlas,
}) => {
  const defaultYr =
    typeof propYear === 'number' && (BROWSE_YEARS as readonly number[]).includes(propYear)
      ? propYear
      : 2024;
  const [browseYear, setBrowseYear] = useState<number>(defaultYr);
  const [cache, setCache] = useState<Record<number, YearBundle>>(() =>
    propYearData && propYearData.year >= 2009 ? { [propYearData.year]: propYearData } : {}
  );
  const [loadingYr, setLoadingYr] = useState(false);

  const [activeRegion, setActiveRegion] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<'constituencies' | 'districts'>('constituencies');
  const [groupMode, setGroupMode] = useState<'alpha' | 'district'>('district');
  const [letter, setLetter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(initialDistrict);

  // District Profile local state
  const [distMapMode, setDistMapMode] = useState<'map' | 'seats'>('map');
  const [tableSort, setTableSort] = useState<{ key: 'ac_no' | 'vote' | 'margin' | 'turnout' | 'flips'; dir: 'asc' | 'desc' }>({
    key: 'ac_no',
    dir: 'asc',
  });
  const [hoverSeat, setHoverSeat] = useState<SeatResult | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Load selected year JSON lazily
  useEffect(() => {
    if (propYearData && propYearData.year === browseYear && !cache[browseYear]) {
      setCache((prev) => ({ ...prev, [browseYear]: propYearData }));
      return;
    }
    if (cache[browseYear]) return;
    let cancelled = false;
    setLoadingYr(true);
    fetch(`/data/years/${browseYear}.json`)
      .then((r) => r.json())
      .then((d: YearBundle) => {
        if (!cancelled) setCache((prev) => ({ ...prev, [browseYear]: d }));
      })
      .finally(() => {
        if (!cancelled) setLoadingYr(false);
      });
    return () => {
      cancelled = true;
    };
  }, [browseYear, propYearData, cache]);

  const activeData = cache[browseYear] || null;
  const seats = activeData?.seats || [];
  const electionMeta = useMemo(
    () => meta.elections.find((e) => e.year === browseYear),
    [meta, browseYear]
  );

  const pcaByDist = useMemo(() => {
    const m = new Map<string, any>();
    censusPca?.districts.forEach((d) => m.set(d.district, d));
    return m;
  }, [censusPca]);

  const matrixByDist = useMemo(() => {
    const m = new Map<string, any>();
    districtMatrix?.districts.forEach((d) => m.set(d.district, d));
    return m;
  }, [districtMatrix]);

  const sugarByDist = useMemo(() => {
    const m = new Map<string, { factories: number; total_tcd: number }>();
    sugarBundle?.by_district.forEach((d) => m.set(d.district, d));
    return m;
  }, [sugarBundle]);

  const strongholdByKey = useMemo(() => {
    const m = new Map<string, any>();
    strongholds?.seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [strongholds]);

  // All 35 districts summary
  const allDistricts = useMemo(() => {
    const byDist = new Map<string, SeatResult[]>();
    seats.forEach((s) => {
      const d = s.district || 'Unknown';
      const arr = byDist.get(d) || [];
      arr.push(s);
      byDist.set(d, arr);
    });
    return Array.from(byDist.entries())
      .map(([district, list]) => {
        const counts = new Map<string, number>();
        let turnSum = 0;
        let turnN = 0;
        let mhWins = 0;
        list.forEach((s) => {
          counts.set(s.winner_party, (counts.get(s.winner_party) || 0) + 1);
          if (s.turnout_pct != null) {
            turnSum += s.turnout_pct;
            turnN += 1;
          }
          if (['BJP', 'SHS', 'NCP'].includes(s.winner_party)) mhWins += 1;
        });
        const partyCounts = Array.from(counts.entries())
          .map(([party, n]) => ({ party, seats: n }))
          .sort((a, b) => b.seats - a.seats);
        return {
          district,
          region: list[0]?.region || '',
          seats: list,
          total: list.length,
          partyCounts,
          leadParty: partyCounts[0]?.party ?? null,
          avgTurnout: turnN ? turnSum / turnN : null,
          mahayutiPct: list.length ? (mhWins / list.length) * 100 : null,
          urbanPct: matrixByDist.get(district)?.urban_pct ?? null,
        };
      })
      .sort((a, b) => a.district.localeCompare(b.district));
  }, [seats, matrixByDist]);

  const openDistrict = (d: string | null) => {
    setSelectedDistrict(d);
    onDistrictUrlChange?.(d);
    setHoverSeat(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Filtered view for Browse directory
  const regionSeats = useMemo(() => {
    const q = query.trim().toLowerCase();
    return seats.filter((s) => {
      if (activeRegion !== 'ALL' && s.region !== activeRegion) return false;
      if (q) {
        return (
          s.ac_name.toLowerCase().includes(q) ||
          (s.district || '').toLowerCase().includes(q) ||
          s.winner_name.toLowerCase().includes(q) ||
          s.winner_party.toLowerCase().includes(q) ||
          String(s.ac_no).includes(q)
        );
      }
      return true;
    });
  }, [seats, activeRegion, query]);

  const regionDistricts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allDistricts.filter((d) => {
      if (activeRegion !== 'ALL' && d.region !== activeRegion) return false;
      if (q) {
        return (
          d.district.toLowerCase().includes(q) ||
          d.region.toLowerCase().includes(q) ||
          d.seats.some((s) => s.ac_name.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [allDistricts, activeRegion, query]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    if (activeTab === 'districts') {
      regionDistricts.forEach((d) => set.add(d.district[0]?.toUpperCase() || ''));
    } else if (groupMode === 'alpha') {
      regionSeats.forEach((s) => set.add(s.ac_name[0]?.toUpperCase() || ''));
    } else {
      regionDistricts.forEach((d) => set.add(d.district[0]?.toUpperCase() || ''));
    }
    return set;
  }, [activeTab, groupMode, regionSeats, regionDistricts]);

  // Reset invalid letter when switching tab/region
  useEffect(() => {
    if (letter !== 'ALL' && !availableLetters.has(letter)) setLetter('ALL');
  }, [availableLetters, letter]);

  // Statewide medians for pinned summary row & dot-strip benchmarks
  const stateBenchmarks = useMemo(() => {
    return {
      turnoutMed: median(seats.map((s) => s.turnout_pct ?? NaN)),
      voteMed: median(seats.map((s) => s.winner_vote_pct ?? NaN)),
      marginMed: median(seats.map((s) => s.margin_pct ?? NaN)),
      distTurnouts: allDistricts.map((d) => d.avgTurnout ?? NaN).filter(Number.isFinite),
      distMahayuti: allDistricts.map((d) => d.mahayutiPct ?? NaN).filter(Number.isFinite),
      distUrbans: allDistricts.map((d) => d.urbanPct ?? NaN).filter(Number.isFinite),
    };
  }, [seats, allDistricts]);

  // Hoisted District Profile hooks (must stay unconditional per React Rules of Hooks)
  const distInfoForSelected = useMemo(
    () => (selectedDistrict ? allDistricts.find((d) => d.district === selectedDistrict) : undefined),
    [selectedDistrict, allDistricts]
  );
  const dSeatsSelected = distInfoForSelected?.seats || [];

  const distAcFeatures = useMemo(() => {
    if (!selectedDistrict || !acGeoJson?.features?.length) return [];
    const keys = new Set(dSeatsSelected.map((s) => s.ac_key));
    return acGeoJson.features.filter(
      (f: any) => keys.has(f.properties?.ac_key) || f.properties?.district === selectedDistrict
    );
  }, [acGeoJson, dSeatsSelected, selectedDistrict]);

  const seatByKey = useMemo(() => {
    const m = new Map<string, SeatResult>();
    dSeatsSelected.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [dSeatsSelected]);

  const projectedPaths = useMemo(() => {
    if (!distAcFeatures.length) return [];
    const fc = { type: 'FeatureCollection' as const, features: distAcFeatures };
    const proj = geoMercator().fitExtent(
      [
        [22, 22],
        [498, 378],
      ],
      fc as any
    );
    const pg = geoPath(proj);
    return distAcFeatures.map((f: any) => {
      const key = String(f.properties?.ac_key || '');
      const s = seatByKey.get(key);
      return {
        key,
        d: pg(f) || '',
        centroid: pg.centroid(f),
        seat: s,
        fill: s ? partyColor(s.winner_party, partyMap) : '#D6D3CB',
        opacity: s ? Math.max(0.45, Math.min(0.95, 0.35 + ((s.winner_vote_pct ?? 40) - 20) / 55)) : 0.4,
      };
    });
  }, [distAcFeatures, seatByKey, partyMap]);

  const sortedSeats = useMemo(() => {
    const arr = [...dSeatsSelected];
    const mult = tableSort.dir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      switch (tableSort.key) {
        case 'vote':
          return ((a.winner_vote_pct ?? -1) - (b.winner_vote_pct ?? -1)) * mult;
        case 'margin':
          return ((a.margin_pct ?? -1) - (b.margin_pct ?? -1)) * mult;
        case 'turnout':
          return ((a.turnout_pct ?? -1) - (b.turnout_pct ?? -1)) * mult;
        case 'flips': {
          const fa = strongholdByKey.get(a.ac_key)?.flips ?? -1;
          const fb = strongholdByKey.get(b.ac_key)?.flips ?? -1;
          return (fa - fb) * mult;
        }
        default:
          return (a.ac_no - b.ac_no) * mult;
      }
    });
    return arr;
  }, [dSeatsSelected, tableSort, strongholdByKey]);

  const closest = useMemo(
    () =>
      [...dSeatsSelected]
        .filter((s) => s.margin_pct != null)
        .sort((a, b) => (a.margin_pct ?? 99) - (b.margin_pct ?? 99))[0] || null,
    [dSeatsSelected]
  );
  const widest = useMemo(
    () =>
      [...dSeatsSelected]
        .filter((s) => s.margin_pct != null)
        .sort((a, b) => (b.margin_pct ?? 0) - (a.margin_pct ?? 0))[0] || null,
    [dSeatsSelected]
  );

  // Hoisted Browse directory hooks
  const groupedConstituencies = useMemo(() => {
    const groups = new Map<string, SeatResult[]>();
    if (groupMode === 'alpha') {
      regionSeats.forEach((s) => {
        const ch = s.ac_name[0]?.toUpperCase() || '#';
        if (letter !== 'ALL' && ch !== letter) return;
        const arr = groups.get(ch) || [];
        arr.push(s);
        groups.set(ch, arr);
      });
      return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    }
    regionSeats.forEach((s) => {
      const d = s.district || 'Unknown';
      const ch = d[0]?.toUpperCase() || '#';
      if (letter !== 'ALL' && ch !== letter) return;
      const arr = groups.get(d) || [];
      arr.push(s);
      groups.set(d, arr);
    });
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [regionSeats, groupMode, letter]);

  const groupedDistricts = useMemo(() => {
    const groups = new Map<string, typeof allDistricts>();
    regionDistricts.forEach((d) => {
      const ch = d.district[0]?.toUpperCase() || '#';
      if (letter !== 'ALL' && ch !== letter) return;
      const arr = groups.get(ch) || [];
      arr.push(d);
      groups.set(ch, arr);
    });
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [regionDistricts, letter]);

  const activeRegionTurnout = useMemo(() => {
    const vals = regionSeats.map((s) => s.turnout_pct).filter((v): v is number => v != null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }, [regionSeats]);

  // =========================================================
  // VIEW A: MINIMAL DISTRICT PROFILE (inspired by /sir/maharashtra)
  // =========================================================
  if (selectedDistrict) {
    const distInfo = distInfoForSelected;
    const dSeats = dSeatsSelected;
    const pca = pcaByDist.get(selectedDistrict);
    const mat = matrixByDist.get(selectedDistrict);
    const sugar = sugarByDist.get(selectedDistrict);
    const totalFlips = dSeats.reduce((acc, s) => acc + (strongholdByKey.get(s.ac_key)?.flips ?? 0), 0);

    const toggleSort = (key: typeof tableSort.key) => {
      setTableSort((cur) =>
        cur.key === key ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'ac_no' ? 'asc' : 'desc' }
      );
    };

    const handleDownloadCsv = () => {
      const headers = ['AC_NO', 'AC_Name', 'District', 'Year', 'Winner', 'Party', 'Vote_Pct', 'Margin_Pct', 'Turnout_Pct', 'Flips_2009_2024'];
      const rows = sortedSeats.map((s) => [
        s.ac_no,
        s.ac_name,
        s.district || selectedDistrict,
        browseYear,
        s.winner_name,
        s.winner_party,
        s.winner_vote_pct ?? '',
        s.margin_pct ?? '',
        s.turnout_pct ?? '',
        strongholdByKey.get(s.ac_key)?.flips ?? '',
      ]);
      downloadText(`sattagraph_${selectedDistrict.toLowerCase().replace(/\s+/g, '_')}_${browseYear}.csv`, serializeCsv(headers, rows));
    };

    return (
      <main className="min-h-[calc(100vh-56px)] w-full max-w-full overflow-x-hidden bg-white text-[#171916]">
        {/* Asymmetric Split Hero (inspired by /sir/maharashtra) */}
        <section className="mx-auto max-w-[1260px] px-4 py-8 sm:px-6 lg:py-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[46%_1fr] lg:items-start">
            {/* Left Editorial Column */}
            <div className="min-w-0 space-y-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <button
                    type="button"
                    onClick={() => openDistrict(null)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E2E2E0] bg-[#F6F6F4] px-3 py-1 text-[11px] font-medium text-[#52504A] transition-colors hover:border-[#171916] hover:text-[#171916]"
                  >
                    <ArrowLeft className="h-3 w-3" /> All 35 districts
                  </button>
                  <h1 className="mt-3 text-[40px] sm:text-[46px] font-bold tracking-[-0.04em] leading-none text-[#171916]">
                    {selectedDistrict}
                  </h1>
                  <p className="mt-2 text-[14px] text-[#52504A]">
                    {distInfo?.region || 'Maharashtra'} · <strong>{dSeats.length}</strong> Assembly {dSeats.length === 1 ? 'seat' : 'seats'} · {browseYear} General Election
                  </p>
                </div>
                <div className="hidden sm:block">
                  <MhLocator distGeoJson={distGeoJson} highlightDistrict={selectedDistrict} width={96} height={72} />
                </div>
              </div>

              {/* Year Switcher */}
              <div className="inline-flex rounded-md border border-[#E2E2E0] bg-[#F6F6F4] p-0.5 text-[11.5px]">
                {BROWSE_YEARS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setBrowseYear(y)}
                    className={`rounded px-2.5 py-1 font-semibold tabular transition-colors ${
                      browseYear === y ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:text-[#171916]'
                    }`}
                  >
                    {y}
                  </button>
                ))}
              </div>

              {/* Headline KPI + Party Seat Split Bar */}
              <div className="grid gap-5 border-y border-[#E5E5E3] py-5 sm:grid-cols-[auto_1fr] sm:items-center">
                <div>
                  <div className="text-[42px] font-bold tracking-[-0.04em] tabular leading-none text-[#171916]">
                    {distInfo?.avgTurnout != null ? `${distInfo.avgTurnout.toFixed(1)}%` : '—'}
                  </div>
                  <div className="mt-1 text-[11.5px] font-medium text-[#68645C]">Average constituency turnout</div>
                </div>
                <div className="space-y-2">
                  <div className="flex h-3 w-full overflow-hidden rounded-sm bg-[#EFEDE8]">
                    {distInfo?.partyCounts.map((pc) => (
                      <div
                        key={pc.party}
                        style={{
                          width: `${(pc.seats / distInfo.total) * 100}%`,
                          backgroundColor: partyColor(pc.party, partyMap),
                        }}
                        title={`${pc.party}: ${pc.seats} of ${distInfo.total}`}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] tabular">
                    {distInfo?.partyCounts.map((pc) => (
                      <span key={pc.party} className="inline-flex items-center gap-1.5 font-semibold text-[#171916]">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(pc.party, partyMap) }} />
                        {pc.party} {pc.seats}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Peer Benchmark Card (Dot-Strip Plots) */}
              <div className="rounded-md border border-[#E2E2E0] bg-[#FAF9F7] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#68645C]">
                  <span>Among 35 districts</span>
                  <span className="inline-flex items-center gap-2 font-normal normal-case tracking-normal">
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full border border-[#171916] bg-[#A94332]" /> {selectedDistrict}</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2.5 w-[2px] bg-[#171916]" /> Median</span>
                  </span>
                </div>
                <DotStrip label="Average turnout" value={distInfo?.avgTurnout ?? null} peers={stateBenchmarks.distTurnouts} />
                <DotStrip label="Mahayuti seat share (2024)" value={browseYear === 2024 ? distInfo?.mahayutiPct ?? null : null} peers={stateBenchmarks.distMahayuti} />
                <DotStrip label="Urban population (Census 2011)" value={mat?.urban_pct ?? null} peers={stateBenchmarks.distUrbans} />
              </div>
            </div>

            {/* Right Map / Equal-Area Seats Canvas */}
            <div className="min-w-0 rounded-md border border-[#E2E2E0] bg-[#F4F4F2] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-md border border-[#D8D8D4] bg-white p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setDistMapMode('map')}
                    className={`rounded px-3 py-1 font-semibold transition-colors ${
                      distMapMode === 'map' ? 'bg-[#171916] text-white' : 'text-[#52504A]'
                    }`}
                  >
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setDistMapMode('seats')}
                    className={`rounded px-3 py-1 font-semibold transition-colors ${
                      distMapMode === 'seats' ? 'bg-[#171916] text-white' : 'text-[#52504A]'
                    }`}
                  >
                    By Seats ({dSeats.length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDistrictInAtlas(selectedDistrict, browseYear)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D8D8D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171916] hover:border-[#171916]"
                >
                  Open in Atlas <ExternalLink className="h-3 w-3" />
                </button>
              </div>

              {distMapMode === 'map' ? (
                <div className="relative h-[380px] w-full">
                  <svg
                    ref={svgRef}
                    viewBox="0 0 520 400"
                    className="h-full w-full"
                    role="img"
                    aria-label={`${selectedDistrict} Assembly constituencies map`}
                    onMouseLeave={() => setHoverSeat(null)}
                  >
                    {projectedPaths.map((pp: any) => (
                      <path
                        key={pp.key}
                        d={pp.d}
                        fill={pp.fill}
                        fillOpacity={hoverSeat && pp.seat && hoverSeat.ac_key !== pp.seat.ac_key ? 0.35 : pp.opacity}
                        stroke={hoverSeat && pp.seat && hoverSeat.ac_key === pp.seat.ac_key ? '#171916' : '#FFFFFF'}
                        strokeWidth={hoverSeat && pp.seat && hoverSeat.ac_key === pp.seat.ac_key ? 2.2 : 1.0}
                        className="cursor-pointer transition-opacity"
                        onMouseEnter={() => pp.seat && setHoverSeat(pp.seat)}
                        onClick={() => pp.seat && onSelectSeat(browseYear, pp.seat)}
                      />
                    ))}
                  </svg>
                  <div className="absolute bottom-2 left-2 rounded border border-[#E2E2E0] bg-white/95 px-2.5 py-1.5 text-[11px] text-[#171916]">
                    {hoverSeat ? (
                      <>
                        <strong>#{hoverSeat.ac_no} {hoverSeat.ac_name}</strong> ·{' '}
                        <span className="font-semibold" style={{ color: partyColor(hoverSeat.winner_party, partyMap) }}>
                          {hoverSeat.winner_party}
                        </span>{' '}
                        ({fmtPct(hoverSeat.winner_vote_pct)}) · Click to inspect
                      </>
                    ) : (
                      <span className="text-[#68645C]">Hover any constituency to inspect · Click to open research drawer</span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="min-h-[380px] p-2">
                  <div className="mb-3 text-[11px] text-[#68645C]">
                    Equal-area seat tiles neutralize urban polygon size — every rectangle equals <strong>1 MLA constituency</strong>.
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {sortedSeats.map((s) => (
                      <button
                        key={s.ac_key}
                        type="button"
                        onClick={() => onSelectSeat(browseYear, s)}
                        className="flex flex-col justify-between rounded border border-transparent p-2.5 text-left text-white transition-transform hover:scale-[1.02]"
                        style={{ backgroundColor: partyColor(s.winner_party, partyMap) }}
                      >
                        <div className="flex items-center justify-between text-[10px] opacity-85 tabular">
                          <span>#{s.ac_no}</span>
                          <span>{s.winner_party}</span>
                        </div>
                        <div className="mt-2 truncate text-[12px] font-bold leading-tight">{s.ac_name}</div>
                        <div className="mt-1 text-[10px] tabular opacity-90">
                          {fmtPct(s.winner_vote_pct, 1)} · Margin {fmtPct(s.margin_pct, 1)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Chapter 1: Key Figures (borderless editorial statements) */}
        <section className="border-t border-[#E5E5E3] bg-white">
          <div className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
            <div className="flex items-center justify-between gap-2 bg-[#F8EFEA] px-4 py-2.5">
              <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#171916]">Key figures</h2>
              <span className="rounded bg-white/80 px-2 py-0.5 text-[10.5px] font-semibold tabular text-[#68645C]">
                {browseYear} · {dSeats.length} seats
              </span>
            </div>
            <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border-b border-[#E5E5E3] pb-4">
                <div className="text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">
                  {closest?.margin_pct != null ? `${closest.margin_pct.toFixed(1)}%` : '—'}
                </div>
                <p className="mt-1 text-[12px] text-[#52504A]">
                  Closest race:{' '}
                  {closest ? (
                    <button
                      type="button"
                      onClick={() => onSelectSeat(browseYear, closest)}
                      className="underline decoration-[#A94332] underline-offset-2 font-semibold text-[#171916]"
                    >
                      {closest.ac_name}
                    </button>
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              <div className="border-b border-[#E5E5E3] pb-4">
                <div className="text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">
                  {widest?.margin_pct != null ? `${widest.margin_pct.toFixed(1)}%` : '—'}
                </div>
                <p className="mt-1 text-[12px] text-[#52504A]">
                  Widest margin:{' '}
                  {widest ? (
                    <button
                      type="button"
                      onClick={() => onSelectSeat(browseYear, widest)}
                      className="underline decoration-[#A94332] underline-offset-2 font-semibold text-[#171916]"
                    >
                      {widest.ac_name}
                    </button>
                  ) : (
                    '—'
                  )}
                </p>
              </div>
              <div className="border-b border-[#E5E5E3] pb-4">
                <div className="text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">{totalFlips}</div>
                <p className="mt-1 text-[12px] text-[#52504A]">Total party flips across 2009–2024 cycles</p>
              </div>
              <div className="border-b border-[#E5E5E3] pb-4">
                <div className="text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">{sugar?.factories ?? 0}</div>
                <p className="mt-1 text-[12px] text-[#52504A]">Registered sugar mills (mahasugar.in)</p>
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 2: Constituencies Table with pinned State Median row */}
        <section className="mx-auto max-w-[1000px] px-4 py-8 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8EFEA] px-4 py-2.5">
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#171916]">Explore by constituency</h2>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1 rounded border border-[#D8D8D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171916] hover:border-[#171916]"
            >
              <Download className="h-3 w-3" /> Export CSV
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-[12.5px] border-collapse">
              <thead>
                <tr className="border-b-[1.5px] border-[#171916] text-[10.5px] uppercase tracking-[0.06em] text-[#68645C]">
                  <th className="py-2 pr-3 font-semibold">
                    <button type="button" onClick={() => toggleSort('ac_no')} className="inline-flex items-center gap-1 hover:text-[#171916]">
                      Constituency <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2 px-3 font-semibold">Winner</th>
                  <th className="py-2 px-3 font-semibold text-right">
                    <button type="button" onClick={() => toggleSort('vote')} className="inline-flex items-center gap-1 hover:text-[#171916]">
                      Vote % <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2 px-3 font-semibold text-right">
                    <button type="button" onClick={() => toggleSort('margin')} className="inline-flex items-center gap-1 hover:text-[#171916]">
                      Margin <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2 px-3 font-semibold text-right">
                    <button type="button" onClick={() => toggleSort('turnout')} className="inline-flex items-center gap-1 hover:text-[#171916]">
                      Turnout <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2 pl-3 font-semibold text-right">
                    <button type="button" onClick={() => toggleSort('flips')} className="inline-flex items-center gap-1 hover:text-[#171916]">
                      Flips <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Pinned Statewide Median Row */}
                <tr className="border-b border-[#D8D8D4] bg-[#F6F6F4] text-[11.5px] text-[#52504A] tabular">
                  <td className="py-2 pr-3 font-sans font-semibold text-[#171916]" colSpan={2}>
                    Maharashtra median ({seats.length} seats · {browseYear})
                  </td>
                  <td className="py-2 px-3 text-right">{fmtPct(stateBenchmarks.voteMed, 1)}</td>
                  <td className="py-2 px-3 text-right">{fmtPct(stateBenchmarks.marginMed, 1)}</td>
                  <td className="py-2 px-3 text-right">{fmtPct(stateBenchmarks.turnoutMed, 1)}</td>
                  <td className="py-2 pl-3 text-right">—</td>
                </tr>
                {sortedSeats.map((s) => {
                  const sh = strongholdByKey.get(s.ac_key);
                  return (
                    <tr
                      key={s.ac_key}
                      onClick={() => onSelectSeat(browseYear, s)}
                      className="cursor-pointer border-b border-[#EAEAE7] transition-colors hover:bg-[#FAF9F7]"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-[#171916]">{s.ac_name}</div>
                        <div className="text-[10.5px] text-[#77736A] tabular">AC #{s.ac_no}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="inline-flex items-center gap-1.5 font-medium text-[#171916]">
                          <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: partyColor(s.winner_party, partyMap) }} />
                          {s.winner_party}
                        </div>
                        <div className="truncate max-w-[200px] text-[10.5px] text-[#77736A]">{s.winner_name}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular font-medium">{fmtPct(s.winner_vote_pct, 1)}</td>
                      <td className="py-2.5 px-3 text-right tabular">{fmtPct(s.margin_pct, 1)}</td>
                      <td className="py-2.5 px-3 text-right tabular">{fmtPct(s.turnout_pct, 1)}</td>
                      <td className="py-2.5 pl-3 text-right tabular text-[#52504A]">{sh ? sh.flips : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Chapter 3: Census 2011 & Sources Grid */}
        <section className="mx-auto max-w-[1000px] px-4 pb-16 pt-2 sm:px-6">
          <div className="bg-[#F8EFEA] px-4 py-2.5">
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#171916]">District context &amp; sources</h2>
          </div>
          <div className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4 text-[12px]">
            {[
              ['Urban Share (2011)', mat?.urban_pct != null ? `${mat.urban_pct}%` : '—'],
              ['Literacy (2011)', mat?.literacy_pct != null ? `${mat.literacy_pct}%` : '—'],
              ['SC Share (2011)', pca?.sc_pct != null ? `${pca.sc_pct}%` : '—'],
              ['ST Share (2011)', pca?.st_pct != null ? `${pca.st_pct}%` : '—'],
              ['Muslim Share (2011)', pca?.muslim_pct != null ? `${pca.muslim_pct}%` : '—'],
              ['Buddhist Share (2011)', pca?.buddhist_pct != null ? `${pca.buddhist_pct}%` : '—'],
              ['Farm Workers (2011)', pca ? `${((pca.cultivator_pct_workers ?? 0) + (pca.agri_labour_pct_workers ?? 0)).toFixed(1)}%` : '—'],
              ['Registered Sugar Mills', `${sugar?.factories ?? 0} mills`],
            ].map(([k, v]) => (
              <div key={k} className="border-b border-[#E5E5E3] pb-2">
                <div className="text-[10.5px] text-[#68645C]">{k}</div>
                <div className="mt-0.5 text-[15px] font-semibold tabular text-[#171916]">{v}</div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-[#68645C]">
            <strong>Sources &amp; Limits:</strong> Electoral counts from ECI / TCPD Lok Dhaba (`{browseYear}`). District social structure from Census 2011 PCA (Palghar grouped within Thane to preserve 2011 district comparability); sugar mills from `mahasugar.in`. District-level figures describe aggregate context only and never establish individual voting behaviour.
          </p>
        </section>
      </main>
    );
  }

  // =========================================================
  // VIEW B: MINIMAL BROWSE DIRECTORY (inspired by /sir/browse)
  // =========================================================
  return (
    <main className="min-h-[calc(100vh-56px)] w-full max-w-full overflow-x-hidden bg-white text-[#171916]">
      {/* Centered Header + Single Wide Search Bar */}
      <div className="mx-auto max-w-[1160px] px-4 pt-9 pb-6 sm:px-6 text-center">
        <h1 className="text-[38px] sm:text-[44px] font-bold tracking-[-0.04em] leading-none text-[#171916]">
          Browse
        </h1>
        <p className="mt-2 text-[13.5px] text-[#68645C]">
          Clean encyclopedic index of Maharashtra’s {allDistricts.length} districts and {seats.length || 288} Assembly constituencies.
        </p>
        <div className="mx-auto mt-5 flex h-11 max-w-[540px] items-center gap-2.5 rounded-lg border border-[#E2E2E0] bg-[#F5F5F3] px-3.5 focus-within:border-[#171916] focus-within:bg-white transition-colors">
          <Search className="h-4 w-4 shrink-0 text-[#77736A]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search districts, constituencies, MLAs, or parties…"
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[#171916] placeholder:text-[#8E8B82] focus:outline-none"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear browse search" className="text-[#77736A] hover:text-[#171916]">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Two-Pane Minimal Directory */}
      <div className="mx-auto grid max-w-[1160px] grid-cols-1 gap-8 px-4 pb-16 sm:px-6 md:grid-cols-[220px_1fr]">
        {/* Left Rail: Regions */}
        <aside className="min-w-0 md:border-r md:border-[#EFECE7] md:pr-5">
          <div className="mb-2 px-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#77736A]">
            Regions
          </div>
          <nav className="flex flex-wrap gap-1 md:flex-col md:gap-0.5" aria-label="Filter by region">
            {[
              { key: 'ALL', label: 'All Maharashtra', count: seats.length || 288 },
              ...REGIONS.map((r) => ({
                key: r,
                label: r.replace(' and Mumbai MMR', ' & MMR'),
                count: seats.filter((s) => s.region === r).length,
              })),
            ].map((item) => {
              const active = activeRegion === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveRegion(item.key)}
                  className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                    active ? 'bg-[#F0EFEA] font-semibold text-[#171916]' : 'text-[#52504A] hover:bg-[#F7F6F3] hover:text-[#171916]'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span className="text-[10.5px] tabular text-[#77736A]">{item.count}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-[#EAEAE7] pt-4 px-2">
            <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#77736A]">
              Election Year
            </div>
            <div className="flex flex-wrap gap-1">
              {BROWSE_YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setBrowseYear(y)}
                  className={`rounded px-2 py-1 text-[11px] font-semibold tabular transition-colors ${
                    browseYear === y ? 'bg-[#171916] text-white' : 'border border-[#E2E2E0] bg-white text-[#52504A] hover:border-[#171916]'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Main Directory Pane */}
        <section className="min-w-0">
          {/* Region / State Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E3] pb-5">
            <div className="flex items-center gap-4">
              <MhLocator
                distGeoJson={distGeoJson}
                highlightRegion={activeRegion === 'ALL' ? null : activeRegion}
                width={66}
                height={50}
              />
              <div>
                <h2 className="text-[24px] font-bold tracking-[-0.03em] leading-tight text-[#171916]">
                  {activeRegion === 'ALL' ? 'Maharashtra' : activeRegion.replace(' and Mumbai MMR', ' & Mumbai MMR')}
                </h2>
                <div className="mt-0.5 text-[12.5px] text-[#52504A] tabular">
                  <strong>{regionSeats.length}</strong> constituencies · <strong>{regionDistricts.length}</strong> districts
                  {activeRegionTurnout != null && ` · ${activeRegionTurnout.toFixed(1)}% avg turnout (${browseYear})`}
                </div>
              </div>
            </div>
            {activeRegion === 'ALL' && electionMeta && (
              <div className="text-right text-[11.5px] text-[#52504A]">
                <div className="font-semibold text-[#171916] tabular">
                  {electionMeta.coalition_seats ?? '—'}/{electionMeta.house_size} · {electionMeta.ruling_alliance}
                </div>
                <div>CM {electionMeta.cm_post_election}</div>
              </div>
            )}
          </div>

          {/* Underline Tabs + Text-Only Grouping Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E3]">
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => setActiveTab('constituencies')}
                className={`relative py-3 text-[13px] font-semibold transition-colors ${
                  activeTab === 'constituencies' ? 'text-[#171916]' : 'text-[#68645C] hover:text-[#171916]'
                }`}
              >
                Constituencies <span className="ml-1 tabular text-[11.5px] text-[#77736A]">{regionSeats.length}</span>
                {activeTab === 'constituencies' && <span className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#171916]" />}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('districts')}
                className={`relative py-3 text-[13px] font-semibold transition-colors ${
                  activeTab === 'districts' ? 'text-[#171916]' : 'text-[#68645C] hover:text-[#171916]'
                }`}
              >
                Districts <span className="ml-1 tabular text-[11.5px] text-[#77736A]">{regionDistricts.length}</span>
                {activeTab === 'districts' && <span className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-[#171916]" />}
              </button>
            </div>
            {activeTab === 'constituencies' && (
              <div className="flex items-center gap-2 text-[12px]">
                <button
                  type="button"
                  onClick={() => setGroupMode('alpha')}
                  className={groupMode === 'alpha' ? 'font-bold text-[#171916]' : 'text-[#77736A] hover:text-[#171916]'}
                >
                  A–Z
                </button>
                <span className="text-[#D4D2CC]">/</span>
                <button
                  type="button"
                  onClick={() => setGroupMode('district')}
                  className={groupMode === 'district' ? 'font-bold text-[#171916]' : 'text-[#77736A] hover:text-[#171916]'}
                >
                  By district
                </button>
              </div>
            )}
          </div>

          {/* Alphabet Jump Strip (empty letters disabled/muted) */}
          <div className="flex flex-wrap items-center gap-0.5 border-b border-[#EFECE7] py-2.5 text-[11.5px]">
            <button
              type="button"
              onClick={() => setLetter('ALL')}
              className={`rounded px-2 py-0.5 font-semibold ${
                letter === 'ALL' ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:bg-[#F4F4F2]'
              }`}
            >
              All
            </button>
            {LETTERS.map((ch) => {
              const enabled = availableLetters.has(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  disabled={!enabled}
                  onClick={() => setLetter(ch)}
                  className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                    letter === ch
                      ? 'bg-[#171916] text-white font-semibold'
                      : enabled
                      ? 'text-[#52504A] hover:bg-[#F4F4F2] hover:text-[#171916]'
                      : 'cursor-default text-[#D5D3CE]'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>

          {loadingYr && (
            <div className="py-12 text-center text-[13px] text-[#68645C]">Loading {browseYear} results…</div>
          )}

          {/* 3-Column Hairline Directory Grid */}
          {!loadingYr && activeTab === 'districts' && (
            <div className="mt-6 space-y-8">
              {groupedDistricts.map(([ch, list]) => (
                <div key={ch}>
                  <h3 className="border-b-[1.5px] border-[#171916] pb-1 text-[16px] font-bold tracking-[-0.02em] text-[#171916]">
                    {ch}
                  </h3>
                  <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                    {list.map((d) => (
                      <button
                        key={d.district}
                        type="button"
                        onClick={() => openDistrict(d.district)}
                        className="group flex items-center justify-between gap-2 border-b border-[#EAEAE7] py-2.5 text-left transition-colors hover:border-[#171916]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-[13.5px] font-medium text-[#171916] group-hover:underline underline-offset-2">
                            {d.district}
                          </div>
                          <div className="text-[10.5px] tabular text-[#77736A]">
                            {d.total} {d.total === 1 ? 'seat' : 'seats'} · {d.avgTurnout != null ? `${d.avgTurnout.toFixed(1)}% turnout` : '—'}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: d.leadParty ? partyColor(d.leadParty, partyMap) : '#94A3B8' }}
                          />
                          <ChevronRight className="h-3.5 w-3.5 text-[#A8A49B] group-hover:text-[#171916]" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loadingYr && activeTab === 'constituencies' && (
            <div className="mt-6 space-y-8">
              {groupedConstituencies.map(([groupName, list]) => (
                <div key={groupName}>
                  <div className="flex items-baseline justify-between border-b-[1.5px] border-[#171916] pb-1">
                    {groupMode === 'district' ? (
                      <button
                        type="button"
                        onClick={() => openDistrict(groupName)}
                        className="text-[16px] font-bold tracking-[-0.02em] text-[#171916] hover:underline underline-offset-2"
                      >
                        {groupName}
                      </button>
                    ) : (
                      <h3 className="text-[16px] font-bold tracking-[-0.02em] text-[#171916]">{groupName}</h3>
                    )}
                    {groupMode === 'district' && (
                      <button
                        type="button"
                        onClick={() => openDistrict(groupName)}
                        className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#A94332] hover:underline"
                      >
                        {list.length} {list.length === 1 ? 'seat' : 'seats'} · District page <ChevronRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                    {list
                      .sort((a, b) => a.ac_name.localeCompare(b.ac_name))
                      .map((s) => (
                        <button
                          key={s.ac_key}
                          type="button"
                          onClick={() => onSelectSeat(browseYear, s)}
                          className="group flex items-center justify-between gap-2 border-b border-[#EAEAE7] py-2 text-left transition-colors hover:border-[#171916]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-[#171916] group-hover:underline underline-offset-2">
                              {s.ac_name}
                            </div>
                            <div className="truncate text-[10.5px] text-[#77736A]">
                              #{s.ac_no} · {groupMode === 'alpha' ? `${s.district} · ` : ''}{s.winner_party}
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1.5 tabular text-[11px] text-[#52504A]">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(s.winner_party, partyMap) }} />
                            {fmtPct(s.winner_vote_pct, 1)}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              ))}
              {groupedConstituencies.length === 0 && (
                <div className="py-12 text-center text-[13px] text-[#68645C]">
                  No constituencies match your filter.
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
};
