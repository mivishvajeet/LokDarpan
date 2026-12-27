/**
 * Reusable MapLibre GL JS cartographic themes, layer manager & data-driven styling
 * for SattaGraph / VidhanAtlas (Milestone 2).
 *
 * Uses zero external raster tiles: renders crisp, offline-ready vector layers
 * directly on the editorial Archive Paper / Dark Observatory canvas.
 */

import * as maplibregl from 'maplibre-gl';
import type { StyleSpecification } from 'maplibre-gl';

let _workerConfigured = false;
/**
 * MapLibre GL v6 resolves its ESM Web Worker relative to import.meta.url, which
 * Vite does not emit into dist/assets/ automatically. Point explicitly to the
 * self-contained worker copied into /maplibre-gl-worker.mjs.
 */
export function ensureMapLibreWorker(): void {
  if (_workerConfigured) return;
  try {
    maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
    _workerConfigured = true;
  } catch {
    // Fallback if already initialized
  }
}
import type {
  CensusPcaDistrict,
  DistrictDemoRow,
  MapLayerId,
  PartyInfo,
  SeatResult,
  StrongholdSeatRow,
} from '../types';
import { partyColor, swingColor } from './constants';

export type MapThemeId = 'light' | 'dark';
export type ContextMetricId =
  | 'literacy'
  | 'urban'
  | 'sc'
  | 'st'
  | 'muslim'
  | 'buddhist'
  | 'farm'
  | 'lpg'
  | 'sex_ratio'
  | 'sugar';

export interface MapThemeTokens {
  bg: string;
  ink: string;
  muted: string;
  border: string;
  halo: string;
  neutralFill: string;
  regionStroke: string;
  dimFill: string;
  dimStroke: string;
}

export const MAP_THEMES: Record<MapThemeId, MapThemeTokens> = {
  light: {
    bg: '#F4F1E9', // Archive paper
    ink: '#171916',
    muted: '#52504A',
    border: '#FFFFFF',
    halo: '#F4F1E9',
    neutralFill: '#E6E2D8',
    regionStroke: '#171916',
    dimFill: '#DFDCD3',
    dimStroke: '#C8C3B7',
  },
  dark: {
    bg: '#121517', // Observatory slate
    ink: '#F4F1E9',
    muted: '#9CA3AF',
    border: '#1E2326',
    halo: '#121517',
    neutralFill: '#23282C',
    regionStroke: '#D6D3CB',
    dimFill: '#1D2225',
    dimStroke: '#30363A',
  },
};

export const CONTEXT_RAMPS: Record<ContextMetricId, string[]> = {
  literacy: ['#FEF3C7', '#CCFBF1', '#5EEAD4', '#14B8A6', '#0F766E'],
  urban: ['#EEF2FF', '#C7D2FE', '#818CF8', '#4338CA', '#312E81'],
  sc: ['#F3E8FF', '#D8B4FE', '#A855F7', '#7E22CE', '#581C87'],
  st: ['#FFF7ED', '#FED7AA', '#FB923C', '#C2410C', '#7C2D12'],
  muslim: ['#ECFDF5', '#A7F3D0', '#34D399', '#047857', '#064E3B'],
  buddhist: ['#EFF6FF', '#BFDBFE', '#60A5FA', '#1D4ED8', '#1E3A8A'],
  farm: ['#F8FAFC', '#FEF08A', '#EAB308', '#A16207', '#713F12'],
  lpg: ['#FEF3C7', '#CCFBF1', '#5EEAD4', '#0D9488', '#0F766E'],
  sex_ratio: ['#FDBA74', '#E2E8F0', '#5EEAD4', '#0F766E'],
  sugar: ['#F1EFEA', '#FCD34D', '#D97706', '#B45309', '#7C2D12'],
};

