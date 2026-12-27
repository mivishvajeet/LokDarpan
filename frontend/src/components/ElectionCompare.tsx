import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Link2,
  List,
  Moon,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { MetaBundle, PartyInfo, SeatResult, YearBundle } from '../types';
import { ELECTION_YEARS, fmtPct, partyColor } from '../lib/constants';
import {
  MAP_THEMES,
  MH_CITY_LABELS_GEOJSON,
  MapThemeId,
  createBaseStyle,
  ensureMapLibreWorker,
} from '../lib/maplibreLayers';
import { SourceTag } from './SourceTag';

type CompareViewMode = 'party' | 'flips' | 'turnout';

interface ElectionCompareProps {
  initialYearA?: number;
  initialYearB?: number;
  meta: MetaBundle;
  partyMap: Map<string, PartyInfo>;
  acGeoJson: any;
  pre2008GeoJson: any;
  distGeoJson?: any;
  regionGeoJson: any;
  onExit: () => void;
  onInspectSeat: (year: number, seat: SeatResult) => void;
}

const MH_BOUNDS: [[number, number], [number, number]] = [
  [72.4, 15.4],
  [81.1, 22.2],
];

const COMPARE_PRESETS: [string, number, number][] = [
  ['95→99', 1995, 1999],
  ['09→14', 2009, 2014],
  ['14→19', 2014, 2019],
  ['19→24', 2019, 2024],
];

const CORE_LABELS = new Set(['Mumbai', 'Pune', 'Nashik', 'Nagpur', 'Sambhajinagar', 'Solapur']);

const SEA_POLY = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'Polygon' as const,
        coordinates: [
          [
            [66.0, 12.0],
            [72.62, 12.0],
            [73.55, 15.6],
            [73.22, 16.9],
            [72.88, 18.2],
            [72.72, 19.1],
            [72.64, 20.1],
            [72.42, 22.0],
            [72.2, 25.0],
            [66.0, 25.0],
            [66.0, 12.0],
          ],
        ],
      },
    },
  ],
};

function eraBucket(yr: number): 'pre-1978' | '1978-2004' | '2009+' {
  if (yr < 1978) return 'pre-1978';
  if (yr < 2009) return '1978-2004';
  return '2009+';
}

function turnoutDeltaColor(delta: number | null): string {
  if (delta == null) return '#E2DFD6';
  if (delta <= -10) return '#9A3412';
  if (delta <= -5) return '#EA580C';
  if (delta <= -1.5) return '#FDBA74';
  if (delta < 1.5) return '#EAE6DC';
  if (delta < 5) return '#99F6E4';
  if (delta < 10) return '#14B8A6';
  return '#0F766E';
}

function buildCompareSideGeoJson(
  rawGeoJson: any,
  opts: {
    side: 'A' | 'B';
    mode: CompareViewMode;
    comparable: boolean;
    seatsThis: Map<string, SeatResult>;
    seatsOther: Map<string, SeatResult>;
    filterParty: string | null;
    partyMap: Map<string, PartyInfo>;
    heldFill: string;
    dimFill: string;
  }
) {
  const { side, mode, comparable, seatsThis, seatsOther, filterParty, partyMap, heldFill, dimFill } = opts;
  return {
    type: 'FeatureCollection' as const,
    features: (rawGeoJson?.features || []).map((feat: any) => {
      const acKey = feat.properties?.ac_key as string;
      const sThis = seatsThis.get(acKey);
      const sOther = seatsOther.get(acKey);
      const isFlip = Boolean(comparable && sThis && sOther && sThis.winner_party !== sOther.winner_party);
      const matchesFilter =
        !filterParty ||
        sThis?.winner_party === filterParty ||
        (comparable && sOther?.winner_party === filterParty);

      let fill = heldFill;
      let opacity = 0.35;
      let outline = 0;

      if (!sThis) {
        fill = dimFill;
        opacity = 0.35;
      } else if (!matchesFilter) {
        fill = dimFill;
        opacity = 0.16;
      } else if (mode === 'flips' && comparable) {
        if (isFlip) {
          fill = partyColor(sThis.winner_party, partyMap);
          opacity = 0.94;
          outline = 1;
        } else {
          fill = heldFill;
          opacity = 0.45;
        }
      } else if (mode === 'turnout' && comparable) {
        const sA = side === 'A' ? sThis : sOther;
        const sB = side === 'B' ? sThis : sOther;
        const delta =
          sA?.turnout_pct != null && sB?.turnout_pct != null ? sB.turnout_pct - sA.turnout_pct : null;
        fill = turnoutDeltaColor(delta);
        opacity = 0.9;
      } else {
        const vs = sThis.winner_vote_pct ?? 40;
        fill = partyColor(sThis.winner_party, partyMap);
        opacity = Math.max(0.32, Math.min(0.95, 0.28 + (vs - 20) / 55));
        if (filterParty && sThis.winner_party !== filterParty) {
          opacity = 0.22;
        }
      }

      return {
        type: 'Feature',
        id: acKey,
        geometry: feat.geometry,
        properties: {
          ...feat.properties,
          _fill: fill,
          _opacity: opacity,
          _flipOutline: outline,
        },
      };
    }),
  };
}

