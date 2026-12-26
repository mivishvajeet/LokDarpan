import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
  Star,
  X,
} from 'lucide-react';
import {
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
  SugarEconomyBundle,
  YearBundle,
} from '../types';
import {
  ELECTION_YEARS,
  REGIONS,
  fmtNum,
  fmtPct,
  partyColor,
  partyGlyph,
  swingColor,
} from '../lib/constants';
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
  yearData: YearBundle | null;
  loading: boolean;
  error: string | null;
}

const SLIDER_STEPS: (number | 'current')[] = [...ELECTION_YEARS, 'current'];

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
  yearData,
  loading,
  error,
}) => {
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const [playing, setPlaying] = useState(false);
  const [contextMetric, setContextMetric] = useState<
    'literacy' | 'urban' | 'sc' | 'st' | 'muslim' | 'buddhist' | 'farm' | 'lpg' | 'sex_ratio' | 'sugar'
  >('literacy');
  const [closeThresh, setCloseThresh] = useState<3 | 5>(5);
  const [selectedMinistryId, setSelectedMinistryId] = useState<string>('2024');

  const effectiveYear = selectedYear === 'current' ? 2024 : selectedYear;
  const isCurrent = selectedYear === 'current';
  const hasPolygons = effectiveYear >= 1978;
  const activeGeoJson = effectiveYear >= 2009 ? acGeoJson : pre2008GeoJson;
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

  // Auto-play slider (respects prefers-reduced-motion)
  useEffect(() => {
    if (!playing) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setInterval(() => {
      const idx = SLIDER_STEPS.indexOf(selectedYear);
      const next = SLIDER_STEPS[(idx + 1) % SLIDER_STEPS.length];
      onYearChange(next);
    }, reduced ? 2400 : 1600);
    return () => window.clearInterval(t);
  }, [playing, selectedYear, onYearChange]);

  const seatsByKey = useMemo(() => {
    const m = new Map<string, SeatResult>();
    yearData?.seats.forEach((s) => m.set(s.ac_key, s));
    return m;
  }, [yearData]);

  // Active ministers (as of Dec 2026)
  const activeMinisters = useMemo(
    () => cabinets.cabinet_2024_2026.filter((c) => !c.term_end),
    [cabinets]
  );
  const mlcMinisters = useMemo(
    () => activeMinisters.filter((c) => c.is_mlc === 1),
    [activeMinisters]
  );
  const ministerDistrictSet = useMemo(
    () => new Set(activeMinisters.map((c) => c.home_district).filter(Boolean)),
    [activeMinisters]
  );
  const districtsWithoutMinister = useMemo(() => {
    if (layer !== 'cabinet') return [];
    const all = meta.districts.map((d) => d.district);
    return all.filter((d) => !ministerDistrictSet.has(d));
  }, [layer, meta.districts, ministerDistrictSet]);

  // Regional stats for Kingmakers layer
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

  // Init Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: [19.45, 76.2],
      zoom: 6,
      minZoom: 5,
      maxZoom: 12,
      zoomControl: false,
      attributionControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    overlayGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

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

  const activeMinistry = useMemo(() => {
    const list = cabinetsTimeline?.ministries || [];
    return list.find((m) => m.id === selectedMinistryId) || list[list.length - 1] || null;
  }, [cabinetsTimeline, selectedMinistryId]);

  const hubMap = useMemo(() => {
    const m = new Map<string, { count: number; ministers: string[] }>();
    if (activeMinistry) {
      activeMinistry.by_district.forEach((d) => m.set(d.district, d));
    } else {
      fadnavis3Full?.ministers_by_district.forEach((d) => m.set(d.district, d));
    }
    return m;
  }, [activeMinistry, fadnavis3Full]);

  const guardianMap = useMemo(() => {
    const m = new Map<string, { minister: string; party: string | null }>();
    fadnavis3Full?.guardian_ministers.forEach((g) => m.set(g.district, g));
    return m;
  }, [fadnavis3Full]);

  // Re-render layers when data, year, layer, or filters change
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group || !activeGeoJson || !distGeoJson) return;
    group.clearLayers();

    // Context choropleth layer (10 official Census 2011 PCA / Sugar Belt district overlays)
    if (layer === 'context') {
      const ctxColor = (dname: string) => {
        if (contextMetric === 'sugar') {
          const n = sugarMap.get(dname)?.factories || 0;
          if (n >= 20) return '#7C2D12';
          if (n >= 10) return '#B45309';
          if (n >= 5) return '#D97706';
          if (n >= 1) return '#FCD34D';
          return '#F1EFEA';
        }
        const dm = distDemoMap.get(dname);
        const pc = pcaMap.get(dname);
        if (contextMetric === 'literacy') {
          const v = dm?.literacy_pct ?? 0;
          if (v >= 88) return '#0F766E';
          if (v >= 84) return '#14B8A6';
          if (v >= 79) return '#5EEAD4';
          if (v >= 74) return '#CCFBF1';
          return '#FEF3C7';
        }
        if (contextMetric === 'urban') {
          const v = dm?.urban_pct ?? 0;
          if (v >= 65) return '#312E81';
          if (v >= 40) return '#4338CA';
          if (v >= 25) return '#818CF8';
          if (v >= 15) return '#C7D2FE';
          return '#EEF2FF';
        }
        if (contextMetric === 'sc') {
          const v = pc?.sc_pct ?? 0;
          if (v >= 16) return '#581C87';
          if (v >= 13) return '#7E22CE';
          if (v >= 10) return '#A855F7';
          if (v >= 7) return '#D8B4FE';
          return '#F3E8FF';
        }
        if (contextMetric === 'st') {
          const v = pc?.st_pct ?? 0;
          if (v >= 30) return '#7C2D12';
          if (v >= 15) return '#C2410C';
          if (v >= 8) return '#FB923C';
          if (v >= 3) return '#FED7AA';
          return '#FFF7ED';
        }
        if (contextMetric === 'muslim') {
          const v = pc?.muslim_pct ?? 0;
          if (v >= 16) return '#064E3B';
          if (v >= 12) return '#047857';
          if (v >= 8) return '#34D399';
          if (v >= 5) return '#A7F3D0';
          return '#ECFDF5';
        }
        if (contextMetric === 'buddhist') {
          const v = pc?.buddhist_pct ?? 0;
          if (v >= 12) return '#1E3A8A';
          if (v >= 8) return '#1D4ED8';
          if (v >= 5) return '#60A5FA';
          if (v >= 2) return '#BFDBFE';
          return '#EFF6FF';
        }
        if (contextMetric === 'farm') {
          const v = pc?.farm_worker_pct_workers ?? 0;
          if (v >= 75) return '#713F12';
          if (v >= 65) return '#A16207';
          if (v >= 50) return '#EAB308';
          if (v >= 30) return '#FEF08A';
          return '#F8FAFC';
        }
        if (contextMetric === 'lpg') {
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
      };

      L.geoJSON(distGeoJson, {
        style: (f) => ({
          fillColor: ctxColor(f?.properties?.district),
          fillOpacity: 0.88,
          color: '#FFFFFF',
          weight: 1.1,
        }),
        onEachFeature: (f, lyr) => {
          const dname = f?.properties?.district as string;
          const dm = distDemoMap.get(dname);
          const pc = pcaMap.get(dname);
          const sg = sugarMap.get(dname);
          const gm = guardianMap.get(dname);
          lyr.bindTooltip(
            `<div style="min-width:190px">
              <div style="font-weight:700">${dname}</div>
              <div style="font-size:11px;color:#52504A">${f.properties.region}</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:10.5px;margin-top:4px;line-height:1.45">
                Pop 2011: ${dm?.population_2011?.toLocaleString('en-IN') ?? 'N/A'}<br/>
                Literacy: ${dm?.literacy_pct ?? 'N/A'}% · Urban: ${dm?.urban_pct ?? 'N/A'}%<br/>
                SC: ${pc?.sc_pct ?? '—'}% · ST: ${pc?.st_pct ?? '—'}% · Bud: ${pc?.buddhist_pct ?? '—'}%<br/>
                Muslim: ${pc?.muslim_pct ?? '—'}% · Farm: ${pc?.farm_worker_pct_workers ?? '—'}%<br/>
                LPG/PNG: ${pc?.lpg_png_hh_pct ?? '—'}% · Sex ratio: ${dm?.sex_ratio ?? 'N/A'}<br/>
                Sugar mills: <strong>${sg?.factories ?? 0}</strong> (${sg?.total_tcd?.toLocaleString('en-IN') ?? 0} TCD)
                ${gm ? `<br/>Guardian Min: ${gm.minister}` : ''}
              </div>
            </div>`,
            { className: 'sg-tooltip', sticky: true }
          );
        },
      }).addTo(group);
    } else if (hasPolygons) {
      const geoLayer = L.geoJSON(activeGeoJson, {
        style: (feat) => {
          const acKey = feat?.properties?.ac_key as string;
          const seat = seatsByKey.get(acKey);
          const isSelected = acKey === selectedSeatKey;

          if (filterParty && seat && seat.winner_party !== filterParty) {
            return {
              fillColor: '#E2E8F0',
              fillOpacity: 0.35,
              color: '#CBD5E1',
              weight: 0.5,
            };
          }

          if (layer === 'cabinet') {
            const hCnt = seat?.district ? hubMap.get(seat.district)?.count ?? 0 : 0;
            const fill = hCnt >= 3 ? '#C7D2FE' : hCnt >= 1 ? '#E0E7FF' : '#F1EFEA';
            return {
              fillColor: fill,
              fillOpacity: hCnt >= 1 ? 0.78 : 0.48,
              color: isSelected ? '#141414' : '#94A3B8',
              weight: isSelected ? 2.2 : 0.55,
            };
          }

          if (layer === 'kingmakers') {
            const isCmReg = seat?.region === electionMeta.cm_home_region;
            const regPalette: Record<string, string> = {
              'Western Maharashtra': '#0F766E',
              Vidarbha: '#D97706',
              Marathwada: '#4338CA',
              'Konkan and Mumbai MMR': '#B45309',
              'North Maharashtra': '#475569',
            };
            return {
              fillColor: (seat?.region && regPalette[seat.region]) || '#CBD5E1',
              fillOpacity: isCmReg ? 0.62 : 0.28,
              color: isSelected ? '#0F172A' : '#FFFFFF',
              weight: isSelected ? 2.2 : 0.6,
            };
          }

          if (layer === 'swing') {
            if (!yearData?.has_swing) {
              return { fillColor: '#E2E8F0', fillOpacity: 0.6, color: '#94A3B8', weight: 0.6 };
            }
            const chg = seat?.nda_vote_pct_change_pp;
            const isClose = seat?.margin_pct != null && seat.margin_pct < closeThresh;
            return {
              fillColor: swingColor(chg),
              fillOpacity: 0.85,
              color: isSelected ? '#141414' : isClose ? '#141414' : '#FFFFFF',
              weight: isSelected ? 2.4 : isClose ? 1.6 : 0.5,
              dashArray: isClose && !isSelected ? '3,2' : undefined,
            };
          }

          // Default: Party & Vote Share
          const vs = seat?.winner_vote_pct ?? 40;
          const opacity = Math.max(0.28, Math.min(0.95, 0.25 + (vs - 20) / 55));
          return {
            fillColor: partyColor(seat?.winner_party, partyMap),
            fillOpacity: seat ? opacity : 0.2,
            color: isSelected ? '#0F172A' : '#FFFFFF',
            weight: isSelected ? 2.4 : 0.55,
          };
        },
        onEachFeature: (feat, lyr) => {
          const acKey = feat?.properties?.ac_key as string;
          const seat = seatsByKey.get(acKey);
          const name = seat?.ac_name || feat?.properties?.ac_name;
          const dist = seat?.district || feat?.properties?.district;
          const html = seat
            ? `<div style="min-width:170px">
                <div style="font-weight:700;font-size:12px">${name} <span style="color:#64748B;font-weight:500">#${seat.ac_no}</span></div>
                <div style="font-size:11px;color:#475569;margin-bottom:4px">${dist} · ${seat.region}</div>
                <div style="display:flex;align-items:center;gap:5px;font-size:11px">
                  <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${partyColor(seat.winner_party, partyMap)}"></span>
                  <strong>${seat.winner_party}</strong> · ${seat.winner_name}
                </div>
                <div style="font-size:11px;font-family:'JetBrains Mono',monospace;margin-top:3px;color:#0F172A">
                  Share ${fmtPct(seat.winner_vote_pct)} · Margin ${fmtPct(seat.margin_pct)}
                  ${layer === 'swing' && seat.nda_vote_pct_change_pp != null ? `<br/>NDA swing: ${seat.nda_vote_pct_change_pp > 0 ? '+' : ''}${seat.nda_vote_pct_change_pp.toFixed(1)} pp` : ''}
                  ${seat.close_margin_under_3pct === 1 && layer === 'swing' ? ' · <strong>&lt;3%</strong>' : ''}
                </div>
              </div>`
            : `<strong>${name}</strong><br/>No result loaded`;
          lyr.bindTooltip(html, { className: 'sg-tooltip', sticky: true, direction: 'top' });
          lyr.on({
            mouseover: (e) => {
              const target = e.target as L.Path;
              target.setStyle({ weight: 2, color: '#0F172A' });
            },
            mouseout: (e) => {
              geoLayer.resetStyle(e.target as L.Layer);
            },
            click: () => {
              if (seat) onSelectSeat(seat);
            },
          });
        },
      });
      geoLayer.addTo(group);

      // Region boundary overlay (subtle dark outline)
      if (regionGeoJson) {
        L.geoJSON(regionGeoJson, {
          interactive: false,
          style: {
            fill: false,
            color: layer === 'kingmakers' ? '#0F172A' : '#334155',
            weight: layer === 'kingmakers' ? 1.8 : 1.0,
            opacity: layer === 'kingmakers' ? 0.65 : 0.35,
          },
        }).addTo(group);
      }

      // Layer C: CM star & Cabinet minister pins
      if (layer === 'cabinet') {
        activeMinisters.forEach((m) => {
          if (m.is_mlc === 1 || !m.home_ac_key) return;
          const seat = seatsByKey.get(m.home_ac_key);
          if (!seat || seat.centroid_lat == null || seat.centroid_lon == null) return;
          if (m.minister_rank === 'CM') {
            const starIcon = L.divIcon({
              className: '',
              html: `<div style="width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:999px;background:#0F172A;color:#FBBF24;border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.35);font-size:15px;">★</div>`,
              iconSize: [26, 26],
              iconAnchor: [13, 13],
            });
            L.marker([seat.centroid_lat, seat.centroid_lon], { icon: starIcon })
              .bindTooltip(
                `<strong>★ ${m.minister_name}</strong> (CM · ${m.party})<br/>${m.home_ac_name} · ${m.home_region}<br/>Weight: ${m.portfolio_weight} (sum: ${m.sum_portfolio_weight})`,
                { className: 'sg-tooltip' }
              )
              .on('click', () => onSelectSeat(seat))
              .addTo(group);
          } else {
            const r = m.portfolio_weight === 3 ? 11 : m.portfolio_weight === 2 ? 8 : 5.5;
            L.circleMarker([seat.centroid_lat, seat.centroid_lon], {
              radius: r,
              fillColor: partyColor(m.party, partyMap),
              fillOpacity: 0.92,
              color: '#FFFFFF',
              weight: 1.8,
            })
              .bindTooltip(
                `<strong>${m.minister_name}</strong> (${m.minister_rank} · ${m.party})<br/>${m.home_ac_name} · ${m.home_district}<br/>${m.portfolios_held}<br/><strong>Portfolio Weight: ${m.portfolio_weight}</strong>`,
                { className: 'sg-tooltip' }
              )
              .on('click', () => onSelectSeat(seat))
              .addTo(group);
          }
        });
      }

      // Layer D: Regional Kingmakers callouts
      if (layer === 'kingmakers' && regionGeoJson) {
        regionGeoJson.features.forEach((f: any) => {
          const rName = f.properties.region as string;
          const st = regionalStats.get(rName) || { total: 0, ruling: 0 };
          const isCmReg = rName === electionMeta.cm_home_region;
          const icon = L.divIcon({
            className: '',
            html: `<div style="transform:translate(-50%,-50%);background:${isCmReg ? '#0F172A' : 'rgba(255,255,255,0.96)'};color:${isCmReg ? '#FFFFFF' : '#0F172A'};border:1.5px solid ${isCmReg ? '#0F172A' : '#CBD5E1'};border-radius:8px;padding:4px 8px;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.14);font-size:11px;line-height:1.25;text-align:center">
              <div style="font-weight:700">${rName.replace(' and Mumbai MMR', ' & MMR')}${isCmReg ? ' ★' : ''}</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:11px;opacity:${isCmReg ? 0.92 : 0.78}">${st.ruling} / ${st.total} coalition</div>
            </div>`,
            iconSize: [0, 0],
          });
          L.marker([f.properties.lat, f.properties.lon], { icon, interactive: false }).addTo(group);
        });
      }
    } else {
      // Pre-2009: show clean Census 2011 district context outline
      L.geoJSON(distGeoJson, {
        style: {
          fillColor: '#E2E8F0',
          fillOpacity: 0.45,
          color: '#64748B',
          weight: 0.8,
        },
        onEachFeature: (feat, lyr) => {
          lyr.bindTooltip(
            `<strong>${feat.properties.district}</strong> (${feat.properties.region})<br/><span style="color:#64748B">Pre-1978 AC polygons unavailable</span>`,
            { className: 'sg-tooltip' }
          );
        },
      }).addTo(group);
    }

    // Subtle editorial city reference markers (helps orient instantly on every layer)
    const cities: [string, number, number][] = [
      ['Mumbai', 19.076, 72.8777],
      ['Pune', 18.5204, 73.8567],
      ['Nagpur', 21.1458, 79.0882],
      ['Nashik', 19.9975, 73.7898],
      ['Sambhajinagar', 19.8762, 75.3433],
      ['Solapur', 17.6599, 75.9064],
      ['Kolhapur', 16.705, 74.2433],
      ['Amravati', 20.9374, 77.7796],
      ['Nanded', 19.1383, 77.321],
      ['Jalgaon', 21.0077, 75.5626],
      ['Ratnagiri', 16.9902, 73.312],
    ];
    cities.forEach(([nm, lat, lon]) => {
      L.marker([lat, lon], {
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div style="transform:translate(-50%,-50%);display:flex;align-items:center;gap:3px;pointer-events:none;white-space:nowrap">
            <span style="width:4px;height:4px;border-radius:999px;background:#141414;border:1px solid #fff"></span>
            <span style="font-size:9px;font-weight:700;color:#141414;text-shadow:0 0 3px #fff,0 0 3px #fff;letter-spacing:0.02em">${nm}</span>
          </div>`,
          iconSize: [0, 0],
        }),
      }).addTo(group);
    });
  }, [
    acGeoJson,
    pre2008GeoJson,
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
    guardianMap,
    seatsByKey,
    selectedSeatKey,
    filterParty,
    yearData,
    activeMinisters,
    ministerDistrictSet,
    regionalStats,
    electionMeta,
    partyMap,
    onSelectSeat,
  ]);

  const sliderIndex = SLIDER_STEPS.indexOf(selectedYear);

  return (
    <div className="relative h-[calc(100vh-56px)] min-h-[560px] w-full overflow-hidden bg-[#F1F5F9]">
      {/* Leaflet Canvas */}
      <div ref={mapElRef} className="h-full w-full" aria-label="Maharashtra constituency map" />

      {/* Pre-2009 Historical Seat Tile Grid Overlay */}
      {!hasPolygons && yearData && (
        <div className="pointer-events-auto fixed md:absolute inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 top-[156px] md:top-[76px] bottom-[96px] z-[600] flex w-auto md:w-[min(860px,calc(100%-360px))] flex-col overflow-hidden rounded-xl border border-[#CBD5E1] bg-white/95 shadow-xl backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-amber-50/90 px-4 py-2.5">
            <div>
              <div className="text-[12px] font-semibold text-amber-950">
                Historical Seat Grid — {effectiveYear} Assembly ({electionMeta.house_size} seats · {electionMeta.era} boundaries)
              </div>
              <div className="text-[11px] text-amber-900">
                No open pre-2008 constituency polygon shapefile exists for Maharashtra. Showing all {yearData.seats.length} verified seats in exact AC order.
              </div>
            </div>
            <SourceTag label="DataMeet ECI Archive" url="https://github.com/datameet/india-election-data" kind="official" />
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <div className="grid grid-cols-12 sm:grid-cols-16 md:grid-cols-18 gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))' }}>
              {yearData.seats.map((s) => {
                const dim = filterParty && s.winner_party !== filterParty;
                return (
                  <button
                    key={s.ac_key}
                    onClick={() => onSelectSeat(s)}
                    title={`AC ${s.ac_no}: ${s.ac_name} — ${s.winner_party} (${s.winner_name}), ${fmtPct(s.winner_vote_pct)}`}
                    className={`flex h-9 flex-col items-center justify-center rounded text-[9px] font-semibold leading-none transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                      selectedSeatKey === s.ac_key ? 'ring-2 ring-[#0F172A]' : ''
                    }`}
                    style={{
                      backgroundColor: dim ? '#E2E8F0' : partyColor(s.winner_party, partyMap),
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

      {/* Top-Left: Story Views + 4 Mutually Exclusive Layers */}
      <div className="absolute left-3 top-3 z-[700] flex flex-col gap-2 max-w-[245px]">
        <div className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 p-2 shadow-sm backdrop-blur-sm">
          <div className="mb-1 px-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-[#52504A]">
            Quick Story Views
          </div>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['2024', 2024, 'party'],
                ['2019', 2019, 'party'],
                ['1995 Yuti', 1995, 'party'],
                ['1980 Wave', 1980, 'party'],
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
                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                  selectedYear === yr && layer === lyr
                    ? 'border-[#141414] bg-[#141414] text-[#FAF9F6]'
                    : 'border-[#D6D3CB] bg-white text-[#141414] hover:border-[#141414]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 p-2 shadow-sm backdrop-blur-sm">
          <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-[#52504A]">
            <Layers className="h-3 w-3" /> Map Layer
          </div>
          <div className="flex flex-col gap-0.5">
            {(
              [
                ['party', 'Party & Vote Share'],
                ['swing', 'Swing & Close Seats'],
                ['cabinet', 'CM, Ministers & Hubs'],
                ['kingmakers', 'Regional Kingmakers'],
                ['context', 'Census & Sugar Belt'],
              ] as [MapLayerId, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => onLayerChange(id)}
                className={`rounded-md px-2 py-1.5 text-left text-[12px] font-medium transition-colors ${
                  layer === id
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Active Party Filter Pill */}
        {filterParty && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] shadow-sm">
            <span className="flex items-center gap-1.5 font-medium text-[#0F172A]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: partyColor(filterParty, partyMap) }} />
              Filtered: {filterParty}
            </span>
            <button onClick={onClearFilterParty} className="text-slate-400 hover:text-slate-800" aria-label="Clear party filter">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Contextual Legend */}
        <div className="hidden sm:block rounded-lg border border-[#E2E8F0] bg-white/95 px-2.5 py-2 text-[11px] shadow-sm backdrop-blur-sm">
          {layer === 'party' && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#475569]">Parties (opacity = vote %)</div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                {['BJP', 'INC', 'SHS', 'SS-UBT', 'NCP', 'NCP-SP', 'PWPI', 'IND'].map((p) => (
                  <span key={p} className="flex items-center gap-1 text-[11px] text-[#0F172A]">
                    <span className="inline-block h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: partyColor(p, partyMap) }} />
                    <span>{partyGlyph(p, partyMap)} {p}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {layer === 'swing' && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-[#475569]">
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
                    {['#C2410C', '#FB923C', '#FED7AA', '#F1F5F9', '#99F6E4', '#2DD4BF', '#0F766E'].map((c) => (
                      <span key={c} className="flex-1" style={{ backgroundColor: c }} />
                    ))}
                  </div>
                  <div className="flex justify-between text-[10px] tabular text-[#475569]">
                    <span>−15pp</span>
                    <span>0</span>
                    <span>+15pp</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-[#52504A]">Dashed = margin &lt;{closeThresh}%</span>
                    <button
                      onClick={() => setCloseThresh((t) => (t === 5 ? 3 : 5))}
                      className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-1.5 py-0.5 text-[9px] font-semibold"
                    >
                      Toggle {closeThresh === 5 ? '<3%' : '<5%'}
                    </button>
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
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    onClick={() => setContextMetric(k)}
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                      contextMetric === k ? 'border-[#141414] bg-[#141414] text-white' : 'border-[#D6D3CB] bg-white text-[#141414]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 pt-0.5">
                {({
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
                }[contextMetric]).map((col, idx) => (
                  <span key={idx} className="h-2 flex-1 rounded-sm" style={{ backgroundColor: col }} />
                ))}
              </div>
              <div className="text-[10px] text-[#52504A]">
                {contextMetric === 'sugar'
                  ? 'Low → High · 252 mills · mahasugar.in'
                  : 'Low → High · Census 2011 PCA (district level)'}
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
                          ? 'border-[#141414] bg-[#141414] text-white'
                          : 'border-[#D6D3CB] bg-white text-[#141414]'
                      }`}
                    >
                      {min.id === '2014' ? '14 Fad-1' : min.id === '2019' ? '19 MVA' : min.id === '2022' ? '22 Shinde' : '24 Fad-3'}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5 text-[#141414]">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-slate-900" /> CM home seat
              </div>
              <div className="text-[10px] text-[#52504A]">
                Dark indigo = 3+ minister hubs · Grey = 0 ministers.
              </div>
              {activeMinistry && activeMinistry.zero_districts.length > 0 && (
                <div className="border-t border-[#D6D3CB] pt-1 text-[10px] text-[#52504A]">
                  <strong>{activeMinistry.zero_districts.length} Zero-Minister districts:</strong>{' '}
                  {activeMinistry.zero_districts.slice(0, 7).join(', ')}…
                </div>
              )}
            </div>
          )}
          {layer === 'kingmakers' && (
            <div className="space-y-1 text-[11px] text-[#475569]">
              <div className="text-[10px] font-semibold uppercase tracking-wide">CM home region highlighted ★</div>
              <div>Labels show ruling-coalition seats / total region seats (2009+).</div>
            </div>
          )}
        </div>
      </div>

      {/* Top-Right: Compact 3-Item Scoreboard */}
      <div className="absolute right-3 top-3 z-[700] flex flex-col items-end gap-2">
        <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] rounded-lg border border-[#E2E8F0] bg-white/95 shadow-sm backdrop-blur-sm max-w-[440px]">
          <div className="px-2.5 md:px-3 py-2">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#475569]">Ruling Alliance</div>
            <div className="mt-0.5 text-[13px] md:text-[14px] font-bold tabular text-[#0F172A]">
              {electionMeta.coalition_seats ?? '—'} / {electionMeta.house_size}
            </div>
            <div className="truncate max-w-[115px] text-[10px] text-[#475569]">{electionMeta.ruling_alliance}</div>
          </div>
          <div className="px-2.5 md:px-3 py-2">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#475569]">Chief Minister</div>
            <div className="mt-0.5 truncate max-w-[130px] text-[12px] md:text-[13px] font-bold text-[#0F172A]">
              {electionMeta.cm_post_election}
            </div>
            <div className="truncate max-w-[130px] text-[10px] text-[#475569]">{electionMeta.cm_home_region}</div>
          </div>
          <div className="px-2.5 md:px-3 py-2">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-[#475569]">Turnout</div>
            <div className="mt-0.5 text-[13px] md:text-[14px] font-bold tabular text-[#0F172A]">
              {fmtPct(electionMeta.statewide_turnout_pct, 2)}
            </div>
            <div className="text-[10px] text-[#475569] tabular">{isCurrent ? `As of ${cabinets.as_of_date}` : `${effectiveYear} ECI`}</div>
          </div>
        </div>
        <SourceTag
          label={isCurrent ? `Cabinet as of ${cabinets.as_of_date}` : effectiveYear >= 2009 ? 'DataMeet CC BY 2.5 + TCPD/ECI' : effectiveYear >= 1978 ? 'TCPD pre2008Maps + TCPD AE' : 'TCPD AE (1962–1972 Grid)'}
          url={effectiveYear >= 2009 ? 'https://github.com/datameet/maps' : 'https://github.com/tcpd/pre2008Maps'}
          kind="official"
        />
        {hemicycleCounts.length > 0 && (
          <div className="hidden lg:block w-[225px] rounded-md border border-[#D6D3CB] bg-[#FAF9F6]/95 px-2 pt-2 pb-1 shadow-sm backdrop-blur-sm">
            <div className="text-[9px] font-semibold uppercase tracking-[0.12em] text-[#52504A] text-center mb-0.5">
              {effectiveYear} Vidhan Sabha Composition
            </div>
            <div className="flex flex-wrap justify-center gap-x-2 gap-y-0.5 text-[10px] tabular mb-1">
              {[...hemicycleCounts].sort((a, b) => b.seats - a.seats).slice(0, 4).map((x) => (
                <span key={x.party} className="inline-flex items-center gap-1 font-semibold text-[#141414]">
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
        <div className="absolute left-1/2 top-1/2 z-[800] -translate-x-1/2 -translate-y-1/2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-[12px] font-medium text-[#0F172A] shadow-md">
          Loading {effectiveYear} election data…
        </div>
      )}
      {error && (
        <div className="absolute left-1/2 top-24 z-[800] -translate-x-1/2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-[12px] text-rose-800 shadow">
          {error}
        </div>
      )}

      {/* Bottom-Centre: Year Slider with Play/Pause */}
      <div className="absolute bottom-4 left-1/2 z-[750] flex w-[min(680px,calc(100%-24px))] -translate-x-1/2 items-center gap-3 rounded-xl border border-[#E2E8F0] bg-white/95 px-3.5 py-2.5 shadow-lg backdrop-blur-sm">
        <button
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause election timeline' : 'Play election timeline'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0F172A] text-white hover:bg-slate-800 transition-colors"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
        </button>

        <button
          onClick={() => onYearChange(SLIDER_STEPS[Math.max(0, sliderIndex - 1)])}
          aria-label="Previous election"
          className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#E2E8F0] text-[#475569] hover:bg-slate-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex-1 min-w-0">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#0F172A] tabular">
              {isCurrent ? `Current Cabinet (as of ${cabinets.as_of_date})` : `${effectiveYear} Assembly · #${electionMeta.assembly_no}`}
            </span>
            <span className="hidden sm:inline text-[#475569] truncate max-w-[260px]">
              {electionMeta.house_size} seats · {electionMeta.era}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={SLIDER_STEPS.length - 1}
            step={1}
            value={sliderIndex}
            onChange={(e) => onYearChange(SLIDER_STEPS[Number(e.target.value)])}
            aria-label="Select election year"
            className="sg-slider w-full"
          />
          <div className="mt-1 hidden sm:flex justify-between text-[9px] tabular text-slate-400">
            <span>1962</span>
            <span>1978</span>
            <span>1995</span>
            <span>2009*</span>
            <span>2024</span>
            <span>Now</span>
          </div>
        </div>

        <button
          onClick={() => onYearChange(SLIDER_STEPS[Math.min(SLIDER_STEPS.length - 1, sliderIndex + 1)])}
          aria-label="Next election"
          className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#E2E8F0] text-[#475569] hover:bg-slate-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