export function contextDistrictColor(
  metric: ContextMetricId,
  dname: string,
  distDemoMap: Map<string, DistrictDemoRow>,
  pcaMap: Map<string, CensusPcaDistrict>,
  sugarMap: Map<string, { factories: number; total_tcd: number }>,
  fallback: string
): string {
  if (metric === 'sugar') {
    const n = sugarMap.get(dname)?.factories || 0;
    if (n >= 20) return '#7C2D12';
    if (n >= 10) return '#B45309';
    if (n >= 5) return '#D97706';
    if (n >= 1) return '#FCD34D';
    return '#F1EFEA';
  }
  const dm = distDemoMap.get(dname);
  const pc = pcaMap.get(dname);
  if (!dm && !pc) return fallback;
  if (metric === 'literacy') {
    const v = dm?.literacy_pct ?? 0;
    if (v >= 88) return '#0F766E';
    if (v >= 84) return '#14B8A6';
    if (v >= 79) return '#5EEAD4';
    if (v >= 74) return '#CCFBF1';
    return '#FEF3C7';
  }
  if (metric === 'urban') {
    const v = dm?.urban_pct ?? 0;
    if (v >= 65) return '#312E81';
    if (v >= 40) return '#4338CA';
    if (v >= 25) return '#818CF8';
    if (v >= 15) return '#C7D2FE';
    return '#EEF2FF';
  }
  if (metric === 'sc') {
    const v = pc?.sc_pct ?? 0;
    if (v >= 16) return '#581C87';
    if (v >= 13) return '#7E22CE';
    if (v >= 10) return '#A855F7';
    if (v >= 7) return '#D8B4FE';
    return '#F3E8FF';
  }
  if (metric === 'st') {
    const v = pc?.st_pct ?? 0;
    if (v >= 30) return '#7C2D12';
    if (v >= 15) return '#C2410C';
    if (v >= 8) return '#FB923C';
    if (v >= 3) return '#FED7AA';
    return '#FFF7ED';
  }
  if (metric === 'muslim') {
    const v = pc?.muslim_pct ?? 0;
    if (v >= 16) return '#064E3B';
    if (v >= 12) return '#047857';
    if (v >= 8) return '#34D399';
    if (v >= 5) return '#A7F3D0';
    return '#ECFDF5';
  }
  if (metric === 'buddhist') {
    const v = pc?.buddhist_pct ?? 0;
    if (v >= 12) return '#1E3A8A';
    if (v >= 8) return '#1D4ED8';
    if (v >= 5) return '#60A5FA';
    if (v >= 2) return '#BFDBFE';
    return '#EFF6FF';
  }
  if (metric === 'farm') {
    const v = pc?.farm_worker_pct_workers ?? 0;
    if (v >= 75) return '#713F12';
    if (v >= 65) return '#A16207';
    if (v >= 50) return '#EAB308';
    if (v >= 30) return '#FEF08A';
    return '#F8FAFC';
  }
  if (metric === 'lpg') {
    const v = pc?.lpg_png_hh_pct ?? 0;
    if (v >= 60) return '#0F766E';
    if (v >= 45) return '#0D9488';
    if (v >= 30) return '#5EEAD4';
    if (v >= 20) return '#CCFBF1';
    return '#FEF3C7';
  }
  const v = dm?.sex_ratio ?? 0;
  if (v >= 990) return '#0F766E';
  if (v >= 950) return '#5EEAD4';
  if (v >= 920) return '#E2E8F0';
  return '#FDBA74';
}

export const MH_CITY_LABELS_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [
    ['Mumbai', 72.8777, 19.076],
    ['Pune', 73.8567, 18.5204],
    ['Nagpur', 79.0882, 21.1458],
    ['Nashik', 73.7898, 19.9975],
    ['Sambhajinagar', 75.3433, 19.8762],
    ['Solapur', 75.9064, 17.6599],
    ['Kolhapur', 74.2433, 16.705],
    ['Amravati', 77.7796, 20.9374],
    ['Nanded', 77.321, 19.1383],
    ['Jalgaon', 75.5626, 21.0077],
    ['Ratnagiri', 73.312, 16.9902],
  ].map(([name, lon, lat]) => ({
    type: 'Feature' as const,
    properties: { name },
    geometry: { type: 'Point' as const, coordinates: [lon as number, lat as number] },
  })),
};

export const REGION_STYLE_PALETTE: Record<string, string> = {
  'Western Maharashtra': '#496B58', // Forest
  Vidarbha: '#A58A52', // Brass
  Marathwada: '#4338CA',
  'Konkan and Mumbai MMR': '#A94332', // Vermilion
  'North Maharashtra': '#475569',
};

export function createBaseStyle(theme: MapThemeId): StyleSpecification {
  const t = MAP_THEMES[theme];
  return {
    version: 8,
    name: `SattaGraph Observatory (${theme})`,
    sources: {},
    layers: [
      {
        id: 'background',
        type: 'background',
        paint: { 'background-color': t.bg },
      },
    ],
  };
}

