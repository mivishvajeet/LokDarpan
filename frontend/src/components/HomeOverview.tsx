import React, { useEffect, useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Search,
  Shuffle,
} from 'lucide-react';
import {
  AffidavitsBundle,
  AnalyticsBundle,
  DistrictMatrixBundle,
  MetaBundle,
  PartiesBundle,
  PartyInfo,
  SeatResult,
  StrongholdsBundle,
  SugarEconomyBundle,
  TabId,
  YearBundle,
} from '../types';
import { fmtPct, partyColor } from '../lib/constants';
import { MaharashtraCartogram, turnoutColor } from './MaharashtraCartogram';

interface HomeOverviewProps {
  meta: MetaBundle;
  parties?: PartiesBundle | null;
  partyMap: Map<string, PartyInfo>;
  acGeoJson: any;
  distGeoJson: any;
  yearData: YearBundle | null;
  analytics?: AnalyticsBundle | null;
  affidavitsBundle?: AffidavitsBundle | null;
  strongholds?: StrongholdsBundle | null;
  districtMatrix?: DistrictMatrixBundle | null;
  sugarBundle?: SugarEconomyBundle | null;
  onNavigateTab: (tab: TabId) => void;
  onOpenDistrict: (district: string) => void;
  onOpenCompare: () => void;
  onSelectSeat: (year: number, seat: SeatResult) => void;
  onOpenSources: () => void;
  onOpenSearchPalette?: () => void;
}

const HOME_YEARS = [2024, 2019, 2014, 2009] as const;
const DEFAULT_QUICK_AREAS = ['Mumbai Suburban', 'Pune', 'Nagpur', 'Nashik', 'Kolhapur', 'Solapur', 'Nanded', 'Beed'];

