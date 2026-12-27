import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Calendar,
  ExternalLink,
  Landmark,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { InteractiveChartTooltip } from './InteractiveChartTooltip';
import { SourceTag } from './SourceTag';

type GovView =
  | 'current'
  | 'historical'
  | 'cms'
  | 'ministers'
  | 'ministries'
  | 'regional'
  | 'analysis';

interface GovBundle {
  meta: {
    state_name: string;
    formation_date: string;
    as_of_date: string;
    total_governments: number;
    total_presidents_rule: number;
    total_unique_cms: number;
    total_unique_ministers: number;
    verified_geo_ministers: number;
    verified_geo_pct: number;
    total_appointments: number;
    verified_geo_appointments: number;
    verified_geo_appointments_pct: number;
    total_departments: number;
    census_year: number;
    caveat_geo: string;
    caveat_tenure: string;
    caveat_departments: string;
  };
  governments: any[];
  cm_archive: any[];
  ministers: any[];
  departments: any[];
  regional_metrics: any[];
  district_metrics: any[];
  decade_timeline: any[];
  cm_region_matrix: any[];
  region_dept_matrix: any[];
  turnover_heatmap: any[];
  verified_2025_2026_events: { date: string; title: string; detail: string }[];
  current_cabinet_verified: any[];
  audit: {
    duplicate_name_variants_merged: number;
    unmatched_geo_ministers: number;
    missing_date_fallbacks: number;
    date_order_anomalies_fixed: number;
    single_source_records_pct: number;
    sample_issues: any[];
  };
}

const REGIONS = [
  'Western Maharashtra',
  'Vidarbha',
  'Marathwada',
  'Konkan and Mumbai MMR',
  'North Maharashtra',
];

const REGION_COLORS: Record<string, string> = {
  'Western Maharashtra': '#0F766E',
  Vidarbha: '#D97706',
  Marathwada: '#A94332',
  'Konkan and Mumbai MMR': '#4338CA',
  'North Maharashtra': '#496B58',
};

const SHORT_REG = (r: string) =>
  r === 'Konkan and Mumbai MMR' ? 'Konkan & MMR' : r === 'Western Maharashtra' ? 'Western MH' : r === 'North Maharashtra' ? 'North MH' : r;

const PARTY_DOT: Record<string, string> = {
  INC: '#0F766E',
  BJP: '#D97706',
  SHS: '#B45309',
  NCP: '#4338CA',
  'SS-UBT': '#9A3412',
  'NCP-SP': '#475569',
  JNP: '#2563EB',
  PWPI: '#BE123C',
  IND: '#64748B',
};

const fmtYears = (days: number) => {
  if (!days || days <= 0) return '—';
  const y = days / 365.25;
  return y >= 1 ? `${y.toFixed(1)} yrs` : `${days} d`;
};

