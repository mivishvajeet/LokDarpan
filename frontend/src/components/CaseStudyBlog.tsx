import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, ArrowRight, Check, Share2 } from 'lucide-react';
import {
  AnalyticsBundle,
  AssetDistributionBundle,
  CabinetsBundle,
  MapLayerId,
  PartiesBundle,
  TabId,
} from '../types';
import { InteractiveChartTooltip } from './InteractiveChartTooltip';
import { SourceTag } from './SourceTag';

interface CaseStudyBlogProps {
  parties: PartiesBundle | null;
  analytics: AnalyticsBundle | null;
  assetDist: AssetDistributionBundle | null;
  cabinets: CabinetsBundle | null;
  onBack: () => void;
  onJump: (target: { tab: TabId; year?: number | 'current'; layer?: MapLayerId }) => void;
}

export const CaseStudyBlog: React.FC<CaseStudyBlogProps> = ({
  parties,
  analytics,
  assetDist,
  cabinets,
  onBack,
  onJump,
}) => {
  const [copied, setCopied] = useState(false);
  const [assetMode, setAssetMode] = useState<'pct' | 'count'>('pct');
  const [weightMode, setWeightMode] = useState<'max' | 'sum'>('max');
  const [inc2024, setInc2024] = useState<any>(null);
  const [women1972, setWomen1972] = useState<any>(null);

  useEffect(() => {
    fetch('/data/incumbency_2019_2024.json').then((r) => (r.ok ? r.json() : null)).then((d) => d && setInc2024(d)).catch(() => {});
    fetch('/data/election_1972_women.json').then((r) => (r.ok ? r.json() : null)).then((d) => d && setWomen1972(d)).catch(() => {});
  }, []);

  const pedersenData = useMemo(() => {
    return (parties?.pedersen_volatility || []).map((v) => ({
      pair: `${v.from_year}–${String(v.to_year).slice(2)}`,
      Raw: v.pedersen_raw_pct,
      Lineage: v.pedersen_lineage_pct,
    }));
  }, [parties]);

  const survivalData = useMemo(() => {
    const base = (analytics?.reelection_model?.multi_cycle?.cycles || []).map((c) => ({
      pair: `${c.from_year}–${String(c.to_year).slice(2)}`,
      Loyal: c.loyal_reelection_pct,
      Turncoat: c.turncoat_reelection_pct,
    }));
    if (inc2024?.summary) {
      const s = inc2024.summary;
      const lo = s.by_switch_type.loyal;
      const sw = s.by_switch_type.party_switch;
      const sp = s.by_switch_type.lineage_split;
      const nonLoyalN = sw.n + sp.n;
      const nonLoyalPct = nonLoyalN ? Number((((sw.won + sp.won) / nonLoyalN) * 100).toFixed(1)) : 0;
      base.push({ pair: '2019–24*', Loyal: lo.win_rate_pct, Turncoat: nonLoyalPct });
    }
    return base;
  }, [analytics, inc2024]);

  const wealthData = useMemo(() => {
    if (!assetDist?.bins?.length) return [];
    return assetDist.bins.map((b) => ({
      bin: b.bin,
      '2014': assetMode === 'pct' ? b.pct_2014 : b.n_2014,
      '2019': assetMode === 'pct' ? b.pct_2019 : b.n_2019,
      '2024': assetMode === 'pct' ? b.pct_2024 : b.n_2024,
    }));
  }, [assetDist, assetMode]);

  const disparityData = useMemo(() => {
    return (cabinets?.disparity?.by_region || []).map((r) => ({
      region: r.region.replace(' and Mumbai MMR', ' & MMR'),
      Portfolio: weightMode === 'max' ? r.share_max_pct : r.share_sum_pct,
      Seats: r.ruling_mla_share_pct,
    }));
  }, [cabinets, weightMode]);

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article className="bg-white text-[#171916]">
      {/* Sticky Story Bar */}
      <div className="sticky top-14 z-[80] border-b border-[#E5E5E3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[920px] items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 font-semibold text-[#171916] hover:text-[#A94332]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Research Desk
          </button>
          <div className="flex items-center gap-3 text-[#68645C]">
            <span className="hidden sm:inline text-[11px]">6 min read · Interactive essay</span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#171916] hover:border-[#171916]"
            >
              {copied ? <Check className="h-3 w-3 text-[#496B58]" /> : <Share2 className="h-3 w-3" />}
              {copied ? 'Link copied' : 'Share'}
            </button>
          </div>
        </div>
      </div>

      {/* Hero Header */}
      <header className="mx-auto max-w-[780px] px-5 pt-12 pb-8 space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.15em]">
          <span className="font-devanagari text-[12px] tracking-normal text-[#A94332]">लोकदर्पण</span>
          <span className="text-[#B8B4AC]">·</span>
          <span className="text-[#68645C]">Computational Political Science Case Study</span>
        </div>
        <h1 className="font-editorial text-[38px] sm:text-[48px] font-semibold leading-[1.06] tracking-[-0.025em] text-[#171916]">
          Mapping Power: Six Decades of Maharashtra’s Political Evolution
        </h1>
        <p className="text-[17px] leading-[1.6] text-[#463F38]">
          How six decades of Assembly results, redrawn maps, 33 ministries, cooperative sugar mills, and self-sworn affidavits reveal the slow machinery underneath election night.
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-y border-[#E5E5E3] py-3 text-[11.5px] tabular text-[#52504A]">
          <span><strong>14</strong> Assembly cycles (1962–2024)</span>
          <span><strong>288</strong> constituencies</span>
          <span><strong>33</strong> ministries (1960–2026)</span>
          <span><strong>87</strong> by-elections</span>
          <span>Updated <strong>2026-12-27</strong></span>
        </div>
        <blockquote className="rounded-r border-l-[3px] border-[#A94332] bg-[#F8EFEA] px-5 py-4 font-editorial text-[19px] leading-snug text-[#171916]">
          We are not trying to predict who will come to power. We are trying to understand how political power has evolved, how it is distributed, and what the available evidence tells us about the forces surrounding it.
        </blockquote>
      </header>

      {/* Hero Animated GIF */}
      <figure className="mx-auto max-w-[960px] px-4 pb-10">
        <div className="overflow-hidden rounded-md border border-[#E5E5E3] bg-[#F4F1E9]">
          <img
            src="/blog/lokdarpan_evolution.gif"
            alt="Animated evolution of Maharashtra Legislative Assembly election results across 1980, 1995, 2004, 2014, 2019, and 2024"
            className="block h-auto w-full"
          />
        </div>
        <figcaption className="mt-2 text-center text-[12px] text-[#68645C]">
          <strong>Figure 1.</strong> Six pivotal cycles (1980, 1995, 2004, 2014, 2019, 2024). The 2008 Delimitation Order separates pre-2008 and post-2008 polygons — <span className="font-devanagari">लोकदर्पण</span> never computes seat-level swing across that break.
        </figcaption>
      </figure>

      {/* Narrow Editorial Reading Column */}
      <div className="mx-auto max-w-[740px] px-5 pb-16 space-y-12 text-[15.5px] leading-[1.75] text-[#2F2D28]">
        {/* Section 1 */}
        <section className="space-y-4">
          <h2 className="font-editorial text-[28px] font-semibold tracking-[-0.02em] text-[#171916]">
            1. Why we built लोकदर्पण
          </h2>
          <p>
            Most public election tools are built for <strong>election night</strong> — a seat tally, a bright map, and a winner’s photograph. Forty-eight hours later the cycle moves on. Yet when researchers, journalists, or ordinary citizens try to ask a harder question — <em>did Maharashtra really become more volatile in 2024, or did two major party splits just split the labels?</em> — the primary evidence lies scattered across incompatible PDFs, CSV archives, shapefiles, and affidavit pages.
          </p>
          <p>
            <strong className="font-devanagari">लोकदर्पण</strong> (<em>Mirror of the People</em>) puts six decades of verifiable Maharashtra politics inside one reproducible, non-partisan observatory. Every missing figure stays explicitly <code>NULL</code>. Every survey estimate carries a warning that ECI does not record votes by caste. Every correlation is separated from causation.
          </p>
        </section>

        {/* Home Screenshot */}
        <figure className="space-y-2">
          <div className="overflow-hidden rounded-md border border-[#E5E5E3]">
            <img src="/blog/lokdarpan_home.png" alt="लोकदर्पण home overview with 35 districts and 288 constituencies" className="block h-auto w-full" />
          </div>
          <figcaption className="text-[12px] text-[#68645C]">
            <strong>Figure 2.</strong> The three-column Swiss overview — live 2024 seat map, equal-area cartogram toggle, and ranked 35-district directory.{' '}
            <button type="button" onClick={() => onJump({ tab: 'home' })} className="font-semibold text-[#A94332] hover:underline">Open Home →</button>
          </figcaption>
        </figure>

        {/* Section 2: Interactive Pedersen Volatility */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-editorial text-[28px] font-semibold tracking-[-0.02em] text-[#171916]">
              2. Splits vs. swings: 2024 wasn’t just a wave
            </h2>
            <SourceTag label="Derived · TCPD & ECI" kind="derived" />
          </div>
          <p>
            On raw party labels, <strong>2019→2024 Pedersen volatility</strong> jumped to <strong className="tabular">23.03%</strong> — the sharpest shake-up in three decades. Yet once the 2022 Shiv Sena split and 2023 NCP split are folded back to their parent lineages, volatility drops by more than two-thirds to <strong className="tabular">7.14%</strong>.
          </p>
          {pedersenData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · Raw vs. Lineage-Harmonized Pedersen Volatility (%)
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pedersenData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="pair" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={2} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="Raw" name="Raw party labels" stroke="#A94332" strokeWidth={2.4} dot={{ r: 3.5 }} isAnimationActive={false} />
                    <Line type="monotone" dataKey="Lineage" name="Lineage-harmonized" stroke="#0F766E" strokeWidth={2.4} dot={{ r: 3.5 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-[#68645C]">
                Notice the split-year spikes (1999 NCP, 2022–23 SHS/NCP).{' '}
                <button type="button" onClick={() => onJump({ tab: 'parties' })} className="font-semibold text-[#A94332] hover:underline">Explore full Parties tab →</button>
              </p>
            </div>
          )}
        </section>

        {/* Compare Screenshot */}
        <figure className="space-y-2">
          <div className="overflow-hidden rounded-md border border-[#E5E5E3]">
            <img src="/blog/lokdarpan_compare.png" alt="Side-by-side 2019 vs 2024 election comparison map" className="block h-auto w-full" />
          </div>
          <figcaption className="text-[12px] text-[#68645C]">
            <strong>Figure 3.</strong> Synchronized 2019 vs. 2024 comparison studio highlighting seat flips and vote-share shifts under identical post-2008 boundaries.
          </figcaption>
        </figure>

        {/* Section 3: Interactive Incumbency Survival */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-editorial text-[28px] font-semibold tracking-[-0.02em] text-[#171916]">
              3. Do party-switchers actually win more?
            </h2>
            <SourceTag label="TCPD + ECI 2024" kind="official" />
          </div>
          <p>
            Looking at a single election can mislead. In <strong>2014→2019</strong> alone (<code>n = 227</code>), party-switchers appeared to suffer a <strong className="tabular">−15.9 pp</strong> penalty. Yet when pooled across all <strong>7 comparable TCPD transitions (1980–2019, <code>n = 1,431</code>, strictly excluding 2004→2009)</strong> and tested out-of-time on 2019 (<code>AUC = 0.798</code>, <code>Brier = 0.182</code>), switching parties averages near zero association (<strong className="tabular">OR = 1.01×</strong>, 95% CI spanning zero).
          </p>
          <p>
            And in our conservative name-matched <strong>2019→2024 panel (<code>n = 238</code>)</strong>, loyalists won <strong className="tabular">78.9%</strong> (153/194), cross-camp switchers won <strong className="tabular">66.7%</strong> (12/18), and <strong>split-faction incumbents (<code>SHS↔SS-UBT</code>, <code>NCP↔NCP-SP</code>) won exactly 50.0% (13/26)</strong>.
          </p>
          {survivalData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · Incumbent Win Rate: Loyalists vs. Party-Switchers (1980–2024)
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={survivalData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="pair" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" domain={[0, 100]} tick={{ fontSize: 10, fill: '#52504A' }} />
                    <ReferenceLine y={50} stroke="#A8A29E" strokeDasharray="3 3" />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Loyal" name="Same-party loyalist %" fill="#0F766E" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Turncoat" name="Switched / split faction %" fill="#B45309" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-[#68645C]">
                *2019–24 uses conservative token/spelling matching awaiting TCPD’s official 2024 <code>pid</code> release. Observational associations only — not causal claims.
              </p>
            </div>
          )}
        </section>

        {/* Section 4: 1972 Forensic Discovery */}
        <section className="rounded-md border border-[#E5E5E3] bg-[#F8EFEA] p-5 space-y-2.5 text-[14px]">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
            Forensic Data-Integrity Finding · ECI 1972 PDF
          </div>
          <h3 className="font-editorial text-[22px] font-semibold leading-snug text-[#171916]">
            Why every database claimed zero women won in 1972
          </h3>
          <p className="text-[#463F38]">
            Checking the original digitized <strong>ECI <code>StatReport_MT_72.pdf</code></strong> revealed an internal contradiction: page 14 records <strong>56 women contesting candidates</strong> (52 GEN, 3 SC, 1 ST; 22 forfeited deposits), yet pages 6–12 stamped <code>SEX = M</code> on all 270 rows of the <em>Successful Candidates</em> table — including <strong>Pratibhatai Patil</strong>, <strong>Mrinal Gore</strong>, <strong>Prabha Rau</strong>, and <strong>Aloo Chibber</strong>. Rather than trusting zero, we keep the raw panel <code>null</code> and publish the <strong>{women1972?.identified_women_winners_count ?? 23} women winners</strong> directly verified from the PDF.
          </p>
        </section>

        {/* Section 5: Interactive Wealth Distribution */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-[28px] font-semibold tracking-[-0.02em] text-[#171916]">
              4. The wealth shift among winning MLAs
            </h2>
            {wealthData.length > 0 && (
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                <button type="button" onClick={() => setAssetMode('pct')} className={`rounded px-2 py-0.5 font-medium ${assetMode === 'pct' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Share %</button>
                <button type="button" onClick={() => setAssetMode('count')} className={`rounded px-2 py-0.5 font-medium ${assetMode === 'count' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Count (n)</button>
              </div>
            )}
          </div>
          <p>
            Across matched ADR/MyNeta affidavits (2014 <code>n = 248</code>, 2019 <code>n = 242</code>, 2024 <code>n = 255</code>), winners declaring under ₹5 crore dropped from <strong>53.6%</strong> to <strong>20.4%</strong>, while winners declaring ₹50 crore or more grew from <strong>3.6%</strong> to <strong>16.5%</strong>. These figures are <em>nominal self-declared INR</em> (not CPI-adjusted), and pending criminal cases are always distinct from convictions.
          </p>
          {wealthData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · Matched Winner Declared Assets ({assetMode === 'pct' ? 'Share %' : 'MLA Count'})
              </div>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wealthData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="bin" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit={assetMode === 'pct' ? '%' : ''} tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix={assetMode === 'pct' ? '%' : ' MLAs'} precision={assetMode === 'pct' ? 1 : 0} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="2014" fill="#94A3B8" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="2019" fill="#496B58" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="2024" fill="#A94332" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>

        {/* Section 6: Interactive Cabinet Power Disparity */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-editorial text-[28px] font-semibold tracking-[-0.02em] text-[#171916]">
              5. Power after the vote: 66 years of cabinets
            </h2>
            {disparityData.length > 0 && (
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                <button type="button" onClick={() => setWeightMode('max')} className={`rounded px-2 py-0.5 font-medium ${weightMode === 'max' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Max Weight</button>
                <button type="button" onClick={() => setWeightMode('sum')} className={`rounded px-2 py-0.5 font-medium ${weightMode === 'sum' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Sum Weight</button>
              </div>
            )}
          </div>
          <p>
            Combining all <strong>29 pre-2014 historical ministries</strong> (923 portfolio entries, 255 unique ministers) with the 4 modern ministries (<code>2014–2026</code>), <span className="font-devanagari">लोकदर्पण</span> traces 66 continuous years of executive power. Comparing weighted core portfolios against ruling MLA counts exposes persistent regional asymmetry.
          </p>
          {disparityData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · 2024–2026 Senior Portfolio Share vs. Ruling MLA Share (%)
              </div>
              <div className="h-[240px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={disparityData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="region" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Portfolio" name="Portfolio Share %" fill="#171916" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Seats" name="Ruling MLA Share %" fill="#0F766E" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          <figure className="space-y-2 pt-2">
            <div className="overflow-hidden rounded-md border border-[#E5E5E3]">
              <img src="/blog/lokdarpan_cabinets.png" alt="लोकदर्पण Cabinet Power and Caste view" className="block h-auto w-full" />
            </div>
            <figcaption className="text-[12px] text-[#68645C]">
              <strong>Figure 4.</strong> The Cabinet &amp; Political Economy chapter unifying weighted portfolios, CSDS–Lokniti survey estimates, 252 sugar mills, and ADR affidavits.
            </figcaption>
          </figure>
        </section>

        {/* Closing */}
        <section className="border-t-[1.5px] border-[#171916] pt-8 space-y-4">
          <h2 className="font-editorial text-[26px] font-semibold text-[#171916]">
            Making political memory durable
          </h2>
          <p>
            Political memory is remarkably short. Within two cycles, landslides feel inevitable, alliances feel permanent, and redrawn borders disappear behind headlines. Putting six decades of official results, shifted maps, cabinets, cooperative sugar mills, and financial disclosures side by side slows that amnesia down — offering a clearer mirror for how democracy works over time.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" onClick={() => onJump({ tab: 'map', year: 2024, layer: 'party' })} className="inline-flex items-center gap-1.5 rounded bg-[#171916] px-4 py-2 text-[12px] font-semibold text-white hover:opacity-90">
              Open Atlas <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => onJump({ tab: 'parties' })} className="rounded border border-[#D6D3CB] px-3.5 py-2 text-[12px] font-medium text-[#171916] hover:border-[#171916]">
              Explore Parties
            </button>
            <button type="button" onClick={() => onJump({ tab: 'trees' })} className="rounded border border-[#D6D3CB] px-3.5 py-2 text-[12px] font-medium text-[#171916] hover:border-[#171916]">
              All 29 Historical Ministries
            </button>
            <button type="button" onClick={onBack} className="rounded border border-[#D6D3CB] px-3.5 py-2 text-[12px] font-medium text-[#52504A] hover:border-[#171916] hover:text-[#171916]">
              All Research Briefs
            </button>
          </div>
        </section>
      </div>
    </article>
  );
};
