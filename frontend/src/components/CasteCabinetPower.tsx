import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { AffidavitsBundle, AssetDistributionBundle, AssetGrowthBundle, CasteBundle, CensusPcaBundle, DistrictCorrelationsBundle, DistrictMatrixBundle, PartyInfo, ReservedSeatsBundle, SugarEconomyBundle } from '../types';
import { fmtNum, partyColor } from '../lib/constants';
import { SourceTag } from './SourceTag';
import { CrossDatasetLab } from './CrossDatasetLab';
import { GovernanceIntelligence } from './GovernanceIntelligence';
import { InteractiveChartTooltip } from './InteractiveChartTooltip';

interface CasteCabinetPowerProps {
  bundle: CasteBundle;
  sugarBundle?: SugarEconomyBundle | null;
  affidavitsBundle?: AffidavitsBundle | null;
  assetGrowthBundle?: AssetGrowthBundle | null;
  districtCorrelations?: DistrictCorrelationsBundle | null;
  censusPca?: CensusPcaBundle | null;
  reservedSeats?: ReservedSeatsBundle | null;
  districtMatrix?: DistrictMatrixBundle | null;
  assetDist?: AssetDistributionBundle | null;
  distGeoJson?: any;
  partyMap: Map<string, PartyInfo>;
}