export const ElectionCompare: React.FC<ElectionCompareProps> = ({
  initialYearA = 2019,
  initialYearB = 2024,
  meta,
  partyMap,
  acGeoJson,
  pre2008GeoJson,
  distGeoJson,
  regionGeoJson,
  onExit,
  onInspectSeat,
}) => {
  const [yearA, setYearA] = useState<number>(initialYearA);
  const [yearB, setYearB] = useState<number>(initialYearB);
  const [viewMode, setViewMode] = useState<CompareViewMode>('party');
  const [filterParty, setFilterParty] = useState<string | null>(null);
  const [flipsOpen, setFlipsOpen] = useState(false);
  const [flipSearch, setFlipSearch] = useState('');
  const [flipTransFilter, setFlipTransFilter] = useState<string>('ALL');
  const [mapTheme, setMapTheme] = useState<MapThemeId>('light');
  const [syncLocked, setSyncLocked] = useState(true);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; html: string } | null>(null);

  const cacheRef = useRef<Map<number, YearBundle>>(new Map());
  const [dataA, setDataA] = useState<YearBundle | null>(null);
  const [dataB, setDataB] = useState<YearBundle | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const elARef = useRef<HTMLDivElement>(null);
  const elBRef = useRef<HTMLDivElement>(null);
  const mapARef = useRef<maplibregl.Map | null>(null);
  const mapBRef = useRef<maplibregl.Map | null>(null);
  const labelsARef = useRef<maplibregl.Marker[]>([]);
  const labelsBRef = useRef<maplibregl.Marker[]>([]);
  const hoveredKeyRef = useRef<string | null>(null);
  const syncingRef = useRef(false);
  const syncLockedRef = useRef(syncLocked);
  const [readyA, setReadyA] = useState(false);
  const [readyB, setReadyB] = useState(false);

  useEffect(() => {
    syncLockedRef.current = syncLocked;
  }, [syncLocked]);

  const theme = MAP_THEMES[mapTheme];
  const eraA = eraBucket(yearA);
  const eraB = eraBucket(yearB);
  const sameEra = eraA === eraB;
  const bothPolygons = eraA !== 'pre-1978' && eraB !== 'pre-1978';
  const comparablePolygons = sameEra && bothPolygons;

  // Reset incompatible modes when crossing delimitation boundary
  useEffect(() => {
    if (!comparablePolygons && viewMode !== 'party') {
      setViewMode('party');
      setFlipsOpen(false);
    }
  }, [comparablePolygons, viewMode]);

  const metaA = useMemo(() => meta.elections.find((e) => e.year === yearA), [meta, yearA]);
  const metaB = useMemo(() => meta.elections.find((e) => e.year === yearB), [meta, yearB]);

  // Fetch lazy year JSONs
  useEffect(() => {
    let cancelled = false;
    const load = (yr: number, setter: (d: YearBundle) => void) => {
      const hit = cacheRef.current.get(yr);
      if (hit) {
        setter(hit);
        return;
      }
      fetch(`/data/years/${yr}.json`)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((d: YearBundle) => {
          cacheRef.current.set(yr, d);
          if (!cancelled) setter(d);
        })
        .catch(() => {
          if (!cancelled) setLoadErr(`Could not load election bundle for ${yr}.`);
        });
    };
    setLoadErr(null);
    load(yearA, setDataA);
    load(yearB, setDataB);
    return () => {
      cancelled = true;
    };
  }, [yearA, yearB]);

  const mapByKeyA = useMemo(() => {
    const m = new Map<string, SeatResult>();
    dataA?.seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [dataA]);
  const mapByKeyB = useMemo(() => {
    const m = new Map<string, SeatResult>();
    dataB?.seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [dataB]);

  const refState = useRef({ mapByKeyA, mapByKeyB, yearA, yearB, comparablePolygons, partyMap });
  const onInspectSeatRef = useRef(onInspectSeat);
  useEffect(() => {
    refState.current = { mapByKeyA, mapByKeyB, yearA, yearB, comparablePolygons, partyMap };
    onInspectSeatRef.current = onInspectSeat;
  }, [mapByKeyA, mapByKeyB, yearA, yearB, comparablePolygons, partyMap, onInspectSeat]);

  const sideBreakdowns = useMemo(() => {
    const build = (data: YearBundle | null) => {
      if (!data) return [];
      const c = new Map<string, number>();
      data.seats.forEach((s) => c.set(s.winner_party, (c.get(s.winner_party) || 0) + 1));
      return Array.from(c.entries())
        .map(([party, seats]) => ({ party, seats }))
        .sort((a, b) => b.seats - a.seats);
    };
    return { a: build(dataA), b: build(dataB) };
  }, [dataA, dataB]);

  // Seat deltas, flipped list & top transition pairs
  const summary = useMemo(() => {
    if (!dataA || !dataB) return null;
    const cA = new Map<string, number>();
    const cB = new Map<string, number>();
    dataA.seats.forEach((s) => cA.set(s.winner_party, (cA.get(s.winner_party) || 0) + 1));
    dataB.seats.forEach((s) => cB.set(s.winner_party, (cB.get(s.winner_party) || 0) + 1));
    const tracked = ['BJP', 'SHS', 'NCP', 'SS-UBT', 'INC', 'NCP-SP', 'PWPI', 'JNP', 'IND'];
    const partyDeltas = tracked
      .map((p) => ({
        party: p,
        a: cA.get(p) || 0,
        b: cB.get(p) || 0,
        delta: (cB.get(p) || 0) - (cA.get(p) || 0),
      }))
      .filter((x) => x.a > 0 || x.b > 0);

    const flippedSeats: {
      ac_key: string;
      ac_no: number;
      ac_name: string;
      district: string;
      from: string;
      to: string;
      transition: string;
      marginB: number | null;
      turnoutDelta: number | null;
      seatB: SeatResult;
    }[] = [];
    const transCounts = new Map<string, number>();

    if (comparablePolygons) {
      mapByKeyB.forEach((sb, k) => {
        const sa = mapByKeyA.get(k);
        if (sa && sa.winner_party !== sb.winner_party) {
          const transition = `${sa.winner_party}→${sb.winner_party}`;
          transCounts.set(transition, (transCounts.get(transition) || 0) + 1);
          flippedSeats.push({
            ac_key: k,
            ac_no: sb.ac_no,
            ac_name: sb.ac_name,
            district: sb.district || '',
            from: sa.winner_party,
            to: sb.winner_party,
            transition,
            marginB: sb.margin_pct,
            turnoutDelta:
              sa.turnout_pct != null && sb.turnout_pct != null
                ? sb.turnout_pct - sa.turnout_pct
                : null,
            seatB: sb,
          });
        }
      });
      flippedSeats.sort((a, b) => a.ac_no - b.ac_no);
    }

    const topTransitions = Array.from(transCounts.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);

    const turnoutDelta =
      metaA?.statewide_turnout_pct != null && metaB?.statewide_turnout_pct != null
        ? metaB.statewide_turnout_pct - metaA.statewide_turnout_pct
        : null;

    return {
      partyDeltas,
      flipped: comparablePolygons ? flippedSeats.length : null,
      flippedSeats,
      topTransitions,
      turnoutDelta,
    };
  }, [dataA, dataB, mapByKeyA, mapByKeyB, comparablePolygons, metaA, metaB]);

  const filteredFlips = useMemo(() => {
    if (!summary) return [];
    const q = flipSearch.trim().toLowerCase();
    return summary.flippedSeats.filter((f) => {
      if (flipTransFilter !== 'ALL' && f.transition !== flipTransFilter) return false;
      if (filterParty && f.from !== filterParty && f.to !== filterParty) return false;
      if (q && !f.ac_name.toLowerCase().includes(q) && !f.district.toLowerCase().includes(q) && !String(f.ac_no).includes(q)) {
        return false;
      }
      return true;
    });
  }, [summary, flipSearch, flipTransFilter, filterParty]);

  const focusSeatOnBothMaps = (seat: SeatResult) => {
    if (seat.centroid_lon == null || seat.centroid_lat == null) return;
    const opts = { center: [seat.centroid_lon, seat.centroid_lat] as [number, number], zoom: 8.6, duration: 500 };
    mapARef.current?.flyTo(opts);
    mapBRef.current?.flyTo(opts);
    setHoveredBoth(seat.ac_key);
  };

  const setHoveredBoth = (nextKey: string | null) => {
    const prev = hoveredKeyRef.current;
    const apply = (m: maplibregl.Map | null, key: string | null, val: boolean) => {
      if (!m || !key) return;
      try {
        if (m.isSourceLoaded('cmp-ac')) m.setFeatureState({ source: 'cmp-ac', id: key }, { hover: val });
      } catch {
        // feature absent across boundary eras
      }
    };
    if (prev && prev !== nextKey) {
      apply(mapARef.current, prev, false);
      apply(mapBRef.current, prev, false);
    }
    if (nextKey) {
      apply(mapARef.current, nextKey, true);
      apply(mapBRef.current, nextKey, true);
    }
    hoveredKeyRef.current = nextKey;
  };

  // Initialize two synchronized MapLibre instances
  useEffect(() => {
    if (!elARef.current || !elBRef.current || mapARef.current || mapBRef.current) return;
    ensureMapLibreWorker();

    const makeMap = (container: HTMLDivElement, side: 'A' | 'B') => {
      const m = new maplibregl.Map({
        container,
        style: createBaseStyle('light'),
        bounds: MH_BOUNDS,
        fitBoundsOptions: { padding: 26 },
        maxBounds: [
          [69.5, 13.0],
          [84.0, 24.8],
        ],
        minZoom: 4.2,
        maxZoom: 12,
        attributionControl: false,
        pitchWithRotate: false,
        dragRotate: false,
        canvasContextAttributes: { preserveDrawingBuffer: true },
      });

      m.on('load', () => {
        const emptyFc = { type: 'FeatureCollection' as const, features: [] };
        m.addSource('cmp-sea', { type: 'geojson', data: SEA_POLY });
        m.addSource('cmp-ac', { type: 'geojson', data: emptyFc, promoteId: 'ac_key' });
        m.addSource('cmp-dist', { type: 'geojson', data: emptyFc });
        m.addSource('cmp-reg', { type: 'geojson', data: emptyFc });

        m.addLayer({
          id: 'cmp-sea-fill',
          type: 'fill',
          source: 'cmp-sea',
          paint: { 'fill-color': '#DCE6EA', 'fill-opacity': 0.5 },
        });
        m.addLayer({
          id: 'cmp-fill',
          type: 'fill',
          source: 'cmp-ac',
          paint: {
            'fill-color': ['get', '_fill'],
            'fill-opacity': ['get', '_opacity'],
          },
        });
        m.addLayer({
          id: 'cmp-line',
          type: 'line',
          source: 'cmp-ac',
          paint: {
            'line-color': '#FFFFFF',
            'line-width': 0.45,
            'line-opacity': 0.78,
          },
        });
        m.addLayer({
          id: 'cmp-flip-line',
          type: 'line',
          source: 'cmp-ac',
          filter: ['==', ['get', '_flipOutline'], 1],
          paint: {
            'line-color': '#171916',
            'line-width': 1.15,
            'line-opacity': 0.72,
          },
        });
        m.addLayer({
          id: 'cmp-dist-line',
          type: 'line',
          source: 'cmp-dist',
          paint: {
            'line-color': '#171916',
            'line-width': 0.8,
            'line-opacity': 0.25,
          },
        });
        m.addLayer({
          id: 'cmp-hover',
          type: 'line',
          source: 'cmp-ac',
          paint: {
            'line-color': '#171916',
            'line-width': ['case', ['boolean', ['feature-state', 'hover'], false], 2.5, 0],
          },
        });
        m.addLayer({
          id: 'cmp-reg-line',
          type: 'line',
          source: 'cmp-reg',
          paint: { 'line-color': '#171916', 'line-width': 1.0, 'line-opacity': 0.35 },
        });

        m.on('mousemove', 'cmp-fill', (e: maplibregl.MapLayerMouseEvent) => {
          const acKey = String(e.features?.[0]?.properties?.ac_key || '');
          const st = refState.current;
          if (st.comparablePolygons) setHoveredBoth(acKey);
          else {
            const prev = hoveredKeyRef.current;
            if (prev && prev !== acKey) {
              try { m.setFeatureState({ source: 'cmp-ac', id: prev }, { hover: false }); } catch { /* noop */ }
            }
            hoveredKeyRef.current = acKey;
            try { m.setFeatureState({ source: 'cmp-ac', id: acKey }, { hover: true }); } catch { /* noop */ }
          }
          m.getCanvas().style.cursor = 'pointer';

          const sA = st.mapByKeyA.get(acKey);
          const sB = st.mapByKeyB.get(acKey);
          const seat = side === 'A' ? sA : sB;
          if (!seat) return;
          const rect = container.getBoundingClientRect();
          const tDelta =
            st.comparablePolygons && sA?.turnout_pct != null && sB?.turnout_pct != null
              ? sB.turnout_pct - sA.turnout_pct
              : null;
          const compLine =
            st.comparablePolygons && sA && sB
              ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #E5E2D9;font-family:'JetBrains Mono',monospace;font-size:10px;line-height:1.45">
                  ${st.yearA}: <strong style="color:${partyColor(sA.winner_party, st.partyMap)}">${sA.winner_party}</strong> (${fmtPct(sA.winner_vote_pct)})<br/>
                  ${st.yearB}: <strong style="color:${partyColor(sB.winner_party, st.partyMap)}">${sB.winner_party}</strong> (${fmtPct(sB.winner_vote_pct)})
                  ${sA.winner_party !== sB.winner_party ? ' · <span style="background:#171916;color:#FAF9F6;padding:0 4px;border-radius:2px;font-weight:700">FLIP</span>' : ' · <span style="color:#68645C">HELD</span>'}
                  ${tDelta != null ? `<br/>Turnout Δ: <strong>${tDelta > 0 ? '+' : ''}${tDelta.toFixed(1)} pp</strong>` : ''}
                </div>`
              : '';
          setTooltip({
            x: rect.left + e.point.x,
            y: rect.top + e.point.y,
            html: `<div style="min-width:190px">
              <div style="font-weight:700;font-size:12px">${seat.ac_name} <span style="color:#68645C;font-weight:500">#${seat.ac_no}</span></div>
              <div style="font-size:10.5px;color:#52504A">${side === 'A' ? st.yearA : st.yearB} · ${seat.district || ''}</div>
              <div style="font-size:11px;margin-top:2px"><strong>${seat.winner_party}</strong> · ${seat.winner_name} (${fmtPct(seat.winner_vote_pct)})</div>
              ${compLine}
            </div>`,
          });
        });
        m.on('mouseleave', 'cmp-fill', () => {
          setHoveredBoth(null);
          m.getCanvas().style.cursor = '';
          setTooltip(null);
        });
        m.on('click', 'cmp-fill', (e: maplibregl.MapLayerMouseEvent) => {
          const acKey = String(e.features?.[0]?.properties?.ac_key || '');
          const st = refState.current;
          const seat = (side === 'A' ? st.mapByKeyA : st.mapByKeyB).get(acKey);
          if (seat) onInspectSeatRef.current(side === 'A' ? st.yearA : st.yearB, seat);
        });

        if (side === 'A') setReadyA(true);
        else setReadyB(true);
      });
      return m;
    };

    const mA = makeMap(elARef.current, 'A');
    const mB = makeMap(elBRef.current, 'B');
    mB.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

    const syncFromTo = (src: maplibregl.Map, dst: maplibregl.Map) => {
      src.on('move', () => {
        if (!syncLockedRef.current || syncingRef.current) return;
        syncingRef.current = true;
        dst.jumpTo({ center: src.getCenter(), zoom: src.getZoom() });
        syncingRef.current = false;
      });
    };
    syncFromTo(mA, mB);
    syncFromTo(mB, mA);

    mapARef.current = mA;
    mapBRef.current = mB;
    return () => {
      labelsARef.current.forEach((mk) => mk.remove());
      labelsBRef.current.forEach((mk) => mk.remove());
      mA.remove();
      mB.remove();
      mapARef.current = null;
      mapBRef.current = null;
      setReadyA(false);
      setReadyB(false);
    };
  }, []);

  // Minimal orientation city labels on both maps
  useEffect(() => {
    const syncLabels = (
      map: maplibregl.Map | null,
      ready: boolean,
      store: React.MutableRefObject<maplibregl.Marker[]>,
      show: boolean
    ) => {
      store.current.forEach((mk) => mk.remove());
      store.current = [];
      if (!map || !ready || !show) return;
      MH_CITY_LABELS_GEOJSON.features
        .filter((f) => CORE_LABELS.has(String(f.properties.name)))
        .forEach((f) => {
          const el = document.createElement('div');
          el.style.cssText = 'display:flex;align-items:center;gap:2.5px;pointer-events:none;white-space:nowrap;';
          el.innerHTML = `<span style="width:3.5px;height:3.5px;border-radius:999px;background:${theme.ink};border:1px solid ${theme.halo}"></span>
            <span style="font-size:8.5px;font-weight:700;color:${theme.ink};text-shadow:0 0 3px ${theme.halo},0 0 3px ${theme.halo}">${f.properties.name}</span>`;
          store.current.push(
            new maplibregl.Marker({ element: el, anchor: 'center' })
              .setLngLat(f.geometry.coordinates as [number, number])
              .addTo(map)
          );
        });
    };
    syncLabels(mapARef.current, readyA, labelsARef, eraA !== 'pre-1978');
    syncLabels(mapBRef.current, readyB, labelsBRef, eraB !== 'pre-1978');
  }, [readyA, readyB, eraA, eraB, theme]);

  // Update styles/data on both maps
  useEffect(() => {
    const syncSide = (
      map: maplibregl.Map | null,
      ready: boolean,
      side: 'A' | 'B',
      era: string,
      seatsThis: Map<string, SeatResult>,
      seatsOther: Map<string, SeatResult>
    ) => {
      if (!map || !ready) return;
      map.setPaintProperty('background', 'background-color', theme.bg);
      map.setPaintProperty('cmp-sea-fill', 'fill-color', mapTheme === 'dark' ? '#122026' : '#DCE6EA');
      map.setPaintProperty('cmp-line', 'line-color', theme.border);
      map.setPaintProperty('cmp-dist-line', 'line-color', theme.ink);
      map.setPaintProperty('cmp-flip-line', 'line-color', theme.ink);
      map.setPaintProperty('cmp-hover', 'line-color', theme.ink);
      map.setPaintProperty('cmp-reg-line', 'line-color', theme.regionStroke);

      const showPoly = era !== 'pre-1978';
      map.setLayoutProperty('cmp-fill', 'visibility', showPoly ? 'visible' : 'none');
      map.setLayoutProperty('cmp-line', 'visibility', showPoly ? 'visible' : 'none');
      map.setLayoutProperty('cmp-flip-line', 'visibility', showPoly && viewMode === 'flips' && comparablePolygons ? 'visible' : 'none');
      map.setLayoutProperty('cmp-dist-line', 'visibility', showPoly ? 'visible' : 'none');
      map.setLayoutProperty('cmp-hover', 'visibility', showPoly ? 'visible' : 'none');

      if (showPoly) {
        const gj = era === '2009+' ? acGeoJson : pre2008GeoJson;
        const styled = buildCompareSideGeoJson(gj, {
          side,
          mode: viewMode,
          comparable: comparablePolygons,
          seatsThis,
          seatsOther,
          filterParty,
          partyMap,
          heldFill: mapTheme === 'dark' ? '#2B302C' : '#E7E3D9',
          dimFill: theme.dimFill,
        });
        (map.getSource('cmp-ac') as maplibregl.GeoJSONSource | undefined)?.setData(styled);
      }
      if (distGeoJson) {
        (map.getSource('cmp-dist') as maplibregl.GeoJSONSource | undefined)?.setData(distGeoJson);
      }
      if (regionGeoJson) {
        (map.getSource('cmp-reg') as maplibregl.GeoJSONSource | undefined)?.setData(regionGeoJson);
      }
      map.triggerRepaint();
    };

    syncSide(mapARef.current, readyA, 'A', eraA, mapByKeyA, mapByKeyB);
    syncSide(mapBRef.current, readyB, 'B', eraB, mapByKeyB, mapByKeyA);
  }, [
    readyA,
    readyB,
    eraA,
    eraB,
    viewMode,
    comparablePolygons,
    filterParty,
    mapByKeyA,
    mapByKeyB,
    acGeoJson,
    pre2008GeoJson,
    distGeoJson,
    regionGeoJson,
    partyMap,
    theme,
    mapTheme,
  ]);

  const renderCornerBadge = (
    yr: number,
    m: MetaBundle['elections'][number] | undefined,
    counts: { party: string; seats: number }[]
  ) => (
    <div className="pointer-events-none absolute left-3 top-3 z-20 w-[268px] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/96 px-2.5 py-2 shadow-sm backdrop-blur-sm">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-editorial text-[16px] font-bold tabular leading-none text-[#171916]">{yr}</span>
        <span className="font-mono text-[10px] font-semibold tabular text-[#52504A]">
          Turnout {fmtPct(m?.statewide_turnout_pct, 1)}
        </span>
      </div>
      <div className="mt-0.5 truncate text-[10px] text-[#52504A]">
        {m?.ruling_alliance} · CM {m?.cm_post_election}
      </div>
      {counts.length > 0 && m && (
        <>
          <div className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-[#E7E4DC]">
            {counts.map((c) => (
              <div
                key={c.party}
                style={{ width: `${(c.seats / m.house_size) * 100}%`, backgroundColor: partyColor(c.party, partyMap) }}
              />
            ))}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[9.5px] tabular text-[#171916]">
            {counts.slice(0, 4).map((c) => (
              <span key={c.party} className="inline-flex items-center gap-1 font-semibold">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: partyColor(c.party, partyMap) }} />
                {c.party} {c.seats}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );

  const renderTileGrid = (yr: number, data: YearBundle | null) => (
    <div className="absolute inset-0 z-10 overflow-y-auto bg-[#FAF9F6]/96 p-3 pt-28">
      <div className="mb-2 text-[11px] font-semibold text-amber-900">
        {yr} Assembly — {data?.seats.length ?? 0} seats (no open pre-1978 polygons; ordered by AC number)
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(34px, 1fr))' }}>
        {data?.seats.map((s) => (
          <button
            key={s.ac_key}
            onClick={() => onInspectSeat(yr, s)}
            title={`AC ${s.ac_no}: ${s.ac_name} — ${s.winner_party}`}
            className="flex h-8 flex-col items-center justify-center rounded text-[8.5px] font-semibold leading-none text-white"
            style={{ backgroundColor: partyColor(s.winner_party, partyMap) }}
          >
            <span className="tabular opacity-85">{s.ac_no}</span>
            <span className="truncate max-w-[30px]">{s.winner_party.slice(0, 3)}</span>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100vh-56px)] min-h-[600px] flex-col bg-[#F4F1E9]">
      {/* Top Comparison Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#171916] hover:bg-[#EFECE4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Single Map
          </button>
          <span className="font-editorial text-[17px] font-semibold text-[#171916]">Election Comparison</span>

          {/* 3-way View Mode Switcher */}
          <div className="ml-1 inline-flex rounded border border-[#D6D3CB] bg-[#EFECE4] p-0.5 text-[10.5px]" role="group" aria-label="Comparison view mode">
            {(
              [
                ['party', 'Party'],
                ['flips', comparablePolygons && summary?.flipped != null ? `Flips (${summary.flipped})` : 'Flips'],
                ['turnout', 'Turnout Δ'],
              ] as [CompareViewMode, string][]
            ).map(([mId, lbl]) => {
              const disabled = mId !== 'party' && !comparablePolygons;
              return (
                <button
                  key={mId}
                  type="button"
                  disabled={disabled}
                  onClick={() => setViewMode(mId)}
                  className={`rounded px-2 py-0.5 font-semibold transition-colors disabled:opacity-40 whitespace-nowrap ${
                    viewMode === mId ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#171916] hover:bg-white/70'
                  }`}
                >
                  {lbl}
                </button>
              );
            })}
          </div>
          <SourceTag label="Synced Hover & Pan" kind="derived" />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <div className="hidden xl:flex items-center gap-1 mr-1">
            {COMPARE_PRESETS.map(([lbl, a, b]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => {
                  setYearA(a);
                  setYearB(b);
                  setFilterParty(null);
                  setFlipTransFilter('ALL');
                }}
                className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  yearA === a && yearB === b
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : 'border-[#D6D3CB] bg-white text-[#52504A] hover:border-[#171916]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            aria-label="Map A election year"
            value={yearA}
            onChange={(e) => {
              setYearA(Number(e.target.value));
              setFlipTransFilter('ALL');
            }}
            className="rounded border border-[#D6D3CB] bg-white px-2 py-1 font-semibold tabular text-[#171916]"
          >
            {ELECTION_YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setYearA(yearB);
              setYearB(yearA);
              setFlipTransFilter('ALL');
            }}
            title="Swap Map A and Map B"
            aria-label="Swap comparison years"
            className="rounded border border-[#D6D3CB] bg-white p-1 text-[#171916] hover:bg-[#EFECE4]"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>

          <select
            aria-label="Map B election year"
            value={yearB}
            onChange={(e) => {
              setYearB(Number(e.target.value));
              setFlipTransFilter('ALL');
            }}
            className="rounded border border-[#D6D3CB] bg-white px-2 py-1 font-semibold tabular text-[#171916]"
          >
            {ELECTION_YEARS.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            onClick={() => setSyncLocked((s) => !s)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-medium ${
              syncLocked ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-[#D6D3CB] bg-white text-[#171916]'
            }`}
            title="Lock or unlock pan/zoom synchronization"
          >
            <Link2 className="h-3 w-3" /> {syncLocked ? 'Synced' : 'Free'}
          </button>
          <button
            onClick={() => setMapTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            aria-label="Toggle comparison map theme"
            className="rounded border border-[#D6D3CB] bg-white p-1.5 text-[#171916] hover:bg-[#EFECE4]"
          >
            {mapTheme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={() => {
              mapARef.current?.fitBounds(MH_BOUNDS, { padding: 26, duration: 350 });
              mapBRef.current?.fitBounds(MH_BOUNDS, { padding: 26, duration: 350 });
            }}
            aria-label="Reset both maps"
            className="rounded border border-[#D6D3CB] bg-white p-1.5 text-[#171916] hover:bg-[#EFECE4]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Explicit Boundary-Era Warning / Contextual Mode Banner */}
      {!sameEra ? (
        <div className="flex items-center gap-2 border-b border-[#A94332]/40 bg-[#A94332]/10 px-4 py-1.5 text-[11.5px] text-[#6E2318]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#A94332]" />
          <span>
            <strong>Boundary Break Warning:</strong> <strong>{yearA}</strong> uses <strong>{eraA}</strong> boundaries ({metaA?.house_size} seats) while <strong>{yearB}</strong> uses <strong>{eraB}</strong> boundaries ({metaB?.house_size} seats). Seat-level flips and turnout Δ are disabled across delimitation eras.
          </span>
        </div>
      ) : comparablePolygons && eraA === '1978-2004' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-1 text-[11px] text-amber-950">
          <span>
            Comparable pre-2008 boundaries ({eraA}, 288 seats) · <strong>{summary?.flipped ?? 0} seats flipped</strong>. Note: TCPD pre-2008 GeoJSON carries an upstream ~7.8 km southward offset.
          </span>
        </div>
      ) : comparablePolygons ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#496B58]/30 bg-[#496B58]/10 px-4 py-1 text-[11px] text-[#283E32]">
          <span>
            Comparable post-2008 boundaries (288 seats) · <strong>{summary?.flipped ?? 0} seats changed winning party</strong> ({yearA}→{yearB}).
            {viewMode === 'flips' && ' Held seats muted; Map A shows outgoing winner, Map B shows incoming winner.'}
            {viewMode === 'turnout' && ` Turnout change (${yearB} − ${yearA}): orange = lower turnout, teal = higher turnout.`}
          </span>
          {viewMode === 'turnout' && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px]">
              <span>−10pp</span>
              <span className="flex h-2 w-24 overflow-hidden rounded-sm">
                {['#9A3412', '#EA580C', '#FDBA74', '#EAE6DC', '#99F6E4', '#14B8A6', '#0F766E'].map((c) => (
                  <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                ))}
              </span>
              <span>+10pp</span>
            </span>
          )}
          {filterParty && (
            <button
              type="button"
              onClick={() => setFilterParty(null)}
              className="inline-flex items-center gap-1 rounded bg-[#171916] px-2 py-0.5 text-[10px] font-semibold text-[#F4F1E9]"
            >
              Filter: {filterParty} <X className="h-3 w-3" />
            </button>
          )}
        </div>
      ) : null}

      {loadErr && (
        <div className="bg-rose-50 px-4 py-1.5 text-[11px] text-rose-800 border-b border-rose-200">{loadErr}</div>
      )}

      {/* Split-Screen Synchronized Maps */}
      <div className="relative grid flex-1 grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#D6D3CB] min-h-0">
        <div className="relative min-h-[280px]">
          {renderCornerBadge(yearA, metaA, sideBreakdowns.a)}
          <div ref={elARef} className="h-full w-full" aria-label={`Map A: ${yearA}`} />
          {eraA === 'pre-1978' && renderTileGrid(yearA, dataA)}
        </div>

        <div className="relative min-h-[280px]">
          {renderCornerBadge(yearB, metaB, sideBreakdowns.b)}
          <div ref={elBRef} className="h-full w-full" aria-label={`Map B: ${yearB}`} />
          {eraB === 'pre-1978' && renderTileGrid(yearB, dataB)}
        </div>

        {/* Collapsible Flipped Seats Drawer */}
        {flipsOpen && comparablePolygons && summary && (
          <div className="absolute inset-x-3 bottom-3 z-30 flex max-h-[54%] flex-col overflow-hidden rounded-lg border border-[#171916] bg-[#FAF9F6]/98 shadow-2xl backdrop-blur-md">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D3CB] bg-[#F4F1E9] px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-[#171916]">
                  Flipped Seats ({filteredFlips.length}/{summary.flippedSeats.length})
                </span>
                <button
                  type="button"
                  onClick={() => setFlipTransFilter('ALL')}
                  className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                    flipTransFilter === 'ALL' ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-[#D6D3CB] bg-white text-[#52504A]'
                  }`}
                >
                  All
                </button>
                {summary.topTransitions.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFlipTransFilter((cur) => (cur === t.key ? 'ALL' : t.key))}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${
                      flipTransFilter === t.key ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-[#D6D3CB] bg-white text-[#171916] hover:bg-[#EFECE4]'
                    }`}
                  >
                    {t.key} ({t.count})
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2 py-0.5">
                  <Search className="h-3 w-3 text-[#68645C]" />
                  <input
                    value={flipSearch}
                    onChange={(e) => setFlipSearch(e.target.value)}
                    placeholder="Filter seat or district…"
                    className="w-32 bg-transparent text-[10.5px] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setFlipsOpen(false)}
                  aria-label="Close flipped seats drawer"
                  className="rounded border border-[#D6D3CB] bg-white p-1 text-[#52504A] hover:text-[#171916]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-1.5">
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
                {filteredFlips.map((f) => (
                  <button
                    key={f.ac_key}
                    type="button"
                    onClick={() => focusSeatOnBothMaps(f.seatB)}
                    className="flex items-center justify-between gap-2 rounded border border-[#E4E0D7] bg-white px-2.5 py-1.5 text-left text-[10.5px] transition-colors hover:border-[#171916] hover:bg-[#F4F1E9]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#171916]">
                        #{f.ac_no} {f.ac_name}
                      </div>
                      <div className="truncate text-[9.5px] text-[#68645C]">
                        {f.district} · Margin {fmtPct(f.marginB, 1)}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9.5px] font-bold">
                      <span className="rounded px-1 py-0.5 text-white" style={{ backgroundColor: partyColor(f.from, partyMap) }}>
                        {f.from}
                      </span>
                      →
                      <span className="rounded px-1 py-0.5 text-white" style={{ backgroundColor: partyColor(f.to, partyMap) }}>
                        {f.to}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Single-Row Party Seat-Delta Summary Bar (no orphan wrap) */}
      {summary && (
        <div className="flex items-center gap-2 border-t border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2 text-[10.5px] tabular">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
            <span className="shrink-0 font-sans text-[9.5px] font-bold uppercase tracking-wider text-[#52504A]">
              Shift ({yearA}→{yearB}):
            </span>
            {summary.partyDeltas.map((d) => {
              const active = filterParty === d.party;
              return (
                <button
                  key={d.party}
                  type="button"
                  onClick={() => setFilterParty((cur) => (cur === d.party ? null : d.party))}
                  title={`Click to filter both maps to ${d.party} seats`}
                  className={`inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 transition-colors ${
                    active
                      ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                      : 'border-[#D6D3CB] bg-white text-[#171916] hover:border-[#171916]'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(d.party, partyMap) }} />
                  <strong>{d.party}</strong> {d.a}→{d.b}{' '}
                  <span
                    className={
                      active
                        ? 'opacity-90 font-bold'
                        : d.delta > 0
                        ? 'font-bold text-[#2F5D4B]'
                        : d.delta < 0
                        ? 'font-bold text-[#A94332]'
                        : 'text-slate-400'
                    }
                  >
                    ({d.delta > 0 ? `+${d.delta}` : d.delta})
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex shrink-0 items-center gap-2 pl-2 border-l border-[#D6D3CB]">
            {comparablePolygons && summary.flipped != null && (
              <button
                type="button"
                onClick={() => setFlipsOpen((o) => !o)}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-sans text-[10.5px] font-semibold whitespace-nowrap ${
                  flipsOpen ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-[#D6D3CB] bg-white text-[#171916] hover:bg-[#EFECE4]'
                }`}
              >
                <List className="h-3 w-3" /> Flips ({summary.flipped})
              </button>
            )}
            {summary.turnoutDelta != null && (
              <span className="whitespace-nowrap text-[#52504A]">
                Turnout Δ: <strong className="text-[#171916]">{summary.turnoutDelta > 0 ? `+${summary.turnoutDelta.toFixed(2)}` : summary.turnoutDelta.toFixed(2)} pp</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {tooltip && (
        <div
          className="pointer-events-none fixed z-[900] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/97 px-2.5 py-2 text-[11px] text-[#171916] shadow-lg"
          style={{
            left: Math.min(tooltip.x + 14, window.innerWidth - 250),
            top: Math.max(12, tooltip.y - 12),
          }}
          dangerouslySetInnerHTML={{ __html: tooltip.html }}
        />
      )}
    </div>
  );
};
