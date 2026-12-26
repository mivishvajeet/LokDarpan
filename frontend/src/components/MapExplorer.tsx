import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Layers,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Star,
  Sun,
  X,
} from 'lucide-react';
import { ElectionCompare } from './ElectionCompare';
import { ElectionChronicle } from './ElectionChronicle';
import {
  ByElectionRow,
  CabinetsBundle,
  CabinetsTimelineBundle,
  CensusPcaBundle,
  CensusPcaDistrict,
  DistrictDemoRow,
  Fadnavis3FullBundle,
  MapLayerId,
  MetaBundle,
  PartyInfo,
  SeatResult,
  StrongholdSeatRow,
  StrongholdsBundle,
  SugarEconomyBundle,
  YearBundle,
} from '../types';
import {
  ELECTION_YEARS,
  REGIONS,
  fmtPct,
  partyColor,
  partyGlyph,
} from '../lib/constants';
import {
  CONTEXT_RAMPS,
  ContextMetricId,
  MAP_THEMES,
  MapThemeId,
  MH_CITY_LABELS_GEOJSON,
  STRONGHOLD_PALETTE,
  buildStyledAcGeoJson,
  buildStyledDistrictGeoJson,
  createBaseStyle,
  ensureMapLibreWorker,
} from '../lib/maplibreLayers';
import { SourceTag } from './SourceTag';

interface MapExplorerProps {
  selectedYear: number | 'current';
  onYearChange: (yr: number | 'current') => void;
  layer: MapLayerId;
  onLayerChange: (l: MapLayerId) => void;
  selectedSeatKey: string | null;
  onSelectSeat: (seat: SeatResult | null) => void;
  filterParty: string | null;
  onClearFilterParty: () => void;
  meta: MetaBundle;
  cabinets: CabinetsBundle;
  partyMap: Map<string, PartyInfo>;
  acGeoJson: any;
  pre2008GeoJson: any;
  distGeoJson: any;
  regionGeoJson: any;
  districtDemos?: DistrictDemoRow[];
  censusPca?: CensusPcaBundle | null;
  sugarBundle?: SugarEconomyBundle | null;
  fadnavis3Full?: Fadnavis3FullBundle | null;
  cabinetsTimeline?: CabinetsTimelineBundle | null;
  strongholds?: StrongholdsBundle | null;
  byelections: ByElectionRow[];
  onByElectionSelect: (row: ByElectionRow, contextYear: number) => void;
  yearData: YearBundle | null;
  loading: boolean;
  error: string | null;
}

const SLIDER_STEPS: (number | 'current')[] = [...ELECTION_YEARS, 'current'];
const MH_BOUNDS: [[number, number], [number, number]] = [
  [72.4, 15.4],
  [81.1, 22.2],
];

function getMapPadding(width: number, hasDrawer: boolean) {
  if (width < 768) {
    return { top: 96, bottom: 78, left: 16, right: 16 };
  }
  if (width < 1180) {
    return { top: 82, bottom: 86, left: 262, right: hasDrawer ? 476 : 44 };
  }
  return { top: 72, bottom: 86, left: 264, right: hasDrawer ? 488 : 112 };
}