function ringToPath(ring: number[][], proj: (lon: number, lat: number) => [number, number]): string {
  return ring
    .map((pt, i) => {
      const [x, y] = proj(pt[0], pt[1]);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join('') + 'Z';
}

function geomToPath(geom: any, proj: (lon: number, lat: number) => [number, number]): string {
  if (!geom) return '';
  if (geom.type === 'Polygon') {
    return geom.coordinates.map((r: number[][]) => ringToPath(r, proj)).join(' ');
  }
  if (geom.type === 'MultiPolygon') {
    return geom.coordinates.flatMap((poly: number[][][]) => poly.map((r) => ringToPath(r, proj))).join(' ');
  }
  return '';
}

const DistrictRepMap: React.FC<{
  distGeoJson: any;
  metrics: any[];
  metricKey: 'unique_ministers' | 'total_appointments' | 'cumulative_tenure_days' | 'cm_days' | 'appt_vs_pop_ratio';
  selectedDistrict: string | null;
  onSelectDistrict: (d: string) => void;
}> = ({ distGeoJson, metrics, metricKey, selectedDistrict, onSelectDistrict }) => {
  const [hover, setHover] = useState<{ dist: string; x: number; y: number } | null>(null);

  const byDist = useMemo(() => {
    const m = new Map<string, any>();
    for (const r of metrics) m.set(r.district, r);
    return m;
  }, [metrics]);

  const { paths, maxVal } = useMemo(() => {
    if (!distGeoJson?.features?.length) return { paths: [], maxVal: 1 };
    let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
    const walk = (coords: any) => {
      if (typeof coords[0] === 'number') {
        if (coords[0] < minLon) minLon = coords[0];
        if (coords[0] > maxLon) maxLon = coords[0];
        if (coords[1] < minLat) minLat = coords[1];
        if (coords[1] > maxLat) maxLat = coords[1];
      } else {
        for (const c of coords) walk(c);
      }
    };
    for (const f of distGeoJson.features) walk(f.geometry.coordinates);

    const W = 620, H = 480, PAD = 18;
    const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180);
    const cosLat = Math.cos(midLat);
    const spanX = (maxLon - minLon) * cosLat;
    const spanY = maxLat - minLat;
    const scale = Math.min((W - PAD * 2) / spanX, (H - PAD * 2) / spanY);
    const offX = (W - spanX * scale) / 2;
    const offY = (H - spanY * scale) / 2;
    const proj = (lon: number, lat: number): [number, number] => [
      offX + (lon - minLon) * cosLat * scale,
      H - offY - (lat - minLat) * scale,
    ];

    let mx = 0.01;
    const out = distGeoJson.features.map((f: any) => {
      const distName = f.properties.district;
      const row = byDist.get(distName);
      const val = Number(row?.[metricKey] ?? 0);
      if (val > mx) mx = val;
      return {
        district: distName,
        d: geomToPath(f.geometry, proj),
        val,
        row,
      };
    });
    return { paths: out, maxVal: mx };
  }, [distGeoJson, byDist, metricKey]);

  const fillFor = (val: number, row: any) => {
    if (!row || val === 0) return '#EAE7E0';
    if (metricKey === 'appt_vs_pop_ratio') {
      if (val >= 1.5) return '#7F1D1D';
      if (val >= 1.15) return '#C2410C';
      if (val >= 0.85) return '#D6D3CB';
      if (val >= 0.45) return '#5EEAD4';
      return '#0F766E';
    }
    const t = Math.min(1, Math.sqrt(val / maxVal));
    if (t < 0.25) return '#F5E6DC';
    if (t < 0.5) return '#E6B39A';
    if (t < 0.75) return '#C96B4B';
    return '#8C2D19';
  };

  if (!distGeoJson?.features?.length) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded border border-dashed border-[#D6D3CB] text-[12px] text-[#68645C]">
        District boundaries loading…
      </div>
    );
  }

  const hovRow = hover ? byDist.get(hover.dist) : null;

  return (
    <div className="relative select-none" onMouseLeave={() => setHover(null)}>
      <svg viewBox="0 0 620 480" className="h-auto w-full rounded bg-[#FAF9F6] border border-[#EAE7DF]" role="img" aria-label="Maharashtra district-wise ministerial representation map">
        {paths.map((p: any) => {
          const isSel = selectedDistrict === p.district;
          const isHov = hover?.dist === p.district;
          return (
            <path
              key={p.district}
              d={p.d}
              fill={fillFor(p.val, p.row)}
              stroke={isSel ? '#171916' : isHov ? '#171916' : '#FFFFFF'}
              strokeWidth={isSel ? 2.4 : isHov ? 1.8 : 0.9}
              className="cursor-pointer transition-opacity hover:opacity-90"
              onClick={() => onSelectDistrict(p.district)}
              onMouseMove={(e) => {
                const rect = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setHover({ dist: p.district, x: e.clientX - rect.left, y: e.clientY - rect.top });
              }}
            />
          );
        })}
      </svg>

      {hover && hovRow && (
        <div
          className="pointer-events-none absolute z-20 rounded border border-[#D6D3CB] bg-white px-3 py-2 text-[11px] shadow-md space-y-0.5"
          style={{ left: Math.min(hover.x + 12, 340), top: Math.max(8, hover.y - 68) }}
        >
          <div className="font-bold text-[#171916]">{hovRow.district}</div>
          <div className="text-[10px] text-[#68645C]">{hovRow.region} · {hovRow.division} div.</div>
          <div className="tabular pt-0.5">Unique ministers: <strong>{hovRow.unique_ministers}</strong></div>
          <div className="tabular">Appointments: <strong>{hovRow.total_appointments}</strong> · Tenure: <strong>{fmtYears(hovRow.cumulative_tenure_days)}</strong></div>
          <div className="tabular">vs. Pop (2011): <strong>{hovRow.appt_vs_pop_ratio ?? '—'}×</strong></div>
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[#68645C]">
        {metricKey === 'appt_vs_pop_ratio' ? (
          <div className="flex flex-wrap items-center gap-2">
            <span><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#0F766E] mr-1" />&lt;0.45× pop</span>
            <span><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#5EEAD4] mr-1" />0.45–0.85×</span>
            <span><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#D6D3CB] mr-1" />~parity</span>
            <span><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#C2410C] mr-1" />1.15–1.5×</span>
            <span><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#7F1D1D] mr-1" />&gt;1.5× pop</span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span>0</span>
            <span className="h-2.5 w-4 rounded-sm bg-[#EAE7E0]" />
            <span className="h-2.5 w-4 rounded-sm bg-[#F5E6DC]" />
            <span className="h-2.5 w-4 rounded-sm bg-[#E6B39A]" />
            <span className="h-2.5 w-4 rounded-sm bg-[#C96B4B]" />
            <span className="h-2.5 w-4 rounded-sm bg-[#8C2D19]" />
            <span className="tabular">{metricKey === 'cumulative_tenure_days' || metricKey === 'cm_days' ? fmtYears(maxVal) : maxVal}</span>
          </div>
        )}
        <span>Census 2011 borders (35 districts; Palghar carved 2014). Click any district.</span>
      </div>
    </div>
  );
};

interface GovernanceIntelligenceProps {
  distGeoJson: any;
  onBackToCaste?: () => void;
}

export const GovernanceIntelligence: React.FC<GovernanceIntelligenceProps> = ({
  distGeoJson,
  onBackToCaste,
}) => {
  const [bundle, setBundle] = useState<GovBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const initParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const VALID_GVIEWS: GovView[] = ['current', 'historical', 'cms', 'ministers', 'ministries', 'regional', 'analysis'];
  const initView = initParams.get('gview') as GovView | null;
  const [view, setView] = useState<GovView>(initView && VALID_GVIEWS.includes(initView) ? initView : 'regional');
  const [selectedGovtId, setSelectedGovtId] = useState<string>(initParams.get('govt') || 'MH_MIN_33');
  const [compareGovtId, setCompareGovtId] = useState<string>('MH_MIN_31');
  const [selectedYear, setSelectedYear] = useState<number>(1995);
  const [minSearch, setMinSearch] = useState('');
  const [minRegionFilter, setMinRegionFilter] = useState<string>('ALL');
  const [minPartyFilter, setMinPartyFilter] = useState<string>('ALL');
  const [minGeoOnly, setMinGeoOnly] = useState(false);
  const [selectedMinisterId, setSelectedMinisterId] = useState<string | null>(initParams.get('minister'));
  const [selectedDept, setSelectedDept] = useState<string>(initParams.get('dept') || 'Home Affairs');
  const [mapMetric, setMapMetric] = useState<'unique_ministers' | 'total_appointments' | 'cumulative_tenure_days' | 'cm_days' | 'appt_vs_pop_ratio'>('unique_ministers');
  const [selectedDistrict, setSelectedDistrict] = useState<string>(initParams.get('gdistrict') || 'Pune');
  const [deptMatrixMode, setDeptMatrixMode] = useState<'pct' | 'count'>('pct');
  const [expandedCm, setExpandedCm] = useState<string | null>(null);

  // Sync sub-view and active entity into URL so links are directly shareable.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const p = new URLSearchParams(window.location.search);
    if (p.get('tab') !== 'caste') return;
    p.set('gview', view);
    if (view === 'regional' && selectedDistrict) p.set('gdistrict', selectedDistrict);
    else p.delete('gdistrict');
    if (view === 'ministers' && selectedMinisterId) p.set('minister', selectedMinisterId);
    else p.delete('minister');
    if (view === 'ministries' && selectedDept) p.set('dept', selectedDept);
    else p.delete('dept');
    if (view === 'historical' && selectedGovtId) p.set('govt', selectedGovtId);
    else p.delete('govt');
    window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
  }, [view, selectedDistrict, selectedMinisterId, selectedDept, selectedGovtId]);

  // Listen for direct jumps from the Global Search command palette.
  useEffect(() => {
    const onJump = (e: Event) => {
      const detail = (e as CustomEvent<{ gview?: GovView; minister?: string; dept?: string; gdistrict?: string }>).detail;
      if (!detail) return;
      if (detail.gview && VALID_GVIEWS.includes(detail.gview)) setView(detail.gview);
      if (detail.minister) setSelectedMinisterId(detail.minister);
      if (detail.dept) setSelectedDept(detail.dept);
      if (detail.gdistrict) setSelectedDistrict(detail.gdistrict);
    };
    window.addEventListener('lokdarpan:gov-jump', onJump);
    return () => window.removeEventListener('lokdarpan:gov-jump', onJump);
  }, []);

  useEffect(() => {
    fetch('/data/governance_intelligence.json')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d: GovBundle) => setBundle(d))
      .catch((e) => setError(e.message || 'Failed to load governance bundle'));
  }, []);

  const filteredMinisters = useMemo(() => {
    if (!bundle) return [];
    const q = minSearch.trim().toLowerCase();
    return bundle.ministers
      .filter((m) => {
        if (minGeoOnly && !m.is_verified_geo) return false;
        if (minRegionFilter !== 'ALL' && m.region !== minRegionFilter) return false;
        if (minPartyFilter !== 'ALL' && !m.parties.includes(minPartyFilter)) return false;
        if (!q) return true;
        return (
          m.canonical_name.toLowerCase().includes(q) ||
          (m.home_district || '').toLowerCase().includes(q) ||
          (m.last_known_constituency || '').toLowerCase().includes(q) ||
          (m.region || '').toLowerCase().includes(q) ||
          m.primary_party.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.cumulative_tenure_days - a.cumulative_tenure_days);
  }, [bundle, minSearch, minRegionFilter, minPartyFilter, minGeoOnly]);

  const selectedMinister = useMemo(
    () => bundle?.ministers.find((m) => m.minister_id === selectedMinisterId) || null,
    [bundle, selectedMinisterId]
  );

  const selectedDeptObj = useMemo(
    () => bundle?.departments.find((d) => d.department === selectedDept) || bundle?.departments[0] || null,
    [bundle, selectedDept]
  );

  const selectedDistrictObj = useMemo(
    () => bundle?.district_metrics.find((d) => d.district === selectedDistrict) || null,
    [bundle, selectedDistrict]
  );

  const govtByYear = useMemo(() => {
    if (!bundle) return null;
    const target = `${selectedYear}-06-15`;
    return (
      bundle.governments.find(
        (g) => g.term_start <= target && (g.term_end === null || g.term_end >= target)
      ) || bundle.governments.find((g) => Number(g.term_start.slice(0, 4)) === selectedYear) || bundle.governments[0]
    );
  }, [bundle, selectedYear]);

  const selectedGovt = useMemo(
    () => bundle?.governments.find((g) => g.govt_id === selectedGovtId) || govtByYear || null,
    [bundle, selectedGovtId, govtByYear]
  );

  const compareGovt = useMemo(
    () => bundle?.governments.find((g) => g.govt_id === compareGovtId) || null,
    [bundle, compareGovtId]
  );

  const cmByRegion = useMemo(() => {
    if (!bundle) return [];
    const counts: Record<string, { region: string; cms: number; terms: number; days: number }> = {};
    for (const r of REGIONS) counts[r] = { region: SHORT_REG(r), cms: 0, terms: 0, days: 0 };
    for (const c of bundle.cm_archive) {
      if (!counts[c.home_region]) continue;
      counts[c.home_region].cms += 1;
      counts[c.home_region].terms += c.terms_count;
      counts[c.home_region].days += c.total_days;
    }
    return Object.values(counts);
  }, [bundle]);

  const topDistrictsTenure = useMemo(() => {
    if (!bundle) return [];
    return [...bundle.district_metrics]
      .sort((a, b) => b.cumulative_tenure_days - a.cumulative_tenure_days)
      .slice(0, 14)
      .map((d) => ({
        district: d.district,
        label: d.district === 'Chhatrapati Sambhajinagar' ? 'Chh. Sambhajinagar' : d.district,
        years: Number((d.cumulative_tenure_days / 365.25).toFixed(1)),
        region: d.region,
        unique: d.unique_ministers,
      }));
  }, [bundle]);

  const openMinisterByName = (name: string) => {
    if (!bundle) return;
    const hit = bundle.ministers.find((m) => m.canonical_name.toLowerCase() === name.toLowerCase());
    if (hit) {
      setSelectedMinisterId(hit.minister_id);
      setView('ministers');
    }
  };

  if (error) {
    return (
      <div className="rounded-md border border-[#A94332]/40 bg-[#F8EFEA] p-5 text-[13px] text-[#6E2318]">
        Unable to load Governance Intelligence dataset ({error}).
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-8 text-center text-[13px] text-[#68645C]">
        Loading 66 years of Maharashtra cabinet &amp; governance history (1960–2026)…
      </div>
    );
  }

  const tabs: { id: GovView; label: string; icon: React.ReactNode }[] = [
    { id: 'current', label: 'Current Cabinet', icon: <Landmark className="h-3.5 w-3.5" /> },
    { id: 'historical', label: 'Historical Cabinets', icon: <Calendar className="h-3.5 w-3.5" /> },
    { id: 'cms', label: 'Chief Ministers', icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'ministers', label: 'Ministers Archive', icon: <Search className="h-3.5 w-3.5" /> },
    { id: 'ministries', label: 'Ministry History', icon: <Building2 className="h-3.5 w-3.5" /> },
    { id: 'regional', label: 'Regional Representation', icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: 'analysis', label: 'Governance Analysis', icon: <ArrowLeftRight className="h-3.5 w-3.5" /> },
  ];

  const govtRoster = (gid: string) => {
    const out: any[] = [];
    for (const m of bundle.ministers) {
      const hits = m.appointments.filter((a: any) => a.govt_id === gid);
      if (hits.length) {
        out.push({
          minister_id: m.minister_id,
          name: m.canonical_name,
          party: hits[0].party,
          rank: hits[0].rank,
          district: m.home_district,
          region: m.region,
          constituency: m.last_known_constituency,
          portfolios: hits.map((h: any) => h.portfolios_raw).filter(Boolean).join('; ').slice(0, 180),
          took: hits[0].took_office,
          left: hits[hits.length - 1].left_office,
        });
      }
    }
    const rankOrder: Record<string, number> = { CM: 5, 'Deputy CM': 4, Cabinet: 3, 'MoS (IC)': 2, MoS: 1 };
    return out.sort((a, b) => (rankOrder[b.rank] || 0) - (rankOrder[a.rank] || 0) || a.name.localeCompare(b.name));
  };

  return (
    <section className="space-y-6">
      {/* Header KPI Strip */}
      <div className="rounded-lg border border-[#E5E5E3] bg-[#FAF9F6] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
              <span>State Governance Intelligence · 1960–2026</span>
              <span className="text-[#C7C2B8]">·</span>
              <span className="text-[#52504A]">As of {bundle.meta.as_of_date}</span>
            </div>
            <h2 className="font-editorial text-[26px] sm:text-[30px] font-semibold leading-tight text-[#171916]">
              Who governed Maharashtra — and where did ministerial power originate?
            </h2>
            <p className="max-w-3xl text-[12.5px] text-[#52504A]">
              Chronological archive of all <strong>33 ministries</strong> (+3 President’s Rule periods), <strong>{bundle.meta.total_unique_ministers} unique ministers</strong>, and <strong>{bundle.meta.total_departments} departments</strong> since state formation on 1 May 1960. Home districts, electoral constituencies, and native towns are kept strictly distinct.
            </p>
          </div>
          {onBackToCaste && (
            <button
              type="button"
              onClick={onBackToCaste}
              className="rounded border border-[#D6D3CB] bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#171916] hover:border-[#171916]"
            >
              Caste, Sugar &amp; Wealth ↓
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            ['Governments', `${bundle.meta.total_governments}`, `+${bundle.meta.total_presidents_rule} Pres. Rule`],
            ['Unique CMs', `${bundle.meta.total_unique_cms}`, '36 total terms'],
            ['Unique Ministers', `${bundle.meta.total_unique_ministers}`, `${bundle.meta.verified_geo_ministers} geo-verified`],
            ['Appointments', `${bundle.meta.total_appointments}`, `${bundle.meta.verified_geo_appointments_pct}% geo-linked`],
            ['Departments', `${bundle.meta.total_departments}`, 'Canonical sectors'],
            ['Date Errors', `${bundle.audit.date_order_anomalies_fixed}`, `${bundle.audit.duplicate_name_variants_merged} dup merges`],
          ].map(([k, v, sub]) => (
            <div key={k} className="rounded border border-[#E5E2DA] bg-white px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#77736A]">{k}</div>
              <div className="mt-0.5 text-[22px] font-bold tabular leading-tight text-[#171916]">{v}</div>
              <div className="text-[10.5px] text-[#68645C]">{sub}</div>
            </div>
          ))}
        </div>

        {/* 7-View Navigation */}
        <nav aria-label="Governance intelligence views" className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                view === t.id
                  ? 'border-[#171916] bg-[#171916] text-white'
                  : 'border-[#DDD9D0] bg-white text-[#52504A] hover:border-[#171916] hover:text-[#171916]'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {/* 1. CURRENT CABINET */}
      {view === 'current' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-editorial text-[23px] font-semibold text-[#171916]">
                Third Fadnavis Ministry (Dec 2024 – Dec 2026)
              </h3>
              <p className="text-[12.5px] text-[#52504A]">
                Mahayuti coalition (BJP + SHS + NCP). Verified core cabinet roster and 2025–2026 reshuffles.
              </p>
            </div>
            <SourceTag label="MLS Gazette & Press Reporting" url="https://www.mls.org.in/" kind="official" />
          </div>

          {/* 2025–2026 Reshuffle Timeline */}
          <div className="rounded-md border border-[#E5E5E3] bg-[#F8EFEA] p-4 space-y-2.5">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
              Verified 2025–2026 Reshuffles &amp; Transitions
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {bundle.verified_2025_2026_events.map((ev) => (
                <div key={ev.date + ev.title} className="rounded border border-[#E6D6CE] bg-white p-3 space-y-1">
                  <div className="font-mono text-[10.5px] font-semibold text-[#A94332]">{ev.date}</div>
                  <div className="text-[12px] font-bold text-[#171916]">{ev.title}</div>
                  <p className="text-[11px] leading-snug text-[#52504A]">{ev.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-[#E5E5E3]">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E5E3] text-[10.5px] uppercase tracking-wider text-[#52504A]">
                <tr>
                  <th className="px-3 py-2.5">Minister</th>
                  <th className="px-3 py-2.5">Rank</th>
                  <th className="px-3 py-2.5">Party</th>
                  <th className="px-3 py-2.5">District / Region</th>
                  <th className="px-3 py-2.5">Constituency / Route</th>
                  <th className="px-3 py-2.5">Portfolios</th>
                  <th className="px-3 py-2.5">Tenure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE7] bg-white">
                {bundle.current_cabinet_verified.map((r: any) => (
                  <tr key={r.cab_row_id} className="hover:bg-[#FAF9F6]">
                    <td className="px-3 py-2.5 font-semibold text-[#171916]">
                      <button type="button" onClick={() => openMinisterByName(r.minister_name)} className="hover:text-[#A94332] hover:underline text-left">
                        {r.minister_name}
                      </button>
                      {r.term_end && <span className="ml-1.5 rounded bg-[#FEE2E2] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#991B1B]">Former</span>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${r.minister_rank === 'CM' ? 'bg-[#171916] text-white' : r.minister_rank === 'Deputy CM' ? 'bg-[#A94332]/15 text-[#A94332]' : 'bg-[#F4F1E9] text-[#52504A]'}`}>
                        {r.minister_rank}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-semibold" style={{ color: PARTY_DOT[r.party] || '#52504A' }}>{r.party}</td>
                    <td className="px-3 py-2.5 text-[#52504A]">{r.home_district} <span className="text-[10.5px] text-[#8E8B82]">· {SHORT_REG(r.home_region)}</span></td>
                    <td className="px-3 py-2.5 text-[#52504A]">{r.is_mlc ? 'MLC' : r.home_ac_name}</td>
                    <td className="px-3 py-2.5 text-[#2F2D28] max-w-[280px]">{r.portfolios_held}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap text-[#68645C]">{r.term_start} → {r.term_end || 'Present'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. HISTORICAL CABINETS */}
      {view === 'historical' && selectedGovt && (
        <div className="space-y-5">
          <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">Jump to year:</label>
                <input
                  type="range"
                  min={1960}
                  max={2026}
                  value={selectedYear}
                  onChange={(e) => {
                    const yr = Number(e.target.value);
                    setSelectedYear(yr);
                    const tgt = `${yr}-06-15`;
                    const hit = bundle.governments.find((g) => g.term_start <= tgt && (g.term_end === null || g.term_end >= tgt));
                    if (hit) setSelectedGovtId(hit.govt_id);
                  }}
                  className="w-40 accent-[#A94332]"
                />
                <span className="font-mono text-[13px] font-bold text-[#171916]">{selectedYear}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <select
                  value={selectedGovt.govt_id}
                  onChange={(e) => {
                    setSelectedGovtId(e.target.value);
                    const hit = bundle.governments.find((g) => g.govt_id === e.target.value);
                    if (hit) setSelectedYear(Number(hit.term_start.slice(0, 4)));
                  }}
                  className="rounded border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  {bundle.governments.map((g) => (
                    <option key={g.govt_id} value={g.govt_id}>
                      {g.term_start.slice(0, 4)} · {g.ministry_title} ({g.cm_party})
                    </option>
                  ))}
                </select>
                <span className="text-[#8E8B82]">vs.</span>
                <select
                  value={compareGovtId}
                  onChange={(e) => setCompareGovtId(e.target.value)}
                  className="rounded border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  {bundle.governments.filter((g) => !g.is_presidents_rule).map((g) => (
                    <option key={g.govt_id} value={g.govt_id}>
                      {g.term_start.slice(0, 4)} · {g.ministry_title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Side-by-side comparison cards */}
            <div className="grid gap-3 md:grid-cols-2">
              {[selectedGovt, compareGovt].filter(Boolean).map((g: any, idx: number) => (
                <div key={g.govt_id + idx} className="rounded border border-[#E5E2DA] bg-white p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#A94332]">
                        {idx === 0 ? 'Selected Government' : 'Comparison Government'} · {g.era_group}
                      </div>
                      <h4 className="font-editorial text-[20px] font-semibold text-[#171916]">{g.ministry_title}</h4>
                    </div>
                    <a href={g.source_url} target="_blank" rel="noreferrer" className="text-[#68645C] hover:text-[#171916]">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#52504A] tabular">
                    <span><strong>CM:</strong> {g.cm_name} ({g.cm_party})</span>
                    <span><strong>Term:</strong> {g.term_start} → {g.term_end || 'Present'} ({fmtYears(g.tenure_days)})</span>
                    <span><strong>Coalition:</strong> {g.coalition}</span>
                  </div>
                  {!g.is_presidents_rule && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex flex-wrap gap-2 text-[11px] tabular">
                        <span><strong>{g.unique_ministers}</strong> unique ministers</span>
                        <span><strong>{g.total_appointments}</strong> portfolio spells</span>
                        <span><strong>{g.geo_match_pct}%</strong> geo-verified</span>
                      </div>
                      <div className="flex h-3 overflow-hidden rounded bg-[#EFECE4]">
                        {REGIONS.map((r) => {
                          const cnt = g.region_mix?.[r] || 0;
                          const tot = g.geo_matched_appointments || 1;
                          if (!cnt) return null;
                          return (
                            <div
                              key={r}
                              title={`${r}: ${cnt} appointments (${((cnt / tot) * 100).toFixed(1)}%)`}
                              style={{ width: `${(cnt / tot) * 100}%`, backgroundColor: REGION_COLORS[r] }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {!selectedGovt.is_presidents_rule && (
            <div className="overflow-x-auto rounded-md border border-[#E5E5E3]">
              <table className="w-full text-left text-[12px]">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E5E3] text-[10.5px] uppercase tracking-wider text-[#52504A]">
                  <tr>
                    <th className="px-3 py-2">Minister</th>
                    <th className="px-3 py-2">Rank</th>
                    <th className="px-3 py-2">Party</th>
                    <th className="px-3 py-2">District / Region</th>
                    <th className="px-3 py-2">Portfolios Held</th>
                    <th className="px-3 py-2">Dates</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE7] bg-white">
                  {govtRoster(selectedGovt.govt_id).map((r) => (
                    <tr key={r.minister_id} className="hover:bg-[#FAF9F6]">
                      <td className="px-3 py-2 font-semibold text-[#171916]">
                        <button type="button" onClick={() => { setSelectedMinisterId(r.minister_id); setView('ministers'); }} className="hover:text-[#A94332] hover:underline text-left">
                          {r.name}
                        </button>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-[11px]">{r.rank}</td>
                      <td className="px-3 py-2 font-semibold" style={{ color: PARTY_DOT[r.party] || '#52504A' }}>{r.party}</td>
                      <td className="px-3 py-2 text-[#52504A]">{r.district ? `${r.district} · ${SHORT_REG(r.region)}` : <span className="text-[#A8A49B]">Not verified</span>}</td>
                      <td className="px-3 py-2 text-[#2F2D28] max-w-[300px]">{r.portfolios}</td>
                      <td className="px-3 py-2 font-mono text-[10.5px] whitespace-nowrap text-[#68645C]">{r.took} → {r.left}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. CHIEF MINISTERS ARCHIVE */}
      {view === 'cms' && (
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-2">
              {bundle.cm_archive.map((cm) => {
                const open = expandedCm === cm.cm_name;
                return (
                  <div key={cm.cm_name} className="rounded-md border border-[#E5E5E3] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setExpandedCm(open ? null : cm.cm_name)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FAF9F6]"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#171916]">{cm.cm_name}</span>
                          <span className="rounded px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ backgroundColor: PARTY_DOT[cm.party] || '#64748B' }}>{cm.party}</span>
                          {cm.is_current && <span className="rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#065F46]">Incumbent</span>}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#68645C]">
                          {cm.home_district} · {cm.home_region} · {cm.terms_count} term{cm.terms_count > 1 ? 's' : ''} ({cm.first_start.slice(0, 4)}–{cm.is_current ? 'Present' : cm.last_end.slice(0, 4)})
                        </div>
                      </div>
                      <div className="text-right tabular shrink-0">
                        <div className="text-[14px] font-bold text-[#171916]">{fmtYears(cm.total_days)}</div>
                        <div className="text-[10px] text-[#77736A]">{cm.total_days.toLocaleString()} days</div>
                      </div>
                    </button>
                    {open && (
                      <div className="border-t border-[#EFECE7] bg-[#FAF9F6] px-4 py-2.5 space-y-1.5 text-[11.5px]">
                        {cm.terms.map((t: any) => (
                          <div key={t.cm_term_id} className="flex flex-wrap justify-between gap-2">
                            <span className="font-mono text-[#52504A]">{t.term_start} → {t.term_end || 'Present'}</span>
                            <span className="text-[#171916]">{t.term_type} · {t.coalition}</span>
                            <span className="tabular font-semibold">{t.tenure_days} d</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-3 self-start sticky top-20">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#52504A]">
                Geographic Distribution of Chief Ministers (1960–2026)
              </div>
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cmByRegion} margin={{ top: 8, right: 12, left: -16, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="region" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip precision={0} />} />
                    <Bar dataKey="terms" name="CM terms" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                      {cmByRegion.map((entry, idx) => (
                        <Cell key={entry.region} fill={REGION_COLORS[REGIONS[idx]] || '#171916'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-[#68645C]">
                Western Maharashtra &amp; Marathwada dominated 1960–2014; Vidarbha &amp; Konkan–MMR led most terms from 2014 onward.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4. MINISTERS ARCHIVE */}
      {view === 'ministers' && (
        <div className="grid gap-4 lg:grid-cols-[1.25fr_0.95fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8E8B82]" />
                <input
                  value={minSearch}
                  onChange={(e) => setMinSearch(e.target.value)}
                  placeholder="Search minister, district, constituency, party…"
                  className="w-full rounded border border-[#D6D3CB] bg-white pl-8 pr-3 py-1.5 text-[12px]"
                />
              </div>
              <select value={minRegionFilter} onChange={(e) => setMinRegionFilter(e.target.value)} className="rounded border border-[#D6D3CB] bg-white px-2 py-1.5 text-[12px]">
                <option value="ALL">All regions</option>
                {REGIONS.map((r) => <option key={r} value={r}>{SHORT_REG(r)}</option>)}
              </select>
              <select value={minPartyFilter} onChange={(e) => setMinPartyFilter(e.target.value)} className="rounded border border-[#D6D3CB] bg-white px-2 py-1.5 text-[12px]">
                <option value="ALL">All parties</option>
                {['INC', 'BJP', 'SHS', 'NCP', 'JNP', 'PWPI', 'IND'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              <label className="inline-flex items-center gap-1.5 rounded border border-[#D6D3CB] bg-white px-2.5 py-1.5 text-[11.5px] cursor-pointer">
                <input type="checkbox" checked={minGeoOnly} onChange={(e) => setMinGeoOnly(e.target.checked)} />
                Geo-verified only
              </label>
            </div>

            <div className="text-[11px] text-[#68645C] tabular">Showing {filteredMinisters.length} of {bundle.ministers.length} unique ministers (sorted by cumulative non-overlapping tenure).</div>

            <div className="max-h-[540px] overflow-y-auto rounded-md border border-[#E5E5E3] bg-white divide-y divide-[#EFECE7]">
              {filteredMinisters.slice(0, 120).map((m) => (
                <button
                  key={m.minister_id}
                  type="button"
                  onClick={() => setSelectedMinisterId(m.minister_id)}
                  className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#FAF9F6] ${selectedMinisterId === m.minister_id ? 'bg-[#F8EFEA]' : ''}`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[13px] font-semibold text-[#171916]">{m.canonical_name}</span>
                      <span className="text-[10px] font-semibold" style={{ color: PARTY_DOT[m.primary_party] || '#64748B' }}>{m.primary_party}</span>
                      <span className="rounded bg-[#F4F1E9] px-1.5 py-0.5 text-[9.5px] font-medium text-[#52504A]">{m.highest_rank}</span>
                    </div>
                    <div className="text-[11px] text-[#68645C]">
                      {m.home_district ? `${m.home_district} (${SHORT_REG(m.region)})` : 'District not verified'} · {m.first_year}–{m.last_year}
                    </div>
                  </div>
                  <div className="text-right tabular shrink-0">
                    <div className="text-[12.5px] font-bold text-[#171916]">{fmtYears(m.cumulative_tenure_days)}</div>
                    <div className="text-[10px] text-[#77736A]">{m.total_ministries_served} min · {m.total_appointments} spells</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Continuous Career Profile Panel */}
          <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-5 self-start sticky top-20">
            {selectedMinister ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#A94332]">Minister Career Profile</div>
                    <h3 className="font-editorial text-[24px] font-semibold text-[#171916]">{selectedMinister.canonical_name}</h3>
                    <div className="text-[11.5px] text-[#52504A]">
                      {selectedMinister.highest_rank} · Parties: <strong>{selectedMinister.parties.join(', ') || 'Not available'}</strong>
                    </div>
                  </div>
                  <button type="button" onClick={() => setSelectedMinisterId(null)} className="rounded p-1 text-[#68645C] hover:bg-white">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                  <div className="rounded border border-[#E5E2DA] bg-white p-2.5">
                    <div className="text-[9.5px] uppercase text-[#77736A]">Home / Electoral District</div>
                    <div className="font-semibold text-[#171916]">{selectedMinister.home_district || 'Not verified'}</div>
                    <div className="text-[10px] text-[#68645C]">{selectedMinister.home_district_note}</div>
                  </div>
                  <div className="rounded border border-[#E5E2DA] bg-white p-2.5">
                    <div className="text-[9.5px] uppercase text-[#77736A]">Constituency</div>
                    <div className="font-semibold text-[#171916]">{selectedMinister.last_known_constituency || 'Not available'}</div>
                    <div className="text-[10px] text-[#68645C]">Native town: Not verified</div>
                  </div>
                  <div className="rounded border border-[#E5E2DA] bg-white p-2.5">
                    <div className="text-[9.5px] uppercase text-[#77736A]">Cumulative Tenure</div>
                    <div className="font-bold tabular text-[#171916]">{fmtYears(selectedMinister.cumulative_tenure_days)}</div>
                    <div className="text-[10px] text-[#68645C]">{selectedMinister.cumulative_tenure_days.toLocaleString()} merged days</div>
                  </div>
                  <div className="rounded border border-[#E5E2DA] bg-white p-2.5">
                    <div className="text-[9.5px] uppercase text-[#77736A]">Ministries Served</div>
                    <div className="font-bold tabular text-[#171916]">{selectedMinister.total_ministries_served}</div>
                    <div className="text-[10px] text-[#68645C]">{selectedMinister.core_dept_count} core portfolios</div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#52504A]">
                    Chronological Appointments ({selectedMinister.appointments.length})
                  </div>
                  <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
                    {selectedMinister.appointments.map((a: any) => (
                      <div key={a.appt_id} className="rounded border border-[#E5E2DA] bg-white p-2.5 text-[11.5px]">
                        <div className="flex justify-between gap-2 font-semibold text-[#171916]">
                          <span>{a.ministry_title}</span>
                          <span className="font-mono text-[10px] text-[#68645C] shrink-0">{a.took_office}</span>
                        </div>
                        <div className="text-[10.5px] text-[#68645C]">{a.rank} · {a.party}{a.is_additional_charge ? ' · Additional charge' : ''}</div>
                        <div className="mt-1 text-[11px] text-[#2F2D28]">{a.portfolios_raw}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center text-[12.5px] text-[#68645C]">
                Select any minister on the left to inspect their continuous career profile, verified geography, and non-overlapping tenure.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. MINISTRY HISTORY */}
      {view === 'ministries' && selectedDeptObj && (
        <div className="grid gap-4 lg:grid-cols-[0.8fr_1.4fr]">
          <div className="max-h-[580px] overflow-y-auto rounded-md border border-[#E5E5E3] bg-white divide-y divide-[#EFECE7]">
            {bundle.departments.map((d) => (
              <button
                key={d.department}
                type="button"
                onClick={() => setSelectedDept(d.department)}
                className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-[#FAF9F6] ${selectedDeptObj.department === d.department ? 'bg-[#F8EFEA]' : ''}`}
              >
                <div>
                  <div className="text-[12.5px] font-semibold text-[#171916]">{d.department}</div>
                  <div className="text-[10.5px] text-[#68645C] tabular">{d.unique_ministers} ministers · {d.ministries_covered} ministries</div>
                </div>
                <span className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${d.weight === 3 ? 'bg-[#A94332]/15 text-[#A94332]' : d.weight === 2 ? 'bg-[#D97706]/15 text-[#92400E]' : 'bg-[#F4F1E9] text-[#68645C]'}`}>
                  W{d.weight}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#A94332]">Department History · Weight {selectedDeptObj.weight}</div>
                  <h3 className="font-editorial text-[26px] font-semibold text-[#171916]">{selectedDeptObj.department}</h3>
                  <p className="text-[12px] text-[#52504A]">{selectedDeptObj.history_note}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px]">
                <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Spells</div><div className="text-[18px] font-bold tabular">{selectedDeptObj.total_assignments}</div></div>
                <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Unique Ministers</div><div className="text-[18px] font-bold tabular">{selectedDeptObj.unique_ministers}</div></div>
                <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Avg Spell</div><div className="text-[18px] font-bold tabular">{fmtYears(Math.round(selectedDeptObj.avg_spell_days))}</div></div>
                <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Addl. Charges</div><div className="text-[18px] font-bold tabular">{selectedDeptObj.additional_charge_count}</div></div>
              </div>
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#68645C]">Regional Share of Verified Spells</div>
                <div className="flex h-3.5 overflow-hidden rounded bg-[#EFECE4]">
                  {REGIONS.map((r) => {
                    const pct = selectedDeptObj.region_breakdown[r]?.share_pct || 0;
                    if (!pct) return null;
                    return <div key={r} title={`${r}: ${pct}%`} style={{ width: `${pct}%`, backgroundColor: REGION_COLORS[r] }} />;
                  })}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-[#52504A] tabular">
                  {REGIONS.map((r) => (
                    <span key={r} className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: REGION_COLORS[r] }} />
                      {SHORT_REG(r)} {selectedDeptObj.region_breakdown[r]?.share_pct || 0}%
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="max-h-[340px] overflow-y-auto rounded-md border border-[#E5E5E3] bg-white">
              <table className="w-full text-left text-[11.5px]">
                <thead className="sticky top-0 bg-[#F4F1E9] text-[10px] uppercase tracking-wider text-[#52504A]">
                  <tr>
                    <th className="px-3 py-2">Dates</th>
                    <th className="px-3 py-2">Minister</th>
                    <th className="px-3 py-2">Ministry</th>
                    <th className="px-3 py-2">Region</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE7]">
                  {[...selectedDeptObj.timeline].reverse().map((t: any, i: number) => (
                    <tr key={`${t.minister_id}-${t.govt_id}-${i}`} className="hover:bg-[#FAF9F6]">
                      <td className="px-3 py-1.5 font-mono text-[10.5px] whitespace-nowrap text-[#68645C]">{t.took_office} → {t.left_office}</td>
                      <td className="px-3 py-1.5 font-semibold text-[#171916]">
                        <button type="button" onClick={() => { setSelectedMinisterId(t.minister_id); setView('ministers'); }} className="hover:text-[#A94332] hover:underline">
                          {t.minister_name}
                        </button>
                      </td>
                      <td className="px-3 py-1.5 text-[#52504A]">{t.ministry_title}</td>
                      <td className="px-3 py-1.5 text-[#68645C]">{t.region ? SHORT_REG(t.region) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. REGIONAL REPRESENTATION (CORE ANALYTICS + SVG MAP) */}
      {view === 'regional' && (
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-[1.25fr_0.95fr]">
            <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-editorial text-[19px] font-semibold text-[#171916]">District-Wise Representation (1960–2026)</h3>
                <select value={mapMetric} onChange={(e) => setMapMetric(e.target.value as any)} className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1 text-[11.5px] font-medium">
                  <option value="unique_ministers">Unique Ministers</option>
                  <option value="total_appointments">Total Appointments</option>
                  <option value="cumulative_tenure_days">Cumulative Tenure</option>
                  <option value="cm_days">Chief Minister Days</option>
                  <option value="appt_vs_pop_ratio">vs. Census 2011 Population</option>
                </select>
              </div>
              <DistrictRepMap
                distGeoJson={distGeoJson}
                metrics={bundle.district_metrics}
                metricKey={mapMetric}
                selectedDistrict={selectedDistrict}
                onSelectDistrict={setSelectedDistrict}
              />
            </div>

            {/* District Dossier */}
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-5 space-y-4">
              {selectedDistrictObj && (
                <>
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#A94332]">
                      {selectedDistrictObj.region} · {selectedDistrictObj.division} Division
                    </div>
                    <h3 className="font-editorial text-[28px] font-semibold text-[#171916]">{selectedDistrictObj.district}</h3>
                    <div className="text-[11px] text-[#68645C]">
                      Formed: {selectedDistrictObj.formed || 'Historical'} · Census 2011 pop: <strong>{selectedDistrictObj.population_2011.toLocaleString()}</strong> ({selectedDistrictObj.pop_share_pct}%)
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Unique Ministers</div><div className="text-[20px] font-bold tabular">{selectedDistrictObj.unique_ministers}</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Appointments</div><div className="text-[20px] font-bold tabular">{selectedDistrictObj.total_appointments}</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Cumulative Tenure</div><div className="text-[20px] font-bold tabular">{fmtYears(selectedDistrictObj.cumulative_tenure_days)}</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Gov. Continuity</div><div className="text-[20px] font-bold tabular">{selectedDistrictObj.continuity_pct}%</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">CM Terms</div><div className="text-[18px] font-bold tabular">{selectedDistrictObj.cm_terms}</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">vs. Pop (2011)</div><div className="text-[18px] font-bold tabular">{selectedDistrictObj.appt_vs_pop_ratio ?? '—'}×</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Major Portfolios (W3)</div><div className="text-[18px] font-bold tabular">{selectedDistrictObj.major_portfolio_appointments}</div></div>
                    <div className="rounded border border-[#E5E2DA] bg-white p-2.5"><div className="text-[9.5px] uppercase text-[#77736A]">Assembly Seats (2009+)</div><div className="text-[18px] font-bold tabular">{selectedDistrictObj.seat_count_2009}</div></div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#52504A]">Notable Ministers (click profile)</div>
                    {selectedDistrictObj.top_ministers.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedDistrictObj.top_ministers.map((nm: string) => (
                          <button key={nm} type="button" onClick={() => openMinisterByName(nm)} className="rounded-full border border-[#D6D3CB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171916] hover:border-[#A94332] hover:text-[#A94332]">
                            {nm}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[12px] text-[#68645C]">No verified ministerial appointments linked to this district in the current dataset (note: districts carved in 1998/1999/2014 share earlier history with parent districts).</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 3-Chart Analytical Row */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Regional Share vs Population vs Seats */}
            <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#52504A]">
                Regional Representation % vs. Population (Census 2011) &amp; Seats
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bundle.regional_metrics.map((r) => ({ ...r, reg: SHORT_REG(r.region) }))} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="reg" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="representation_share_pct" name="Appointments %" fill="#A94332" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="unique_share_pct" name="Unique Ministers %" fill="#171916" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="pop_share_pct" name="Pop % (2011)" fill="#94A3B8" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Decade-wise Representation Timeline */}
            <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#52504A]">
                Decade-Wise Regional Share of Verified Appointments (1960s–2020s)
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bundle.decade_timeline} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="decade" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} allowDataOverflow tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Legend wrapperStyle={{ fontSize: 10 }} />
                    {REGIONS.map((r) => (
                      <Bar key={r} dataKey={r} name={SHORT_REG(r)} stackId="a" fill={REGION_COLORS[r]} isAnimationActive={false} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Districts by Cumulative Tenure */}
          <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#52504A]">
              Top 14 Districts by Cumulative Ministerial Tenure (merged minister-years; click bar to inspect)
            </div>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topDistrictsTenure} margin={{ top: 10, right: 16, left: -8, bottom: 48 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                  <XAxis dataKey="label" angle={-28} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: '#52504A' }} />
                  <YAxis unit="y" tick={{ fontSize: 10, fill: '#52504A' }} />
                  <Tooltip content={<InteractiveChartTooltip suffix=" min-yrs" precision={1} />} />
                  <Bar dataKey="years" name="Cumulative Minister-Years" radius={[3, 3, 0, 0]} isAnimationActive={false} onClick={(d) => d?.district && setSelectedDistrict(d.district)}>
                    {topDistrictsTenure.map((entry) => (
                      <Cell key={entry.district} fill={REGION_COLORS[entry.region] || '#171916'} className="cursor-pointer" />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 7. GOVERNANCE ANALYSIS (HEATMAP + REGION x DEPT + AUDIT) */}
      {view === 'analysis' && (
        <div className="space-y-6">
          {/* Turnover Heatmap */}
          <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-[22px] font-semibold text-[#171916]">Ministerial Turnover Heatmap (1960s–2020s)</h3>
                <p className="text-[11.5px] text-[#68645C]">Number of distinct appointment spells recorded per department per decade. Higher values reflect frequent reshuffles or split ministries.</p>
              </div>
            </div>
            <table className="w-full text-[11px] min-w-[680px]">
              <thead className="border-b border-[#E5E5E3] text-[#68645C]">
                <tr>
                  <th className="py-2 pr-3 text-left font-semibold">Department</th>
                  {['1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'].map((dec) => (
                    <th key={dec} className="px-2 py-2 text-center font-mono">{dec}</th>
                  ))}
                  <th className="pl-3 py-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F4F1E9]">
                {bundle.turnover_heatmap.map((row) => (
                  <tr key={row.department}>
                    <td className="py-1.5 pr-3 font-medium text-[#171916]">
                      <button type="button" onClick={() => { setSelectedDept(row.department); setView('ministries'); }} className="hover:text-[#A94332] hover:underline text-left">
                        {row.department}
                      </button>
                    </td>
                    {['1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'].map((dec) => {
                      const val = row.decades[dec] || 0;
                      const bg = val === 0 ? '#F8F7F4' : val <= 2 ? '#F6E8E2' : val <= 4 ? '#EABFA9' : val <= 7 ? '#C96B4B' : '#7F1D1D';
                      const fg = val >= 5 ? '#FFFFFF' : '#171916';
                      return (
                        <td key={dec} className="p-0.5 text-center">
                          <div className="rounded py-1 font-mono text-[10.5px] font-semibold" style={{ backgroundColor: bg, color: fg }}>
                            {val || '·'}
                          </div>
                        </td>
                      );
                    })}
                    <td className="pl-3 py-1.5 text-right font-mono font-bold text-[#171916]">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Regional x Departmental Matrix */}
          <div className="rounded-md border border-[#E5E5E3] bg-white p-4 space-y-3 overflow-x-auto">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-[22px] font-semibold text-[#171916]">Regional Share Across Core Departments</h3>
                <p className="text-[11.5px] text-[#68645C]">Descriptive breakdown of verified-geography portfolio assignments across regions (1960–2026).</p>
              </div>
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                <button type="button" onClick={() => setDeptMatrixMode('pct')} className={`rounded px-2.5 py-0.5 font-medium ${deptMatrixMode === 'pct' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Share %</button>
                <button type="button" onClick={() => setDeptMatrixMode('count')} className={`rounded px-2.5 py-0.5 font-medium ${deptMatrixMode === 'count' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Count</button>
              </div>
            </div>
            <table className="w-full text-[11.5px] min-w-[680px]">
              <thead className="border-b border-[#E5E5E3] text-[#68645C] text-[10.5px]">
                <tr>
                  <th className="py-2 pr-3 text-left">Department</th>
                  {REGIONS.map((r) => <th key={r} className="px-2 py-2 text-right">{SHORT_REG(r)}</th>)}
                  <th className="pl-3 py-2 text-right">Addl. Chg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE7]">
                {bundle.region_dept_matrix.map((row) => (
                  <tr key={row.department} className="hover:bg-[#FAF9F6]">
                    <td className="py-1.5 pr-3 font-medium text-[#171916]">{row.department}</td>
                    {REGIONS.map((r) => {
                      const cell = row.regions[r];
                      const val = deptMatrixMode === 'pct' ? cell.share_pct : cell.count;
                      return (
                        <td key={r} className="px-2 py-1.5 text-right font-mono tabular">
                          {deptMatrixMode === 'pct' ? `${val.toFixed(1)}%` : val}
                        </td>
                      );
                    })}
                    <td className="pl-3 py-1.5 text-right font-mono text-[#68645C]">{row.additional_charge_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Transparent Verification & Data Integrity Audit */}
          <div className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6] p-5 space-y-3 text-[12px]">
            <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-[10.5px] text-[#2F5D4B]">
              <ShieldCheck className="h-4 w-4" />
              Data Integrity, Audit &amp; Known Caveats
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded border border-[#E5E2DA] bg-white p-3">
                <div className="text-[10px] uppercase text-[#77736A]">Geography Method</div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#52504A]">{bundle.meta.caveat_geo}</p>
              </div>
              <div className="rounded border border-[#E5E2DA] bg-white p-3">
                <div className="text-[10px] uppercase text-[#77736A]">Tenure Calculation</div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#52504A]">{bundle.meta.caveat_tenure}</p>
              </div>
              <div className="rounded border border-[#E5E2DA] bg-white p-3">
                <div className="text-[10px] uppercase text-[#77736A]">Department Caution</div>
                <p className="mt-1 text-[11.5px] leading-relaxed text-[#52504A]">{bundle.meta.caveat_departments}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] tabular text-[#52504A] pt-1">
              <span className="inline-flex items-center gap-1"><AlertTriangle className="h-3 w-3 text-[#D97706]" /> {bundle.audit.unmatched_geo_ministers} ministers unverified-geo (kept NULL)</span>
              <span><strong>{bundle.audit.duplicate_name_variants_merged}</strong> spelling variants merged</span>
              <span><strong>{bundle.audit.missing_date_fallbacks}</strong> missing start-dates defaulted to ministry oath</span>
              <span><strong>{bundle.audit.single_source_records_pct}%</strong> single-source historical rows (Wikipedia Council of Ministers archive)</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