export const CasteCabinetPower: React.FC<CasteCabinetPowerProps> = ({
  bundle,
  sugarBundle,
  affidavitsBundle,
  assetGrowthBundle,
  districtCorrelations,
  censusPca,
  reservedSeats,
  districtMatrix = null,
  assetDist = null,
  distGeoJson = null,
  partyMap,
}) => {
  const [growthPair, setGrowthPair] = useState<'2019-2024' | '2014-2019'>('2019-2024');
  const [weightMode, setWeightMode] = useState<'max' | 'sum'>('max');
  const [corrOutcome, setCorrOutcome] = useState<'turnout' | 'mahayuti'>('turnout');
  const [selectedCorrelation, setSelectedCorrelation] = useState<string | null>(null);
  const [resvType, setResvType] = useState<'SC' | 'ST'>('SC');
  const [selectedReservedYear, setSelectedReservedYear] = useState<number | string | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string | null>(null);
  const [selectedCasteGroup, setSelectedCasteGroup] = useState<string | null>(null);
  const [selectedSugarDistrict, setSelectedSugarDistrict] = useState<string | null>(null);
  const [selectedSugarYear, setSelectedSugarYear] = useState<number | string | null>(null);

  const censusRows = bundle.demographics.filter((d) => d.data_type_flag === 'Official Census 2011');
  const commRows = bundle.demographics.filter((d) => d.data_type_flag.startsWith('Commission Estimate'));
  const csds2014 = bundle.demographics.filter(
    (d) => d.election_year === 2014 && d.data_type_flag === 'Survey Estimate (CSDS–Lokniti)'
  );
  const csds2014Regional = bundle.demographics.filter(
    (d) => d.election_year === 2014 && d.data_type_flag === 'Survey Estimate (CSDS–Lokniti Regional)'
  );
  const csds2024 = bundle.demographics.filter(
    (d) => d.election_year === 2024 && d.data_type_flag.includes('CSDS')
  );

  const regionChart = bundle.disparity.by_region.map((r) => ({
    region: r.region.replace(' and Mumbai MMR', ' & MMR'),
    'Portfolio Share %': weightMode === 'max' ? r.share_max_pct : r.share_sum_pct,
    'Ruling MLA Share %': r.ruling_mla_share_pct,
    index: weightMode === 'max' ? r.disparity_index_max : r.disparity_index_sum,
  }));

  const casteChart = bundle.disparity.by_caste_group.map((c) => ({
    group: c.caste_group,
    'Minister Share %': c.minister_share_pct,
    'Portfolio Share %': weightMode === 'max' ? c.share_max_pct : c.share_sum_pct,
  }));

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 space-y-7 bg-white">
      {/* Swiss Civic-Editorial Masthead */}
      <header className="space-y-5 border-b border-[#E5E5E3] pb-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#77736A]">
              Chapter III · Social Coalition &amp; Political Economy
            </div>
            <h1 className="mt-1 text-[34px] sm:text-[42px] font-bold tracking-[-0.04em] leading-none text-[#171916]">
              Caste, Cooperatives &amp; Cabinet Power
            </h1>
            <p className="mt-2 max-w-[700px] text-[13.5px] text-[#52504A]">
              Census 2011, litigated commission estimates, CSDS–Lokniti surveys, official sugar factories (mahasugar.in), and ADR/MyNeta affidavits (<span className="whitespace-nowrap">as of {bundle.disparity.as_of_date}</span>).
            </p>
          </div>
          <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11.5px]">
            <button
              onClick={() => setWeightMode('max')}
              className={`rounded px-3 py-1 font-medium transition-colors ${weightMode === 'max' ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:text-[#171916]'}`}
            >
              Max Portfolio Weight
            </button>
            <button
              onClick={() => setWeightMode('sum')}
              className={`rounded px-3 py-1 font-medium transition-colors ${weightMode === 'sum' ? 'bg-[#171916] text-white' : 'text-[#52504A] hover:text-[#171916]'}`}
            >
              Sum Weight (Sensitivity)
            </button>
          </div>
        </div>
        <nav aria-label="Chapter sections" className="flex flex-wrap gap-1.5 text-[11px]">
          {[
            ['#gov-intelligence', '00 Governance Intelligence (1960–2026)'],
            ['#cc-cabinet', '01 Current Disparity'],
            ['#cc-votes', '02 Survey Votes'],
            ['#cc-sugar', '03 Sugar Mills'],
            ['#cc-affidavits', '04 Affidavits'],
            ['#cross-dataset-lab', '05 Spatial Lab'],
          ].map(([href, label]) => (
            <a
              key={href}
              href={href}
              className="rounded-full border border-[#E5E5E3] bg-[#FAF9F6] px-3 py-1 font-medium text-[#52504A] transition-colors hover:border-[#171916] hover:text-[#171916]"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* Historical State Cabinet, Regional Representation & Governance Intelligence (1960–2026) */}
      <div id="gov-intelligence" className="scroll-mt-20">
        <GovernanceIntelligence
          distGeoJson={distGeoJson}
          onBackToCaste={() => document.getElementById('cc-cabinet')?.scrollIntoView({ behavior: 'smooth' })}
        />
      </div>

      {/* 3-number Editorial Lead Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 border-b border-[#D6D3CB] pb-5">
        <div className="border-l-2 border-[#171916] pl-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">Tracked Senior Ministers</div>
          <div className="mt-0.5 font-editorial text-[26px] font-bold tabular leading-tight text-[#171916]">
            {bundle.disparity.active_tracked_ministers}
          </div>
          <div className="text-[11px] text-[#52504A]">
            {weightMode === 'max' ? `${bundle.disparity.total_max_points} weighted pts (max)` : `${bundle.disparity.total_sum_points} weighted pts (sum)`}
          </div>
        </div>
        <div className="border-l-2 border-[#496B58] pl-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">Registered Sugar Mills</div>
          <div className="mt-0.5 font-editorial text-[26px] font-bold tabular leading-tight text-[#171916]">
            {sugarBundle?.total_factories_parsed ?? '—'}
          </div>
          <div className="text-[11px] text-[#52504A]">Cooperative &amp; private · mahasugar.in</div>
        </div>
        <div className="border-l-2 border-[#A94332] pl-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">Median 2024 Winner Assets</div>
          <div className="mt-0.5 font-editorial text-[26px] font-bold tabular leading-tight text-[#171916]">
            {affidavitsBundle?.by_year['2024'] ? `₹${affidavitsBundle.by_year['2024'].median_assets_cr} Cr` : '—'}
          </div>
          <div className="text-[11px] text-[#52504A]">
            {affidavitsBundle?.by_year['2024']
              ? `${affidavitsBundle.by_year['2024'].pct_with_pending_cases}% self-declared pending cases (≠ guilt)`
              : 'ADR / MyNeta self-declarations'}
          </div>
        </div>
      </div>

      {/* Mandatory Survey Badge Notice */}
      <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-[12px] text-amber-950">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
        <div>
          <strong>Data Type Distinction:</strong> Official counts (Census 2011), commission estimates (Gaikwad 2018; Banthia 2022), and survey estimates are kept strictly separate.
          <strong> ECI does not record votes by caste.</strong> All caste vote-share figures below carry the badge{' '}
          <span className="rounded border border-amber-300 bg-white px-1.5 py-0.5 font-semibold">Survey Estimate (CSDS–Lokniti)</span>.
        </div>
      </div>

      {/* Portfolio Power Disparity */}
      <div id="cc-cabinet" className="scroll-mt-16 flex items-center gap-2.5 rounded border border-[#E5E5E3] bg-[#F8EFEA] px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#463F38]">
        <span className="font-mono text-[#A94332]">01</span>
        <span>Cabinet Power &amp; Representation</span>
      </div>
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 ">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#171916]">Cabinet Power vs Ruling Seats by Region</h2>
              <p className="text-[11px] text-[#52504A]">
                {bundle.disparity.active_tracked_ministers} active tracked senior ministers ({weightMode === 'max' ? bundle.disparity.total_max_points : bundle.disparity.total_sum_points} pts).
              </p>
            </div>
            <SourceTag label="Derived Metric" kind="derived" />
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={regionChart}
                margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
                onClick={(event) => {
                  const region = event?.activePayload?.[0]?.payload?.region;
                  if (typeof region === 'string') {
                    setSelectedRegion((current) => current === region ? null : region);
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#D6D3CB" />
                <XAxis dataKey="region" tick={{ fontSize: 10, fill: '#52504A' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip suffix="%" precision={2} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar isAnimationActive={false} dataKey="Portfolio Share %" fill="#171916" radius={[3, 3, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="Ruling MLA Share %" fill="#0F766E" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[#68645C]">
            <span>{selectedRegion ? `Selected: ${selectedRegion} · click the row or chart again to clear` : 'Select a region in the chart or table to highlight its record.'}</span>
            {selectedRegion && <button onClick={() => setSelectedRegion(null)} className="font-semibold text-[#A94332] hover:underline">Clear selection</button>}
          </div>
          <div className="mt-3 overflow-x-auto border-t border-[#EFECE4] pt-2">
            <table className="w-full text-left text-[11px] tabular">
              <thead className="text-slate-500">
                <tr>
                  <th className="py-1 font-sans">Region</th>
                  <th className="py-1 text-right">Ministers</th>
                  <th className="py-1 text-right">Pts</th>
                  <th className="py-1 text-right">Disparity Index</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE4]">
                {bundle.disparity.by_region.map((r) => (
                  <tr
                    key={r.region}
                    onClick={() => setSelectedRegion((current) => current === r.region.replace(' and Mumbai MMR', ' & MMR') ? null : r.region.replace(' and Mumbai MMR', ' & MMR'))}
                    className={selectedRegion === r.region.replace(' and Mumbai MMR', ' & MMR') ? 'bg-[#F3EBDD]' : 'hover:bg-[#FAF9F6]'}
                    aria-selected={selectedRegion === r.region.replace(' and Mumbai MMR', ' & MMR')}
                  >
                    <td className="py-1 font-sans font-medium text-[#171916]">{r.region.replace(' and Mumbai MMR', ' & MMR')}</td>
                    <td className="py-1 text-right">{r.ministers}</td>
                    <td className="py-1 text-right">{weightMode === 'max' ? r.max_weight_points : r.sum_weight_points}</td>
                    <td className="py-1 text-right font-semibold">{(weightMode === 'max' ? r.disparity_index_max : r.disparity_index_sum)?.toFixed(2) ?? '—'}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 ">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold text-[#171916]">Tracked Cabinet Share by Sourced Group</h2>
              <p className="text-[11px] text-[#52504A]">Sourced from public profiles only; unsourced shown as “Not available”.</p>
            </div>
            <SourceTag label="Legislature / News" kind="news" />
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={casteChart}
                margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
                onClick={(event) => {
                  const group = event?.activePayload?.[0]?.payload?.group;
                  if (typeof group === 'string') {
                    setSelectedCasteGroup((current) => current === group ? null : group);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#D6D3CB" />
                <XAxis dataKey="group" tick={{ fontSize: 10, fill: '#52504A' }} />
                <YAxis unit="%" tick={{ fontSize: 11, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip suffix="%" precision={2} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar isAnimationActive={false} dataKey="Portfolio Share %" fill="#4338CA" radius={[3, 3, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="Minister Share %" fill="#78716C" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#EFECE4] pt-2.5 text-[10px]">
            <span className="mr-1 text-[#68645C]">Inspect group:</span>
            {casteChart.map((row) => (
              <button
                key={row.group}
                type="button"
                aria-pressed={selectedCasteGroup === row.group}
                onClick={() => setSelectedCasteGroup((current) => current === row.group ? null : row.group)}
                className={`rounded border px-2 py-1 transition-colors ${selectedCasteGroup === row.group ? 'border-[#171916] bg-[#171916] text-white' : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A] hover:border-[#A94332]'}`}
              >
                {row.group}
              </button>
            ))}
          </div>
          {selectedCasteGroup && (() => {
            const row = casteChart.find((item) => item.group === selectedCasteGroup);
            if (!row) return null;
            return (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2.5" aria-live="polite">
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68645C]">Group inspection</div>
                  <div className="mt-0.5 text-[13px] font-semibold text-[#171916]">{row.group}</div>
                </div>
                <div className="flex flex-wrap gap-4 text-[11px] tabular">
                  <div><span className="block text-[9px] text-[#68645C]">Portfolio share</span><strong className="text-[15px] text-[#4338CA]">{row['Portfolio Share %'].toFixed(2)}%</strong></div>
                  <div><span className="block text-[9px] text-[#68645C]">Tracked minister share</span><strong className="text-[15px] text-[#52504A]">{row['Minister Share %'].toFixed(2)}%</strong></div>
                </div>
                <button type="button" onClick={() => setSelectedCasteGroup(null)} className="text-[10px] font-semibold text-[#A94332] underline underline-offset-2">Clear selection</button>
              </div>
            );
          })()}
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#EFECE4] pt-2.5 text-[11px]">
            {bundle.disparity.by_party.map((p) => (
              <span key={p.party} className="inline-flex items-center gap-1.5 rounded bg-[#FAF9F6] border border-[#D6D3CB] px-2 py-1 tabular">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(p.party, partyMap) }} />
                <strong>{p.party}</strong>: {p.ministers} min ({weightMode === 'max' ? p.share_max_pct : p.share_sum_pct}%)
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CSDS-Lokniti 2014 Post-Poll Survey */}
      <div id="cc-votes" className="scroll-mt-16 flex items-center gap-2.5 rounded border border-[#E5E5E3] bg-[#F8EFEA] px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#463F38]">
        <span className="font-mono text-[#A94332]">02</span>
        <span>Community Vote Estimates &amp; Census Benchmarks</span>
      </div>
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5  space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[#171916]">Community Vote Share — 2014 Assembly (Published Table)</h2>
            <p className="text-[12px] text-[#52504A]">Only groups and years actually published by CSDS–Lokniti are displayed.</p>
          </div>
          <SourceTag label="Survey Estimate (CSDS–Lokniti); ECI does not record votes by caste" url="https://www.lokniti.org/" kind="survey" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead className="border-b border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A]">
              <tr>
                <th className="px-3 py-2">Social Group</th>
                <th className="px-3 py-2 text-center">INC %</th>
                <th className="px-3 py-2 text-center">NCP %</th>
                <th className="px-3 py-2 text-center">BJP %</th>
                <th className="px-3 py-2 text-center">SHS %</th>
                <th className="px-3 py-2 text-center">Others / NOTA %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4] tabular">
              {csds2014.map((r) => {
                const cell = (val: number | null, rgb: string) => {
                  if (val == null) return <td className="px-3 py-2 text-center text-slate-300">—</td>;
                  const alpha = Math.min(0.82, Math.max(0.08, val / 60));
                  const dark = val >= 38;
                  return (
                    <td
                      className="px-3 py-2 text-center font-semibold border border-[#FAF9F6]"
                      style={{ backgroundColor: `rgba(${rgb}, ${alpha})`, color: dark ? '#FFFFFF' : '#171916' }}
                    >
                      {val}%
                    </td>
                  );
                };
                return (
                  <tr key={r.demo_id}>
                    <td className="px-3 py-2 font-sans font-medium text-[#171916] whitespace-nowrap">{r.sub_group}</td>
                    {cell(r.csds_inc_vote_pct, '15, 118, 110')}
                    {cell(r.csds_ncp_vote_pct, '67, 56, 202')}
                    {cell(r.csds_bjp_vote_pct, '217, 119, 6')}
                    {cell(r.csds_shs_vote_pct, '180, 83, 9')}
                    {cell(r.csds_thirdfront_vote_pct, '100, 116, 139')}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 2014 Regional Maratha-Kunbi Split */}
        {csds2014Regional.length > 0 && (
          <div className="border-t border-[#D6D3CB] pt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-[#171916]">2014 Regional Maratha–Kunbi Vote Split (Published Headlines)</h3>
              <SourceTag label="Survey Estimate (CSDS–Lokniti)" url="https://www.lokniti.org/" kind="survey" />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {csds2014Regional.map((r) => (
                <div key={r.demo_id} className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-2.5 text-[11px]">
                  <div className="font-semibold text-[#171916]">{r.sub_group}</div>
                  <div className="mt-1 space-y-0.5 tabular">
                    {r.csds_bjp_vote_pct != null && <div className="text-amber-800"><strong>BJP:</strong> {r.csds_bjp_vote_pct}%</div>}
                    {r.csds_shs_vote_pct != null && <div className="text-orange-900"><strong>SHS:</strong> {r.csds_shs_vote_pct}%</div>}
                    {r.csds_ncp_vote_pct != null && <div className="text-indigo-800"><strong>NCP:</strong> {r.csds_ncp_vote_pct}%</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2024 Headlines */}
        <div className="border-t border-[#D6D3CB] pt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-[#171916]">2024 Assembly Post-Poll Survey Headlines (n = 3,959 · 40 ACs / 160 Polling Stations)</h3>
            <SourceTag label="Survey Estimate (CSDS–Lokniti)" url="https://www.thehindu.com/" kind="survey" />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {csds2024.map((r) => (
              <div key={r.demo_id} className="rounded-lg border border-amber-200 bg-amber-50/40 p-3">
                <div className="text-[11px] font-semibold text-amber-950">{r.sub_group}</div>
                <div className="mt-1 text-[22px] font-bold tabular text-[#171916]">~{r.csds_bjp_vote_pct}%</div>
                <p className="mt-1 text-[11px] text-[#52504A]">{r.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Census 2011 & Commission Estimates */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 ">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#171916]">Official Census 2011 Composition</h2>
            <SourceTag label="Census 2011 (Official Count)" url="https://censusindia.gov.in/" kind="official" />
          </div>
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-[#D6D3CB] text-slate-500">
              <tr>
                <th className="py-1.5">Group</th>
                <th className="py-1.5 text-right">Population</th>
                <th className="py-1.5 text-right">Share %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE4] tabular">
              {censusRows.map((r) => (
                <tr key={r.demo_id}>
                  <td className="py-1.5 font-sans font-medium text-[#171916]">{r.sub_group}</td>
                  <td className="py-1.5 text-right text-[#52504A]">{fmtNum(r.population_count)}</td>
                  <td className="py-1.5 text-right font-semibold">{r.est_population_pct?.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-md border border-[#D6D3CB] bg-white p-5  space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#171916]">Commission Estimates (Non-Census)</h2>
            <SourceTag label="Litigated / Commission" url="https://main.sci.gov.in/" kind="commission" />
          </div>
          {commRows.map((r) => (
            <div key={r.demo_id} className="rounded-lg border border-orange-200 bg-orange-50/40 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#171916]">{r.sub_group}</span>
                <span className="tabular text-[15px] font-bold text-orange-900">~{r.est_population_pct}%</span>
              </div>
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-orange-800">{r.data_type_flag}</div>
              <p className="mt-1 text-[12px] text-[#52504A]">{r.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Official Sugar Cooperative Belt (mahasugar.in) */}
      {sugarBundle && sugarBundle.by_district.length > 0 && (
        <>
        <div id="cc-sugar" className="scroll-mt-16 flex items-center gap-2.5 rounded border border-[#E5E5E3] bg-[#F8EFEA] px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#463F38]">
          <span className="font-mono text-[#A94332]">03</span>
          <span>Sugar Cooperative Economy</span>
        </div>
        <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                The Sugar Cooperative Belt — {sugarBundle.total_factories_parsed} Registered Mills
              </h2>
              <p className="text-[12px] text-[#52504A]">{sugarBundle.note}</p>
            </div>
            <SourceTag label="mahasugar.in (Official)" url={sugarBundle.source_url} kind="official" />
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sugarBundle.by_district.slice(0, 14)}
                layout="vertical"
                margin={{ top: 0, right: 20, left: 30, bottom: 0 }}
                onClick={(event) => {
                  const district = event?.activePayload?.[0]?.payload?.district;
                  if (typeof district === 'string') {
                    setSelectedSugarDistrict((current) => current === district ? null : district);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 10, fill: '#52504A' }} />
                <YAxis type="category" dataKey="district" width={120} tick={{ fontSize: 11, fill: '#171916' }} />
                <Tooltip content={<InteractiveChartTooltip precision={2} />} />
                <Bar isAnimationActive={false} dataKey="factories" name="Registered Mills" fill="#B45309" radius={[0, 3, 3, 0]}>
                  {sugarBundle.by_district.slice(0, 14).map((row) => (
                    <Cell key={row.district} fill={selectedSugarDistrict === row.district ? '#171916' : '#B45309'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-2 text-[10px]">
            <span className="text-[#68645C]">{selectedSugarDistrict ? `Selected district: ${selectedSugarDistrict}` : 'Select a district bar to inspect its registered mill count.'}</span>
            {selectedSugarDistrict && (
              <button type="button" onClick={() => setSelectedSugarDistrict(null)} className="font-semibold text-[#A94332] underline underline-offset-2">Clear selection</button>
            )}
          </div>
          {selectedSugarDistrict && (() => {
            const row = sugarBundle.by_district.find((item) => item.district === selectedSugarDistrict);
            if (!row) return null;
            const total = sugarBundle.by_district.reduce((sum, item) => sum + Number(item.factories || 0), 0);
            return (
              <div className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2.5" aria-live="polite">
                <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68645C]">District mill profile</div>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                  <strong className="text-[14px] text-[#171916]">{row.district}</strong>
                  <span className="text-[12px] tabular"><strong className="text-[18px]">{row.factories}</strong> registered mills · {total > 0 ? ((Number(row.factories) / total) * 100).toFixed(1) : '0.0'}% of listed districts</span>
                </div>
              </div>
            );
          })()}
          {sugarBundle.time_series_years?.length > 0 && (() => {
            const prof = sugarBundle.time_series_metrics.find((m) => m.metric.includes('Profit-making'));
            const loss = sugarBundle.time_series_metrics.find((m) => m.metric.includes('Loss-making'));
            const frp = sugarBundle.time_series_metrics.find((m) => m.metric.includes('FRP'));
            const paid = sugarBundle.time_series_metrics.find((m) => m.metric.includes('Actual Price'));
            if (!prof || !loss || !frp || !paid) return null;
            const plData = sugarBundle.time_series_years.map((yr) => ({
              year: yr,
              Profit: Number(prof.values[yr] ?? 0),
              Loss: Number(loss.values[yr] ?? 0),
            }));
            const priceData = sugarBundle.time_series_years.map((yr) => ({
              year: yr,
              FRP: Number(frp.values[yr] ?? 0),
              Paid: Number(paid.values[yr] ?? 0),
            }));
            return (
              <>
              <div className="grid gap-4 border-t border-[#EFECE4] pt-4 lg:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-[12px] font-semibold text-[#171916]">Profit vs Loss-Making Cooperative Mills (2011–2016)</div>
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={plData}
                        margin={{ top: 5, right: 10, left: -16, bottom: 5 }}
                        onClick={(event) => {
                          const year = event?.activePayload?.[0]?.payload?.year;
                          if (typeof year === 'number' || typeof year === 'string') {
                            setSelectedSugarYear((current) => current === year ? null : year);
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                        <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#52504A' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                        <Tooltip content={<InteractiveChartTooltip precision={2} />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar isAnimationActive={false} dataKey="Profit" fill="#0F766E" radius={[2, 2, 0, 0]} />
                        <Bar isAnimationActive={false} dataKey="Loss" fill="#C2410C" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-[12px] font-semibold text-[#171916]">Sugarcane FRP vs Actual Price Paid (₹/MT)</div>
                  <div className="h-[190px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={priceData}
                        margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
                        onClick={(event) => {
                          const year = event?.activePayload?.[0]?.payload?.year;
                          if (typeof year === 'number' || typeof year === 'string') {
                            setSelectedSugarYear((current) => current === year ? null : year);
                          }
                        }}
                        style={{ cursor: 'pointer' }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                        <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#52504A' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                        <Tooltip content={<InteractiveChartTooltip precision={2} />} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar isAnimationActive={false} dataKey="FRP" fill="#78716C" radius={[2, 2, 0, 0]} />
                        <Bar isAnimationActive={false} dataKey="Paid" fill="#B45309" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
              <div className="border-t border-[#EFECE4] pt-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] text-[#68645C]">Select a year in either chart to inspect both measures together.</span>
                  {selectedSugarYear !== null && (
                    <button type="button" onClick={() => setSelectedSugarYear(null)} className="text-[10px] font-semibold text-[#A94332] underline underline-offset-2">Clear year</button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sugarBundle.time_series_years.map((year) => (
                    <button
                      key={year}
                      type="button"
                      aria-pressed={selectedSugarYear === year}
                      onClick={() => setSelectedSugarYear((current) => current === year ? null : year)}
                      className={`rounded border px-2 py-1 text-[10px] transition-colors ${selectedSugarYear === year ? 'border-[#171916] bg-[#171916] text-white' : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A] hover:border-[#A94332]'}`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
                {selectedSugarYear !== null && (() => {
                  const profitRow = plData.find((row) => row.year === selectedSugarYear);
                  const priceRow = priceData.find((row) => row.year === selectedSugarYear);
                  if (!profitRow || !priceRow) return null;
                  return (
                    <div className="grid gap-3 rounded-md border border-[#D6D3CB] bg-[#FAF9F6] p-3 sm:grid-cols-2" aria-live="polite">
                      <div>
                        <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68645C]">Cooperative mill status · {selectedSugarYear}</div>
                        <div className="mt-1 grid grid-cols-2 gap-2 text-[11px] tabular">
                          <div><span className="block text-[9px] text-[#68645C]">Profit-making</span><strong className="text-[17px] text-teal-800">{profitRow.Profit}</strong></div>
                          <div><span className="block text-[9px] text-[#68645C]">Loss-making</span><strong className="text-[17px] text-orange-800">{profitRow.Loss}</strong></div>
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68645C]">Cane price · ₹/MT · {selectedSugarYear}</div>
                        <div className="mt-1 grid grid-cols-2 gap-2 text-[11px] tabular">
                          <div><span className="block text-[9px] text-[#68645C]">FRP</span><strong className="text-[17px]">{priceRow.FRP}</strong></div>
                          <div><span className="block text-[9px] text-[#68645C]">Actual paid</span><strong className="text-[17px] text-amber-800">{priceRow.Paid}</strong></div>
                        </div>
                        <p className="mt-1 text-[10px] text-[#68645C]">{priceRow.Paid >= priceRow.FRP ? 'Actual paid price met or exceeded FRP.' : 'Actual paid price was below FRP.'}</p>
                      </div>
                    </div>
                  );
                })()}
              </div>
              </>
            );
          })()}
        </section>
        </>
      )}

      {/* Real ADR / MyNeta Affidavit Summary (2014, 2019, 2024 Winners) */}
      {affidavitsBundle && (
        <>
        <div id="cc-affidavits" className="scroll-mt-16 flex items-center gap-2.5 rounded border border-[#E5E5E3] bg-[#F8EFEA] px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#463F38]">
          <span className="font-mono text-[#A94332]">04</span>
          <span>Candidate Affidavits &amp; Declared Assets</span>
        </div>
        <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                Affidavit Self-Declarations — Winner Assets & Pending Cases (2014–2024)
              </h2>
              <p className="text-[12px] text-[#52504A]">{affidavitsBundle.disclaimer}</p>
            </div>
            <SourceTag label="ADR / MyNeta" url="https://www.myneta.info/Maharashtra2024/" kind="affidavit" />
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {['2014', '2019', '2024'].map((yr) => {
              const s = affidavitsBundle.by_year[yr];
              if (!s) return null;
              return (
                <div key={yr} className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6] p-3.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#52504A]">
                    {yr} Winners (n = {s.count})
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between">
                    <div>
                      <div className="text-[22px] font-bold tabular text-[#171916]">₹{s.median_assets_cr} Cr</div>
                      <div className="text-[10px] text-[#52504A]">Median Declared Assets</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[18px] font-bold tabular text-indigo-900">{s.pct_with_pending_cases}%</div>
                      <div className="text-[10px] text-[#52504A]">Pending Cases (≠ guilt)</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {affidavitsBundle.by_year['2024']?.top_declared_assets?.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                  <tr>
                    <th className="py-1.5 pr-2">2024 MLA</th>
                    <th className="py-1.5 px-2">Constituency</th>
                    <th className="py-1.5 px-2">Party</th>
                    <th className="py-1.5 px-2 text-right">Declared Assets</th>
                    <th className="py-1.5 pl-2 text-right">Pending Cases</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA] tabular">
                  {affidavitsBundle.by_year['2024'].top_declared_assets.slice(0, 8).map((r, i) => (
                    <tr key={i}>
                      <td className="py-1.5 pr-2 font-sans font-medium text-[#171916]">{r.candidate_name}</td>
                      <td className="py-1.5 px-2 font-sans text-[#52504A]">{r.ac_name}</td>
                      <td className="py-1.5 px-2 font-sans">{r.party}</td>
                      <td className="py-1.5 px-2 text-right font-semibold">
                        {r.declared_assets_inr != null ? `₹${(r.declared_assets_inr / 1e7).toFixed(1)} Cr` : '—'}
                      </td>
                      <td className="py-1.5 pl-2 text-right">{r.criminal_cases_count ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Repeat-Winner Asset Growth % (2014->2019 / 2019->2024) */}
          {assetGrowthBundle && assetGrowthBundle.pairs[growthPair] && (
            <div className="border-t border-[#D6D3CB] pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#171916]">
                    Repeat-Winner Declared Asset Growth ({growthPair}, n = {assetGrowthBundle.pairs[growthPair].count})
                  </h3>
                  <p className="text-[11px] text-[#52504A]">
                    Median nominal growth: <strong>+{assetGrowthBundle.pairs[growthPair].median_growth_pct}%</strong> · {assetGrowthBundle.disclaimer}
                  </p>
                </div>
                <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                  {(['2019-2024', '2014-2019'] as const).map((kp) => (
                    <button
                      key={kp}
                      onClick={() => setGrowthPair(kp)}
                      className={`rounded px-2.5 py-0.5 font-medium tabular ${growthPair === kp ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}
                    >
                      {kp}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={assetGrowthBundle.pairs[growthPair].by_party} margin={{ top: 5, right: 12, left: -12, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                      <XAxis dataKey="party" tick={{ fontSize: 10, fill: '#52504A' }} />
                      <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                      <Tooltip content={<InteractiveChartTooltip precision={2} />} />
                      <Bar isAnimationActive={false} dataKey="median_growth_pct" name="Median Growth %" fill="#0F766E" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                      <tr>
                        <th className="py-1 pr-2">Repeat MLA</th>
                        <th className="py-1 px-1">Party</th>
                        <th className="py-1 px-1 text-right">From</th>
                        <th className="py-1 px-1 text-right">To</th>
                        <th className="py-1 pl-1 text-right">Growth</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA] tabular">
                      {assetGrowthBundle.pairs[growthPair].top_growers.slice(0, 6).map((g, i) => (
                        <tr key={i}>
                          <td className="py-1 pr-2 font-sans font-medium text-[#171916] truncate max-w-[140px]" title={`${g.candidate} (${g.constituency})`}>{g.candidate}</td>
                          <td className="py-1 px-1 font-sans">{g.party}</td>
                          <td className="py-1 px-1 text-right">₹{g.assets_from_cr}Cr</td>
                          <td className="py-1 px-1 text-right">₹{g.assets_to_cr}Cr</td>
                          <td className="py-1 pl-1 text-right font-bold text-amber-800">+{g.growth_pct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>
        </>
      )}

      {/* District-Level Ecological Correlations (n=35) */}
      {districtCorrelations && districtCorrelations.correlations.length > 0 && (() => {
        const targetLabel = corrOutcome === 'turnout' ? '2024 Turnout (%)' : '2024 Mahayuti Seat Share (%)';
        const filtered = districtCorrelations.correlations
          .filter((c) => c.y_label === targetLabel)
          .sort((a, b) => Math.abs(b.pearson_r) - Math.abs(a.pearson_r));
        const corrChart = filtered.map((c) => ({
          pair: c.x_label.replace('Census 2011 ', '').replace(' (mahasugar.in)', ''),
          r: c.pearson_r,
          p_value: c.p_value,
          n: c.n_districts,
        }));
        return (
          <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                  District Ecological Correlations (2024 Election, n = 35)
                </h2>
                <p className="text-[12px] text-[#52504A]">{districtCorrelations.disclaimer}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                  <button
                    onClick={() => { setCorrOutcome('turnout'); setSelectedCorrelation(null); }}
                    className={`rounded px-2.5 py-0.5 font-medium ${corrOutcome === 'turnout' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}
                  >
                    vs Turnout %
                  </button>
                  <button
                    onClick={() => { setCorrOutcome('mahayuti'); setSelectedCorrelation(null); }}
                    className={`rounded px-2.5 py-0.5 font-medium ${corrOutcome === 'mahayuti' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}
                  >
                    vs Mahayuti Share %
                  </button>
                </div>
                <SourceTag label="Derived (SciPy r)" kind="derived" />
              </div>
            </div>
            {censusPca && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 text-[11px] tabular border-y border-[#EFECE4] py-2.5">
                <div><span className="text-[9px] uppercase text-[#52504A] block">MH SC (2011)</span><strong>{censusPca.state_totals.sc_pct}%</strong></div>
                <div><span className="text-[9px] uppercase text-[#52504A] block">MH ST (2011)</span><strong>{censusPca.state_totals.st_pct}%</strong></div>
                <div><span className="text-[9px] uppercase text-[#52504A] block">Muslim</span><strong>{censusPca.state_totals.muslim_pct}%</strong></div>
                <div><span className="text-[9px] uppercase text-[#52504A] block">Buddhist</span><strong>{censusPca.state_totals.buddhist_pct}%</strong></div>
                <div><span className="text-[9px] uppercase text-[#52504A] block">Cultiv.+AgLab</span><strong>{((censusPca.state_totals.cultivator_pct_workers ?? 0) + (censusPca.state_totals.agri_labour_pct_workers ?? 0)).toFixed(1)}%</strong></div>
                <div><span className="text-[9px] uppercase text-[#52504A] block">LPG/PNG HH</span><strong>{censusPca.state_totals.lpg_png_hh_pct}%</strong></div>
              </div>
            )}
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="h-[310px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={corrChart}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                    onClick={(event) => {
                      const pair = event?.activePayload?.[0]?.payload?.pair;
                      if (typeof pair === 'string') {
                        setSelectedCorrelation((current) => current === pair ? null : pair);
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" horizontal={false} />
                    <XAxis type="number" domain={[-1, 1]} ticks={[-1, -0.5, 0, 0.5, 1]} tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis type="category" dataKey="pair" width={160} tick={{ fontSize: 10, fill: '#171916' }} />
                    <ReferenceLine x={0} stroke="#171916" strokeWidth={1} />
                    <Tooltip content={<InteractiveChartTooltip precision={3} />} />
                    <Bar isAnimationActive={false} dataKey="r" radius={[2, 2, 2, 2]}>
                      {corrChart.map((entry, idx) => (
                        <Cell key={idx} fill={entry.r < 0 ? '#C2410C' : '#0F766E'} fillOpacity={entry.p_value < 0.05 ? 0.9 : 0.4} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col justify-between gap-3">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                      <tr>
                        <th className="py-1.5 pr-2">Predictor (District Level)</th>
                        <th className="py-1.5 px-2 text-right">r</th>
                        <th className="py-1.5 pl-2 text-right">p-value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EFEA] tabular">
                      {filtered.map((c, i) => {
                        const sig = c.p_value < 0.05;
                        return (
                          <tr
                            key={i}
                            onClick={() => setSelectedCorrelation((current) => current === c.x_label.replace('Census 2011 ', '').replace(' (mahasugar.in)', '') ? null : c.x_label.replace('Census 2011 ', '').replace(' (mahasugar.in)', ''))}
                            aria-selected={selectedCorrelation === c.x_label.replace('Census 2011 ', '').replace(' (mahasugar.in)', '')}
                            className={selectedCorrelation === c.x_label.replace('Census 2011 ', '').replace(' (mahasugar.in)', '') ? 'bg-[#F3EBDD] cursor-pointer' : 'hover:bg-[#FAF9F6] cursor-pointer'}
                          >
                            <td className="py-1.5 pr-2 font-sans font-medium text-[#171916]">{c.x_label}</td>
                            <td className={`py-1.5 px-2 text-right font-semibold ${c.pearson_r < 0 ? 'text-orange-800' : 'text-teal-800'}`}>
                              {c.pearson_r > 0 ? `+${c.pearson_r.toFixed(3)}` : c.pearson_r.toFixed(3)}
                            </td>
                            <td className="py-1.5 pl-2 text-right">
                              <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${sig ? 'bg-slate-900 text-white' : 'bg-[#F1EFEA] text-[#52504A]'}`}>
                                {c.p_value < 0.0001 ? '<0.0001' : c.p_value.toFixed(4)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2 text-[11px] text-[#52504A]">
                  <strong className="text-[#171916]">Scope &amp; Ecological Inference (<code>pyei</code>):</strong> {districtCorrelations.level}. Darker bars denote p &lt; 0.05. {districtCorrelations.pyei_status}
                </div>
                {selectedCorrelation && (() => {
                  const selected = filtered.find((c) => c.x_label.replace('Census 2011 ', '').replace(' (mahasugar.in)', '') === selectedCorrelation);
                  if (!selected) return null;
                  return (
                    <div className="rounded-md border border-[#D6D3CB] bg-white px-3 py-3" aria-live="polite">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68645C]">Selected predictor · {targetLabel}</div>
                          <div className="mt-1 text-[13px] font-semibold text-[#171916]">{selected.x_label}</div>
                        </div>
                        <button type="button" onClick={() => setSelectedCorrelation(null)} className="text-[10px] font-semibold text-[#A94332] underline underline-offset-2">Clear selection</button>
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-3 text-[11px] tabular">
                        <div><span className="block text-[9px] text-[#68645C]">Pearson r</span><strong className={selected.pearson_r < 0 ? 'text-orange-800' : 'text-teal-800'}>{selected.pearson_r > 0 ? '+' : ''}{selected.pearson_r.toFixed(3)}</strong></div>
                        <div><span className="block text-[9px] text-[#68645C]">p-value</span><strong>{selected.p_value < 0.0001 ? '<0.0001' : selected.p_value.toFixed(4)}</strong></div>
                        <div><span className="block text-[9px] text-[#68645C]">District sample</span><strong>n = {selected.n_districts}</strong></div>
                      </div>
                      <p className="mt-2 text-[10px] text-[#68645C]">{selected.p_value < 0.05 ? 'Statistically significant at the 5% level in this dataset.' : 'Not statistically significant at the 5% level in this dataset.'} Correlation is descriptive and does not establish causation.</p>
                    </div>
                  );
                })()}
              </div>
            </div>
          </section>
        );
      })()}

      {/* Official SC & ST Reserved-Seat Party Control (1962–2024) */}
      {reservedSeats && reservedSeats.series[resvType].length > 0 && (() => {
        const sRows = reservedSeats.series[resvType];
        const latest = sRows[sRows.length - 1];
        const bench = reservedSeats.census_2011_benchmarks[resvType];
        const stackKeys = ['INC', 'BJP', 'SHS', 'NCP', 'SS-UBT', 'NCP-SP', 'PWPI', 'JNP', 'OTH'] as const;
        return (
          <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                  {resvType}-Reserved Constituencies — Party Control (1962–2024)
                </h2>
                <p className="text-[12px] text-[#52504A]">
                  {latest.total} of {latest.house_size} seats in 2024 ({latest.seat_share_pct}%) vs Census 2011 state {resvType} share ({bench}%). {reservedSeats.note}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                  {(['SC', 'ST'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => { setResvType(t); setSelectedReservedYear(null); }}
                      className={`rounded px-2.5 py-0.5 font-medium ${resvType === t ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}
                    >
                      {t} Reserved
                    </button>
                  ))}
                </div>
                <SourceTag label="Official ECI / TCPD" url={reservedSeats.source_url} kind="official" />
              </div>
            </div>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sRows}
                  margin={{ top: 5, right: 12, left: -12, bottom: 5 }}
                  onClick={(event) => {
                    const year = event?.activePayload?.[0]?.payload?.year;
                    if (typeof year === 'number' || typeof year === 'string') {
                      setSelectedReservedYear((current) => current === year ? null : year);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                  <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#52504A' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                  <Tooltip content={<InteractiveChartTooltip precision={2} />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {stackKeys.map((k) => (
                    <Bar isAnimationActive={false} key={k} dataKey={k} stackId="r" fill={partyColor(k, partyMap)} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFECE4] pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                <span className="mr-1 text-[#68645C]">Inspect year:</span>
                {sRows.map((row) => (
                  <button
                    key={row.year}
                    type="button"
                    aria-pressed={selectedReservedYear === row.year}
                    onClick={() => setSelectedReservedYear((current) => current === row.year ? null : row.year)}
                    className={`rounded border px-2 py-1 transition-colors ${selectedReservedYear === row.year ? 'border-[#171916] bg-[#171916] text-white' : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A] hover:border-[#A94332]'}`}
                  >
                    {row.year}
                  </button>
                ))}
              </div>
              {selectedReservedYear !== null && (
                <button type="button" onClick={() => setSelectedReservedYear(null)} className="text-[10px] font-semibold text-[#A94332] underline underline-offset-2">Clear selection</button>
              )}
            </div>
            {selectedReservedYear !== null && (() => {
              const selected = sRows.find((row) => row.year === selectedReservedYear);
              if (!selected) return null;
              const partyBreakdown = stackKeys
                .map((party) => ({ party, seats: Number(selected[party as keyof typeof selected] ?? 0) }))
                .filter((item) => item.seats > 0)
                .sort((a, b) => b.seats - a.seats);
              return (
                <div className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-3" aria-live="polite">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-[#68645C]">{resvType}-reserved seat breakdown</div>
                      <div className="mt-1 text-[14px] font-semibold text-[#171916]">{selected.year}</div>
                    </div>
                    <div className="text-right text-[11px] tabular">
                      <strong className="text-[18px] text-[#171916]">{selected.total}/{selected.house_size}</strong>
                      <div className="text-[9px] text-[#68645C]">Seats · {selected.seat_share_pct}% of House</div>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {partyBreakdown.map((item) => (
                      <div key={item.party} className="flex items-center justify-between rounded border border-[#E7E4DC] bg-white px-2.5 py-2 text-[11px]">
                        <span className="flex items-center gap-2 font-medium text-[#171916]">
                          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: partyColor(item.party, partyMap) }} />
                          {item.party}
                        </span>
                        <strong className="tabular">{item.seats} seats</strong>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </section>
        );
      })()}

      {/* Milestone 5: Cross-Dataset Visualisation Lab */}
      <div id="cross-dataset-lab" className="scroll-mt-16 space-y-3">
        <div className="flex items-center gap-2.5 rounded border border-[#E5E5E3] bg-[#F8EFEA] px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.15em] text-[#463F38]">
          <span className="font-mono text-[#A94332]">05</span>
          <span>Cross-Dataset Spatial &amp; Wealth Lab</span>
        </div>
        <CrossDatasetLab matrix={districtMatrix} assetDist={assetDist} distGeoJson={distGeoJson} />
      </div>
    </main>
  );
};
