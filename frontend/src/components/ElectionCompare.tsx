import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { AlertTriangle, ArrowLeft, Link2, Moon, RotateCcw, Sun } from 'lucide-react';
import { MetaBundle, PartyInfo, SeatResult, YearBundle } from '../types';
import { ELECTION_YEARS, fmtPct, partyColor } from '../lib/constants';
import {
  MAP_THEMES,
  MapThemeId,
  buildStyledAcGeoJson,
  createBaseStyle,
  ensureMapLibreWorker,
} from '../lib/maplibreLayers';
import { SourceTag } from './SourceTag';

interface ElectionCompareProps {
  initialYearA?: number;
  initialYearB?: number;
  meta: MetaBundle;
  partyMap: Map<string, PartyInfo>;
  acGeoJson: any;
  pre2008GeoJson: any;
  regionGeoJson: any;
  onExit: () => void;
  onInspectSeat: (year: number, seat: SeatResult) => void;
}

const MH_BOUNDS: [[number, number], [number, number]] = [
  [72.4, 15.4],
  [81.1, 22.2],
];

function eraBucket(yr: number): 'pre-1978' | '1978-2004' | '2009+' {
  if (yr < 1978) return 'pre-1978';
  if (yr < 2009) return '1978-2004';
  return '2009+';
}