export const STRONGHOLD_PALETTE: Record<number, { color: string; label: string }> = {
  0: { color: '#2F5D4B', label: '0 flips · Fortress' },
  1: { color: '#84A999', label: '1 flip · Leaning' },
  2: { color: '#C7A963', label: '2 flips · Competitive' },
  3: { color: '#A94332', label: '3 flips · Volatile' },
};

export interface AcStyleArgs {
  layer: MapLayerId;
  seatsByKey: Map<string, SeatResult>;
  filterParty: string | null;
  hasSwing: boolean;
  closeThresh: 3 | 5;
  hubMap: Map<string, { count: number; ministers: string[] }>;
  cmHomeRegion: string;
  strongholdMap?: Map<string, StrongholdSeatRow>;
  isPost2008?: boolean;
  focusedDistrict?: string | null;
  partyMap: Map<string, PartyInfo>;
  theme: MapThemeTokens;
}

/**
 * Return a new GeoJSON FeatureCollection with computed editorial paint properties
 * while preserving original feature IDs for MapLibre GPU feature-state hover/selection.
 */
export function buildStyledAcGeoJson(rawGeoJson: any, args: AcStyleArgs): any {
  const {
    layer,
    seatsByKey,
    filterParty,
    hasSwing,
    closeThresh,
    hubMap,
    cmHomeRegion,
    strongholdMap,
    isPost2008,
    focusedDistrict,
    partyMap,
    theme,
  } = args;
  return {
    type: 'FeatureCollection',
    features: (rawGeoJson?.features || []).map((feat: any) => {
      const acKey = feat.properties?.ac_key as string;
      const seat = seatsByKey.get(acKey);
      const seatDist = seat?.district || feat.properties?.district || null;
      const outOfFocus = Boolean(focusedDistrict && seatDist !== focusedDistrict);
      let fill = theme.neutralFill;
      let opacity = 0.35;
      let isClose = false;

      if (filterParty && seat && seat.winner_party !== filterParty) {
        fill = theme.dimFill;
        opacity = 0.38;
      } else if (layer === 'strongholds') {
        const sh = isPost2008 ? strongholdMap?.get(acKey) : undefined;
        if (sh) {
          const flips = Math.min(3, Math.max(0, sh.flips));
          fill = STRONGHOLD_PALETTE[flips]?.color || theme.neutralFill;
          opacity = 0.9;
          isClose = sh.flips >= 3;
        } else {
          fill = theme.neutralFill;
          opacity = 0.55;
        }
      } else if (layer === 'cabinet') {
        const hCnt = seat?.district ? hubMap.get(seat.district)?.count ?? 0 : 0;
        fill = hCnt >= 3 ? '#A94332' : hCnt >= 1 ? '#D6A49A' : theme.neutralFill;
        opacity = hCnt >= 1 ? 0.78 : 0.55;
      } else if (layer === 'kingmakers') {
        fill = (seat?.region && REGION_STYLE_PALETTE[seat.region]) || theme.neutralFill;
        opacity = seat?.region === cmHomeRegion ? 0.72 : 0.3;
      } else if (layer === 'swing') {
        if (!hasSwing) {
          fill = theme.neutralFill;
          opacity = 0.65;
        } else {
          fill = swingColor(seat?.nda_vote_pct_change_pp);
          opacity = 0.88;
          isClose = seat?.margin_pct != null && seat.margin_pct < closeThresh;
        }
      } else if (seat) {
        const vs = seat.winner_vote_pct ?? 40;
        fill = partyColor(seat.winner_party, partyMap);
        opacity = Math.max(0.32, Math.min(0.95, 0.28 + (vs - 20) / 55));
      }

      if (outOfFocus) {
        opacity = Math.min(opacity, 0.14);
        isClose = false;
      }

      return {
        type: 'Feature',
        id: acKey,
        geometry: feat.geometry,
        properties: {
          ...feat.properties,
          _fill: fill,
          _opacity: opacity,
          _close: isClose ? 1 : 0,
        },
      };
    }),
  };
}

