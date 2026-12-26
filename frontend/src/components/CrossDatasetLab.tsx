import React, { useMemo, useState } from 'react';
import * as d3 from 'd3';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { AssetDistributionBundle, DistrictMatrixBundle, DistrictMatrixRow } from '../types';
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

function tertile(val: number | null, sorted: number[]): 0 | 1 | 2 {
  if (val == null || sorted.length < 3) return 0;
  const q1 = sorted[Math.floor(sorted.length / 3)];
  const q2 = sorted[Math.floor((sorted.length * 2) / 3)];
  if (val <= q1) return 0;
  if (val <= q2) return 1;
  return 2;
}

function pearsonR(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 5) return null;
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
  return den > 0 ? num / den : null;
}

export const CrossDatasetLab: React.FC<CrossDatasetLabProps> = ({
  matrix,
  assetDist,
  distGeoJson,
}) => {
  const [xKey, setXKey] = useState<NumKey>('urban_pct');
  const [yKey, setYKey] = useState<NumKey>('avg_turnout_pct');
  const [bivarPair, setBivarPair] = useState<'urban_turnout' | 'sugar_mahayuti' | 'farm_assets'>('urban_turnout');
  const [mapTip, setMapTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [selectedAssetBin, setSelectedAssetBin] = useState<string | null>(null);

  const xMeta = X_OPTS.find((o) => o.key === xKey) || X_OPTS[0];
  const yMeta = Y_OPTS.find((o) => o.key === yKey) || Y_OPTS[0];

  const scatterData = useMemo(() => {
    if (!matrix) return [];
    return matrix.districts
      .filter((d) => d[xKey] != null && d[yKey] != null)
      .map((d) => ({
        district: d.district,
        region: d.region,
        seats: d.seats,
        x: Number(d[xKey]),
        y: Number(d[yKey]),
        color: REGION_STYLE_PALETTE[d.region] || '#64748B',
      }));
  }, [matrix, xKey, yKey]);

  const rVal = useMemo(() => {
    return pearsonR(
      scatterData.map((d) => d.x),
      scatterData.map((d) => d.y)
    );
  }, [scatterData]);

  // Bivariate map config
  const bivarCfg = useMemo(() => {
    if (bivarPair === 'sugar_mahayuti') {
      return { x: 'factories' as NumKey, y: 'mahayuti_seat_share_pct' as NumKey, xLbl: 'Sugar Mills', yLbl: 'Mahayuti Seat %' };
    }
    if (bivarPair === 'farm_assets') {
      return { x: 'farm_worker_pct_workers' as NumKey, y: 'median_assets_cr' as NumKey, xLbl: 'Farm Workers %', yLbl: 'Median Assets ₹Cr' };
    }
    return { x: 'urban_pct' as NumKey, y: 'avg_turnout_pct' as NumKey, xLbl: 'Urban Share %', yLbl: '2024 Turnout %' };
  }, [bivarPair]);

  const districtLookup = useMemo(() => {
    const m = new Map<string, DistrictMatrixRow>();
    matrix?.districts.forEach((d) => m.set(d.district, d));
    return m;
  }, [matrix]);

  // Precompute crisp d3-geoMercator SVG paths for the 35-district bivariate map
  // (zero extra WebGL context, instant paint, infinite-DPI print/retina clarity)
  const bivarPaths = useMemo(() => {
    if (!distGeoJson?.features?.length || !matrix) return [];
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
    return distGeoJson.features.map((f: any) => {
      const dname = String(f.properties?.district || '');
      const row = districtLookup.get(dname);
      const xv = row ? row[bivarCfg.x] : null;
      const yv = row ? row[bivarCfg.y] : null;
      const cx = tertile(xv, xs);
      const cy = tertile(yv, ys);
      const fill = xv != null && yv != null ? BIVAR_COLORS[cy][cx] : '#DFDCD3';
      return {
        district: dname,
        d: pathGen(f) || '',
        fill,
        tip: `${dname}: ${bivarCfg.xLbl} = ${xv ?? 'N/A'} | ${bivarCfg.yLbl} = ${yv ?? 'N/A'}`,
      };
    });
  }, [distGeoJson, matrix, bivarCfg, districtLookup]);

  if (!matrix && !assetDist) return null;

  return (
    <section className="space-y-5">
      <div className="border-t border-[#D6D3CB] pt-6">
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#52504A]">
          Cross-Dataset Laboratory · Correlation ≠ Causation
        </div>
        <h2 className="font-editorial text-[24px] font-semibold text-[#171916]">
          District Relationships, Bivariate Geography &amp; Wealth Distribution
        </h2>
      </div>

      {/* Row 1: Interactive District Scatterplot + 3x3 Bivariate Map */}
      {matrix && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#171916]">
                  Interactive District Scatterplot (n = {scatterData.length})
                </h3>
                <p className="text-[11px] text-[#52504A]">
                  Level: District · Period: 2024 vs Census 2011 · Pearson{' '}
                  <strong className="tabular text-[#171916]">
                    r = {rVal != null ? (rVal > 0 ? `+${rVal.toFixed(3)}` : rVal.toFixed(3)) : '—'}
                  </strong>
                </p>
              </div>
              <SourceTag label="Ecological (n=35)" kind="derived" />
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

            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 16, left: -6, bottom: 10 }} onClick={(event: any) => { const district = event?.activePayload?.[0]?.payload?.district; if (district) setSelectedDistrict(String(district)); }} style={{ cursor: 'pointer' }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                  <XAxis type="number" dataKey="x" name={xMeta.label} unit={xMeta.unit === '%' ? '%' : ''} tick={{ fontSize: 10, fill: '#52504A' }} />
                  <YAxis type="number" dataKey="y" name={yMeta.label} unit={yMeta.unit === '%' ? '%' : ''} tick={{ fontSize: 10, fill: '#52504A' }} />
                  <ZAxis type="number" dataKey="seats" range={[45, 220]} name="Seats" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ payload }) => {
                      const d = payload?.[0]?.payload;
                      if (!d) return null;
                      return (
                        <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1.5 text-[11px] shadow">
                          <div className="font-bold text-[#171916]">{d.district}</div>
                          <div className="text-[10px] text-[#52504A]">{d.region} · {d.seats} seats</div>
                          <div className="tabular mt-0.5">
                            {xMeta.label.split(' (')[0]}: <strong>{d.x} {xMeta.unit}</strong><br />
                            {yMeta.label}: <strong>{d.y} {yMeta.unit}</strong>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={scatterData}>
                    {scatterData.map((d, i) => (
                      <Cell key={i} fill={d.color} fillOpacity={0.86} stroke="#FFFFFF" strokeWidth={1} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-between gap-2 text-[10px] text-[#52504A] border-t border-[#EFECE4] pt-2">
              <div className="flex flex-wrap gap-2">
                {Object.entries(REGION_STYLE_PALETTE).map(([reg, col]) => (
                  <span key={reg} className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: col }} />
                    {reg.replace(' and Mumbai MMR', ' & MMR')}
                  </span>
                ))}
              </div>
              <span>Bubble size = seats · Source: {matrix.sources}</span>
            </div>
          </div>

          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#171916]">
                  3×3 Bivariate District Choropleth
                </h3>
                <p className="text-[11px] text-[#52504A]">
                  Tertile bins (Low / Mid / High) · Level: 35 Districts · Not AC-level.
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
                    onClick={() => setBivarPair(id)}
                    className={`rounded px-2 py-0.5 font-medium ${bivarPair === id ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A]'}`}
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
                {bivarPaths.map((bp: { district: string; d: string; fill: string; tip: string }) => (
                  <path
                    key={bp.district}
                    d={bp.d}
                    fill={bp.fill}
                    className="cursor-pointer transition-opacity hover:opacity-80"
                    stroke={selectedDistrict === bp.district ? "#171916" : "#F4F1E9"}
                    strokeWidth={selectedDistrict === bp.district ? 2.5 : 1}
                    onClick={() => setSelectedDistrict(bp.district)}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                      if (!rect) return;
                      setMapTip({ x: e.clientX - rect.left, y: e.clientY - rect.top, text: bp.tip });
                    }}
                  />
                ))}
              </svg>
              {/* 3x3 Legend Matrix */}
              <div className="pointer-events-none absolute bottom-2.5 right-2.5 rounded border border-[#D6D3CB] bg-[#FAF9F6]/95 p-2 text-[9px] text-[#171916] ">
                <div className="mb-1 text-center font-semibold">{bivarCfg.yLbl} ↑</div>
                <div className="grid grid-cols-3 gap-0.5">
                  {[2, 1, 0].map((ry) =>
                    [0, 1, 2].map((cx) => (
                      <span
                        key={`${ry}-${cx}`}
                        className="h-3.5 w-3.5 rounded-[1px]"
                        style={{ backgroundColor: BIVAR_COLORS[ry][cx] }}
                      />
                    ))
                  )}
                </div>
                <div className="mt-1 text-center font-semibold">{bivarCfg.xLbl} →</div>
              </div>
              {mapTip && (
                <div
                  className="pointer-events-none absolute z-20 rounded border border-[#D6D3CB] bg-[#FAF9F6]/97 px-2 py-1 text-[10px] shadow"
                  style={{ left: Math.min(mapTip.x + 10, 220), top: Math.max(8, mapTip.y - 24) }}
                >
                  {mapTip.text}
                </div>
              )}
            </div>
            <p className="text-[10.5px] text-[#52504A]">
              <strong>Limitation:</strong> {matrix.disclaimer} Palghar is grouped within Thane to match Census 2011 boundaries.
            </p>
          </div>
        </div>
      )}

      {selectedDistrict && matrix && (() => {
        const row = districtLookup.get(selectedDistrict);
        if (!row) return null;
        const scatter = scatterData.find((item) => item.district === selectedDistrict);
        const bivarX = row[bivarCfg.x];
        const bivarY = row[bivarCfg.y];
        return (
          <section className="rounded-md border border-[#B9AE98] bg-[#FAF9F6] p-4 space-y-3" aria-live="polite">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#68645C]">District inspection · linked chart and map selection</div>
                <h3 className="mt-0.5 font-editorial text-[20px] font-semibold text-[#171916]">{row.district}</h3>
                <p className="text-[11px] text-[#52504A]">{row.region} · {row.seats} Assembly seats</p>
              </div>
              <button type="button" onClick={() => setSelectedDistrict(null)} className="rounded border border-[#D6D3CB] bg-white px-2.5 py-1 text-[11px] font-medium text-[#52504A] hover:border-[#171916]">Clear selection</button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-[11px]">
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5"><div className="text-[#68645C]">Scatter · {xMeta.label}</div><strong className="mt-1 block tabular text-[16px] text-[#171916]">{scatter ? scatter.x.toLocaleString('en-IN') : 'Not available'} {scatter ? xMeta.unit : ''}</strong></div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5"><div className="text-[#68645C]">Scatter · {yMeta.label}</div><strong className="mt-1 block tabular text-[16px] text-[#171916]">{scatter ? scatter.y.toLocaleString('en-IN') : 'Not available'} {scatter ? yMeta.unit : ''}</strong></div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5"><div className="text-[#68645C]">Bivariate · {bivarCfg.xLbl}</div><strong className="mt-1 block tabular text-[16px] text-[#171916]">{bivarX == null ? 'Not available' : bivarX.toLocaleString('en-IN')}</strong></div>
              <div className="rounded border border-[#E2DDD2] bg-white p-2.5"><div className="text-[#68645C]">Bivariate · {bivarCfg.yLbl}</div><strong className="mt-1 block tabular text-[16px] text-[#171916]">{bivarY == null ? 'Not available' : bivarY.toLocaleString('en-IN')}</strong></div>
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
                {assetDist.unit} · Sample: 2014 (n={assetDist.sample_sizes['2014']}), 2019 (n={assetDist.sample_sizes['2019']}), 2024 (n={assetDist.sample_sizes['2024']})
              </p>
            </div>
            <SourceTag label="ADR / MyNeta (Nominal INR)" url="https://www.myneta.info/Maharashtra2024/" kind="affidavit" />
          </div>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={assetDist.bins} margin={{ top: 5, right: 14, left: -12, bottom: 5 }} onClick={(event: any) => { const bin = event?.activeLabel; if (typeof bin === 'string') setSelectedAssetBin(bin); }} style={{ cursor: 'pointer' }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                <XAxis dataKey="bin" tick={{ fontSize: 10.5, fill: '#171916' }} />
                <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar isAnimationActive={false} dataKey="pct_2014" name="2014 Winners (%)" fill="#A58A52" radius={[2, 2, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="pct_2019" name="2019 Winners (%)" fill="#496B58" radius={[2, 2, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="pct_2024" name="2024 Winners (%)" fill="#A94332" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {selectedAssetBin && (() => {
            const row = assetDist.bins.find((item) => item.bin === selectedAssetBin);
            if (!row) return null;
            return (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D6D3CB] bg-[#F4F1E9] px-3 py-2 text-[10px]">
                <div>
                  <div className="font-semibold text-[#171916]">Asset band: {row.bin}</div>
                  <div className="mt-0.5 text-[#52504A]">2014: {row.n_2014.toLocaleString('en-IN')} ({row.pct_2014.toFixed(1)}%) · 2019: {row.n_2019.toLocaleString('en-IN')} ({row.pct_2019.toFixed(1)}%) · 2024: {row.n_2024.toLocaleString('en-IN')} ({row.pct_2024.toFixed(1)}%)</div>
                </div>
                <button type="button" onClick={() => setSelectedAssetBin(null)} className="font-semibold text-[#A94332] underline underline-offset-2">Clear</button>
              </div>
            );
          })()}
          <p className="text-[10.5px] text-[#52504A]">
            <strong>Source &amp; Limitation:</strong> {assetDist.source}. {assetDist.limitation}
          </p>
        </div>
      )}
    </section>
  );
};