export const ElectionCompare: React.FC<ElectionCompareProps> = ({
  initialYearA = 2019,
  initialYearB = 2024,
  meta,
  partyMap,
  acGeoJson,
  pre2008GeoJson,
  regionGeoJson,
  onExit,
  onInspectSeat,
}) => {
  const [yearA, setYearA] = useState<number>(initialYearA);
  const [yearB, setYearB] = useState<number>(initialYearB);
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

  // Seat & flip summary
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

    let flipped: number | null = null;
    if (comparablePolygons) {
      let f = 0;
      mapByKeyB.forEach((sb, k) => {
        const sa = mapByKeyA.get(k);
        if (sa && sa.winner_party !== sb.winner_party) f += 1;
      });
      flipped = f;
    }

    const turnoutDelta =
      metaA?.statewide_turnout_pct != null && metaB?.statewide_turnout_pct != null
        ? metaB.statewide_turnout_pct - metaA.statewide_turnout_pct
        : null;

    return { partyDeltas, flipped, turnoutDelta };
  }, [dataA, dataB, mapByKeyA, mapByKeyB, comparablePolygons, metaA, metaB]);

  // Initialize two synchronized MapLibre instances
  useEffect(() => {
    if (!elARef.current || !elBRef.current || mapARef.current || mapBRef.current) return;
    ensureMapLibreWorker();

    const makeMap = (container: HTMLDivElement, side: 'A' | 'B') => {
      const m = new maplibregl.Map({
        container,
        style: createBaseStyle('light'),
        bounds: MH_BOUNDS,
        fitBoundsOptions: { padding: 24 },
        maxBounds: [
          [69.5, 13.0],
          [84.0, 24.8],
        ],
        minZoom: 4.2,
        maxZoom: 12,
        attributionControl: false,
        pitchWithRotate: false,
        dragRotate: false,
      });

      let hovered: string | null = null;
      m.on('load', () => {
        const emptyFc = { type: 'FeatureCollection' as const, features: [] };
        m.addSource('cmp-ac', { type: 'geojson', data: emptyFc, promoteId: 'ac_key' });
        m.addSource('cmp-reg', { type: 'geojson', data: emptyFc });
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
            'line-width': 0.5,
          },
        });
        m.addLayer({
          id: 'cmp-hover',
          type: 'line',
          source: 'cmp-ac',
          paint: {
            'line-color': '#171916',
            'line-width': ['case', ['boolean', ['feature-state', 'hover'], false], 2.2, 0],
          },
        });
        m.addLayer({
          id: 'cmp-reg-line',
          type: 'line',
          source: 'cmp-reg',
          paint: { 'line-color': '#171916', 'line-width': 0.9, 'line-opacity': 0.35 },
        });

        m.on('mousemove', 'cmp-fill', (e: maplibregl.MapLayerMouseEvent) => {
          const acKey = String(e.features?.[0]?.properties?.ac_key || '');
          if (hovered && hovered !== acKey) {
            m.setFeatureState({ source: 'cmp-ac', id: hovered }, { hover: false });
          }
          hovered = acKey;
          m.setFeatureState({ source: 'cmp-ac', id: acKey }, { hover: true });
          m.getCanvas().style.cursor = 'pointer';

          const st = refState.current;
          const sA = st.mapByKeyA.get(acKey);
          const sB = st.mapByKeyB.get(acKey);
          const seat = side === 'A' ? sA : sB;
          if (!seat) return;
          const rect = container.getBoundingClientRect();
          const compLine =
            st.comparablePolygons && sA && sB
              ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid #E5E2D9;font-family:'JetBrains Mono',monospace;font-size:10px">
                  ${st.yearA}: <strong style="color:${partyColor(sA.winner_party, st.partyMap)}">${sA.winner_party}</strong> (${fmtPct(sA.winner_vote_pct)}) →
                  ${st.yearB}: <strong style="color:${partyColor(sB.winner_party, st.partyMap)}">${sB.winner_party}</strong> (${fmtPct(sB.winner_vote_pct)})
                  ${sA.winner_party !== sB.winner_party ? ' · <strong>FLIP</strong>' : ''}
                </div>`
              : '';
          setTooltip({
            x: rect.left + e.point.x,
            y: rect.top + e.point.y,
            html: `<div style="min-width:180px">
              <div style="font-weight:700;font-size:12px">${seat.ac_name} #${seat.ac_no}</div>
              <div style="font-size:10.5px;color:#52504A">${side === 'A' ? st.yearA : st.yearB} · ${seat.district || ''}</div>
              <div style="font-size:11px;margin-top:2px"><strong>${seat.winner_party}</strong> · ${seat.winner_name} (${fmtPct(seat.winner_vote_pct)})</div>
              ${compLine}
            </div>`,
          });
        });
        m.on('mouseleave', 'cmp-fill', () => {
          if (hovered) {
            m.setFeatureState({ source: 'cmp-ac', id: hovered }, { hover: false });
            hovered = null;
          }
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
      mA.remove();
      mB.remove();
      mapARef.current = null;
      mapBRef.current = null;
      setReadyA(false);
      setReadyB(false);
    };
  }, []);

  // Update styles/data on both maps
  useEffect(() => {
    const syncSide = (
      map: maplibregl.Map | null,
      ready: boolean,
      era: string,
      seatsByKey: Map<string, SeatResult>
    ) => {
      if (!map || !ready) return;
      map.setPaintProperty('background', 'background-color', theme.bg);
      map.setPaintProperty('cmp-line', 'line-color', theme.border);
      map.setPaintProperty('cmp-hover', 'line-color', theme.ink);
      map.setPaintProperty('cmp-reg-line', 'line-color', theme.regionStroke);

      const showPoly = era !== 'pre-1978';
      map.setLayoutProperty('cmp-fill', 'visibility', showPoly ? 'visible' : 'none');
      map.setLayoutProperty('cmp-line', 'visibility', showPoly ? 'visible' : 'none');
      map.setLayoutProperty('cmp-hover', 'visibility', showPoly ? 'visible' : 'none');
      if (showPoly) {
        const gj = era === '2009+' ? acGeoJson : pre2008GeoJson;
        const styled = buildStyledAcGeoJson(gj, {
          layer: 'party',
          seatsByKey,
          filterParty: null,
          hasSwing: false,
          closeThresh: 5,
          hubMap: new Map(),
          cmHomeRegion: '',
          partyMap,
          theme,
        });
        (map.getSource('cmp-ac') as maplibregl.GeoJSONSource | undefined)?.setData(styled);
      }
      if (regionGeoJson) {
        (map.getSource('cmp-reg') as maplibregl.GeoJSONSource | undefined)?.setData(regionGeoJson);
      }
    };

    syncSide(mapARef.current, readyA, eraA, mapByKeyA);
    syncSide(mapBRef.current, readyB, eraB, mapByKeyB);
  }, [readyA, readyB, eraA, eraB, mapByKeyA, mapByKeyB, acGeoJson, pre2008GeoJson, regionGeoJson, partyMap, theme]);

  const renderTileGrid = (yr: number, data: YearBundle | null) => (
    <div className="absolute inset-0 z-10 overflow-y-auto bg-[#FAF9F6]/96 p-3">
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
    <div className="flex h-[calc(100vh-56px)] min-h-[600px] flex-col bg-[#F4F1E9]">
      {/* Top Comparison Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171916] hover:bg-[#EFECE4]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Single Map
          </button>
          <span className="font-editorial text-[16px] font-semibold text-[#171916]">Election Comparison</span>
          <SourceTag label="MapLibre Sync" kind="derived" />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <label className="inline-flex items-center gap-1 font-medium text-[#52504A]">
            Map A
            <select
              value={yearA}
              onChange={(e) => setYearA(Number(e.target.value))}
              className="rounded border border-[#D6D3CB] bg-white px-2 py-1 font-semibold tabular text-[#171916]"
            >
              {ELECTION_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
          <span className="text-[#52504A]">vs</span>
          <label className="inline-flex items-center gap-1 font-medium text-[#52504A]">
            Map B
            <select
              value={yearB}
              onChange={(e) => setYearB(Number(e.target.value))}
              className="rounded border border-[#D6D3CB] bg-white px-2 py-1 font-semibold tabular text-[#171916]"
            >
              {ELECTION_YEARS.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>

          <button
            onClick={() => setSyncLocked((s) => !s)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-medium ${
              syncLocked ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-[#D6D3CB] bg-white text-[#171916]'
            }`}
            title="Lock or unlock pan/zoom synchronization"
          >
            <Link2 className="h-3 w-3" /> {syncLocked ? 'Synced' : 'Unlocked'}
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
              mapARef.current?.fitBounds(MH_BOUNDS, { padding: 24, duration: 350 });
              mapBRef.current?.fitBounds(MH_BOUNDS, { padding: 24, duration: 350 });
            }}
            aria-label="Reset both maps"
            className="rounded border border-[#D6D3CB] bg-white p-1.5 text-[#171916] hover:bg-[#EFECE4]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Explicit Boundary-Era Warning / Comparability Banner */}
      {!sameEra ? (
        <div className="flex items-center gap-2 border-b border-[#A94332]/40 bg-[#A94332]/10 px-4 py-1.5 text-[11.5px] text-[#6E2318]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#A94332]" />
          <span>
            <strong>Boundary Break Warning:</strong> <strong>{yearA}</strong> uses <strong>{eraA}</strong> boundaries ({metaA?.house_size} seats) while <strong>{yearB}</strong> uses <strong>{eraB}</strong> boundaries ({metaB?.house_size} seats). Constituency polygons are <strong>NOT</strong> directly comparable — statewide seat totals only; seat-level flip count is disabled.
          </span>
        </div>
      ) : comparablePolygons && eraA === '1978-2004' ? (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-1 text-[11px] text-amber-950">
          Comparable pre-2008 boundaries ({eraA}, 288 seats). Note: TCPD pre-2008 GeoJSON carries an upstream ~7.8 km southward offset (documented in Milestone 1 QA).
        </div>
      ) : comparablePolygons ? (
        <div className="border-b border-[#496B58]/30 bg-[#496B58]/10 px-4 py-1 text-[11px] text-[#283E32]">
          Comparable post-2008 boundaries (288 seats) · <strong>{summary?.flipped ?? 0} seats changed winning party</strong> between {yearA} and {yearB}.
        </div>
      ) : null}

      {loadErr && (
        <div className="bg-rose-50 px-4 py-1.5 text-[11px] text-rose-800 border-b border-rose-200">{loadErr}</div>
      )}

      {/* Split-Screen Maps */}
      <div className="grid flex-1 grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#D6D3CB] min-h-0">
        <div className="relative min-h-[280px]">
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 rounded border border-[#D6D3CB] bg-[#FAF9F6]/95 px-2.5 py-1 text-[11px] shadow-sm">
            <strong className="tabular text-[#171916]">{yearA}</strong> · {metaA?.ruling_alliance} · Turnout {fmtPct(metaA?.statewide_turnout_pct, 1)}
          </div>
          <div ref={elARef} className="h-full w-full" aria-label={`Map A: ${yearA}`} />
          {eraA === 'pre-1978' && renderTileGrid(yearA, dataA)}
        </div>

        <div className="relative min-h-[280px]">
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-20 rounded border border-[#D6D3CB] bg-[#FAF9F6]/95 px-2.5 py-1 text-[11px] shadow-sm">
            <strong className="tabular text-[#171916]">{yearB}</strong> · {metaB?.ruling_alliance} · Turnout {fmtPct(metaB?.statewide_turnout_pct, 1)}
          </div>
          <div ref={elBRef} className="h-full w-full" aria-label={`Map B: ${yearB}`} />
          {eraB === 'pre-1978' && renderTileGrid(yearB, dataB)}
        </div>
      </div>

      {/* Party Seat-Delta Summary Strip */}
      {summary && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[#D6D3CB] bg-[#FAF9F6] px-4 py-2 text-[11px] tabular">
          <span className="font-sans font-semibold text-[#52504A] uppercase tracking-wider text-[10px]">
            Seat Shift ({yearA} → {yearB}):
          </span>
          {summary.partyDeltas.map((d) => (
            <span key={d.party} className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2 py-0.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(d.party, partyMap) }} />
              <strong>{d.party}</strong>: {d.a}→{d.b}{' '}
              <span className={d.delta > 0 ? 'font-bold text-[#496B58]' : d.delta < 0 ? 'font-bold text-[#A94332]' : 'text-slate-400'}>
                ({d.delta > 0 ? `+${d.delta}` : d.delta})
              </span>
            </span>
          ))}
          {summary.turnoutDelta != null && (
            <span className="ml-auto text-[#52504A]">
              Turnout Δ: <strong>{summary.turnoutDelta > 0 ? `+${summary.turnoutDelta.toFixed(2)}` : summary.turnoutDelta.toFixed(2)} pp</strong>
            </span>
          )}
        </div>
      )}

      {tooltip && (
        <div
          className="pointer-events-none fixed z-[900] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/97 px-2.5 py-2 text-[11px] text-[#171916] shadow-lg"
          style={{
            left: Math.min(tooltip.x + 14, window.innerWidth - 240),
            top: Math.max(12, tooltip.y - 12),
          }}
          dangerouslySetInnerHTML={{ __html: tooltip.html }}
        />
      )}
    </div>
  );
};