export function buildStyledDistrictGeoJson(
  distGeoJson: any,
  metric: ContextMetricId,
  distDemoMap: Map<string, DistrictDemoRow>,
  pcaMap: Map<string, CensusPcaDistrict>,
  sugarMap: Map<string, { factories: number; total_tcd: number }>,
  theme: MapThemeTokens,
  hasPolygons: boolean
): any {
  return {
    type: 'FeatureCollection',
    features: (distGeoJson?.features || []).map((feat: any) => {
      const dname = feat.properties?.district as string;
      const fill = hasPolygons
        ? contextDistrictColor(metric, dname, distDemoMap, pcaMap, sugarMap, theme.neutralFill)
        : theme.neutralFill;
      return {
        type: 'Feature',
        id: dname,
        geometry: feat.geometry,
        properties: {
          ...feat.properties,
          _fill: fill,
          _opacity: hasPolygons ? 0.88 : 0.45,
        },
      };
    }),
  };
}

export interface DistrictAggSummary {
  district: string;
  total: number;
  leadParty: string | null;
  leadSeats: number;
  partyCounts: { party: string; seats: number }[];
  avgTurnout: number | null;
  avgSwing: number | null;
  avgFlips: number | null;
}

export function buildDistrictOverviewGeoJson(
  distGeoJson: any,
  args: {
    layer: MapLayerId;
    distSummaryMap: Map<string, DistrictAggSummary>;
    hubMap: Map<string, { count: number; ministers: string[] }>;
    cmHomeRegion: string;
    contextMetric: ContextMetricId;
    distDemoMap: Map<string, DistrictDemoRow>;
    pcaMap: Map<string, CensusPcaDistrict>;
    sugarMap: Map<string, { factories: number; total_tcd: number }>;
    partyMap: Map<string, PartyInfo>;
    theme: MapThemeTokens;
    hasPolygons: boolean;
  }
): any {
  const {
    layer,
    distSummaryMap,
    hubMap,
    cmHomeRegion,
    contextMetric,
    distDemoMap,
    pcaMap,
    sugarMap,
    partyMap,
    theme,
    hasPolygons,
  } = args;
  return {
    type: 'FeatureCollection',
    features: (distGeoJson?.features || []).map((feat: any) => {
      const dname = feat.properties?.district as string;
      const ds = distSummaryMap.get(dname);
      let fill = theme.neutralFill;
      let opacity = 0.72;

      if (layer === 'context' || !hasPolygons) {
        fill = hasPolygons
          ? contextDistrictColor(contextMetric, dname, distDemoMap, pcaMap, sugarMap, theme.neutralFill)
          : theme.neutralFill;
        opacity = hasPolygons ? 0.88 : 0.45;
      } else if (layer === 'cabinet') {
        const hCnt = hubMap.get(dname)?.count ?? 0;
        fill = hCnt >= 3 ? '#A94332' : hCnt >= 1 ? '#D6A49A' : theme.neutralFill;
        opacity = hCnt >= 1 ? 0.82 : 0.58;
      } else if (layer === 'kingmakers') {
        const reg = feat.properties?.region as string;
        fill = (reg && REGION_STYLE_PALETTE[reg]) || theme.neutralFill;
        opacity = reg === cmHomeRegion ? 0.78 : 0.34;
      } else if (layer === 'swing') {
        fill = ds?.avgSwing != null ? swingColor(ds.avgSwing) : theme.neutralFill;
        opacity = 0.88;
      } else if (layer === 'strongholds') {
        if (ds?.avgFlips != null) {
          const fl = Math.min(3, Math.max(0, Math.round(ds.avgFlips)));
          fill = STRONGHOLD_PALETTE[fl]?.color || theme.neutralFill;
          opacity = 0.88;
        }
      } else if (ds?.leadParty) {
        const share = ds.total > 0 ? ds.leadSeats / ds.total : 0.5;
        fill = partyColor(ds.leadParty, partyMap);
        opacity = Math.max(0.38, Math.min(0.95, 0.34 + share * 0.62));
      }

      return {
        type: 'Feature',
        id: dname,
        geometry: feat.geometry,
        properties: {
          ...feat.properties,
          _fill: fill,
          _opacity: opacity,
          _seat_count: ds?.total ?? 0,
        },
      };
    }),
  };
}

export function getFeatureBounds(feature: any): [[number, number], [number, number]] | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const walk = (coords: any) => {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      if (coords[0] < minX) minX = coords[0];
      if (coords[0] > maxX) maxX = coords[0];
      if (coords[1] < minY) minY = coords[1];
      if (coords[1] > maxY) maxY = coords[1];
      return;
    }
    for (const c of coords) walk(c);
  };
  walk(feature?.geometry?.coordinates);
  if (!Number.isFinite(minX)) return null;
  return [
    [minX, minY],
    [maxX, maxY],
  ];
}