export const HomeOverview: React.FC<HomeOverviewProps> = ({
  meta,
  parties,
  partyMap,
  acGeoJson,
  distGeoJson,
  yearData: propYearData,
  analytics,
  affidavitsBundle,
  strongholds,
  districtMatrix,
  sugarBundle,
  onNavigateTab,
  onOpenDistrict,
  onOpenCompare,
  onSelectSeat,
  onOpenSources,
  onOpenSearchPalette,
}) => {
  const [homeYear, setHomeYear] = useState<number>(2024);
  const [cache, setCache] = useState<Record<number, YearBundle>>(() =>
    propYearData && propYearData.year >= 2009 ? { [propYearData.year]: propYearData } : {}
  );
  const [spatialMode, setSpatialMode] = useState<'map' | 'seats'>(() => {
    if (typeof window === 'undefined') return 'map';
    return new URLSearchParams(window.location.search).get('view') === 'seats' ? 'seats' : 'map';
  });
  const [metric, setMetric] = useState<'party' | 'turnout'>('party');
  const [rankSort, setRankSort] = useState<'turnout' | 'alpha' | 'seats'>('turnout');
  const [hoverSeat, setHoverSeat] = useState<SeatResult | null>(null);
  const [hoverDistrict, setHoverDistrict] = useState<string | null>(null);
  const [spotlightParty, setSpotlightParty] = useState<string | null>(null);
  const [distQuery, setDistQuery] = useState('');
  const [openGlossary, setOpenGlossary] = useState<'delim' | 'pedersen' | 'moran' | null>(null);
  const [quickAreas, setQuickAreas] = useState<string[]>(DEFAULT_QUICK_AREAS);
  const [pictoMode, setPictoMode] = useState<'coalition' | 'fortresses' | 'affidavits'>('coalition');
  const [pictoParty, setPictoParty] = useState<string | null>(null);
  const [pictoHover, setPictoHover] = useState<{ party: string; seats: number } | null>(null);
  const [activeNote, setActiveNote] = useState<'turnout' | 'wealth' | 'waves'>('turnout');
  const [citeTab, setCiteTab] = useState<'citation' | 'short'>('citation');
  const [copied, setCopied] = useState(false);

  // Lazy-fetch year JSON if user toggles 2019 / 2014 / 2009
  useEffect(() => {
    if (propYearData && propYearData.year === homeYear && !cache[homeYear]) {
      setCache((prev) => ({ ...prev, [homeYear]: propYearData }));
      return;
    }
    if (cache[homeYear]) return;
    let cancelled = false;
    fetch(`/data/years/${homeYear}.json`)
      .then((r) => r.json())
      .then((d: YearBundle) => {
        if (!cancelled) setCache((prev) => ({ ...prev, [homeYear]: d }));
      });
    return () => {
      cancelled = true;
    };
  }, [homeYear, propYearData, cache]);

  const activeData = cache[homeYear] || (propYearData?.year === homeYear ? propYearData : null);
  const seats = activeData?.seats || [];
  const electionMeta = useMemo(
    () => meta.elections.find((e) => e.year === homeYear) || meta.elections[meta.elections.length - 1],
    [meta, homeYear]
  );

  // Party seat totals for stacked bar & pictogram
  const partyCounts = useMemo(() => {
    const c = new Map<string, number>();
    seats.forEach((s) => c.set(s.winner_party, (c.get(s.winner_party) || 0) + 1));
    return Array.from(c.entries())
      .map(([party, n]) => ({ party, seats: n }))
      .sort((a, b) => b.seats - a.seats);
  }, [seats]);

  // All 35 districts ranked list
  const rankedDistricts = useMemo(() => {
    const byDist = new Map<string, SeatResult[]>();
    seats.forEach((s) => {
      const d = s.district || 'Unknown';
      const arr = byDist.get(d) || [];
      arr.push(s);
      byDist.set(d, arr);
    });
    const list = Array.from(byDist.entries()).map(([district, ds]) => {
      const counts = new Map<string, number>();
      let tSum = 0;
      let tN = 0;
      ds.forEach((s) => {
        counts.set(s.winner_party, (counts.get(s.winner_party) || 0) + 1);
        if (s.turnout_pct != null) {
          tSum += s.turnout_pct;
          tN += 1;
        }
      });
      const lead = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
      return {
        district,
        region: ds[0]?.region || '',
        total: ds.length,
        avgTurnout: tN ? tSum / tN : null,
        leadParty: lead,
      };
    });
    if (rankSort === 'alpha') return list.sort((a, b) => a.district.localeCompare(b.district));
    if (rankSort === 'seats') return list.sort((a, b) => b.total - a.total || a.district.localeCompare(b.district));
    return list.sort((a, b) => (b.avgTurnout ?? -1) - (a.avgTurnout ?? -1));
  }, [seats, rankSort]);

  const filteredRankedDistricts = useMemo(() => {
    const q = distQuery.trim().toLowerCase();
    if (!q) return rankedDistricts;
    return rankedDistricts.filter((d) => d.district.toLowerCase().includes(q) || d.region.toLowerCase().includes(q));
  }, [rankedDistricts, distQuery]);

  const spotlightBreakdown = useMemo(() => {
    if (!spotlightParty) return [];
    const c = new Map<string, number>();
    seats.forEach((s) => {
      if (s.winner_party === spotlightParty && s.region) {
        const short = s.region
          .replace('Konkan and Mumbai MMR', 'MMR')
          .replace('Western Maharashtra', 'West')
          .replace('North Maharashtra', 'North');
        c.set(short, (c.get(short) || 0) + 1);
      }
    });
    return Array.from(c.entries()).sort((a, b) => b[1] - a[1]);
  }, [seats, spotlightParty]);

  const maxMetricVal = useMemo(() => {
    if (rankSort === 'seats') return Math.max(1, ...rankedDistricts.map((d) => d.total));
    return 80;
  }, [rankedDistricts, rankSort]);

  // Center geographic SVG projection (288 exact post-2008 polygons)
  const seatByKey = useMemo(() => {
    const m = new Map<string, SeatResult>();
    seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [seats]);

  const mapPaths = useMemo(() => {
    if (!acGeoJson?.features?.length) return [];
    const proj = geoMercator().fitExtent(
      [
        [14, 14],
        [546, 466],
      ],
      acGeoJson
    );
    const pg = geoPath(proj);
    return acGeoJson.features.map((f: any) => {
      const key = String(f.properties?.ac_key || '');
      const s = seatByKey.get(key);
      const fill = s
        ? metric === 'turnout'
          ? turnoutColor(s.turnout_pct)
          : partyColor(s.winner_party, partyMap)
        : '#E5E3DD';
      const opacity =
        metric === 'turnout'
          ? 0.94
          : s
          ? Math.max(0.38, Math.min(0.95, 0.3 + ((s.winner_vote_pct ?? 40) - 20) / 55))
          : 0.4;
      return { key, d: pg(f) || '', seat: s, fill, opacity };
    });
  }, [acGeoJson, seatByKey, metric, partyMap]);

  const distBorders = useMemo(() => {
    if (!acGeoJson?.features?.length || !distGeoJson?.features?.length) return [];
    const proj = geoMercator().fitExtent(
      [
        [14, 14],
        [546, 466],
      ],
      acGeoJson
    );
    const pg = geoPath(proj);
    return distGeoJson.features.map((f: any) => ({
      key: String(f.properties?.district || ''),
      d: pg(f) || '',
    }));
  }, [acGeoJson, distGeoJson]);

  const shuffleAreas = () => {
    const all = rankedDistricts.map((d) => d.district);
    if (all.length < 6) return;
    const picked = [...all].sort(() => Math.random() - 0.5).slice(0, 6);
    setQuickAreas(picked);
  };

  // Interactive 288-dot pictogram data
  const picto = useMemo(() => {
    const fortressCount = strongholds?.flip_distribution?.find((d) => d.flips === 0)?.seats ?? 47;
    const pending2024Pct = affidavitsBundle?.by_year?.['2024']?.pct_with_pending_cases ?? 65.5;
    const pendingCount = Math.round((pending2024Pct / 100) * 100);
    if (pictoMode === 'fortresses') {
      return {
        total: 288,
        active: fortressCount,
        color: '#496B58',
        headline: `${fortressCount} in 288 constituencies`,
        sub: 'Never changed winning party across all four post-2008 Assembly elections (2009–2024).',
        note: '139 seats flipped once, 66 flipped twice, and 36 flipped in every single cycle.',
      };
    }
    if (pictoMode === 'affidavits') {
      return {
        total: 100,
        active: pendingCount,
        color: '#A94332',
        headline: `${pendingCount} in 100 matched winners`,
        sub: `Self-declared pending criminal cases in 2024 ADR/MyNeta affidavits (n = ${affidavitsBundle?.by_year?.['2024']?.count ?? 255}).`,
        note: 'A self-declared pending case is an accusation or charge — not a conviction or finding of guilt.',
      };
    }
    const coreSeats = electionMeta.coalition_seats ?? 230;
    return {
      total: electionMeta.house_size,
      active: coreSeats,
      color: '#D97706',
      headline: `${coreSeats} in ${electionMeta.house_size} seats`,
      sub: `Won by the governing core alliance (${electionMeta.ruling_alliance}) in the ${homeYear} Assembly.`,
      note: `Majority threshold: ${Math.floor(electionMeta.house_size / 2) + 1} seats · Statewide turnout: ${fmtPct(electionMeta.statewide_turnout_pct, 1)}.`,
    };
  }, [pictoMode, strongholds, affidavitsBundle, electionMeta, homeYear]);

  const citationText =
    citeTab === 'citation'
      ? `लोकदर्पण (LokDarpan): Maharashtra Electoral & Political Economy Observatory (1960–2026). Updated 2026-12-27. Compiled from ECI (incl. StatReport_MT_72.pdf), TCPD Lok Dhaba, DataMeet India_AC (CC BY 2.5 India), Census 2011 PCA, mahasugar.in, ADR/MyNeta, and 29 pre-2014 Wikipedia Council of Ministers archives. https://github.com/mivishvajeet/LokDarpan`
      : `Source: लोकदर्पण · ECI / TCPD / DataMeet / Census 2011 / ADR / mahasugar.in (2026-12-27)`;

  const copyCitation = () => {
    navigator.clipboard?.writeText(citationText).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  // Per-dot party colors for 288-seat coalition pictogram
  const coalitionDotColors = useMemo(() => {
    const arr: { party: string; seats: number; color: string; label: string }[] = [];
    partyCounts.forEach((p) => {
      const c = partyColor(p.party, partyMap);
      for (let i = 0; i < p.seats; i++) {
        arr.push({ party: p.party, seats: p.seats, color: c, label: `${p.party} (${p.seats} seats)` });
      }
    });
    return arr;
  }, [partyCounts, partyMap]);

  // Verified summary metrics for plain-English interactive story strip
  const ped2024 = parties?.pedersen_volatility?.find((p) => p.to_year === 2024);
  const med2014 = affidavitsBundle?.by_year?.['2014']?.median_assets_cr;
  const med2024 = affidavitsBundle?.by_year?.['2024']?.median_assets_cr;

  return (
    <div className="w-full max-w-full overflow-x-hidden bg-white text-[#171916]">
      {/* =========================================================
          ABOVE-THE-FOLD: 3-COLUMN SWISS CIVIC-EDITORIAL SPLIT
          (inspired by diagramchasing.fun/sir/)
      ========================================================= */}
      <section className="mx-auto grid w-full max-w-[1600px] grid-cols-1 border-b border-[#E5E5E3] lg:h-[min(calc(100vh-56px),820px)] lg:grid-cols-[27%_46%_27%]">
        {/* Left Editorial Rail */}
        <div className="flex min-w-0 flex-col justify-between gap-6 border-b border-[#E5E5E3] p-5 sm:p-7 lg:border-b-0 lg:border-r">
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#77736A]">
                <span className="font-devanagari text-[12px] font-bold tracking-normal text-[#A94332]">लोकदर्पण</span>
                <span>·</span>
                <span>Maharashtra 1960–2026</span>
              </div>
              <h1 className="mt-1.5 text-[40px] sm:text-[46px] font-bold tracking-[-0.045em] leading-[0.98] text-[#171916]">
                Mapping Power
              </h1>
              <p className="mt-3 text-[14px] leading-relaxed text-[#52504A]">
                Mirror of Maharashtra’s democracy — six decades of Assembly elections, redrawn boundaries, 33 ministries, and public disclosures built to explain, not predict.
              </p>
            </div>

            {/* Hero KPI + Year Switcher */}
            <div className="border-y border-[#E5E5E3] py-4 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-[36px] font-bold tabular tracking-[-0.04em] leading-none text-[#171916]">
                    {electionMeta.coalition_seats ?? '—'}
                    <span className="text-[20px] font-medium text-[#77736A]">/{electionMeta.house_size}</span>
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#52504A]">
                    {electionMeta.ruling_alliance} · {fmtPct(electionMeta.statewide_turnout_pct, 1)} turnout
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#77736A]">
                    CM {electionMeta.cm_post_election} ({electionMeta.cm_home_region})
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {HOME_YEARS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setHomeYear(y)}
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold tabular transition-colors ${
                      homeYear === y
                        ? 'bg-[#171916] text-white'
                        : 'border border-[#E2E2E0] bg-white text-[#52504A] hover:border-[#171916]'
                    }`}
                  >
                    {y}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const p = new URLSearchParams(window.location.search);
                    p.set('tab', 'map');
                    p.set('year', '1999');
                    p.set('layer', 'party');
                    window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
                    onNavigateTab('map');
                  }}
                  className="rounded border border-dashed border-[#CFCBC2] bg-[#FAF9F7] px-2 py-0.5 text-[10.5px] font-medium text-[#52504A] hover:border-[#171916] hover:text-[#171916]"
                  title="Explore 1962–2004 historical elections on the full Atlas"
                >
                  1962–2004 →
                </button>
              </div>
            </div>

            {/* Explore Your Area Shortcut Chips */}
            <div>
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#52504A]">
                <span>Explore your area</span>
                <button
                  type="button"
                  onClick={shuffleAreas}
                  className="inline-flex items-center gap-1 text-[10.5px] font-medium text-[#77736A] hover:text-[#171916]"
                >
                  <Shuffle className="h-3 w-3" /> Shuffle
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap">
                {quickAreas.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onOpenDistrict(d)}
                    className="truncate rounded-full border border-[#E2E2E0] bg-[#FAF9F7] px-2.5 py-1 text-[11px] font-medium text-[#171916] transition-colors hover:border-[#171916] hover:bg-[#171916] hover:text-white"
                  >
                    {d === 'Mumbai Suburban' ? 'Mumbai' : d}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('map')}
                className="rounded-md border border-[#171916] bg-[#171916] px-2 py-2 text-[12px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                Full Atlas
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('browse')}
                className="rounded-md border border-[#D8D8D4] bg-white px-2 py-2 text-[12px] font-semibold text-[#171916] hover:border-[#171916]"
              >
                Browse
              </button>
              <button
                type="button"
                onClick={onOpenCompare}
                className="rounded-md border border-[#D8D8D4] bg-white px-2 py-2 text-[12px] font-semibold text-[#171916] hover:border-[#171916]"
              >
                Compare
              </button>
            </div>
          </div>

          {/* Quiet Meta Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE7] pt-3 text-[11px] text-[#77736A]">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => onNavigateTab('parties')} className="hover:text-[#171916] underline-offset-2 hover:underline">Parties</button>
              <button type="button" onClick={() => onNavigateTab('caste')} className="hover:text-[#171916] underline-offset-2 hover:underline">Cabinet</button>
              <button type="button" onClick={onOpenSources} className="hover:text-[#171916] underline-offset-2 hover:underline">Methods</button>
            </div>
            <span className="tabular">Updated 2026-12-27</span>
          </div>
        </div>

        {/* Center Spatial Stage (Map | By Seats 288-Tile Cartogram) */}
        <div className="relative flex min-w-0 flex-col justify-between border-b border-[#E5E5E3] bg-[#F4F4F2] p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-[#D8D8D4] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setSpatialMode('map')}
                className={`rounded px-3 py-1 font-semibold transition-colors ${
                  spatialMode === 'map' ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:text-[#171916]'
                }`}
              >
                Map
              </button>
              <button
                type="button"
                onClick={() => setSpatialMode('seats')}
                className={`rounded px-3 py-1 font-semibold transition-colors ${
                  spatialMode === 'seats' ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:text-[#171916]'
                }`}
              >
                By Seats (288)
              </button>
            </div>
            <div className="inline-flex rounded-md border border-[#D8D8D4] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setMetric('party')}
                className={`rounded px-2.5 py-1 font-semibold ${metric === 'party' ? 'bg-[#EFECE4] text-[#171916]' : 'text-[#68645C]'}`}
              >
                Party
              </button>
              <button
                type="button"
                onClick={() => setMetric('turnout')}
                className={`rounded px-2.5 py-1 font-semibold ${metric === 'turnout' ? 'bg-[#EFECE4] text-[#171916]' : 'text-[#68645C]'}`}
              >
                Turnout
              </button>
            </div>
          </div>

          <div className="my-4 flex flex-1 items-center justify-center min-h-[380px]">
            {spatialMode === 'map' ? (
              <svg
                viewBox="0 0 560 480"
                className="h-auto w-full max-h-[540px]"
                role="img"
                aria-label={`${homeYear} Maharashtra Assembly constituency map`}
                onMouseLeave={() => setHoverSeat(null)}
              >
                {mapPaths.map((mp: any) => {
                  const s = mp.seat as SeatResult | undefined;
                  const dim =
                    (hoverSeat && s && hoverSeat.ac_key !== s.ac_key) ||
                    (hoverDistrict && (!s || s.district !== hoverDistrict)) ||
                    (spotlightParty && (!s || s.winner_party !== spotlightParty));
                  const hiStroke =
                    (hoverSeat && s && hoverSeat.ac_key === s.ac_key) ||
                    (hoverDistrict && s && s.district === hoverDistrict);
                  return (
                    <path
                      key={mp.key}
                      d={mp.d}
                      fill={mp.fill}
                      fillOpacity={dim ? 0.14 : mp.opacity}
                      stroke={hiStroke ? '#171916' : '#FFFFFF'}
                      strokeWidth={hiStroke ? 1.5 : 0.45}
                      className="cursor-pointer transition-opacity duration-150"
                      onMouseEnter={() => s && setHoverSeat(s)}
                      onClick={() => s && onSelectSeat(homeYear, s)}
                    />
                  );
                })}
                {distBorders.map((db: any) => (
                  <path
                    key={db.key}
                    d={db.d}
                    fill="none"
                    stroke="#171916"
                    strokeWidth={0.75}
                    strokeOpacity={0.28}
                    className="pointer-events-none"
                  />
                ))}
              </svg>
            ) : (
              <div className="w-full rounded-md border border-[#E2E2E0] bg-white p-2 sm:p-4">
                <div className="mb-2 flex items-center justify-between text-[10.5px] text-[#68645C] px-2">
                  <span>Equal-area cartogram · <strong>1 square = 1 MLA constituency</strong></span>
                  <span className="tabular">{seats.length} seats</span>
                </div>
                <MaharashtraCartogram
                  seats={seats}
                  partyMap={partyMap}
                  metric={metric}
                  hoverSeatKey={hoverSeat?.ac_key ?? null}
                  highlightDistrict={hoverDistrict}
                  spotlightParty={spotlightParty}
                  onHoverSeat={setHoverSeat}
                  onSelectSeat={(s) => onSelectSeat(homeYear, s)}
                />
              </div>
            )}
          </div>

          {/* Inline Clickable Legend + Regional Spotlight + Live Hover Micro-Readout */}
          <div className="rounded-md border border-[#E2E2E0] bg-white px-3 py-2 text-[11px] space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {hoverSeat ? (
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
                  <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: partyColor(hoverSeat.winner_party, partyMap) }} />
                  <strong className="text-[#171916]">#{hoverSeat.ac_no} {hoverSeat.ac_name}</strong>
                  <span className="text-[#68645C]">({hoverSeat.district})</span>
                  <span className="text-[#B8B4AC]">·</span>
                  <span className="font-medium text-[#171916] truncate">{hoverSeat.winner_name}</span>
                  <span className="font-semibold" style={{ color: partyColor(hoverSeat.winner_party, partyMap) }}>
                    {hoverSeat.winner_party}
                  </span>
                  <span className="tabular text-[#52504A]">
                    {fmtPct(hoverSeat.winner_vote_pct, 1)} · Margin {fmtPct(hoverSeat.margin_pct, 1)} · Turnout {fmtPct(hoverSeat.turnout_pct, 1)}
                  </span>
                </div>
              ) : metric === 'party' ? (
                <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
                  {partyCounts.slice(0, 6).map((p) => {
                    const active = spotlightParty === p.party;
                    return (
                      <button
                        key={p.party}
                        type="button"
                        onClick={() => setSpotlightParty((cur) => (cur === p.party ? null : p.party))}
                        title={`Spotlight ${p.party} seats across Maharashtra`}
                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition-colors ${
                          active ? 'bg-[#171916] text-white' : 'hover:bg-[#F4F3EF]'
                        }`}
                      >
                        <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: partyColor(p.party, partyMap) }} />
                        {p.party} <span className={`tabular ${active ? 'text-white/80' : 'text-[#68645C]'}`}>{p.seats}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[10.5px] tabular text-[#52504A]">
                  <span>&lt;55%</span>
                  <span className="flex h-2 w-24 overflow-hidden rounded-sm">
                    {['#EDE0D4', '#E6C2A8', '#D9936D', '#C2613F', '#8C331E'].map((c) => (
                      <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </span>
                  <span>70%+ turnout</span>
                </div>
              )}
              <span className="hidden sm:inline text-[10px] text-[#77736A]">
                {spotlightParty ? (
                  <button type="button" onClick={() => setSpotlightParty(null)} className="font-semibold text-[#A94332] hover:underline">
                    Clear {spotlightParty}
                  </button>
                ) : (
                  'Click party to spotlight'
                )}
              </span>
            </div>
            {spotlightParty && spotlightBreakdown.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 border-t border-[#EFECE7] pt-1 text-[10px] tabular text-[#52504A]">
                <span className="font-sans font-semibold text-[#171916]">{spotlightParty} by region:</span>
                {spotlightBreakdown.map(([reg, cnt]) => (
                  <span key={reg}>
                    {reg} <strong className="text-[#171916]">{cnt}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Rail: Scrollable Ranked 35 Districts List with Mini Bars */}
        <div className="flex min-w-0 flex-col p-4 sm:p-5 lg:h-full lg:overflow-hidden">
          <button
            type="button"
            onClick={() => (onOpenSearchPalette ? onOpenSearchPalette() : onNavigateTab('browse'))}
            className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-[#E2E2E0] bg-[#F5F5F3] px-3 text-[12px] text-[#68645C] transition-colors hover:border-[#171916] hover:text-[#171916]"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5" /> Find a district or seat
            </span>
            <kbd className="rounded border border-[#DCDAD3] bg-white px-1.5 py-0.5 font-mono text-[9.5px] text-[#77736A]">⌘K</kbd>
          </button>

          <div className="mt-3 flex items-center justify-between gap-2 border-b border-[#E5E5E3] pb-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#68645C]">
              35 Districts
            </span>
            <div className="inline-flex rounded border border-[#E2E2E0] bg-[#F6F6F4] p-0.5 text-[10px]">
              {(
                [
                  ['turnout', 'Turnout'],
                  ['seats', 'Seats'],
                  ['alpha', 'A–Z'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setRankSort(k)}
                  className={`rounded px-1.5 py-0.5 font-semibold ${
                    rankSort === k ? 'bg-white text-[#171916]' : 'text-[#68645C]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={distQuery}
            onChange={(e) => setDistQuery(e.target.value)}
            placeholder="Filter districts…"
            aria-label="Filter ranked district list"
            className="mt-2 h-7 w-full rounded border border-[#E5E5E3] bg-white px-2.5 text-[11px] text-[#171916] placeholder:text-[#9A968D] focus:border-[#171916] focus:outline-none"
          />

          <div className="relative flex min-h-0 flex-1 flex-col">
            <div
              className="mt-1 flex-1 overflow-y-auto divide-y divide-[#F0EEE9] pr-1 pb-5 max-h-[380px] lg:max-h-none"
              onMouseLeave={() => setHoverDistrict(null)}
            >
              {filteredRankedDistricts.map((d) => {
                const barPct =
                  rankSort === 'seats'
                    ? (d.total / maxMetricVal) * 100
                    : ((d.avgTurnout ?? 0) / maxMetricVal) * 100;
                const isHvr = hoverDistrict === d.district;
                return (
                  <button
                    key={d.district}
                    type="button"
                    onMouseEnter={() => setHoverDistrict(d.district)}
                    onClick={() => onOpenDistrict(d.district)}
                    className={`group flex w-full items-center gap-2.5 py-2 text-left transition-colors px-1.5 -mx-1 rounded ${
                      isHvr ? 'bg-[#F4F3EF]' : 'hover:bg-[#FAF9F7]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[12.5px] font-medium text-[#171916] group-hover:underline underline-offset-2">
                          {d.district}
                        </span>
                        <span className="shrink-0 tabular text-[11.5px] font-semibold text-[#171916]">
                          {rankSort === 'seats'
                            ? d.total
                            : d.avgTurnout != null
                            ? `${d.avgTurnout.toFixed(1)}%`
                            : '—'}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-[4px] flex-1 overflow-hidden rounded-full bg-[#EFECE7]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(4, Math.min(100, barPct))}%`,
                              backgroundColor: d.leadParty ? partyColor(d.leadParty, partyMap) : '#94A3B8',
                            }}
                          />
                        </div>
                        <span className="shrink-0 text-[9.5px] tabular text-[#8B887F]">{d.total}s</span>
                      </div>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#C1BEB5] group-hover:text-[#171916]" />
                  </button>
                );
              })}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-white to-transparent" />
          </div>
          <div className="mt-1 flex items-center justify-between border-t border-[#EFECE7] pt-2 text-[10.5px] text-[#77736A]">
            <span className="tabular">Showing {filteredRankedDistricts.length} of 35 · scroll</span>
            <button
              type="button"
              onClick={() => onNavigateTab('browse')}
              className="font-semibold text-[#171916] hover:text-[#A94332]"
            >
              All 35 →
            </button>
          </div>
        </div>
      </section>

      {/* =========================================================
          BELOW THE FOLD: CALM NARROW EDITORIAL READING COLUMN
      ========================================================= */}
      <div className="mx-auto max-w-[740px] px-5 py-14 space-y-14">
        {/* Borderless Interactive 288-Unit Seat / Finding Pictogram */}
        <section className="border-t-[1.5px] border-[#171916] pt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-md border border-[#E2E2E0] bg-[#F6F6F4] p-0.5 text-[11px]">
              {(
                [
                  ['coalition', `${homeYear} Seat Composition`],
                  ['fortresses', '2009–24 Fortresses'],
                  ['affidavits', '2024 Pending Cases'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPictoMode(id);
                    setPictoParty(null);
                    setPictoHover(null);
                  }}
                  className={`rounded px-2.5 py-1 font-semibold transition-colors ${
                    pictoMode === id ? 'bg-[#171916] text-white' : 'text-[#52504A]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('map')}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#171916] hover:text-[#A94332]"
            >
              Open full atlas <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] leading-tight text-[#171916]">
                  {pictoMode === 'coalition' && (pictoHover || pictoParty)
                    ? (() => {
                        const targetP = pictoHover?.party || pictoParty!;
                        const sCount = partyCounts.find((p) => p.party === targetP)?.seats ?? 0;
                        return `${targetP}: ${sCount} seats`;
                      })()
                    : picto.headline}
                </div>
                <p className="mt-1 text-[13.5px] text-[#52504A]">
                  {pictoMode === 'coalition' && (pictoHover || pictoParty)
                    ? (() => {
                        const targetP = pictoHover?.party || pictoParty!;
                        const sCount = partyCounts.find((p) => p.party === targetP)?.seats ?? 0;
                        const share = ((sCount / electionMeta.house_size) * 100).toFixed(1);
                        return `${share}% of Maharashtra’s ${electionMeta.house_size}-seat Assembly in ${homeYear}. Click another dot or party pill to compare.`;
                      })()
                    : picto.sub}
                </p>
              </div>
              {pictoMode === 'coalition' && pictoParty && (
                <button
                  type="button"
                  onClick={() => setPictoParty(null)}
                  className="rounded border border-[#D8D8D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#52504A] hover:border-[#171916] hover:text-[#171916]"
                >
                  Show all parties
                </button>
              )}
            </div>

            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${picto.total === 100 ? 20 : 24}, minmax(0, 1fr))` }}
              onMouseLeave={() => setPictoHover(null)}
            >
              {Array.from({ length: picto.total }).map((_, idx) => {
                const partyDot = pictoMode === 'coalition' ? coalitionDotColors[idx] : null;
                const activeFocus = pictoHover?.party || pictoParty;
                const isDim = Boolean(partyDot && activeFocus && partyDot.party !== activeFocus);
                const bg = partyDot
                  ? partyDot.color
                  : idx < picto.active
                  ? picto.color
                  : '#E2DFD9';
                const isMajMark = pictoMode === 'coalition' && idx === Math.floor(electionMeta.house_size / 2);
                return (
                  <button
                    key={idx}
                    type="button"
                    aria-label={partyDot ? `${partyDot.party}, ${partyDot.seats} seats` : undefined}
                    onMouseEnter={() => partyDot && setPictoHover({ party: partyDot.party, seats: partyDot.seats })}
                    onClick={() => {
                      if (!partyDot) return;
                      setPictoParty((cur) => (cur === partyDot.party ? null : partyDot.party));
                    }}
                    className={`aspect-square w-full rounded-full transition-all duration-150 ${
                      partyDot ? 'cursor-pointer hover:scale-125' : 'cursor-default'
                    } ${isMajMark ? 'ring-2 ring-[#171916] ring-offset-1' : ''} ${
                      isDim ? 'opacity-20' : 'opacity-100'
                    }`}
                    style={{ backgroundColor: bg }}
                  />
                );
              })}
            </div>

            {pictoMode === 'coalition' && partyCounts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] tabular text-[#52504A]">
                {partyCounts.slice(0, 8).map((p) => {
                  const isActive = pictoParty === p.party;
                  return (
                    <button
                      key={p.party}
                      type="button"
                      onMouseEnter={() => setPictoHover({ party: p.party, seats: p.seats })}
                      onMouseLeave={() => setPictoHover(null)}
                      onClick={() => setPictoParty((cur) => (cur === p.party ? null : p.party))}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 transition-colors ${
                        isActive
                          ? 'border-[#171916] bg-[#171916] text-white'
                          : 'border-[#E5E5E3] bg-white hover:border-[#171916]'
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: partyColor(p.party, partyMap) }} />
                      <strong className={isActive ? 'text-white' : 'text-[#171916]'}>{p.party}</strong> {p.seats}
                    </button>
                  );
                })}
                <span className="ml-1 inline-flex items-center gap-1.5 text-[11px] text-[#68645C]">
                  <span className="inline-block h-2.5 w-2.5 rounded-full ring-2 ring-[#171916]" />
                  Seat #{Math.floor(electionMeta.house_size / 2) + 1} (majority)
                </span>
              </div>
            )}

            <p className="text-[11.5px] text-[#68645C]">
              {pictoMode === 'coalition'
                ? 'Tap or hover any seat dot or party pill to isolate its seats.'
                : picto.note}
            </p>
          </div>
        </section>

        {/* Plain-English Story & Interactive 2×2 Fact Ledger */}
        <section className="border-t border-[#E5E5E3] pt-10 space-y-6">
          <div className="space-y-3">
            <h2 className="text-[28px] font-bold tracking-[-0.03em] text-[#171916]">
              Six decades, made simple
            </h2>
            <p className="text-[15.5px] leading-[1.7] text-[#3F3D38]">
              Most election sites are built for one night of counting. <strong className="font-devanagari">लोकदर्पण</strong> is built to show the full story before and after — every Maharashtra Assembly election from <strong>1962 to 2024</strong>, <strong>87 by-elections</strong>, and every Chief Minister and cabinet through <strong>2026</strong>. When seat borders changed in{' '}
              <button
                type="button"
                onClick={() => setOpenGlossary((g) => (g === 'delim' ? null : 'delim'))}
                className="border-b border-dotted border-[#A94332] font-medium text-[#171916] hover:text-[#A94332]"
              >
                2008
              </button>
              , we keep old and new maps strictly separate so history is never mixed up.
            </p>
            {openGlossary === 'delim' && (
              <div className="rounded-md border border-[#E2E2E0] bg-[#FAF9F7] px-4 py-3 text-[12.5px] leading-relaxed text-[#3F3D38]">
                <strong>Why 2008 matters:</strong> India redrew constituency borders in 2008 to reflect growing cities and populations. Because Seat #201 before 2008 isn’t the same neighborhood after 2008, we never compare them as one continuous seat.
              </div>
            )}
          </div>

          {/* Interactive 2×2 Highlight Cards */}
          <div className="grid gap-3 sm:grid-cols-2">
            {ped2024 && (
              <button
                type="button"
                onClick={() => onNavigateTab('parties')}
                className="group rounded-md border border-[#E5E5E3] bg-[#FAF9F7] p-4 text-left transition-all hover:border-[#171916] hover:bg-white"
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[#77736A]">
                  <span>Party Splits · 2024</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#A8A49B] group-hover:text-[#A94332] group-hover:translate-x-0.5 transition-transform" />
                </div>
                <div className="mt-1.5 text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">
                  2 in 3 <span className="text-[13px] font-medium text-[#77736A]">shifts were splits</span>
                </div>
                <p className="mt-1 text-[12.5px] leading-snug text-[#52504A]">
                  2024 looked chaotic on paper ({ped2024.pedersen_raw_pct}% swing), but most of it came from Shiv Sena &amp; NCP splitting — real shift was <strong>{ped2024.pedersen_lineage_pct}%</strong>.
                </p>
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('trees')}
              className="group rounded-md border border-[#E5E5E3] bg-[#FAF9F7] p-4 text-left transition-all hover:border-[#171916] hover:bg-white"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[#77736A]">
                <span>Cabinets · 1960–2026</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#A8A49B] group-hover:text-[#A94332] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="mt-1.5 text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">
                33 <span className="text-[13px] font-medium text-[#77736A]">governments tracked</span>
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-[#52504A]">
                Browse every ministry from Yashwantrao Chavan (1960) to Devendra Fadnavis (2026), with key portfolios and reshuffles.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('parties')}
              className="group rounded-md border border-[#E5E5E3] bg-[#FAF9F7] p-4 text-left transition-all hover:border-[#171916] hover:bg-white"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[#77736A]">
                <span>Who Kept Their Seat · 2024</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#A8A49B] group-hover:text-[#A94332] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="mt-1.5 text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">
                1 in 2 <span className="text-[13px] font-medium text-[#77736A]">split MLAs won</span>
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-[#52504A]">
                MLAs who stayed with their original party won nearly <strong>4 in 5 times (78.9%)</strong>. Those from split factions won half (<strong>50.0%</strong>).
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('parties')}
              className="group rounded-md border border-[#E5E5E3] bg-[#FAF9F7] p-4 text-left transition-all hover:border-[#171916] hover:bg-white"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.12em] text-[#77736A]">
                <span>1972 Archive Catch</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#A8A49B] group-hover:text-[#A94332] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div className="mt-1.5 text-[28px] font-bold tabular tracking-[-0.03em] text-[#171916]">
                56 <span className="text-[13px] font-medium text-[#77736A]">women contested</span>
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-[#52504A]">
                Old digitized ECI records accidentally marked all 270 winners as male. We checked the PDF directly and restored 23 women MLAs.
              </p>
            </button>
          </div>

          {/* Interactive Plain-English Story Strip (replaces dry stats paragraph!) */}
          <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['turnout', 'Cities vs. villages'],
                  ['wealth', 'Rising MLA wealth'],
                  ['waves', 'Neighboring waves'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveNote(id)}
                  className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                    activeNote === id
                      ? 'bg-[#171916] text-white'
                      : 'border border-[#E2E2E0] bg-[#FAF9F7] text-[#52504A] hover:border-[#171916]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 text-[13.5px] leading-relaxed text-[#3F3D38]">
              {activeNote === 'turnout' && (
                <>
                  <p className="max-w-xl">
                    <strong>Cities voted far less than farming districts.</strong> In 2024, urban centers like Mumbai and Pune lagged well behind rural districts like Kolhapur (77%) and Gadchiroli (76%).
                  </p>
                  <button type="button" onClick={() => onNavigateTab('caste')} className="shrink-0 text-[12px] font-semibold text-[#A94332] hover:underline">
                    See district chart →
                  </button>
                </>
              )}
              {activeNote === 'wealth' && (
                <>
                  <p className="max-w-xl">
                    <strong>The typical winning MLA is much richer on paper than a decade ago.</strong> Median declared assets climbed from{' '}
                    <strong className="tabular">₹{med2014 ?? 4.3} Cr</strong> in 2014 to{' '}
                    <strong className="tabular">₹{med2024 ?? 12.8} Cr</strong> in 2024 (before inflation).
                  </p>
                  <button type="button" onClick={() => onNavigateTab('caste')} className="shrink-0 text-[12px] font-semibold text-[#A94332] hover:underline">
                    Inspect affidavits →
                  </button>
                </>
              )}
              {activeNote === 'waves' && (
                <>
                  <p className="max-w-xl">
                    <strong>Elections move in neighborhoods, not random dots.</strong> When a district swings strongly toward an alliance, the constituencies right next door usually move the same way.
                  </p>
                  <button type="button" onClick={onOpenCompare} className="shrink-0 text-[12px] font-semibold text-[#A94332] hover:underline">
                    Compare 2019 vs 2024 →
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Featured Story Dispatch */}
        <section className="rounded-md border border-[#E5E5E3] bg-[#F8EFEA] p-5 sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
                Featured Case Study · 10 min read
              </div>
              <h2 className="font-editorial text-[24px] font-semibold leading-snug text-[#171916]">
                Mapping Power: Six Decades of Maharashtra’s Political Evolution
              </h2>
              <p className="text-[12.5px] leading-relaxed text-[#463F38]">
                Why we built लोकदर्पण, what six decades of data actually show about party splits, sugar cooperatives, and legislator wealth — and why we avoid election prediction.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const p = new URLSearchParams(window.location.search);
                p.set('tab', 'research');
                p.set('view', 'case-study');
                window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
                onNavigateTab('research');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#171916] px-4 py-2 text-[12px] font-semibold text-white hover:opacity-90"
            >
              Read interactive essay <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* Explore the Data 2-Card Strip */}
        <section className="space-y-4">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#171916]">Explore the data</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onNavigateTab('browse')}
              className="group flex flex-col justify-between rounded-lg border border-[#E2E2E0] bg-[#FAF9F7] p-5 text-left transition-colors hover:border-[#171916]"
            >
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#77736A]">Directory</div>
                <div className="mt-1 text-[18px] font-bold text-[#171916] group-hover:underline underline-offset-2">
                  Find your district or constituency
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#52504A]">
                  Minimal index across 35 districts and 288 seats with peer benchmarks, equal-area tiles, and CSV export.
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-[#A94332]">
                Open Browse <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenCompare}
              className="group flex flex-col justify-between rounded-lg border border-[#E2E2E0] bg-[#FAF9F7] p-5 text-left transition-colors hover:border-[#171916]"
            >
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#77736A]">Comparison Studio</div>
                <div className="mt-1 text-[18px] font-bold text-[#171916] group-hover:underline underline-offset-2">
                  Compare elections side by side
                </div>
                <p className="mt-1.5 text-[12.5px] text-[#52504A]">
                  Synchronized pan/zoom maps with Flips mode, Turnout Δ, presets, and searchable flipped-seat lists.
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-[12px] font-semibold text-[#A94332]">
                Launch 2019 vs 2024 <ArrowRight className="h-3.5 w-3.5" />
              </div>
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-4 pt-1">
            {(
              [
                ['parties', 'Parties', '62-year arcs & splits'],
                ['caste', 'Cabinet', 'Portfolios, sugar & wealth'],
                ['trees', 'Networks', '48 leaders · 34 links'],
                ['research', 'Research', 'Briefs & data gaps'],
              ] as [TabId, string, string][]
            ).map(([tid, title, desc]) => (
              <button
                key={tid}
                type="button"
                onClick={() => onNavigateTab(tid)}
                className="group rounded-md border border-[#E5E5E3] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#171916]"
              >
                <div className="flex items-center justify-between text-[13px] font-bold text-[#171916]">
                  <span>{title}</span>
                  <ArrowRight className="h-3 w-3 text-[#A8A49B] group-hover:text-[#171916]" />
                </div>
                <div className="mt-0.5 text-[11px] text-[#77736A]">{desc}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Tabbed Cite and Reuse Box */}
        <section className="rounded-lg border border-[#E2E2E0] bg-[#FAF9F7] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-4 text-[12.5px] font-semibold">
              <button
                type="button"
                onClick={() => setCiteTab('citation')}
                className={citeTab === 'citation' ? 'text-[#171916] underline decoration-[#171916] underline-offset-4' : 'text-[#77736A]'}
              >
                Citation
              </button>
              <button
                type="button"
                onClick={() => setCiteTab('short')}
                className={citeTab === 'short' ? 'text-[#171916] underline decoration-[#171916] underline-offset-4' : 'text-[#77736A]'}
              >
                Short credit
              </button>
            </div>
            <button
              type="button"
              onClick={copyCitation}
              className="inline-flex items-center gap-1 rounded border border-[#D8D8D4] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171916] hover:border-[#171916]"
            >
              {copied ? <Check className="h-3 w-3 text-[#2F5D4B]" /> : <Copy className="h-3 w-3" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="font-mono text-[11.5px] leading-relaxed text-[#52504A] bg-white rounded border border-[#EAEAE7] p-3">
            {citationText}
          </p>
        </section>
      </div>

      {/* Single Unified Footer */}
      <footer className="border-t border-[#E5E5E3] bg-[#F6F6F4] px-5 py-8 text-[12px] text-[#68645C]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div>
              <span className="font-devanagari font-bold text-[#171916]">लोकदर्पण</span>
              <span className="mx-1.5 text-[#B8B1A4]">·</span>
              An independent civic-data initiative built with care by{' '}
              <a
                href="https://mivishvajeet.github.io/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#A94332] underline decoration-[#D8B4A8] underline-offset-2 hover:text-[#7D3025]"
              >
                mivishvajeet
              </a>{' '}
              — keeping six decades of Maharashtra’s democracy open, verifiable, and free.
            </div>
            <div className="text-[11px] text-[#77736A]">Not affiliated with any government body or political party.</div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
            <button type="button" onClick={() => onNavigateTab('map')} className="hover:text-[#171916]">Atlas</button>
            <button type="button" onClick={() => onNavigateTab('browse')} className="hover:text-[#171916]">Browse</button>
            <button type="button" onClick={() => onNavigateTab('parties')} className="hover:text-[#171916]">Parties</button>
            <button type="button" onClick={() => onNavigateTab('caste')} className="hover:text-[#171916]">Cabinet</button>
            <button type="button" onClick={() => onNavigateTab('trees')} className="hover:text-[#171916]">Networks</button>
            <button type="button" onClick={() => onNavigateTab('research')} className="hover:text-[#171916]">Research</button>
            <span className="tabular text-[#8E8B82]">{sugarBundle?.total_factories_parsed ?? 252} sugar mills · Updated 2026-12-27</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
