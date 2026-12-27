import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import { RotateCcw, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { AssetDistributionBundle, DistrictMatrixBundle, DistrictMatrixRow } from '../types';
import { REGIONS } from '../lib/constants';
import { REGION_STYLE_PALETTE } from '../lib/maplibreLayers';
import { SourceTag } from './SourceTag';
import { InteractiveChartTooltip } from './InteractiveChartTooltip';

interface CrossDatasetLabProps {
  matrix: DistrictMatrixBundle | null;
  assetDist: AssetDistributionBundle | null;
  distGeoJson: any;
}

type NumKey =
  | 'urban_pct'
  | 'literacy_pct'
  | 'farm_worker_pct_workers'
  | 'lpg_png_hh_pct'
  | 'sc_pct'
  | 'st_pct'
  | 'muslim_pct'
  | 'buddhist_pct'
  | 'sex_ratio'
  | 'factories'
  | 'avg_turnout_pct'
  | 'mahayuti_seat_share_pct'
  | 'avg_margin_pct'
  | 'avg_enp'
  | 'median_assets_cr';

const X_OPTS: { key: NumKey; label: string; unit: string }[] = [
  { key: 'urban_pct', label: 'Urban Share (Census 2011)', unit: '%' },
  { key: 'farm_worker_pct_workers', label: 'Farm Workers (Census 2011)', unit: '%' },
  { key: 'lpg_png_hh_pct', label: 'LPG/PNG Households (Census 2011)', unit: '%' },
  { key: 'literacy_pct', label: 'Literacy Rate (Census 2011)', unit: '%' },
  { key: 'sex_ratio', label: 'Sex Ratio (Census 2011)', unit: '/1k' },
  { key: 'sc_pct', label: 'SC Share (Census 2011)', unit: '%' },
  { key: 'st_pct', label: 'ST Share (Census 2011)', unit: '%' },
  { key: 'muslim_pct', label: 'Muslim Share (Census 2011)', unit: '%' },
  { key: 'buddhist_pct', label: 'Buddhist Share (Census 2011)', unit: '%' },
  { key: 'factories', label: 'Registered Sugar Mills', unit: 'mills' },
];

const Y_OPTS: { key: NumKey; label: string; unit: string }[] = [
  { key: 'avg_turnout_pct', label: '2024 Turnout', unit: '%' },
  { key: 'mahayuti_seat_share_pct', label: '2024 Mahayuti Seat Share', unit: '%' },
  { key: 'avg_margin_pct', label: '2024 Avg Margin', unit: '%' },
  { key: 'median_assets_cr', label: '2024 Median Winner Assets', unit: '₹Cr' },
  { key: 'avg_enp', label: '2024 Avg Seat ENP', unit: 'eff.' },
];

// Restrained editorial 3x3 bivariate palette (row=Y low->high, col=X low->high)
const BIVAR_COLORS: string[][] = [
  ['#ECE8DE', '#D5B8A8', '#A94332'], // Y low
  ['#B8C7BF', '#A39B8F', '#86423E'], // Y mid
  ['#496B58', '#4E5D55', '#322926'], // Y high
];

function binValue(key: NumKey, val: number | null, sorted: number[]): 0 | 1 | 2 {
  if (val == null || sorted.length < 3) return 0;
  // Zero-inflated sugar mills need explicit meaningful bins instead of duplicate 0 quantiles
  if (key === 'factories') {
    if (val === 0) return 0;
    if (val <= 9) return 1;
    return 2;
  }
  const q1 = sorted[Math.floor(sorted.length / 3)];
  const q2 = sorted[Math.floor((sorted.length * 2) / 3)];
  if (val <= q1) return 0;
  if (val <= q2) return 1;
  return 2;
}

function olsStats(xs: number[], ys: number[]): { r: number; r2: number; slope: number; intercept: number } | null {
  const n = xs.length;
  if (n < 4) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  if (den === 0 || dx === 0) return null;
  const r = num / den;
  const slope = num / dx;
  const intercept = my - slope * mx;
  return { r, r2: r * r, slope, intercept };
}

export const CrossDatasetLab: React.FC<CrossDatasetLabProps> = ({
  matrix,
  assetDist,
  distGeoJson,
}) => {
  const [xKey, setXKey] = useState<NumKey>('urban_pct');
  const [yKey, setYKey] = useState<NumKey>('avg_turnout_pct');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [bivarPair, setBivarPair] = useState<'urban_turnout' | 'sugar_mahayuti' | 'farm_assets'>('urban_turnout');
  const [selectedCell, setSelectedCell] = useState<string | null>(null); // e.g. "2-0" (row-col)
  const [mapTip, setMapTip] = useState<{ x: number; y: number; text: string; sub: string } | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [assetMetric, setAssetMetric] = useState<'pct' | 'count'>('pct');
  const [selectedAssetBin, setSelectedAssetBin] = useState<string | null>(null);

  const xMeta = X_OPTS.find((o) => o.key === xKey) || X_OPTS[0];
  const yMeta = Y_OPTS.find((o) => o.key === yKey) || Y_OPTS[0];

  const bivarCfg = useMemo(() => {
    if (bivarPair === 'sugar_mahayuti') {
      return { x: 'factories' as NumKey, y: 'mahayuti_seat_share_pct' as NumKey, xLbl: 'Sugar Mills', yLbl: 'Mahayuti Seat %' };
    }
    if (bivarPair === 'farm_assets') {
      return { x: 'farm_worker_pct_workers' as NumKey, y: 'median_assets_cr' as NumKey, xLbl: 'Farm Workers %', yLbl: 'Median Assets ₹Cr' };
    }
    return { x: 'urban_pct' as NumKey, y: 'avg_turnout_pct' as NumKey, xLbl: 'Urban Share %', yLbl: '2024 Turnout %' };
  }, [bivarPair]);

  const handleBivarSwitch = (pair: 'urban_turnout' | 'sugar_mahayuti' | 'farm_assets') => {
    setBivarPair(pair);
    setSelectedCell(null);
    if (pair === 'sugar_mahayuti') {
      setXKey('factories');
      setYKey('mahayuti_seat_share_pct');
    } else if (pair === 'farm_assets') {
      setXKey('farm_worker_pct_workers');
      setYKey('median_assets_cr');
    } else {
      setXKey('urban_pct');
      setYKey('avg_turnout_pct');
    }
  };

  const districtLookup = useMemo(() => {
    const m = new Map<string, DistrictMatrixRow>();
    matrix?.districts.forEach((d) => m.set(d.district, d));
    return m;
  }, [matrix]);

  const activeDistricts = useMemo(() => {
    if (!matrix) return [];
    if (regionFilter === 'ALL') return matrix.districts;
    return matrix.districts.filter((d) => d.region === regionFilter);
  }, [matrix, regionFilter]);

  const scatterData = useMemo(() => {
    return activeDistricts
      .filter((d) => d[xKey] != null && d[yKey] != null)
      .map((d) => ({
        district: d.district,
        region: d.region,
        seats: d.seats,
        x: Number(d[xKey]),
        y: Number(d[yKey]),
        color: REGION_STYLE_PALETTE[d.region] || '#64748B',
      }))
      .sort((a, b) => a.x - b.x);
  }, [activeDistricts, xKey, yKey]);

  const regStats = useMemo(
    () =>
      olsStats(
        scatterData.map((d) => d.x),
        scatterData.map((d) => d.y)
      ),
    [scatterData]
  );

  // Two-point OLS line endpoints overlaid cleanly on ComposedChart
  const trendLineData = useMemo(() => {
    if (!regStats || scatterData.length < 2) return [];
    const minX = scatterData[0].x;
    const maxX = scatterData[scatterData.length - 1].x;
    return [
      { x: minX, trend: Number((regStats.slope * minX + regStats.intercept).toFixed(2)) },
      { x: maxX, trend: Number((regStats.slope * maxX + regStats.intercept).toFixed(2)) },
    ];
  }, [regStats, scatterData]);

  // Crisp d3-geoMercator 35-district bivariate SVG paths + cell counts
  const { bivarPaths, cellCounts } = useMemo(() => {
    if (!distGeoJson?.features?.length || !matrix) return { bivarPaths: [], cellCounts: new Map<string, number>() };
    const projection = d3.geoMercator().fitExtent(
      [
        [14, 12],
        [496, 276],
      ],
      distGeoJson
    );
    const pathGen = d3.geoPath().projection(projection);
    const xs = matrix.districts.map((d) => d[bivarCfg.x]).filter((v): v is number => v != null).sort((a, b) => a - b);
    const ys = matrix.districts.map((d) => d[bivarCfg.y]).filter((v): v is number => v != null).sort((a, b) => a - b);
    const counts = new Map<string, number>();

    const paths = distGeoJson.features.map((f: any) => {
      const dname = String(f.properties?.district || '');
      const row = districtLookup.get(dname);
      const xv = row ? row[bivarCfg.x] : null;
      const yv = row ? row[bivarCfg.y] : null;
      const cx = binValue(bivarCfg.x, xv, xs);
      const cy = binValue(bivarCfg.y, yv, ys);
      const cellKey = `${cy}-${cx}`;
      if (xv != null && yv != null) {
        counts.set(cellKey, (counts.get(cellKey) || 0) + 1);
      }
      const inRegion = regionFilter === 'ALL' || row?.region === regionFilter;
      const inCell = !selectedCell || selectedCell === cellKey;
      const fill = xv != null && yv != null ? BIVAR_COLORS[cy][cx] : '#DFDCD3';
      return {
        district: dname,
        region: row?.region || '',
        d: pathGen(f) || '',
        fill,
        cellKey,
        dimmed: !inRegion || !inCell,
        tip: dname,
        sub: `${bivarCfg.xLbl}: ${xv ?? 'N/A'} · ${bivarCfg.yLbl}: ${yv ?? 'N/A'}`,
      };
    });
    return { bivarPaths: paths, cellCounts: counts };
  }, [distGeoJson, matrix, bivarCfg, districtLookup, regionFilter, selectedCell]);

  const assetChartData = useMemo(() => {
    if (!assetDist) return [];
    return assetDist.bins.map((b) => ({
      ...b,
      v2014: assetMetric === 'pct' ? b.pct_2014 : b.n_2014,
      v2019: assetMetric === 'pct' ? b.pct_2019 : b.n_2019,
      v2024: assetMetric === 'pct' ? b.pct_2024 : b.n_2024,
      shift_pp: Number((b.pct_2024 - b.pct_2014).toFixed(1)),
    }));
  }, [assetDist, assetMetric]);

  if (!matrix && !assetDist) return null;

  const hasFilters = regionFilter !== 'ALL' || selectedCell != null || selectedDistrict != null;

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#D6D3CB] pt-6">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#52504A]">
            Cross-Dataset Laboratory · Correlation ≠ Causation
          </div>
          <h2 className="font-editorial text-[24px] font-semibold text-[#171916]">
            District Relationships, Bivariate Geography &amp; Wealth Distribution
          </h2>
        </div>

        {/* Shared Region Filter across BOTH Scatterplot & Bivariate Map */}
        {matrix && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setRegionFilter('ALL');
                setSelectedDistrict(null);
              }}
              className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${
                regionFilter === 'ALL'
                  ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                  : 'border-[#D6D3CB] bg-white text-[#52504A] hover:border-[#171916]'
              }`}
            >
              All 35
            </button>
            {REGIONS.map((reg) => {
              const on = regionFilter === reg;
              return (
                <button
                  key={reg}
                  type="button"
                  onClick={() => {
                    setRegionFilter(on ? 'ALL' : reg);
                    setSelectedDistrict(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                    on
                      ? 'border-transparent text-white'
                      : 'border-[#D6D3CB] bg-white text-[#52504A] hover:border-[#171916]'
                  }`}
                  style={on ? { backgroundColor: REGION_STYLE_PALETTE[reg] } : undefined}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: on ? '#FFFFFF' : REGION_STYLE_PALETTE[reg] }}
                  />
                  {reg.replace(' and Mumbai MMR', ' & MMR')}
                </button>
              );
            })}
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setRegionFilter('ALL');
                  setSelectedCell(null);
                  setSelectedDistrict(null);
                }}
                className="ml-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#A94332] hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            )}
          </div>
        )}
      </div>

      {/* Row 1: Interactive District Scatterplot (with OLS trendline!) + Clickable 3x3 Bivariate Map */}
      {matrix && (
        <div className="grid gap-5 lg:grid-cols-2 items-start">
          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#171916]">
                  Interactive District Scatterplot (n = {scatterData.length})
                </h3>
                <p className="text-[11px] text-[#52504A]">
                  {regionFilter === 'ALL' ? 'All Maharashtra' : regionFilter} ·{' '}
                  <strong className="tabular text-[#171916]">
                    r = {regStats ? (regStats.r > 0 ? `+${regStats.r.toFixed(3)}` : regStats.r.toFixed(3)) : '—'}
                  </strong>
                  {regStats && (
                    <span className="ml-1.5 tabular text-[#78716C]">
                      · R² = {regStats.r2.toFixed(2)}
                    </span>
                  )}
                </p>
              </div>
              <SourceTag label="Ecological + OLS fit" kind="derived" />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <label className="flex flex-col gap-0.5 text-[#52504A]">
                X-axis (structural predictor)
                <select
                  value={xKey}
                  onChange={(e) => setXKey(e.target.value as NumKey)}
                  className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2 py-1 text-[#171916] font-medium"
                >
                  {X_OPTS.map((o) => (
                    <option key={o.key} value={o.key}>{o.label}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-0.5 text-[#52504A]">
                Y-axis (2024 outcome)
                <select
                  value={yKey}
                  onChange={(e) => setYKey(e.target.value as NumKey)}
                  className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2 py-1 text-[#171916] font-medium"
                >
                  {Y_OPTS.map((o) => (
                    <option key={o.key} value={o.key}>{o.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="h-[275px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart margin={{ top: 10, right: 16, left: -6, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    domain={['auto', 'auto']}
                    name={xMeta.label}
                    unit={xMeta.unit === '%' ? '%' : ''}
                    tick={{ fontSize: 10, fill: '#52504A' }}
                  />
                  <YAxis
                    type="number"
                    dataKey="y"
                    domain={['auto', 'auto']}
                    name={yMeta.label}
                    unit={yMeta.unit === '%' ? '%' : ''}
                    tick={{ fontSize: 10, fill: '#52504A' }}
                  />
                  <ZAxis type="number" dataKey="seats" range={[45, 220]} name="Seats" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ payload }) => {
                      const d = payload?.find((p: any) => p?.payload?.district)?.payload;
                      if (!d) return null;
                      return (
                        <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] shadow">
                          <div className="font-bold text-[#171916]">{d.district}</div>
                          <div className="text-[10px] text-[#52504A]">{d.region} · {d.seats} seats (click to inspect)</div>
                          <div className="tabular mt-0.5">
                            {xMeta.label.split(' (')[0]}: <strong>{d.x} {xMeta.unit}</strong><br />
                            {yMeta.label}: <strong>{d.y} {yMeta.unit}</strong>
                          </div>
                        </div>
                      );
                    }}
                  />
                  {trendLineData.length === 2 && (
                    <Line
                      data={trendLineData}
                      dataKey="trend"
                      type="linear"
                      stroke="#171916"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      strokeOpacity={0.45}
                      dot={false}
                      activeDot={false}
                      isAnimationActive={false}
                      tooltipType="none"
                    />
                  )}
                  <Scatter
                    data={scatterData}
                    isAnimationActive={false}
                    style={{ cursor: 'pointer' }}
                    onClick={(point: any) => {
                      const dist = point?.district || point?.payload?.district;
                      if (dist) setSelectedDistrict((prev) => (prev === dist ? null : String(dist)));
                    }}
                  >
                    {scatterData.map((d) => {
                      const isSel = selectedDistrict === d.district;
                      const dimmed = selectedDistrict != null && !isSel;
                      return (
                        <Cell
                          key={d.district}
                          fill={d.color}
                          fillOpacity={dimmed ? 0.25 : 0.9}
                          stroke={isSel ? '#171916' : '#FFFFFF'}
                          strokeWidth={isSel ? 2.5 : 1}
                        />
                      );
                    })}
                  </Scatter>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-[10px] text-[#52504A] border-t border-[#EFECE4] pt-2">
              <span>Click any bubble to cross-highlight on the map · Bubble size = seats</span>
              <span>Dashed line = OLS trend · {matrix.sources}</span>
            </div>
          </div>

          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#171916]">
                  3×3 Bivariate District Choropleth
                </h3>
                <p className="text-[11px] text-[#52504A]">
                  {bivarCfg.x === 'factories' ? 'Bins: 0 / 1–9 / 10+ mills' : 'Tertile bins (Low / Mid / High)'} · Click legend cells or districts
                </p>
              </div>
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[10px]">
                {([
                  ['urban_turnout', 'Urban × Turnout'],
                  ['sugar_mahayuti', 'Sugar × Mahayuti'],
                  ['farm_assets', 'Farm × Assets'],
                ] as const).map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleBivarSwitch(id)}
                    className={`rounded px-2 py-0.5 font-medium transition-colors ${
                      bivarPair === id ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:text-[#171916]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-[290px] w-full overflow-hidden rounded border border-[#E7E4DC] bg-[#F4F1E9]">
              <svg
                viewBox="0 0 510 288"
                preserveAspectRatio="xMidYMid meet"
                className="h-full w-full"
                role="img"
                aria-label="Bivariate district choropleth"
                onMouseLeave={() => setMapTip(null)}
              >
                {bivarPaths.map((bp: any) => {
                  const isSel = selectedDistrict === bp.district;
                  return (
                    <path
                      key={bp.district}
                      d={bp.d}
                      fill={bp.fill}
                      fillOpacity={bp.dimmed && !isSel ? 0.22 : 1}
                      className="cursor-pointer transition-opacity hover:opacity-85"
                      stroke={isSel ? '#171916' : '#F4F1E9'}
                      strokeWidth={isSel ? 2.4 : 1}
                      onClick={() => setSelectedDistrict((prev) => (prev === bp.district ? null : bp.district))}
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                        if (!rect) return;
                        setMapTip({ x: e.clientX - rect.left, y: e.clientY - rect.top, text: bp.tip, sub: bp.sub });
                      }}
                    />
                  );
                })}
              </svg>

              {/* Interactive clickable 3x3 Legend Matrix */}
              <div className="absolute bottom-2.5 right-2.5 rounded border border-[#D6D3CB] bg-[#FAF9F6]/97 p-2 text-[9.5px] text-[#171916] shadow-sm">
                <div className="mb-1 flex items-center justify-between gap-1 font-semibold">
                  <span>{bivarCfg.yLbl} ↑</span>
                  {selectedCell && (
                    <button
                      type="button"
                      onClick={() => setSelectedCell(null)}
                      aria-label="Clear bivariate cell filter"
                      className="text-[#A94332] hover:underline"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-stretch gap-1">
                  <div className="flex flex-col justify-between py-0.5 text-[7.5px] font-medium uppercase tracking-wide text-[#68645C] leading-none">
                    <span>Hi</span>
                    <span>Lo</span>
                  </div>
                  <div className="grid grid-cols-3 gap-0.5">
                    {[2, 1, 0].map((ry) =>
                      [0, 1, 2].map((cx) => {
                        const key = `${ry}-${cx}`;
                        const cnt = cellCounts.get(key) || 0;
                        const on = selectedCell === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedCell(on ? null : key)}
                            title={`Click to filter ${cnt} district${cnt === 1 ? '' : 's'} in this bin`}
                            className={`flex h-5 w-5 items-center justify-center rounded-[1px] text-[8.5px] font-bold transition-transform ${
                              on ? 'ring-1.5 ring-[#171916] scale-110 z-10' : 'hover:scale-105'
                            }`}
                            style={{
                              backgroundColor: BIVAR_COLORS[ry][cx],
                              color: ry === 2 || cx === 2 ? '#FFFFFF' : '#171916',
                            }}
                          >
                            {cnt > 0 ? cnt : ''}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
                <div className="mt-1 flex items-center justify-between text-[7.5px] font-medium uppercase tracking-wide text-[#68645C] pl-3">
                  <span>Lo</span>
                  <span className="font-semibold normal-case tracking-normal text-[#171916]">{bivarCfg.xLbl} →</span>
                  <span>Hi</span>
                </div>
              </div>

              {mapTip && (
                <div
                  className="pointer-events-none absolute z-20 max-w-[240px] rounded border border-[#D6D3CB] bg-[#FAF9F6]/97 px-2.5 py-1.5 text-[10px] shadow"
                  style={{
                    left: mapTip.x > 260 ? Math.max(8, mapTip.x - 190) : mapTip.x + 12,
                    top: mapTip.y < 60 ? mapTip.y + 14 : mapTip.y - 44,
                  }}
                >
                  <div className="font-bold text-[#171916]">{mapTip.text}</div>
                  <div className="tabular text-[#52504A]">{mapTip.sub}</div>
                </div>
              )}
            </div>
            <p className="text-[10.5px] text-[#52504A]">
              <strong>Limitation:</strong> {matrix.disclaimer} Palghar is grouped within Thane to match Census 2011 boundaries.
            </p>
          </div>
        </div>
      )}

      {/* Linked District Inspection Panel */}
      {selectedDistrict && matrix && (() => {
        const row = districtLookup.get(selectedDistrict);
        if (!row) return null;
        return (
          <section className="rounded-md border border-[#B9AE98] bg-[#FAF9F6] p-4 space-y-3" aria-live="polite">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#68645C]">
                  District Inspection · Linked Scatterplot &amp; Bivariate Map Selection
                </div>
                <h3 className="mt-0.5 font-editorial text-[20px] font-semibold text-[#171916]">{row.district}</h3>
                <p className="text-[11px] text-[#52504A]">{row.region} · {row.seats} Assembly seats</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDistrict(null)}
                className="rounded border border-[#D6D3CB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#52504A] hover:border-[#171916]"
              >
                Clear selection
              </button>
            </div>
            <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 text-[11px]">
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5">
                <div className="text-[#68645C]">2024 Turnout</div>
                <strong className="mt-0.5 block tabular text-[15px] text-[#171916]">{row.avg_turnout_pct != null ? `${row.avg_turnout_pct}%` : '—'}</strong>
              </div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5">
                <div className="text-[#68645C]">Mahayuti Seat %</div>
                <strong className="mt-0.5 block tabular text-[15px] text-[#171916]">{row.mahayuti_seat_share_pct != null ? `${row.mahayuti_seat_share_pct}%` : '—'}</strong>
              </div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5">
                <div className="text-[#68645C]">Urban / Literacy</div>
                <strong className="mt-0.5 block tabular text-[14px] text-[#171916]">{row.urban_pct ?? '—'}% / {row.literacy_pct ?? '—'}%</strong>
              </div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5">
                <div className="text-[#68645C]">SC / ST / Muslim</div>
                <strong className="mt-0.5 block tabular text-[13px] text-[#171916]">{row.sc_pct ?? '—'}% · {row.st_pct ?? '—'}% · {row.muslim_pct ?? '—'}%</strong>
              </div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5">
                <div className="text-[#68645C]">Sugar Mills</div>
                <strong className="mt-0.5 block tabular text-[15px] text-[#171916]">{row.factories ?? 0}</strong>
              </div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5">
                <div className="text-[#68645C]">Median Assets</div>
                <strong className="mt-0.5 block tabular text-[15px] text-[#171916]">{row.median_assets_cr != null ? `₹${row.median_assets_cr} Cr` : '—'}</strong>
              </div>
            </div>
            <p className="text-[10px] text-[#68645C]">District-level aggregates only. Selecting a district does not imply an individual-level relationship or causation.</p>
          </section>
        );
      })()}

      {/* Row 2: Winner Declared Wealth Distribution (2014 vs 2019 vs 2024) */}
      {assetDist && (
        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[#171916]">
                Declared Winner Wealth Distribution ({assetDist.period})
              </h3>
              <p className="text-[11px] text-[#52504A]">
                {assetMetric === 'pct' ? assetDist.unit : 'Count of matched winning candidates (n)'} · 2014 (n={assetDist.sample_sizes['2014']}), 2019 (n={assetDist.sample_sizes['2019']}), 2024 (n={assetDist.sample_sizes['2024']})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setAssetMetric('pct')}
                  className={`rounded px-2 py-0.5 font-semibold ${assetMetric === 'pct' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A]'}`}
                >
                  Share %
                </button>
                <button
                  type="button"
                  onClick={() => setAssetMetric('count')}
                  className={`rounded px-2 py-0.5 font-semibold ${assetMetric === 'count' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A]'}`}
                >
                  Count (n)
                </button>
              </div>
              <SourceTag label="ADR / MyNeta (Nominal INR)" url="https://www.myneta.info/Maharashtra2024/" kind="affidavit" />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 border-b border-[#EFECE4] pb-2.5 text-[10px]">
            <span className="self-center text-[9.5px] font-semibold uppercase tracking-wide text-[#68645C] mr-1">
              2014→2024 shift:
            </span>
            {assetChartData.map((row) => (
              <button
                key={row.bin}
                type="button"
                onClick={() => setSelectedAssetBin((prev) => (prev === row.bin ? null : row.bin))}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 tabular font-semibold transition-colors ${
                  selectedAssetBin === row.bin
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                    : 'border-[#E4E0D7] bg-[#FAF9F6] text-[#171916] hover:border-[#171916]'
                }`}
              >
                <span className="font-sans font-medium opacity-80">{row.bin}</span>
                <span
                  className={
                    selectedAssetBin === row.bin
                      ? 'opacity-95'
                      : row.shift_pp > 0
                      ? 'text-[#8E2A1B]'
                      : row.shift_pp < 0
                      ? 'text-[#2F5D4B]'
                      : 'text-[#68645C]'
                  }
                >
                  {row.shift_pp > 0 ? `+${row.shift_pp}` : row.shift_pp}pp
                </span>
              </button>
            ))}
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={assetChartData}
                margin={{ top: 5, right: 14, left: -12, bottom: 5 }}
                onClick={(event: any) => {
                  const bin = event?.activeLabel;
                  if (typeof bin === 'string') setSelectedAssetBin((prev) => (prev === bin ? null : bin));
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                <XAxis dataKey="bin" tick={{ fontSize: 10.5, fill: '#171916' }} />
                <YAxis unit={assetMetric === 'pct' ? '%' : ''} tick={{ fontSize: 10, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip suffix={assetMetric === 'pct' ? '%' : ' MLAs'} precision={assetMetric === 'pct' ? 1 : 0} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar isAnimationActive={false} dataKey="v2014" name="2014 Winners" fill="#A58A52" radius={[2, 2, 0, 0]}>
                  {assetChartData.map((entry) => (
                    <Cell key={entry.bin} fillOpacity={selectedAssetBin && selectedAssetBin !== entry.bin ? 0.3 : 1} />
                  ))}
                </Bar>
                <Bar isAnimationActive={false} dataKey="v2019" name="2019 Winners" fill="#496B58" radius={[2, 2, 0, 0]}>
                  {assetChartData.map((entry) => (
                    <Cell key={entry.bin} fillOpacity={selectedAssetBin && selectedAssetBin !== entry.bin ? 0.3 : 1} />
                  ))}
                </Bar>
                <Bar isAnimationActive={false} dataKey="v2024" name="2024 Winners" fill="#A94332" radius={[2, 2, 0, 0]}>
                  {assetChartData.map((entry) => (
                    <Cell key={entry.bin} fillOpacity={selectedAssetBin && selectedAssetBin !== entry.bin ? 0.3 : 1} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {selectedAssetBin && (() => {
            const row = assetChartData.find((item) => item.bin === selectedAssetBin);
            if (!row) return null;
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D6D3CB] bg-[#F4F1E9] px-3 py-2 text-[11px]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#171916]">Asset band: {row.bin}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular ${
                        row.shift_pp > 0 ? 'bg-[#F8E5E2] text-[#8E2A1B]' : 'bg-[#E9EFEA] text-[#2F5D4B]'
                      }`}
                    >
                      {row.shift_pp > 0 ? `+${row.shift_pp}` : row.shift_pp} pp (2014→2024)
                    </span>
                  </div>
                  <div className="mt-0.5 tabular text-[#52504A]">
                    2014: <strong>{row.n_2014}</strong> ({row.pct_2014.toFixed(1)}%) · 2019: <strong>{row.n_2019}</strong> ({row.pct_2019.toFixed(1)}%) · 2024: <strong>{row.n_2024}</strong> ({row.pct_2024.toFixed(1)}%)
                  </div>
                </div>
                <button type="button" onClick={() => setSelectedAssetBin(null)} className="font-semibold text-[#A94332] hover:underline">
                  Clear
                </button>
              </div>
            );
          })()}

          <p className="text-[10.5px] text-[#52504A]">
            <strong>Source &amp; Limitation:</strong> {assetDist.source}. {assetDist.limitation} Click any bar group to inspect exact MLA counts and the 2014→2024 shift.
          </p>
        </div>
      )}
    </section>
  );
};