export const MapExplorer: React.FC<MapExplorerProps> = ({
  selectedYear,
  onYearChange,
  layer,
  onLayerChange,
  selectedSeatKey,
  onSelectSeat,
  filterParty,
  onClearFilterParty,
  meta,
  cabinets,
  partyMap,
  acGeoJson,
  pre2008GeoJson,
  distGeoJson,
  regionGeoJson,
  districtDemos = [],
  censusPca = null,
  sugarBundle = null,
  fadnavis3Full = null,
  cabinetsTimeline = null,
  strongholds = null,
  byelections,
  onByElectionSelect,
  yearData,
  loading,
  error,
}) => {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const prevSelectedIdRef = useRef<string | null>(null);
  const onSelectSeatRef = useRef(onSelectSeat);
  const seatsByKeyRef = useRef<Map<string, SeatResult>>(new Map());
  const layerRef = useRef(layer);

  const [mapReady, setMapReady] = useState(false);
  const [mapTheme, setMapTheme] = useState<MapThemeId>(() => {
    if (typeof window === 'undefined') return 'light';
    return new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light';
  });
  const [compareMode, setCompareMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(new URLSearchParams(window.location.search).get('compare'));
  });
  const [playSpeed, setPlaySpeed] = useState<0.5 | 1 | 2>(1);
  const [playing, setPlaying] = useState(false);
  const [layersOpen, setLayersOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [contextMetric, setContextMetric] = useState<ContextMetricId>('literacy');
  const [closeThresh, setCloseThresh] = useState<3 | 5>(5);
  const [selectedMinistryId, setSelectedMinistryId] = useState<string>('2024');
  const [tooltip, setTooltip] = useState<{ x: number; y: number; html: string } | null>(null);

  const effectiveYear = selectedYear === 'current' ? 2024 : selectedYear;
  const isCurrent = selectedYear === 'current';
  const hasPolygons = effectiveYear >= 1978;
  const activeGeoJson = effectiveYear >= 2009 ? acGeoJson : pre2008GeoJson;
  const theme = MAP_THEMES[mapTheme];

  const electionMeta = useMemo(
    () => meta.elections.find((e) => e.year === effectiveYear) || meta.elections[meta.elections.length - 1],
    [meta, effectiveYear]
  );

  const hemicycleCounts = useMemo(() => {
    if (!yearData) return [];
    const c = new Map<string, number>();
    yearData.seats.forEach((s) => c.set(s.winner_party, (c.get(s.winner_party) || 0) + 1));
    return Array.from(c.entries()).map(([party, seats]) => ({ party, seats }));
  }, [yearData]);

  const [compareYears, setCompareYears] = useState<[number, number] | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('compare');
    if (!raw) return null;
    const parts = raw.split(',').map((x) => Number(x.trim()));
    if (parts.length === 2 && parts.every((value) => Number.isInteger(value))) {
      return [parts[0], parts[1]];
    }
    return null;
  });

  // Restore map-only URL state alongside the app-level navigation state.
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setMapTheme(params.get('theme') === 'dark' ? 'dark' : 'light');
      const rawCompare = params.get('compare');
      if (!rawCompare) {
        setCompareMode(false);
        setCompareYears(null);
        return;
      }
      const parts = rawCompare.split(',').map((value) => Number(value.trim()));
      if (parts.length === 2 && parts.every((value) => Number.isInteger(value))) {
        setCompareYears([parts[0], parts[1]]);
        setCompareMode(true);
      } else {
        setCompareMode(false);
        setCompareYears(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Sync theme/compare back into URL for shareable links.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (mapTheme === 'dark') p.set('theme', 'dark');
    else p.delete('theme');
    if (compareMode) p.set('compare', compareYears ? `${compareYears[0]},${compareYears[1]}` : `${effectiveYear === 2024 ? 2019 : 2009},${effectiveYear}`);
    else p.delete('compare');
    window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
  }, [mapTheme, compareMode, compareYears, effectiveYear]);

  // Auto-play slider (respects prefers-reduced-motion + configurable speed)
  useEffect(() => {
    if (!playing || compareMode) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const baseMs = reduced ? 2400 : 1600;
    const intervalMs = Math.round(baseMs / playSpeed);
    const t = window.setInterval(() => {
      const idx = SLIDER_STEPS.indexOf(selectedYear);
      if (idx >= SLIDER_STEPS.length - 1) {
        setPlaying(false);
        return;
      }
      onYearChange(SLIDER_STEPS[idx + 1]);
    }, intervalMs);
    return () => window.clearInterval(t);
  }, [playing, compareMode, playSpeed, selectedYear, onYearChange]);

  const seatsByKey = useMemo(() => {
    const m = new Map<string, SeatResult>();
    yearData?.seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [yearData]);

  useEffect(() => {
    onSelectSeatRef.current = onSelectSeat;
    seatsByKeyRef.current = seatsByKey;
    layerRef.current = layer;
  }, [onSelectSeat, seatsByKey, layer]);

  const activeMinisters = useMemo(
    () => cabinets.cabinet_2024_2026.filter((c) => !c.term_end),
    [cabinets]
  );

  const distDemoMap = useMemo(() => {
    const m = new Map<string, DistrictDemoRow>();
    districtDemos.forEach((d) => m.set(d.district, d));
    return m;
  }, [districtDemos]);

  const pcaMap = useMemo(() => {
    const m = new Map<string, CensusPcaDistrict>();
    censusPca?.districts.forEach((d) => m.set(d.district, d));
    return m;
  }, [censusPca]);

  const sugarMap = useMemo(() => {
    const m = new Map<string, { factories: number; total_tcd: number }>();
    sugarBundle?.by_district.forEach((d) => m.set(d.district, d));
    return m;
  }, [sugarBundle]);

  const strongholdMap = useMemo(() => {
    const m = new Map<string, StrongholdSeatRow>();
    strongholds?.seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [strongholds]);

  const activeMinistry = useMemo(() => {
    const list = cabinetsTimeline?.ministries || [];
    return list.find((m) => m.id === selectedMinistryId) || list[list.length - 1] || null;
  }, [cabinetsTimeline, selectedMinistryId]);

  const hubMap = useMemo(() => {
    const m = new Map<string, { count: number; ministers: string[] }>();
    if (activeMinistry) activeMinistry.by_district.forEach((d) => m.set(d.district, d));
    else fadnavis3Full?.ministers_by_district.forEach((d) => m.set(d.district, d));
    return m;
  }, [activeMinistry, fadnavis3Full]);

  const guardianMap = useMemo(() => {
    const m = new Map<string, { minister: string; party: string | null }>();
    fadnavis3Full?.guardian_ministers.forEach((g) => m.set(g.district, g));
    return m;
  }, [fadnavis3Full]);

  const regionalStats = useMemo(() => {
    const stats = new Map<string, { total: number; ruling: number }>();
    REGIONS.forEach((r) => stats.set(r, { total: 0, ruling: 0 }));
    if (!yearData?.has_polygons) return stats;
    for (const s of yearData.seats) {
      if (!s.region) continue;
      const cur = stats.get(s.region) || { total: 0, ruling: 0 };
      cur.total += 1;
      const isRuling =
        effectiveYear === 2024
          ? ['BJP', 'SHS', 'NCP'].includes(s.winner_party)
          : effectiveYear === 2019
          ? ['SHS', 'NCP', 'INC'].includes(s.winner_party)
          : effectiveYear === 2014
          ? ['BJP', 'SHS'].includes(s.winner_party)
          : ['INC', 'NCP'].includes(s.winner_party);
      if (isRuling) cur.ruling += 1;
      stats.set(s.region, cur);
    }
    return stats;
  }, [yearData, effectiveYear]);

  // Helper refs for tooltip closures
  const ctxMapsRef = useRef({ distDemoMap, pcaMap, sugarMap, guardianMap, partyMap, strongholdMap, effectiveYear });
  useEffect(() => {
    ctxMapsRef.current = { distDemoMap, pcaMap, sugarMap, guardianMap, partyMap, strongholdMap, effectiveYear };
  }, [distDemoMap, pcaMap, sugarMap, guardianMap, partyMap, strongholdMap, effectiveYear]);

  // 1. Initialize MapLibre GL JS once with reusable sources & GPU feature-state layers
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    ensureMapLibreWorker();
    const map = new maplibregl.Map({
      container: mapElRef.current,
      style: createBaseStyle('light'),
      bounds: MH_BOUNDS,
      fitBoundsOptions: {
        padding: getMapPadding(window.innerWidth, Boolean(selectedSeatKey)),
      },
      maxBounds: [
        [69.5, 13.0],
        [84.0, 24.8],
      ],
      minZoom: 4.0,
      maxZoom: 12,
      attributionControl: false,
      pitchWithRotate: false,
      dragRotate: false,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('load', () => {
      const emptyFc = { type: 'FeatureCollection' as const, features: [] };

      // Sources with promoteId for zero-cost GPU feature-state hover & selection
      map.addSource('ac-src', { type: 'geojson', data: emptyFc, promoteId: 'ac_key' });
      map.addSource('dist-src', { type: 'geojson', data: emptyFc, promoteId: 'district' });
      map.addSource('reg-src', { type: 'geojson', data: emptyFc });

      // District context choropleth (Layer: context or pre-1978 backdrop)
      map.addLayer({
        id: 'dist-fill',
        type: 'fill',
        source: 'dist-src',
        paint: {
          'fill-color': ['get', '_fill'],
          'fill-opacity': ['get', '_opacity'],
        },
      });
      map.addLayer({
        id: 'dist-line',
        type: 'line',
        source: 'dist-src',
        paint: {
          'line-color': '#FFFFFF',
          'line-width': ['case', ['boolean', ['feature-state', 'hover'], false], 2.2, 1.0],
        },
      });

      // Constituency choropleth (1978–2024)
      map.addLayer({
        id: 'ac-fill',
        type: 'fill',
        source: 'ac-src',
        paint: {
          'fill-color': ['get', '_fill'],
          'fill-opacity': ['get', '_opacity'],
        },
      });
      map.addLayer({
        id: 'ac-line',
        type: 'line',
        source: 'ac-src',
        paint: {
          'line-color': '#FFFFFF',
          'line-width': 0.55,
          'line-opacity': 0.85,
        },
      });
      map.addLayer({
        id: 'ac-close-line',
        type: 'line',
        source: 'ac-src',
        filter: ['==', ['get', '_close'], 1],
        paint: {
          'line-color': '#171916',
          'line-width': 1.5,
          'line-dasharray': [2.5, 2],
        },
      });
      // GPU Feature-State Hover & Selection Outline (no GeoJSON reload!)
      map.addLayer({
        id: 'ac-state-line',
        type: 'line',
        source: 'ac-src',
        paint: {
          'line-color': '#171916',
          'line-width': [
            'case',
            ['boolean', ['feature-state', 'selected'], false],
            2.6,
            ['boolean', ['feature-state', 'hover'], false],
            2.0,
            0,
          ],
        },
      });

      // Macro-region boundaries
      map.addLayer({
        id: 'reg-line',
        type: 'line',
        source: 'reg-src',
        paint: {
          'line-color': '#171916',
          'line-width': 1.0,
          'line-opacity': 0.4,
        },
      });

      // AC hover & click interactions
      map.on('mousemove', 'ac-fill', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const acKey = String(feat.properties?.ac_key || '');
        if (hoveredIdRef.current && hoveredIdRef.current !== acKey) {
          map.setFeatureState({ source: 'ac-src', id: hoveredIdRef.current }, { hover: false });
        }
        hoveredIdRef.current = acKey;
        map.setFeatureState({ source: 'ac-src', id: acKey }, { hover: true });
        map.getCanvas().style.cursor = 'pointer';

        const seat = seatsByKeyRef.current.get(acKey);
        const { partyMap: pm, strongholdMap: shm, effectiveYear: ey } = ctxMapsRef.current;
        const lyr = layerRef.current;
        const sh = ey >= 2009 ? shm.get(acKey) : undefined;
        const name = seat?.ac_name || feat.properties?.ac_name;
        const dist = seat?.district || feat.properties?.district;
        const html = seat
          ? `<div style="min-width:175px">
              <div style="font-weight:700;font-size:12px">${name} <span style="color:#64748B;font-weight:500">#${seat.ac_no}</span></div>
              <div style="font-size:11px;color:#52504A;margin-bottom:4px">${dist} · ${seat.region}</div>
              <div style="display:flex;align-items:center;gap:5px;font-size:11px">
                <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${partyColor(seat.winner_party, pm)}"></span>
                <strong>${seat.winner_party}</strong> · ${seat.winner_name}
              </div>
              <div style="font-size:10.5px;font-family:'JetBrains Mono',monospace;margin-top:3px">
                Share ${fmtPct(seat.winner_vote_pct)} · Margin ${fmtPct(seat.margin_pct)}
                ${lyr === 'swing' && seat.nda_vote_pct_change_pp != null ? `<br/>NDA swing: ${seat.nda_vote_pct_change_pp > 0 ? '+' : ''}${seat.nda_vote_pct_change_pp.toFixed(1)} pp` : ''}
                ${seat.close_margin_under_3pct === 1 && lyr === 'swing' ? ' · <strong>&lt;3%</strong>' : ''}
                ${lyr === 'strongholds' && sh ? `<br/><strong>${sh.flips === 0 ? 'Fortress (0 flips)' : `${sh.flips} flip${sh.flips > 1 ? 's' : ''}`}</strong> · ${sh.p2009}→${sh.p2014}→${sh.p2019}→${sh.p2024}` : ''}
              </div>
            </div>`
          : `<strong>${name}</strong><br/>No result loaded`;
        setTooltip({ x: e.point.x, y: e.point.y, html });
      });

      map.on('mouseleave', 'ac-fill', () => {
        if (hoveredIdRef.current) {
          map.setFeatureState({ source: 'ac-src', id: hoveredIdRef.current }, { hover: false });
          hoveredIdRef.current = null;
        }
        map.getCanvas().style.cursor = '';
        setTooltip(null);
      });

      map.on('click', 'ac-fill', (e: maplibregl.MapLayerMouseEvent) => {
        const acKey = String(e.features?.[0]?.properties?.ac_key || '');
        const seat = seatsByKeyRef.current.get(acKey);
        if (seat) onSelectSeatRef.current(seat);
      });

      // District hover tooltip (context layer or pre-1978 fallback)
      map.on('mousemove', 'dist-fill', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const dname = String(feat.properties?.district || '');
        const { distDemoMap: ddm, pcaMap: pcm, sugarMap: sgm, guardianMap: grm } = ctxMapsRef.current;
        const dm = ddm.get(dname);
        const pc = pcm.get(dname);
        const sg = sgm.get(dname);
        const gm = grm.get(dname);
        const html = `<div style="min-width:190px">
          <div style="font-weight:700">${dname}</div>
          <div style="font-size:11px;color:#52504A">${feat.properties?.region || ''}</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:10.5px;margin-top:4px;line-height:1.45">
            Pop 2011: ${dm?.population_2011?.toLocaleString('en-IN') ?? 'N/A'}<br/>
            Literacy: ${dm?.literacy_pct ?? 'N/A'}% · Urban: ${dm?.urban_pct ?? 'N/A'}%<br/>
            SC: ${pc?.sc_pct ?? '—'}% · ST: ${pc?.st_pct ?? '—'}% · Bud: ${pc?.buddhist_pct ?? '—'}%<br/>
            Muslim: ${pc?.muslim_pct ?? '—'}% · Farm: ${pc?.farm_worker_pct_workers ?? '—'}%<br/>
            LPG/PNG: ${pc?.lpg_png_hh_pct ?? '—'}% · Sex ratio: ${dm?.sex_ratio ?? 'N/A'}<br/>
            Sugar mills: <strong>${sg?.factories ?? 0}</strong> (${sg?.total_tcd?.toLocaleString('en-IN') ?? 0} TCD)
            ${gm ? `<br/>Guardian Min: ${gm.minister}` : ''}
          </div>
        </div>`;
        setTooltip({ x: e.point.x, y: e.point.y, html });
      });
      map.on('mouseleave', 'dist-fill', () => setTooltip(null));

      setMapReady(true);
    });

    mapRef.current = map;

    // Only call resize when the container's pixel dimensions actually change,
    // so spurious observer callbacks never blank the WebGL framebuffer.
    const mapContainer = mapElRef.current;
    let lastW = mapContainer?.clientWidth ?? 0;
    let lastH = mapContainer?.clientHeight ?? 0;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && mapContainer
        ? new ResizeObserver(() => {
            const w = mapContainer.clientWidth;
            const h = mapContainer.clientHeight;
            if (w > 0 && h > 0 && (w !== lastW || h !== lastH)) {
              lastW = w;
              lastH = h;
              map.resize();
              map.triggerRepaint();
            }
          })
        : null;
    if (mapContainer) resizeObserver?.observe(mapContainer);

    return () => {
      resizeObserver?.disconnect();
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // 2. Sync theme tokens cleanly without reloading GeoJSON data
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    map.setPaintProperty('background', 'background-color', theme.bg);
    map.setPaintProperty('ac-line', 'line-color', theme.border);
    map.setPaintProperty('ac-state-line', 'line-color', theme.ink);
    map.setPaintProperty('dist-line', 'line-color', theme.border);
    map.setPaintProperty('reg-line', 'line-color', theme.regionStroke);
    map.setPaintProperty('reg-line', 'line-width', layer === 'kingmakers' ? 1.8 : 1.0);
    map.setPaintProperty('reg-line', 'line-opacity', layer === 'kingmakers' ? 0.72 : 0.38);
  }, [mapReady, theme, layer]);

  // 3. Sync data & layer visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeGeoJson || !distGeoJson) return;

    const showDist = layer === 'context' || !hasPolygons;
    const showAc = hasPolygons && layer !== 'context';

    map.setLayoutProperty('dist-fill', 'visibility', showDist ? 'visible' : 'none');
    map.setLayoutProperty('dist-line', 'visibility', showDist ? 'visible' : 'none');
    map.setLayoutProperty('ac-fill', 'visibility', showAc ? 'visible' : 'none');
    map.setLayoutProperty('ac-line', 'visibility', showAc ? 'visible' : 'none');
    map.setLayoutProperty(
      'ac-close-line',
      'visibility',
      showAc && ((layer === 'swing' && yearData?.has_swing) || (layer === 'strongholds' && effectiveYear >= 2009))
        ? 'visible'
        : 'none'
    );
    map.setLayoutProperty('ac-state-line', 'visibility', showAc ? 'visible' : 'none');
    map.setLayoutProperty('reg-line', 'visibility', regionGeoJson ? 'visible' : 'none');

    if (showDist) {
      const styledDist = buildStyledDistrictGeoJson(
        distGeoJson,
        contextMetric,
        distDemoMap,
        pcaMap,
        sugarMap,
        theme,
        hasPolygons
      );
      (map.getSource('dist-src') as maplibregl.GeoJSONSource | undefined)?.setData(styledDist);
    }

    if (showAc) {
      const styledAc = buildStyledAcGeoJson(activeGeoJson, {
        layer,
        seatsByKey,
        filterParty,
        hasSwing: Boolean(yearData?.has_swing),
        closeThresh,
        hubMap,
        cmHomeRegion: electionMeta.cm_home_region,
        strongholdMap,
        isPost2008: effectiveYear >= 2009,
        partyMap,
        theme,
      });
      (map.getSource('ac-src') as maplibregl.GeoJSONSource | undefined)?.setData(styledAc);
    }

    if (regionGeoJson) {
      (map.getSource('reg-src') as maplibregl.GeoJSONSource | undefined)?.setData(regionGeoJson);
    }
    map.triggerRepaint();
  }, [
    mapReady,
    activeGeoJson,
    distGeoJson,
    regionGeoJson,
    hasPolygons,
    layer,
    contextMetric,
    closeThresh,
    distDemoMap,
    pcaMap,
    sugarMap,
    hubMap,
    strongholdMap,
    effectiveYear,
    seatsByKey,
    filterParty,
    yearData,
    electionMeta,
    partyMap,
    theme,
  ]);

  // 4. GPU feature-state for selected constituency. Re-apply after GeoJSON
  // source updates so selection survives year changes and asynchronous tile work.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const activeSelectedKey = selectedSeatKey && seatsByKey.has(selectedSeatKey) ? selectedSeatKey : null;
    const previousSelectedKey = prevSelectedIdRef.current;
    const applySelection = () => {
      if (!map.isSourceLoaded('ac-src')) return;
      if (previousSelectedKey) {
        try {
          map.setFeatureState({ source: 'ac-src', id: previousSelectedKey }, { selected: false });
        } catch {
          // The previous feature may not exist in the newly loaded historical geometry.
        }
      }
      if (activeSelectedKey) {
        try {
          map.setFeatureState({ source: 'ac-src', id: activeSelectedKey }, { selected: true });
        } catch {
          // Ignore features absent from the active geometry.
        }
      }
      prevSelectedIdRef.current = activeSelectedKey;
    };

    if (map.isSourceLoaded('ac-src')) applySelection();
    else map.once('idle', applySelection);
    return () => {
      map.off('idle', applySelection);
    };
  }, [mapReady, selectedSeatKey, effectiveYear, seatsByKey]);

  // 5. Crisp HTML overlay markers (city labels, CM ★ / minister pins, region callouts)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // City labels (hidden on cabinet & kingmakers layers to prevent collisions with pins/badges)
    if (layer !== 'cabinet' && layer !== 'kingmakers') {
      MH_CITY_LABELS_GEOJSON.features.forEach((f) => {
        const el = document.createElement('div');
        el.style.cssText = `display:flex;align-items:center;gap:3px;pointer-events:none;white-space:nowrap;`;
        el.innerHTML = `<span style="width:4px;height:4px;border-radius:999px;background:${theme.ink};border:1px solid ${theme.halo}"></span>
          <span style="font-size:9px;font-weight:700;color:${theme.ink};text-shadow:0 0 3px ${theme.halo},0 0 3px ${theme.halo};letter-spacing:0.02em">${f.properties.name}</span>`;
        const m = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(f.geometry.coordinates as [number, number])
          .addTo(map);
        markersRef.current.push(m);
      });
    }

    // Cabinet pins
    if (hasPolygons && layer === 'cabinet') {
      activeMinisters.forEach((min) => {
        if (min.is_mlc === 1 || !min.home_ac_key) return;
        const seat = seatsByKey.get(min.home_ac_key);
        if (!seat || seat.centroid_lat == null || seat.centroid_lon == null) return;
        const el = document.createElement('button');
        el.type = 'button';
        el.title = `${min.minister_name} (${min.minister_rank} · ${min.party}) — ${min.portfolios_held}`;
        if (min.minister_rank === 'CM') {
          el.style.cssText = `width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:999px;background:#171916;color:#FBBF24;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);font-size:14px;cursor:pointer;`;
          el.textContent = '★';
        } else {
          const sz = min.portfolio_weight === 3 ? 20 : min.portfolio_weight === 2 ? 15 : 11;
          el.style.cssText = `width:${sz}px;height:${sz}px;border-radius:999px;background:${partyColor(min.party, partyMap)};border:1.8px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.28);cursor:pointer;`;
        }
        el.onclick = () => onSelectSeatRef.current(seat);
        markersRef.current.push(
          new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([seat.centroid_lon, seat.centroid_lat])
            .addTo(map)
        );
      });
    }

    // Regional Kingmakers callouts
    if (hasPolygons && layer === 'kingmakers' && regionGeoJson) {
      regionGeoJson.features.forEach((f: any) => {
        const rName = f.properties.region as string;
        const st = regionalStats.get(rName) || { total: 0, ruling: 0 };
        const isCmReg = rName === electionMeta.cm_home_region;
        const el = document.createElement('div');
        el.style.cssText = `pointer-events:none;background:${isCmReg ? '#171916' : 'rgba(255,255,255,0.95)'};color:${isCmReg ? '#F4F1E9' : '#171916'};border:1.5px solid ${isCmReg ? '#171916' : '#D6D3CB'};border-radius:6px;padding:4px 8px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.14);font-size:11px;line-height:1.25;text-align:center;`;
        el.innerHTML = `<div style="font-weight:700">${rName.replace(' and Mumbai MMR', ' & MMR')}${isCmReg ? ' ★' : ''}</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:10.5px;opacity:${isCmReg ? 0.92 : 0.78}">${st.ruling} / ${st.total} coalition</div>`;
        markersRef.current.push(
          new maplibregl.Marker({ element: el, anchor: 'center' })
            .setLngLat([f.properties.lon, f.properties.lat])
            .addTo(map)
        );
      });
    }
  }, [mapReady, theme, hasPolygons, layer, activeMinisters, seatsByKey, partyMap, regionGeoJson, regionalStats, electionMeta]);

  // Ensure WebGL canvas resizes cleanly after returning from Compare overlay
  useEffect(() => {
    if (!compareMode && mapRef.current) {
      mapRef.current.resize();
    }
  }, [compareMode]);

  const sliderIndex = SLIDER_STEPS.indexOf(selectedYear);

  return (
    <>
      {compareMode && (
        <div className="relative z-[900]">
          <ElectionCompare
            initialYearA={compareYears ? compareYears[0] : effectiveYear === 2024 ? 2019 : effectiveYear === 2019 ? 2014 : 2009}
            initialYearB={compareYears ? compareYears[1] : effectiveYear}
            meta={meta}
            partyMap={partyMap}
            acGeoJson={acGeoJson}
            pre2008GeoJson={pre2008GeoJson}
            regionGeoJson={regionGeoJson}
            onExit={() => setCompareMode(false)}
            onInspectSeat={(yr, seat) => {
              onYearChange(yr);
              onSelectSeat(seat);
            }}
          />
        </div>
      )}
      <div
        className={
          compareMode
            ? 'hidden'
            : `relative h-[calc(100dvh-56px)] min-h-[480px] w-full max-w-full overflow-hidden transition-colors md:h-[calc(100vh-56px)] md:min-h-[560px] ${
                selectedSeatKey ? 'sg-drawer-open' : ''
              }`
        }
        style={{ backgroundColor: theme.bg }}
      >
      {/* MapLibre WebGL Canvas */}
      <div ref={mapElRef} className="h-full w-full" aria-label="Maharashtra constituency map (MapLibre GL)" />

      {/* Dynamic Hover Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-[850] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/97 px-2.5 py-2 text-[11px] text-[#171916] shadow-lg"
          style={{
            left: Math.min(tooltip.x + 14, window.innerWidth - 230),
            top: Math.max(12, tooltip.y - 14),
          }}
          dangerouslySetInnerHTML={{ __html: tooltip.html }}
        />
      )}

      {/* Pre-1978 Historical Seat Tile Grid Overlay */}
      {!hasPolygons && yearData && (
        <div className="pointer-events-auto fixed md:absolute inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 top-[156px] md:top-[76px] bottom-[96px] z-[600] flex w-auto md:w-[min(860px,calc(100%-360px))] flex-col overflow-hidden rounded-lg border border-[#D6D3CB] bg-[#FAF9F6]/95 shadow-xl backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D3CB] bg-amber-50/90 px-4 py-2.5">
            <div>
              <div className="text-[12px] font-semibold text-amber-950">
                Historical Seat Grid — {effectiveYear} Assembly ({electionMeta.house_size} seats · {electionMeta.era} boundaries)
              </div>
              <div className="text-[11px] text-amber-900">
                No open pre-1978 constituency polygon shapefile exists for Maharashtra. Showing all {yearData.seats.length} verified seats in exact AC order.
              </div>
            </div>
            <SourceTag label="TCPD Lok Dhaba" url="https://lokdhaba.ashoka.edu.in/" kind="official" />
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))' }}>
              {yearData.seats.map((s) => {
                const dim = filterParty && s.winner_party !== filterParty;
                return (
                  <button
                    key={s.ac_key}
                    onClick={() => onSelectSeat(s)}
                    title={`AC ${s.ac_no}: ${s.ac_name} — ${s.winner_party} (${s.winner_name}), ${fmtPct(s.winner_vote_pct)}`}
                    className={`flex h-9 flex-col items-center justify-center rounded text-[9px] font-semibold leading-none transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                      selectedSeatKey === s.ac_key ? 'ring-2 ring-[#171916]' : ''
                    }`}
                    style={{
                      backgroundColor: dim ? '#D6D3CB' : partyColor(s.winner_party, partyMap),
                      color: dim ? '#64748B' : '#FFFFFF',
                    }}
                  >
                    <span className="tabular opacity-85">{s.ac_no}</span>
                    <span className="truncate max-w-[32px]">{partyMap.get(s.winner_party)?.short_label || s.winner_party.slice(0, 3)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Top-Left: Compact Layers, Story Views, Tools & Legend (collapsible on mobile!) */}
      <div className="absolute left-3 top-[68px] md:top-3 z-[700] flex max-h-[calc(100vh-146px)] w-[212px] lg:w-[234px] flex-col gap-1.5 overflow-y-auto pr-0.5">
        {!layersOpen ? (
          <button
            onClick={() => setLayersOpen(true)}
            className="inline-flex w-fit items-center gap-1.5 rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#171916] backdrop-blur-sm"
          >
            <Layers className="h-3.5 w-3.5" /> Layers &amp; Compare
          </button>
        ) : (
        <>
        <div className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6]/96 p-1.5 shadow-sm backdrop-blur-md">
          <div className="mb-1.5 border-b border-[#D6D3CB] px-1 pb-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8B3A2B] whitespace-nowrap">
                <Layers className="h-3 w-3 shrink-0" /> Map controls
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  onClick={() => setCompareMode(true)}
                  title="Open synchronized split-screen election comparison"
                  aria-label="Compare two elections side by side"
                  className="inline-flex items-center gap-1 rounded border border-[#171916] bg-[#171916] px-1.5 py-0.5 text-[8.5px] font-semibold text-[#F4F1E9] hover:opacity-90"
                >
                  <Columns2 className="h-2.5 w-2.5" /> Compare
                </button>
                <button
                  onClick={() => setMapTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                  title="Toggle light / dark cartographic theme"
                  aria-label="Toggle map theme"
                  className="rounded border border-[#D6D3CB] bg-white p-0.5 text-[#171916] hover:bg-[#EFECE4]"
                >
                  {mapTheme === 'light' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
                </button>
                <button
                  onClick={() =>
                    mapRef.current?.fitBounds(MH_BOUNDS, {
                      padding: getMapPadding(window.innerWidth, Boolean(selectedSeatKey)),
                      duration: 450,
                    })
                  }
                  title="Reset map extent"
                  aria-label="Reset map extent"
                  className="rounded border border-[#D6D3CB] bg-white p-0.5 text-[#171916] hover:bg-[#EFECE4]"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>
            </div>
            <div className="mt-0.5 flex items-center justify-between">
              <span className="text-[9.5px] text-[#52504A]">Choose a research lens</span>
              <button
                onClick={() => setLayersOpen(false)}
                className="rounded px-1.5 py-0.5 text-[9.5px] font-medium text-[#52504A] hover:bg-[#EFECE4] md:hidden"
                title="Collapse layers panel"
                aria-label="Collapse map controls"
              >
                Hide
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-0.5">
            {(
              [
                ['party', 'Party & Vote Share', 'Winner & vote-share strength'],
                ['swing', 'Swing & Close Seats', 'Shifts, margins & close seats'],
                ['strongholds', 'Strongholds (2009–24)', 'Fortresses & flips (2009–2024)'],
                ['cabinet', 'CM, Ministers & Hubs', 'Ministerial home-seat hubs'],
                ['kingmakers', 'Regional Kingmakers', 'Coalition seats by region'],
                ['context', 'Census & Sugar Belt', 'District social & sugar data'],
              ] as [MapLayerId, string, string][]
            ).map(([id, label, description]) => (
              <button
                key={id}
                onClick={() => onLayerChange(id)}
                aria-pressed={layer === id}
                title={description}
                className={`rounded-md border-l-[3px] px-2 py-1 text-left transition-colors ${
                  layer === id
                    ? 'border-[#A84632] bg-[#EAE5DA] text-[#171916]'
                    : 'border-transparent text-[#171916] hover:bg-[#EFECE4]'
                }`}
              >
                <span className="block text-[11px] font-semibold leading-tight">{label}</span>
                <span className={`mt-0.5 block text-[9px] leading-tight truncate ${
                  layer === id ? 'text-[#52504A]' : 'text-[#77736B]'
                }`}>{description}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6]/96 p-2 shadow-sm backdrop-blur-md">
          <div className="mb-1 px-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#52504A]">
            Quick Story Views
          </div>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['2024', 2024, 'party'],
                ['2019', 2019, 'party'],
                ['1995 Yuti', 1995, 'party'],
                ['1980', 1980, 'party'],
                ['1962', 1962, 'party'],
                ['Cabinet', 'current', 'cabinet'],
              ] as [string, number | 'current', MapLayerId][]
            ).map(([lbl, yr, lyr]) => (
              <button
                key={lbl}
                onClick={() => {
                  onYearChange(yr);
                  onLayerChange(lyr);
                }}
                className={`rounded border px-1.5 py-0.5 text-[9.5px] font-medium transition-colors ${
                  selectedYear === yr && layer === lyr
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : 'border-[#D6D3CB] bg-white text-[#171916] hover:border-[#171916]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {filterParty && (
          <div className="flex items-center justify-between gap-2 rounded-md border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[11px] ">
            <span className="flex items-center gap-1.5 font-medium text-[#171916]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: partyColor(filterParty, partyMap) }} />
              Filtered: {filterParty}
            </span>
            <button onClick={onClearFilterParty} className="text-slate-400 hover:text-slate-800" aria-label="Clear party filter">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Contextual Legend */}
        <div className="hidden sm:block rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 px-2.5 py-2 text-[11px]  backdrop-blur-sm">
          {layer === 'party' && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52504A]">Parties (opacity = vote %)</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                {['BJP', 'INC', 'SHS', 'SS-UBT', 'NCP', 'NCP-SP', 'PWPI', 'IND'].map((p) => (
                  <span key={p} className="flex items-center gap-1 text-[11px] text-[#171916]">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: partyColor(p, partyMap) }} />
                    <span>{partyGlyph(p, partyMap)} {p}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {layer === 'swing' && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52504A]">
                {effectiveYear === 2009
                  ? '2009 boundary break'
                  : hasPolygons
                  ? `NDA/Mahayuti swing vs ${yearData?.seats[0]?.from_year ?? 'prev'}`
                  : 'Comparable swing: 2014–2024'}
              </div>
              {effectiveYear === 2009 ? (
                <div className="text-[11px] text-amber-800">No seat-level swing vs 2004 (Delimitation 2008).</div>
              ) : (
                <>
                  <div className="flex h-2.5 w-full overflow-hidden rounded">
                    {['#C2410C', '#FB923C', '#FED7AA', '#EFECE4', '#99F6E4', '#2DD4BF', '#0F766E'].map((c) => (
                      <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <div className="flex justify-between text-[10px] tabular text-[#52504A]">
                    <span>−15pp</span>
                    <span>0</span>
                    <span>+15pp</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-[#52504A]">Dashed = margin &lt;{closeThresh}%</span>
                    <button
                      onClick={() => setCloseThresh((t) => (t === 5 ? 3 : 5))}
                      className="rounded border border-[#D6D3CB] bg-white px-1.5 py-0.5 text-[9px] font-semibold"
                    >
                      Toggle {closeThresh === 5 ? '<3%' : '<5%'}
                    </button>
                  </div>
                  <div className="border-t border-[#D6D3CB] pt-1 text-[9.5px] leading-snug text-[#52504A]">
                    {(() => {
                      const nLisa = (yearData?.seats || []).filter(
                        (s) => s.lisa_cluster && s.lisa_cluster !== 'Not significant'
                      ).length;
                      return `LISA (BH-FDR α=0.05): ${nLisa} significant cluster seat${nLisa === 1 ? '' : 's'} in ${effectiveYear}.`;
                    })()}
                  </div>
                </>
              )}
            </div>
          )}
          {layer === 'strongholds' && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52504A]">
                Seat Stability (2009–2024)
              </div>
              {effectiveYear < 2009 ? (
                <div className="space-y-1.5 text-[10.5px] text-amber-800">
                  <div>Tracked strictly on post-2008 boundaries (2009–2024).</div>
                  <button
                    onClick={() => onYearChange(2024)}
                    className="rounded border border-[#171916] bg-[#171916] px-2 py-0.5 text-[10px] font-semibold text-[#F4F1E9]"
                  >
                    Jump to 2024
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    {[0, 1, 2, 3].map((f) => {
                      const cnt = strongholds?.flip_distribution?.find((d) => d.flips === f)?.seats ?? null;
                      return (
                        <div key={f} className="flex items-center justify-between text-[10.5px] text-[#171916]">
                          <span className="flex items-center gap-1.5">
                            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: STRONGHOLD_PALETTE[f].color }} />
                            {STRONGHOLD_PALETTE[f].label}
                          </span>
                          {cnt != null && <span className="tabular font-semibold text-[#52504A]">{cnt}</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="border-t border-[#D6D3CB] pt-1 text-[9.5px] text-[#52504A]">
                    Dashed = 3 flips (max volatility). Hover any AC for 09→14→19→24 sequence.
                  </div>
                </>
              )}
            </div>
          )}
          {layer === 'context' && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52504A]">District Overlay (35 Census Dists)</div>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['literacy', 'Literacy'],
                    ['urban', 'Urban %'],
                    ['sc', 'SC %'],
                    ['st', 'ST %'],
                    ['muslim', 'Muslim %'],
                    ['buddhist', 'Buddhist %'],
                    ['farm', 'Farm %'],
                    ['lpg', 'LPG %'],
                    ['sex_ratio', 'Sex Ratio'],
                    ['sugar', 'Sugar Mills'],
                  ] as [ContextMetricId, string][]
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => setContextMetric(k)}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                      contextMetric === k ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-[#D6D3CB] bg-white text-[#171916]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 pt-0.5">
                {CONTEXT_RAMPS[contextMetric].map((col, idx) => (
                  <span key={idx} className="h-2 flex-1 rounded-sm" style={{ backgroundColor: col }} />
                ))}
              </div>
              <div className="text-[10px] text-[#52504A]">
                {contextMetric === 'sugar' ? 'Low → High · 252 mills · mahasugar.in' : 'Low → High · Census 2011 PCA'}
              </div>
            </div>
          )}
          {layer === 'cabinet' && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52504A]">
                Cabinet Hubs ({activeMinistry?.total_ministers ?? fadnavis3Full?.total_ministers_tracked ?? 42} ministers)
              </div>
              {cabinetsTimeline && cabinetsTimeline.ministries.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {cabinetsTimeline.ministries.map((min) => (
                    <button
                      key={min.id}
                      onClick={() => setSelectedMinistryId(min.id)}
                      className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
                        selectedMinistryId === min.id
                          ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                          : 'border-[#D6D3CB] bg-white text-[#171916]'
                      }`}
                    >
                      {min.id === '2014' ? '14 Fad-1' : min.id === '2019' ? '19 MVA' : min.id === '2022' ? '22 Shinde' : '24 Fad-3'}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5 text-[#171916]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-[#171916]" /> CM home seat
              </div>
              <div className="text-[10px] text-[#52504A]">Vermilion = 3+ minister hubs · Paper = 0 ministers.</div>
              {activeMinistry && activeMinistry.zero_districts.length > 0 && (
                <div className="border-t border-[#D6D3CB] pt-1 text-[10px] text-[#52504A]">
                  <strong>{activeMinistry.zero_districts.length} Zero-Minister districts:</strong>{' '}
                  {activeMinistry.zero_districts.slice(0, 7).join(', ')}…
                </div>
              )}
            </div>
          )}
          {layer === 'kingmakers' && (
            <div className="space-y-1 text-[11px] text-[#52504A]">
              <div className="text-[10px] font-semibold uppercase tracking-wide">CM home region highlighted ★</div>
              <div>Labels show ruling-coalition seats / total region seats (1978+).</div>
            </div>
          )}
        </div>
        </>
        )}
      </div>

      {/* Subtle bottom-left status caption on desktop only when drawer closed? No, keep clean! */}
      {/* Ensure right padding of map keeps Sindhudurg clear on 1024-1280px */}
      <div
        className={`absolute left-3 right-3 md:left-auto top-2.5 md:top-3 z-[700] flex flex-col md:items-end gap-1.5 ${
          selectedSeatKey ? 'md:right-[472px] max-w-[calc(100vw-24px)] md:max-w-[calc(100vw-720px)]' : 'md:right-3 max-w-[calc(100vw-24px)]'
        }`}
      >
        <div className="grid grid-cols-3 divide-x divide-[#D6D3CB] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 backdrop-blur-sm w-full md:w-auto md:max-w-[500px] overflow-hidden">
          <div className="px-1.5 md:px-3 py-1.5 md:py-2 min-w-0">
            <div className="text-[8px] md:text-[9px] font-semibold uppercase tracking-wider text-[#52504A] truncate">Alliance</div>
            <div className="mt-0.5 text-[11px] md:text-[14px] font-bold tabular text-[#171916] whitespace-nowrap">
              {electionMeta.coalition_seats ?? '—'}/{electionMeta.house_size}
            </div>
            <div className="truncate text-[9px] md:text-[10px] text-[#52504A]">{electionMeta.ruling_alliance}</div>
          </div>
          <div className="px-1.5 md:px-3 py-1.5 md:py-2 min-w-0">
            <div className="text-[8px] md:text-[9px] font-semibold uppercase tracking-wider text-[#52504A] truncate">CM</div>
            <div className="mt-0.5 truncate text-[10.5px] md:text-[13px] font-bold text-[#171916]">
              {electionMeta.cm_post_election}
            </div>
            <div className="truncate text-[9px] md:text-[10px] text-[#52504A]">{electionMeta.cm_home_region}</div>
          </div>
          <div className="px-1.5 md:px-3 py-1.5 md:py-2 min-w-0">
            <div className="text-[8px] md:text-[9px] font-semibold uppercase tracking-wider text-[#52504A] truncate">Turnout</div>
            <div className="mt-0.5 text-[11px] md:text-[14px] font-bold tabular text-[#171916] whitespace-nowrap">
              {fmtPct(electionMeta.statewide_turnout_pct, 1)}
            </div>
            <div className="truncate text-[9px] md:text-[10px] text-[#52504A] tabular">{isCurrent ? cabinets.as_of_date : `${effectiveYear} ECI`}</div>
          </div>
        </div>
        <div className="hidden sm:block">
        <SourceTag
          label={
            isCurrent
              ? `Cabinet as of ${cabinets.as_of_date}`
              : effectiveYear >= 2009
              ? 'DataMeet CC BY 2.5 + TCPD/ECI'
              : effectiveYear >= 1978
              ? 'TCPD pre2008Maps (~7.8km S shift noted)'
              : 'TCPD AE (1962–1972 Grid)'
          }
          url={effectiveYear >= 2009 ? 'https://github.com/datameet/maps' : 'https://github.com/tcpd/pre2008Maps'}
          kind="official"
        />
        </div>
        {hemicycleCounts.length > 0 && !selectedSeatKey && (
          <div className="hidden lg:block w-[225px] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 px-2 pt-2 pb-1.5 backdrop-blur-sm">
            <div className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#52504A] text-center mb-0.5">
              {effectiveYear} Vidhan Sabha Composition
            </div>
            <div className="flex flex-wrap justify-center gap-x-2 gap-y-0.5 text-[10px] tabular mb-1">
              {[...hemicycleCounts].sort((a, b) => b.seats - a.seats).slice(0, 4).map((x) => (
                <span key={x.party} className="inline-flex items-center gap-1 font-semibold text-[#171916]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(x.party, partyMap) }} />
                  {x.party} {x.seats}
                </span>
              ))}
            </div>
            <div className="h-1.5 w-full flex overflow-hidden rounded-full bg-[#E7E4DC]">
              {[...hemicycleCounts].sort((a, b) => b.seats - a.seats).map((x) => (
                <div
                  key={x.party}
                  style={{ width: `${(x.seats / electionMeta.house_size) * 100}%`, backgroundColor: partyColor(x.party, partyMap) }}
                  title={`${x.party}: ${x.seats}`}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Loading / Error Overlays */}
      {loading && (
        <div className="absolute left-1/2 top-1/2 z-[800] -translate-x-1/2 -translate-y-1/2 rounded-md border border-[#D6D3CB] bg-[#FAF9F6] px-4 py-2 text-[12px] font-medium text-[#171916] shadow-md">
          Loading {effectiveYear} election data…
        </div>
      )}
      {error && (
        <div className="absolute left-1/2 top-24 z-[800] -translate-x-1/2 rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-[12px] text-rose-800 shadow">
          {error}
        </div>
      )}

      <ElectionChronicle
        selectedYear={selectedYear}
        onYearChange={onYearChange}
        meta={meta}
        yearData={yearData}
        cabinetsAsOf={cabinets.as_of_date}
        loading={loading}
        playing={playing}
        setPlaying={setPlaying}
        playSpeed={playSpeed}
        setPlaySpeed={setPlaySpeed}
        hasSelectedSeat={Boolean(selectedSeatKey)}
        byelections={byelections}
        onByElectionSelect={onByElectionSelect}
      />
      </div>
    </>
  );
};
