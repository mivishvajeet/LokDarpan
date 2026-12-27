import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchJson, parseInitialParams } from './lib/runtime-utils.mjs';
import {
  AffidavitsBundle,
  AnalyticsBundle,
  AssetDistributionBundle,
  AssetGrowthBundle,
  Bombay1957Bundle,
  ByElectionRow,
  CabinetsBundle,
  CabinetsTimelineBundle,
  CasteBundle,
  CensusPcaBundle,
  CoverageBundle,
  DataGapItem,
  DepositRow,
  DistrictCorrelationsBundle,
  DistrictDemoRow,
  DistrictMatrixBundle,
  Fadnavis3FullBundle,
  MapLayerId,
  MetaBundle,
  MlaCareersBundle,
  PartiesBundle,
  PartyInfo,
  ReservedSeatsBundle,
  SearchItem,
  SeatResult,
  StrongholdsBundle,
  SugarEconomyBundle,
  SwingExtremesBundle,
  TabId,
  TcpdWinnerProfile,
  TreesBundle,
  YearBundle,
} from './types';
import { Header } from './components/Header';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MapExplorer } from './components/MapExplorer';
import { SeatDrawer } from './components/SeatDrawer';
import { ELECTION_YEARS } from './lib/constants';

const HomeOverview = lazy(() => import('./components/HomeOverview').then((m) => ({ default: m.HomeOverview })));
const CommandPalette = lazy(() => import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const BrowseDirectory = lazy(() => import('./components/BrowseDirectory').then((m) => ({ default: m.BrowseDirectory })));
const PartyRiseFall = lazy(() => import('./components/PartyRiseFall').then((m) => ({ default: m.PartyRiseFall })));
const CasteCabinetPower = lazy(() => import('./components/CasteCabinetPower').then((m) => ({ default: m.CasteCabinetPower })));
const PoliticalTrees = lazy(() => import('./components/PoliticalTrees').then((m) => ({ default: m.PoliticalTrees })));
const ResearchDesk = lazy(() => import('./components/ResearchDesk').then((m) => ({ default: m.ResearchDesk })));
const SourcesModal = lazy(() => import('./components/SourcesModal').then((m) => ({ default: m.SourcesModal })));

const TabFallback: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex min-h-[45vh] items-center justify-center p-8 text-[13px] text-[#52504A]">
    <span className="mr-2.5 h-4 w-4 animate-spin rounded-full border-2 border-[#D6D3CB] border-t-[#171916]" />
    Loading {label}…
  </div>
);

const VALID_TABS: readonly TabId[] = ['home', 'map', 'browse', 'parties', 'caste', 'trees', 'research'];
const VALID_LAYERS: readonly MapLayerId[] = ['party', 'swing', 'cabinet', 'kingmakers', 'strongholds', 'context'];

export const App: React.FC = () => {
  const init = useMemo(() => {
    const parsed = parseInitialParams(window.location.search, VALID_TABS, ELECTION_YEARS, VALID_LAYERS);
    const sp = new URLSearchParams(window.location.search);
    const hasExplicitTab = sp.has('tab');
    const isMapDeepLink = sp.has('compare') || sp.has('seat') || sp.has('view') || sp.has('district');
    return {
      ...parsed,
      tab: hasExplicitTab || isMapDeepLink ? parsed.tab : ('home' as TabId),
    };
  }, []);
  const [activeTab, setActiveTab] = useState<TabId>(init.tab);
  const [selectedYear, setSelectedYear] = useState<number | 'current'>(init.year);
  const [layer, setLayer] = useState<MapLayerId>(init.layer);
  const [selectedSeatKey, setSelectedSeatKey] = useState<string | null>(init.seat);
  const [filterParty, setFilterParty] = useState<string | null>(null);
  const [focusPersonId, setFocusPersonId] = useState<string | null>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Core bundles
  const [meta, setMeta] = useState<MetaBundle | null>(null);
  const [parties, setParties] = useState<PartiesBundle | null>(null);
  const [cabinets, setCabinets] = useState<CabinetsBundle | null>(null);
  const [caste, setCaste] = useState<CasteBundle | null>(null);
  const [trees, setTrees] = useState<TreesBundle | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsBundle | null>(null);
  const [coverage, setCoverage] = useState<CoverageBundle | null>(null);
  const [searchIndex, setSearchIndex] = useState<SearchItem[]>([]);
  const [seatHistories, setSeatHistories] = useState<Record<string, SeatResult[]>>({});
  const [tcpdProfiles, setTcpdProfiles] = useState<Record<string, TcpdWinnerProfile[]>>({});
  const [acGeoJson, setAcGeoJson] = useState<any>(null);
  const [pre2008GeoJson, setPre2008GeoJson] = useState<any>(null);
  const [distGeoJson, setDistGeoJson] = useState<any>(null);
  const [regionGeoJson, setRegionGeoJson] = useState<any>(null);
  const [sugarBundle, setSugarBundle] = useState<SugarEconomyBundle | null>(null);
  const [affidavitsBundle, setAffidavitsBundle] = useState<AffidavitsBundle | null>(null);
  const [districtDemos, setDistrictDemos] = useState<DistrictDemoRow[]>([]);
  const [fadnavis3Full, setFadnavis3Full] = useState<Fadnavis3FullBundle | null>(null);
  const [cabinetsTimeline, setCabinetsTimeline] = useState<CabinetsTimelineBundle | null>(null);
  const [assetGrowthBundle, setAssetGrowthBundle] = useState<AssetGrowthBundle | null>(null);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [gallagher, setGallagher] = useState<{ year: number; gallagher: number; house_size: number }[]>([]);
  const [swingExtremes, setSwingExtremes] = useState<SwingExtremesBundle | null>(null);
  const [districtCorrelations, setDistrictCorrelations] = useState<DistrictCorrelationsBundle | null>(null);
  const [censusPca, setCensusPca] = useState<CensusPcaBundle | null>(null);
  const [reservedSeats, setReservedSeats] = useState<ReservedSeatsBundle | null>(null);
  const [mlaCareers, setMlaCareers] = useState<MlaCareersBundle | null>(null);
  const [strongholds, setStrongholds] = useState<StrongholdsBundle | null>(null);
  const [districtMatrix, setDistrictMatrix] = useState<DistrictMatrixBundle | null>(null);
  const [assetDist, setAssetDist] = useState<AssetDistributionBundle | null>(null);
  const [byelections, setByelections] = useState<ByElectionRow[]>([]);
  const [bombay1957, setBombay1957] = useState<Bombay1957Bundle | null>(null);
  const [dataGaps, setDataGaps] = useState<DataGapItem[]>([]);

  const [bootError, setBootError] = useState<string | null>(null);
  const [yearLoading, setYearLoading] = useState(false);
  const [yearError, setYearError] = useState<string | null>(null);
  const yearCacheRef = useRef<Map<number, YearBundle>>(new Map());
  const loadedYearRef = useRef<number | null>(null);
  const seatDetailsLoadedRef = useRef(false);
  const pre2008LoadedRef = useRef(false);
  const [yearData, setYearData] = useState<YearBundle | null>(null);

  // Keep one canonical shareable URL for app navigation state.
  const lastUrlStateRef = useRef<{ tab: TabId; year: number | 'current'; layer: MapLayerId; seat: string | null } | null>(null);
  const replaceNextHistoryRef = useRef(false);

  useEffect(() => {
    const cur = new URLSearchParams(window.location.search);
    const p = new URLSearchParams();
    p.set('tab', activeTab);
    p.set('year', String(selectedYear));
    p.set('layer', layer);
    if (selectedSeatKey) p.set('seat', selectedSeatKey);
    if (cur.get('theme')) p.set('theme', cur.get('theme')!);
    if (cur.get('compare')) p.set('compare', cur.get('compare')!);
    if (cur.get('view')) p.set('view', cur.get('view')!);
    if (cur.get('district')) p.set('district', cur.get('district')!);
    if (activeTab === 'caste') {
      for (const k of ['gview', 'gdistrict', 'minister', 'dept', 'govt']) {
        const val = cur.get(k);
        if (val) p.set(k, val);
      }
    }
    const nextUrl = `${window.location.pathname}?${p.toString()}`;

    const previous = lastUrlStateRef.current;
    const shouldPush =
      previous !== null &&
      !replaceNextHistoryRef.current &&
      (previous.tab !== activeTab || previous.seat !== selectedSeatKey);
    if (shouldPush) window.history.pushState({ sattagraph: true }, '', nextUrl);
    else window.history.replaceState({ sattagraph: true }, '', nextUrl);

    lastUrlStateRef.current = { tab: activeTab, year: selectedYear, layer, seat: selectedSeatKey };
    replaceNextHistoryRef.current = false;
  }, [activeTab, selectedYear, layer, selectedSeatKey]);

  // Restore app state when a shared URL is revisited with browser Back/Forward.
  useEffect(() => {
    const onPopState = () => {
      const restored = parseInitialParams(window.location.search, VALID_TABS, ELECTION_YEARS, VALID_LAYERS);
      lastUrlStateRef.current = {
        tab: restored.tab,
        year: restored.year,
        layer: restored.layer,
        seat: restored.seat,
      };
      setActiveTab(restored.tab);
      setSelectedYear(restored.year);
      setLayer(restored.layer);
      setSelectedSeatKey(restored.seat);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Keyboard navigation: 1-7 switch tabs, Cmd/Ctrl+K or / opens global palette, Left/Right steps year on Atlas
  useEffect(() => {
    const steps: (number | 'current')[] = [1962, 1967, 1972, 1978, 1980, 1985, 1990, 1995, 1999, 2004, 2009, 2014, 2019, 2024, 'current'];
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') setActiveTab('home');
      else if (e.key === '2') setActiveTab('map');
      else if (e.key === '3') setActiveTab('browse');
      else if (e.key === '4') setActiveTab('parties');
      else if (e.key === '5') setActiveTab('caste');
      else if (e.key === '6') setActiveTab('trees');
      else if (e.key === '7') setActiveTab('research');
      else if (e.key === '/') {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (activeTab === 'map' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const idx = steps.indexOf(selectedYear);
        const nextIdx = e.key === 'ArrowRight' ? Math.min(steps.length - 1, idx + 1) : Math.max(0, idx - 1);
        const nextYr = steps[nextIdx];
        setSelectedYear(nextYr);
        if (nextYr === 'current') setLayer('cabinet');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, selectedYear]);

  // Initial bundle fetch: fail with the exact asset path instead of parsing an HTTP error page as JSON.
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    Promise.all([
      fetchJson('/data/meta.json', signal),
      fetchJson('/data/parties.json', signal),
      fetchJson('/data/cabinets.json', signal),
      fetchJson('/data/caste.json', signal),
      fetchJson('/data/trees.json', signal),
      fetchJson('/data/analytics.json', signal),
      fetchJson('/data/coverage.json', signal),
      fetchJson('/data/search_index.json', signal),
      fetchJson('/data/governance_search.json', signal).catch(() => []),
      fetchJson('/data/geo_ac_2009.geojson', signal),
      fetchJson('/data/geo_districts.geojson', signal),
      fetchJson('/data/geo_regions.geojson', signal),
      fetchJson('/data/sugar_economy.json', signal),
      fetchJson('/data/affidavits.json', signal),
      fetchJson('/data/district_demographics.json', signal),
      fetchJson('/data/fadnavis3_full.json', signal),
      fetchJson('/data/cabinets_timeline_2014_2026.json', signal),
      fetchJson('/data/asset_growth.json', signal),
      fetchJson('/data/deposits_forfeited.json', signal),
      fetchJson('/data/gallagher.json', signal),
      fetchJson('/data/swing_extremes.json', signal),
      fetchJson('/data/district_correlations.json', signal),
      fetchJson('/data/census_2011_pca.json', signal),
      fetchJson('/data/reserved_seats.json', signal),
      fetchJson('/data/mla_careers.json', signal),
      fetchJson('/data/strongholds.json', signal),
      fetchJson('/data/district_matrix.json', signal),
      fetchJson('/data/asset_distribution.json', signal),
      fetchJson('/data/byelections.json', signal),
      fetchJson('/data/bombay_1957.json', signal),
      fetchJson('/data/data_gaps.json', signal),
    ])
      .then(
        ([m, p, cab, ca, tr, an, cov, si, gsi, acg, dg, rg, sg, aff, ddm, f3, ct, ag, dep, gal, swx, dcorr, pca, resv, mc, sth, dmtx, adist, byel, bm57, gaps]) => {
          setMeta(m);
          setParties(p);
          setCabinets(cab);
          setCaste(ca);
          setTrees(tr);
          setAnalytics(an);
          setCoverage(cov);
          setSearchIndex([...(Array.isArray(si) ? si : []), ...(Array.isArray(gsi) ? gsi : [])]);
          setAcGeoJson(acg);
          setDistGeoJson(dg);
          setRegionGeoJson(rg);
          setSugarBundle(sg);
          setAffidavitsBundle(aff);
          setDistrictDemos(ddm);
          setFadnavis3Full(f3);
          setCabinetsTimeline(ct);
          setAssetGrowthBundle(ag);
          setDeposits(dep);
          setGallagher(gal);
          setSwingExtremes(swx);
          setDistrictCorrelations(dcorr);
          setCensusPca(pca);
          setReservedSeats(resv);
          setMlaCareers(mc);
          setStrongholds(sth);
          setDistrictMatrix(dmtx);
          setAssetDist(adist);
          setByelections(byel);
          setBombay1957(bm57);
          setDataGaps(gaps);
        }
      )
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('लोकदर्पण data bootstrap failed:', err);
        const detail = err instanceof Error ? err.message : 'Unknown network or parsing error';
        setBootError(`Data loading failed: ${detail}. Check the deployment data files and refresh.`);
      });

    return () => controller.abort();
  }, []);

  // Lazy-load heavy drawer-only bundles (~2.75 MB raw) only when entering the Atlas or opening a seat.
  useEffect(() => {
    if (seatDetailsLoadedRef.current) return;
    if (activeTab !== 'map' && !selectedSeatKey) return;
    const controller = new AbortController();
    Promise.all([
      fetchJson('/data/seat_histories_2009.json', controller.signal),
      fetchJson('/data/winner_profiles_tcpd.json', controller.signal),
    ])
      .then(([sh, tp]) => {
        if (controller.signal.aborted) return;
        seatDetailsLoadedRef.current = true;
        setSeatHistories(sh);
        setTcpdProfiles(tp);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Seat detail bundles failed to load:', err);
      });
    return () => controller.abort();
  }, [activeTab, selectedSeatKey]);

  // Lazy-load pre-2008 AC boundaries (~2.18 MB raw) only when entering the Atlas map/compare view.
  useEffect(() => {
    if (pre2008LoadedRef.current || activeTab !== 'map') return;
    const controller = new AbortController();
    fetchJson('/data/geo_ac_pre2008.geojson', controller.signal)
      .then((preg) => {
        if (controller.signal.aborted) return;
        pre2008LoadedRef.current = true;
        setPre2008GeoJson(preg);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Pre-2008 GeoJSON failed to load:', err);
      });
    return () => controller.abort();
  }, [activeTab]);

  // Lazy-load per-year election JSON. Cancel obsolete requests so a slow
  // response from a previously selected year cannot overwrite the current one.
  const effectiveYear = selectedYear === 'current' ? 2024 : selectedYear;
  useEffect(() => {
    const cached = yearCacheRef.current.get(effectiveYear);
    if (cached) {
      loadedYearRef.current = effectiveYear;
      setYearData(cached);
      setYearError(null);
      setYearLoading(false);
      return;
    }

    const controller = new AbortController();
    loadedYearRef.current = null;
    setYearLoading(true);
    setYearError(null);
    setYearData(null);

    fetch(`/data/years/${effectiveYear}.json`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: YearBundle) => {
        if (controller.signal.aborted) return;
        yearCacheRef.current.set(effectiveYear, data);
        loadedYearRef.current = effectiveYear;
        setYearData(data);
        setYearLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setYearError(`Could not load election data for ${effectiveYear}.`);
        setYearLoading(false);
      });

    return () => controller.abort();
  }, [effectiveYear]);

  const partyMap = useMemo(() => {
    const m = new Map<string, PartyInfo>();
    parties?.parties.forEach((p) => m.set(p.party_code, p));
    return m;
  }, [parties]);

  const selectedSeat = useMemo(() => {
    if (!selectedSeatKey || !yearData) return null;
    return yearData.seats.find((s) => s.ac_key === selectedSeatKey) || null;
  }, [selectedSeatKey, yearData]);

  // A constituency key is only valid within its own delimitation/election data.
  // Clear it after the newly selected year's bundle has loaded if it is absent.
  useEffect(() => {
    if (!selectedSeatKey || !yearData || loadedYearRef.current !== effectiveYear || yearLoading) return;
    const existsInSelectedYear = yearData.seats.some((seat) => seat.ac_key === selectedSeatKey);
    if (!existsInSelectedYear) {
      // This is reconciliation, not a new navigation step: replace the stale
      // deep link rather than adding an invalid seat back into browser history.
      replaceNextHistoryRef.current = true;
      setSelectedSeatKey(null);
    }
  }, [selectedSeatKey, yearData, yearLoading, effectiveYear]);

  const handleSelectSearch = useCallback(
    (item: SearchItem) => {
      if (item.type === 'constituency') {
        setActiveTab('map');
        if (effectiveYear < 2009) setSelectedYear(2024);
        setSelectedSeatKey(item.id);
      } else if (item.type === 'politician') {
        setFocusPersonId(item.id);
        setActiveTab('trees');
      } else if (item.type === 'party') {
        setFilterParty(item.id);
        setActiveTab('map');
        if (layer === 'cabinet') setLayer('party');
      } else if (item.type === 'minister') {
        const p = new URLSearchParams(window.location.search);
        p.set('tab', 'caste');
        p.set('gview', 'ministers');
        p.set('minister', item.id);
        p.delete('dept');
        window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
        setActiveTab('caste');
        window.dispatchEvent(new CustomEvent('lokdarpan:gov-jump', { detail: { gview: 'ministers', minister: item.id } }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (item.type === 'department') {
        const p = new URLSearchParams(window.location.search);
        p.set('tab', 'caste');
        p.set('gview', 'ministries');
        p.set('dept', item.id);
        p.delete('minister');
        window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
        setActiveTab('caste');
        window.dispatchEvent(new CustomEvent('lokdarpan:gov-jump', { detail: { gview: 'ministries', dept: item.id } }));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [effectiveYear, layer]
  );

  const handleFilterPartyOnMap = useCallback((partyCode: string) => {
    setFilterParty(partyCode);
    setLayer('party');
    setActiveTab('map');
  }, []);

  if (bootError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-6">
        <div className="max-w-md rounded-md border border-rose-200 bg-white p-6 text-center ">
          <h1 className="text-[16px] font-bold text-rose-800">Data Load Error</h1>
          <p className="mt-2 text-[13px] text-[#52504A]">{bootError}</p>
        </div>
      </div>
    );
  }

  if (!meta || !parties || !cabinets || !caste || !trees || !acGeoJson) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#D6D3CB] border-t-[#171916]" />
          <div className="text-[13px] font-medium text-[#52504A]">Loading लोकदर्पण — Maharashtra Atlas (1960–2026)…</div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen w-full overflow-x-hidden text-[#171916] ${activeTab === 'map' ? 'bg-[#F4F1E9]' : 'bg-white'}`}>
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchIndex={searchIndex}
        onSelectSearch={handleSelectSearch}
        onOpenSources={() => setSourcesOpen(true)}
        asOfDate={meta.as_of_date}
      />

      {activeTab === 'home' && (
        <Suspense fallback={<TabFallback label="Overview" />}>
          <HomeOverview
            meta={meta}
            parties={parties}
            partyMap={partyMap}
            acGeoJson={acGeoJson}
            distGeoJson={distGeoJson}
            yearData={yearData}
            analytics={analytics}
            affidavitsBundle={affidavitsBundle}
            strongholds={strongholds}
            districtMatrix={districtMatrix}
            sugarBundle={sugarBundle}
            onNavigateTab={setActiveTab}
            onOpenDistrict={(district) => {
              const p = new URLSearchParams(window.location.search);
              p.set('tab', 'browse');
              p.set('district', district);
              window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
              setActiveTab('browse');
            }}
            onOpenCompare={() => {
              const p = new URLSearchParams(window.location.search);
              p.set('tab', 'map');
              p.set('year', '2024');
              p.set('layer', 'party');
              p.set('compare', '2019,2024');
              window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
              setSelectedYear(2024);
              setLayer('party');
              setActiveTab('map');
            }}
            onSelectSeat={(yr, s) => {
              setSelectedYear(yr);
              setLayer('party');
              setFilterParty(null);
              setSelectedSeatKey(s.ac_key);
              setActiveTab('map');
            }}
            onOpenSources={() => setSourcesOpen(true)}
            onOpenSearchPalette={() => setPaletteOpen(true)}
          />
        </Suspense>
      )}

      {activeTab === 'map' && (
        <ErrorBoundary
          fallbackTitle="Interactive map unavailable"
          onReset={() => setActiveTab('browse')}
          resetLabel="Open Browse directory (no WebGL needed)"
        >
        <MapExplorer
          selectedYear={selectedYear}
          onYearChange={(y) => {
            setSelectedYear(y);
            if (y === 'current') setLayer('cabinet');
          }}
          layer={layer}
          onLayerChange={setLayer}
          selectedSeatKey={selectedSeatKey}
          onSelectSeat={(s) => setSelectedSeatKey(s ? s.ac_key : null)}
          filterParty={filterParty}
          onFilterParty={(p) => setFilterParty((cur) => (cur === p ? null : p))}
          onClearFilterParty={() => setFilterParty(null)}
          onOpenDistrictPage={(district) => {
            const p = new URLSearchParams(window.location.search);
            p.set('tab', 'browse');
            p.set('district', district);
            window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
            setActiveTab('browse');
          }}
          meta={meta}
          cabinets={cabinets}
          partyMap={partyMap}
          acGeoJson={acGeoJson}
          pre2008GeoJson={pre2008GeoJson}
          distGeoJson={distGeoJson}
          regionGeoJson={regionGeoJson}
          districtDemos={districtDemos}
          censusPca={censusPca}
          sugarBundle={sugarBundle}
          fadnavis3Full={fadnavis3Full}
          cabinetsTimeline={cabinetsTimeline}
          strongholds={strongholds}
          byelections={byelections}
          onByElectionSelect={(row, contextYear) => {
            setSelectedYear(contextYear);
            setLayer('party');
            setFilterParty(null);
            setSelectedSeatKey(row.ac_key);
          }}
          yearData={yearData}
          loading={yearLoading}
          error={yearError}
        />
        </ErrorBoundary>
      )}

      {activeTab === 'browse' && (
        <Suspense fallback={<TabFallback label="Browse Directory" />}>
          <BrowseDirectory
            meta={meta}
            partyMap={partyMap}
            acGeoJson={acGeoJson}
            distGeoJson={distGeoJson}
            yearData={yearData}
            selectedYear={selectedYear}
            censusPca={censusPca}
            districtMatrix={districtMatrix}
            sugarBundle={sugarBundle}
            strongholds={strongholds}
            initialDistrict={new URLSearchParams(window.location.search).get('district')}
            onDistrictUrlChange={(d) => {
              const p = new URLSearchParams(window.location.search);
              if (d) p.set('district', d);
              else p.delete('district');
              window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
            }}
            onSelectSeat={(yr, s) => {
              setSelectedYear(yr);
              setLayer('party');
              setFilterParty(null);
              setSelectedSeatKey(s.ac_key);
              setActiveTab('map');
            }}
            onOpenDistrictInAtlas={(district, yr) => {
              setSelectedYear(yr);
              setLayer('party');
              setFilterParty(null);
              const p = new URLSearchParams(window.location.search);
              p.set('tab', 'map');
              p.set('year', String(yr));
              p.set('district', district);
              p.delete('view');
              window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
              setActiveTab('map');
            }}
          />
        </Suspense>
      )}

      {activeTab === 'parties' && (
        <Suspense fallback={<TabFallback label="Party Rise and Fall" />}>
          <PartyRiseFall
            bundle={parties}
            partyMap={partyMap}
            deposits={deposits}
            gallagher={gallagher}
            swingExtremes={swingExtremes}
            analytics={analytics}
            byelections={byelections}
            bombay1957={bombay1957}
            strongholds={strongholds}
            distGeoJson={distGeoJson}
            onFilterPartyOnMap={handleFilterPartyOnMap}
            onJumpToSeat={(yr, acKey) => {
              setSelectedYear(yr);
              setLayer('party');
              setFilterParty(null);
              setSelectedSeatKey(acKey);
              setActiveTab('map');
            }}
          />
        </Suspense>
      )}

      {activeTab === 'caste' && (
        <Suspense fallback={<TabFallback label="Caste and Cabinet Power" />}>
          <CasteCabinetPower
            bundle={caste}
            sugarBundle={sugarBundle}
            affidavitsBundle={affidavitsBundle}
            assetGrowthBundle={assetGrowthBundle}
            districtCorrelations={districtCorrelations}
            censusPca={censusPca}
            reservedSeats={reservedSeats}
            districtMatrix={districtMatrix}
            assetDist={assetDist}
            distGeoJson={distGeoJson}
            partyMap={partyMap}
          />
        </Suspense>
      )}

      {activeTab === 'trees' && (
        <Suspense fallback={<TabFallback label="Ministers and Political Trees" />}>
          <PoliticalTrees
            bundle={trees}
            cabinets={cabinets}
            fadnavis3Full={fadnavis3Full}
            mlaCareers={mlaCareers}
            partyMap={partyMap}
            initialPersonId={focusPersonId}
          />
        </Suspense>
      )}

      {activeTab === 'research' && (
        <Suspense fallback={<TabFallback label="Research Desk" />}>
          <ResearchDesk
            coverage={coverage}
            districtMatrix={districtMatrix}
            strongholds={strongholds}
            parties={parties}
            analytics={analytics}
            assetDist={assetDist}
            cabinets={cabinets}
            asOfDate={meta.as_of_date}
            onOpenSources={() => setSourcesOpen(true)}
            onJump={(target) => {
              if (target.year !== undefined) setSelectedYear(target.year);
              if (target.layer) setLayer(target.layer);
              setActiveTab(target.tab);
            }}
          />
        </Suspense>
      )}

      {activeTab === 'map' && (
        <SeatDrawer
          seat={selectedSeat}
          history={selectedSeatKey ? seatHistories[selectedSeatKey] || [] : []}
          tcpdProfiles={selectedSeatKey ? tcpdProfiles[selectedSeatKey] || [] : []}
          cabinetRows={cabinets.cabinet_2024_2026}
          casteBundle={caste}
          treesBundle={trees}
          sugarBundle={sugarBundle}
          districtDemos={districtDemos}
          censusPca={censusPca}
          fadnavis3Full={fadnavis3Full}
          strongholds={strongholds}
          partyMap={partyMap}
          availableSeatKeys={yearData?.seats.map((s) => s.ac_key) || []}
          onSelectSeatKey={(k) => setSelectedSeatKey(k)}
          onSelectYear={(yr) => setSelectedYear(yr)}
          onClose={() => setSelectedSeatKey(null)}
          onJumpToTree={(pid) => {
            setFocusPersonId(pid);
            setSelectedSeatKey(null);
            setActiveTab('trees');
          }}
        />
      )}

      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            searchIndex={searchIndex}
            districts={(distGeoJson?.features || [])
              .map((f: any) => String(f.properties?.district || ''))
              .filter(Boolean)
              .sort((a: string, b: string) => a.localeCompare(b))}
            onSelectSearch={handleSelectSearch}
            onSelectDistrict={(district) => {
              const p = new URLSearchParams(window.location.search);
              p.set('tab', 'browse');
              p.set('district', district);
              window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
              setActiveTab('browse');
            }}
          />
        </Suspense>
      )}

      {sourcesOpen && (
        <Suspense fallback={null}>
          <SourcesModal
            open={sourcesOpen}
            onClose={() => setSourcesOpen(false)}
            meta={meta}
            coverage={coverage}
            analytics={analytics}
            dataGaps={dataGaps}
          />
        </Suspense>
      )}

      {activeTab !== 'home' && (
        <footer className="border-t border-[#D6D3CB] bg-[#FAF9F6] px-4 py-5">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-2 text-[11px] text-[#68645C] sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-devanagari font-bold text-[#171916]">लोकदर्पण</span>
              <span className="mx-1.5 text-[#B8B1A4]">·</span>
              An independent civic-data initiative built with care by{' '}
              <a href="https://mivishvajeet.github.io/" target="_blank" rel="noreferrer" className="font-semibold text-[#A94332] underline decoration-[#D8B4A8] underline-offset-2 hover:text-[#7D3025]">
                mivishvajeet
              </a>{' '}
              — keeping six decades of Maharashtra’s democracy open, verifiable, and free.
            </p>
            <p>Not affiliated with any government institution or political party.</p>
          </div>
        </footer>
      )}
    </div>
  );
};

export default App;
