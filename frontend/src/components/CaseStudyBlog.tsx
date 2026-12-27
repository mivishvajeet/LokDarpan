import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronUp, Share2 } from 'lucide-react';
import {
  AnalyticsBundle,
  AssetDistributionBundle,
  CabinetsBundle,
  DistrictMatrixBundle,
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
  districtMatrix: DistrictMatrixBundle | null;
  onBack: () => void;
  onJump: (target: { tab: TabId; year?: number | 'current'; layer?: MapLayerId }) => void;
}

const ARC_PARTIES: { code: string; label: string; color: string }[] = [
  { code: 'INC', label: 'INC', color: '#0F766E' },
  { code: 'BJP', label: 'BJP', color: '#D97706' },
  { code: 'SHS', label: 'Shiv Sena', color: '#B45309' },
  { code: 'NCP', label: 'NCP', color: '#4338CA' },
  { code: 'SS-UBT', label: 'SS-UBT', color: '#9A3412' },
  { code: 'NCP-SP', label: 'NCP-SP', color: '#475569' },
];

const CHAPTERS = [
  { id: 'ch-why', label: '1. Why we built it' },
  { id: 'ch-arc', label: '2. 62-year arc' },
  { id: 'ch-splits', label: '3. Splits vs. swings' },
  { id: 'ch-maps', label: '4. Shifted maps' },
  { id: 'ch-switch', label: '5. Party-switchers' },
  { id: 'ch-1972', label: '6. 1972 PDF catch' },
  { id: 'ch-cities', label: '7. Cities & farms' },
  { id: 'ch-wealth', label: '8. Wealth & cases' },
  { id: 'ch-cabinets', label: '9. 66-yr cabinets' },
  { id: 'ch-limits', label: '10. Limits & future' },
];

const REGION_DOT_COLOR: Record<string, string> = {
  'Western Maharashtra': '#0F766E',
  Vidarbha: '#D97706',
  Marathwada: '#A94332',
  'Konkan and Mumbai MMR': '#4338CA',
  'North Maharashtra': '#496B58',
};

export const CaseStudyBlog: React.FC<CaseStudyBlogProps> = ({
  parties,
  analytics,
  assetDist,
  cabinets,
  districtMatrix,
  onBack,
  onJump,
}) => {
  const [copied, setCopied] = useState(false);
  const [assetMode, setAssetMode] = useState<'pct' | 'count'>('pct');
  const [weightMode, setWeightMode] = useState<'max' | 'sum'>('max');
  const [activeParties, setActiveParties] = useState<string[]>(['INC', 'BJP', 'SHS', 'NCP']);
  const [showWomenList, setShowWomenList] = useState(false);
  const [inc2024, setInc2024] = useState<any>(null);
  const [women1972, setWomen1972] = useState<any>(null);
  const [shiftAudit, setShiftAudit] = useState<any>(null);

  useEffect(() => {
    fetch('/data/incumbency_2019_2024.json').then((r) => (r.ok ? r.json() : null)).then((d) => d && setInc2024(d)).catch(() => {});
    fetch('/data/election_1972_women.json').then((r) => (r.ok ? r.json() : null)).then((d) => d && setWomen1972(d)).catch(() => {});
    fetch('/data/pre2008_shift_audit.json').then((r) => (r.ok ? r.json() : null)).then((d) => d && setShiftAudit(d)).catch(() => {});
  }, []);

  const toggleParty = (code: string) => {
    setActiveParties((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((p) => p !== code)
          : prev
        : [...prev, code]
    );
  };

  const seatArcData = useMemo(() => {
    if (!parties?.series?.length) return [];
    const byYear: Record<number, Record<string, number | string>> = {};
    for (const row of parties.series) {
      if (!ARC_PARTIES.some((p) => p.code === row.party)) continue;
      if (!byYear[row.year]) byYear[row.year] = { year: String(row.year) };
      byYear[row.year][row.party] = row.won;
    }
    return Object.keys(byYear)
      .map(Number)
      .sort((a, b) => a - b)
      .map((yr) => byYear[yr]);
  }, [parties]);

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

  const urbanTurnoutData = useMemo(() => {
    return (districtMatrix?.districts || [])
      .filter((d) => d.urban_pct !== null && d.avg_turnout_pct !== null)
      .map((d) => ({
        district: d.district,
        region: d.region,
        urban: Number((d.urban_pct ?? 0).toFixed(1)),
        turnout: Number((d.avg_turnout_pct ?? 0).toFixed(1)),
        seats: d.seats,
        factories: d.factories,
        mahayutiPct: d.mahayuti_seat_share_pct,
      }));
  }, [districtMatrix]);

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

  const scrollToChapter = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <article className="bg-white text-[#171916]">
      {/* Sticky Story Bar */}
      <div className="sticky top-14 z-[80] border-b border-[#E5E5E3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[960px] items-center justify-between gap-3 px-4 py-2.5 text-[12px]">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 font-semibold text-[#171916] hover:text-[#A94332]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Research Desk
          </button>
          <div className="flex items-center gap-3 text-[#68645C]">
            <span className="hidden sm:inline text-[11px]">10 min read · 6 interactive charts</span>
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
      <header className="mx-auto max-w-[820px] px-5 pt-12 pb-8 space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.15em]">
          <span className="font-devanagari text-[12.5px] tracking-normal text-[#A94332]">लोकदर्पण</span>
          <span className="text-[#B8B4AC]">·</span>
          <span className="text-[#68645C]">Long-Form Investigation &amp; Data Case Study</span>
        </div>
        <h1 className="font-editorial text-[38px] sm:text-[50px] font-semibold leading-[1.06] tracking-[-0.025em] text-[#171916]">
          Mapping Power: Six Decades of Maharashtra’s Political Evolution
        </h1>
        <p className="text-[17.5px] leading-[1.6] text-[#463F38]">
          What happens when you stop looking at a single election night and instead lay 14 Assembly elections, 288 redrawn maps, 33 ministries, 252 sugar mills, and thousands of self-declared affidavits on the same table?
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-y border-[#E5E5E3] py-3 text-[11.5px] tabular text-[#52504A]">
          <span><strong>14</strong> Assembly elections (1962–2024)</span>
          <span><strong>288</strong> seats</span>
          <span><strong>33</strong> ministries (1960–2026)</span>
          <span><strong>87</strong> by-elections</span>
          <span><strong>35</strong> Census districts</span>
          <span>Updated <strong>2026-12-27</strong></span>
        </div>
        <blockquote className="rounded-r border-l-[3px] border-[#A94332] bg-[#F8EFEA] px-5 py-4 font-editorial text-[19.5px] leading-snug text-[#171916]">
          We are not trying to predict who will come to power. We are trying to understand how political power has evolved, how it is distributed, and what the available evidence tells us about the forces surrounding it.
        </blockquote>

        {/* Jump-to-chapter pills */}
        <nav aria-label="Essay chapters" className="pt-2">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#77736A]">
            Jump to a chapter
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CHAPTERS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => scrollToChapter(ch.id)}
                className="rounded-full border border-[#E2E2E0] bg-[#FAF9F7] px-2.5 py-1 text-[11px] font-medium text-[#52504A] hover:border-[#171916] hover:text-[#171916] transition-colors"
              >
                {ch.label}
              </button>
            ))}
          </div>
        </nav>
      </header>

      {/* Hero Animated GIF */}
      <figure className="mx-auto max-w-[960px] px-4 pb-12">
        <div className="overflow-hidden rounded-md border border-[#E5E5E3] bg-[#F4F1E9]">
          <img
            src="/blog/lokdarpan_evolution.gif"
            alt="Animated evolution of Maharashtra Legislative Assembly election results across 1980, 1995, 2004, 2014, 2019, and 2024"
            className="block h-auto w-full"
          />
        </div>
        <figcaption className="mt-2 text-center text-[12px] text-[#68645C]">
          <strong>Figure 1.</strong> Six pivotal Assembly elections (1980, 1995, 2004, 2014, 2019, 2024). Because the 2008 Delimitation Order redrew every boundary, <span className="font-devanagari">लोकदर्पण</span> keeps pre-2008 and post-2008 maps strictly separate.
        </figcaption>
      </figure>

      {/* Narrow Editorial Reading Column */}
      <div className="mx-auto max-w-[740px] px-5 pb-16 space-y-14 text-[15.5px] leading-[1.78] text-[#2F2D28]">
        {/* Chapter 1 */}
        <section id="ch-why" className="scroll-mt-28 space-y-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 1 · The Motivation</div>
          <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
            Why we built लोकदर्पण
          </h2>
          <p>
            Most election coverage is built for <strong>election night</strong> — a fast ticker, a bright map, and a winner’s speech. By the following week, the charts disappear and the story moves on. That leaves citizens, students, and journalists with a very short memory for a state whose politics is anything but simple.
          </p>
          <p>
            Think about the questions ordinary people actually ask after a surprising Maharashtra result: <em>Was 2024 really the biggest earthquake in state history, or did party splits make it look bigger? Do MLAs who switch parties actually win more often? Why do cities like Mumbai and Pune turn out far less than rural districts? And how long has power stayed in the same regions once cabinet portfolios are handed out?</em>
          </p>
          <p>
            Answering those questions honestly is hard because the official evidence lives in dozens of incompatible places: old scanned Election Commission PDFs, academic CSV archives, community shapefiles, cooperative sugar mill registers, Census tables, and candidate affidavit websites. <strong className="font-devanagari">लोकदर्पण</strong> (<em>Mirror of the People</em>) brings those public records together in one calm, searchable, verifiable atlas — without taking a political side.
          </p>

          <figure className="space-y-2 pt-2">
            <div className="overflow-hidden rounded-md border border-[#E5E5E3]">
              <img src="/blog/lokdarpan_home.png" alt="लोकदर्पण home overview with 35 districts and 288 constituencies" className="block h-auto w-full" />
            </div>
            <figcaption className="text-[12px] text-[#68645C]">
              <strong>Figure 2.</strong> The opening view puts all 35 districts, 288 seats, and an interactive seat-count matrix on one calm screen.{' '}
              <button type="button" onClick={() => onJump({ tab: 'home' })} className="font-semibold text-[#A94332] hover:underline">Open Home →</button>
            </figcaption>
          </figure>
        </section>

        {/* Chapter 2: Interactive 62-Year Seat History */}
        <section id="ch-arc" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 2 · The Long Arc</div>
              <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
                From one dominant party to fragmented alliances
              </h2>
            </div>
            <SourceTag label="ECI / TCPD · 1962–2024" kind="official" />
          </div>
          <p>
            For Maharashtra’s first decade after 1960, a single party — the Indian National Congress (INC) — routinely cleared 200 seats in a 264- or 270-seat Assembly. That era ended sharply after 1975. The 1990s ushered in a four-cornered contest built around two rival coalitions: <strong>INC–NCP</strong> on one side, and <strong>BJP–Shiv Sena</strong> on the other.
          </p>
          <p>
            By 2014, the seat balance inverted again. BJP crossed the 100-seat mark for the first time (122 seats in 2014, 105 in 2019, and 132 in 2024). Meanwhile, splits inside Shiv Sena (2022) and NCP (2023) created six recognizable players out of four — which makes reading the long timeline far clearer when you can toggle each party on and off yourself.
          </p>

          {seatArcData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                  Interactive · Seats Won per Election (1962–2024)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ARC_PARTIES.map((p) => {
                    const active = activeParties.includes(p.code);
                    return (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => toggleParty(p.code)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold transition-colors ${
                          active ? 'border-[#171916] bg-[#171916] text-white' : 'border-[#D6D3CB] bg-white text-[#52504A] hover:border-[#171916]'
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={seatArcData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="year" tick={{ fontSize: 10.5, fill: '#52504A' }} />
                    <YAxis domain={[0, 230]} tick={{ fontSize: 10.5, fill: '#52504A' }} />
                    <ReferenceLine y={145} stroke="#A8A29E" strokeDasharray="4 3" label={{ value: 'Majority 145', position: 'insideTopRight', fontSize: 9.5, fill: '#77736A' }} />
                    <ReferenceLine x="2009" stroke="#A94332" strokeDasharray="3 3" label={{ value: 'New map', position: 'top', fontSize: 9.5, fill: '#A94332' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix=" seats" precision={0} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {ARC_PARTIES.filter((p) => activeParties.includes(p.code)).map((p) => (
                      <Line
                        key={p.code}
                        type="monotone"
                        dataKey={p.code}
                        name={p.label}
                        stroke={p.color}
                        strokeWidth={2.3}
                        dot={{ r: 3 }}
                        connectNulls={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-[#68645C]">
                Tip: click the party pills above to isolate any trajectory. House size was <strong>264</strong> in 1962, <strong>270</strong> in 1967–72, and <strong>288</strong> from 1978 onward.{' '}
                <button type="button" onClick={() => onJump({ tab: 'parties' })} className="font-semibold text-[#A94332] hover:underline">Open full Parties matrix →</button>
              </p>
            </div>
          )}

          <figure className="space-y-2 pt-2">
            <div className="overflow-hidden rounded-md border border-[#E5E5E3]">
              <img src="/blog/lokdarpan_parties.png" alt="लोकदर्पण Parties tab with hemicycle snapshot and seat history" className="block h-auto w-full" />
            </div>
            <figcaption className="text-[12px] text-[#68645C]">
              <strong>Figure 3.</strong> The Parties workspace pairs a clickable 288-seat hemicycle snapshot with a 14-election matrix covering every major party since 1962.
            </figcaption>
          </figure>
        </section>

        {/* Chapter 3: Splits vs. Swings */}
        <section id="ch-splits" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 3 · Measuring Change Honestly</div>
              <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
                Splits vs. swings: why 2024 looked wilder than it was
              </h2>
            </div>
            <SourceTag label="Derived · TCPD & ECI" kind="derived" />
          </div>
          <p>
            Political scientists measure how much voters shifted between two elections using a simple yardstick called <strong>Pedersen Volatility</strong>: add up how much each party gained or lost in vote share, then divide by two. If zero voters moved, it is 0%. If everyone switched to brand-new parties, it is 100%.
          </p>
          <p>
            Here is the catch: when a big party splits into two, raw labels treat both new factions as strangers — making a family breakup look like voters suddenly abandoned the party. Between 2019 and 2024, raw volatility spiked to <strong className="tabular">23.03%</strong>. Once you group the split Shiv Sena factions back together and the split NCP factions back together, actual voter movement drops to <strong className="tabular">7.14%</strong> — less than one-third of the headline number.
          </p>
          {pedersenData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · Raw Party Labels vs. Grouped Family Lineages (%)
              </div>
              <div className="h-[255px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={pedersenData} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="pair" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={2} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="Raw" name="Raw party labels" stroke="#A94332" strokeWidth={2.4} dot={{ r: 3.5 }} isAnimationActive={false} />
                    <Line type="monotone" dataKey="Lineage" name="Splits grouped back together" stroke="#0F766E" strokeWidth={2.4} dot={{ r: 3.5 }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-[#68645C]">
                Notice the huge gap in <strong>1999</strong> (NCP formed from Congress) and <strong>2024</strong> (Shiv Sena &amp; NCP splits).
              </p>
            </div>
          )}
        </section>

        {/* Chapter 4: Redrawn Maps & Pre-2008 Shift */}
        <section id="ch-maps" className="scroll-mt-28 space-y-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 4 · Geography &amp; Trust</div>
          <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
            A constituency is not a permanent box on a map
          </h2>
          <p>
            In 2008, India’s Delimitation Commission redrew almost every Assembly seat in Maharashtra to reflect new population counts. Even when a constituency kept the same number — say, seat #145 — its villages, towns, and voters often changed dramatically. That is why <span className="font-devanagari">लोकदर्पण</span> refuses to subtract 2004 results from 2009 results on the same polygon.
          </p>
          <p>
            Digging deeper into the open-source pre-2008 map (1978–2004) uncovered something else most dashboards quietly ignore: the entire TCPD pre-2008 map file sits roughly <strong>7.8 kilometres too far south</strong> compared to official 2011 district borders. We tested six legacy Indian map datums and a rival 2012 shapefile — and left the original source untouched while publishing the exact diagnostic below.
          </p>

          {shiftAudit?.comparison && (
            <div className="overflow-x-auto rounded-md border border-[#E5E5E3] bg-[#FAF9F6]">
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-[#E5E5E3] bg-[#F4F1E9] text-[10.5px] uppercase tracking-wider text-[#52504A]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Pre-2008 Map Source Tested</th>
                    <th className="px-3 py-2.5 font-semibold tabular">Unique Seats</th>
                    <th className="px-3 py-2.5 font-semibold tabular">Invalid Shapes</th>
                    <th className="px-3 py-2.5 font-semibold tabular">Overlap Match (IoU)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7DF] bg-white">
                  {shiftAudit.comparison.map((row: any, i: number) => (
                    <tr key={i} className={i === 2 ? 'bg-[#F0FDF4]/60 font-medium' : ''}>
                      <td className="px-3.5 py-2.5 text-[#171916]">{row.dataset}</td>
                      <td className="px-3 py-2.5 tabular">{row.unique_ac_no} / {row.features}</td>
                      <td className="px-3 py-2.5 tabular">{row.invalid_geoms}</td>
                      <td className="px-3 py-2.5 tabular font-semibold">{(row.iou_vs_2011_districts * 100).toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-3.5 py-2.5 text-[11px] text-[#68645C] border-t border-[#EAE7DF]">
                Shifting the map purely for testing pulls <strong>Amgaon</strong> from 59.3% → 85.1% inside Gondiya and <strong>Ichalkaranji</strong> from 3.2% → 67.5% inside Kolhapur. The two historical district labels remain blank in our database until verified against 1976 statutory records.
              </div>
            </div>
          )}

          <figure className="space-y-2 pt-2">
            <div className="overflow-hidden rounded-md border border-[#E5E5E3]">
              <img src="/blog/lokdarpan_compare.png" alt="Side-by-side 2019 vs 2024 election comparison map" className="block h-auto w-full" />
            </div>
            <figcaption className="text-[12px] text-[#68645C]">
              <strong>Figure 4.</strong> Side-by-side 2019 vs. 2024 Comparison Studio — strictly enabled only between elections sharing the same constituency boundaries.
            </figcaption>
          </figure>
        </section>

        {/* Chapter 5: Party-Switchers */}
        <section id="ch-switch" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 5 · Careers &amp; Loyalty</div>
              <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
                Do party-switchers actually win more often?
              </h2>
            </div>
            <SourceTag label="TCPD + ECI 2024" kind="official" />
          </div>
          <p>
            Every election season brings headlines about sitting MLAs switching sides before polling day. To see whether switching helps or hurts, you have to zoom out beyond a single year. In 2014→2019 alone, switchers lost ground. Yet across all <strong>seven comparable elections from 1980 to 2019</strong> (1,431 sitting MLAs tracked; strictly skipping the 2004→2009 map redraw), switching parties made almost no average difference once you account for how safe a seat already was.
          </p>
          <p>
            In <strong>2024</strong>, where we carefully matched returning MLAs while blocking false parent-child or namesake matches (<code>n = 238</code>), the split lines mattered more than ordinary switching: <strong>loyalists won 78.9%</strong> (153 of 194), <strong>cross-camp switchers won 66.7%</strong> (12 of 18), and <strong>MLAs caught on the opposite side of a Shiv Sena or NCP split won exactly 50.0%</strong> (13 of 26).
          </p>
          {survivalData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · Sitting MLA Win Rate: Loyalists vs. Switchers / Split Factions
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
                    <Bar dataKey="Loyal" name="Stayed with same party %" fill="#0F766E" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Turncoat" name="Switched / split faction %" fill="#B45309" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-[#68645C]">
                *2019–24 uses conservative verified name matching while awaiting TCPD’s official 2024 person-ID release. These patterns show historical association, not proof that switching causes a win or loss.
              </p>
            </div>
          )}
        </section>

        {/* Chapter 6: 1972 Forensic Discovery */}
        <section id="ch-1972" className="scroll-mt-28 rounded-md border border-[#E5E5E3] bg-[#F8EFEA] p-6 space-y-3 text-[14.5px]">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
            Chapter 6 · A Forensic Catch in the 1972 Archive
          </div>
          <h3 className="font-editorial text-[26px] font-semibold leading-snug text-[#171916]">
            Why every online database said zero women won in 1972
          </h3>
          <p className="text-[#463F38]">
            While auditing our timeline, one impossible number stood out: the 1972 row claimed <strong>zero women contested and zero women won</strong>. Opening the original Election Commission report (<code>StatReport_MT_72.pdf</code>) solved the mystery. Page 14 clearly records <strong>56 women contesting</strong> (52 General, 3 SC, 1 ST; 22 forfeited deposits). Yet pages 6–12 accidentally stamped the letter <code>M</code> on all 270 rows of the winners list — erasing future President <strong>Pratibhatai Patil</strong>, Mumbai icon <strong>Mrinal Gore</strong>, <strong>Prabha Rau</strong>, and <strong>Aloo Chibber</strong> from automated databases.
          </p>
          <p className="text-[#463F38]">
            We keep the raw upstream table honestly marked <em>Unavailable</em> instead of silently writing zero, and publish the <strong>{women1972?.identified_women_winners_count ?? 23} verified women winners</strong> read directly from the PDF.
          </p>
          {women1972?.identified_women_winners?.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowWomenList((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded border border-[#D8B4A8] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#A94332] hover:border-[#A94332]"
              >
                {showWomenList ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {showWomenList ? 'Hide' : 'View'} all {women1972.identified_women_winners.length} verified 1972 women MLAs
              </button>
              {showWomenList && (
                <div className="mt-3 max-h-[260px] overflow-y-auto rounded border border-[#E5E2DA] bg-white">
                  <table className="w-full text-left text-[11.5px]">
                    <thead className="sticky top-0 bg-[#F4F1E9] text-[10px] uppercase tracking-wider text-[#52504A]">
                      <tr>
                        <th className="px-3 py-1.5">AC #</th>
                        <th className="px-3 py-1.5">Constituency</th>
                        <th className="px-3 py-1.5">MLA Name</th>
                        <th className="px-3 py-1.5">Party</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE7]">
                      {women1972.identified_women_winners.map((w: any) => (
                        <tr key={`${w.ac_no}-${w.name}`}>
                          <td className="px-3 py-1.5 tabular text-[#68645C]">{w.ac_no}</td>
                          <td className="px-3 py-1.5 text-[#171916]">{w.constituency}</td>
                          <td className="px-3 py-1.5 font-medium text-[#171916]">{w.name}</td>
                          <td className="px-3 py-1.5 font-semibold text-[#52504A]">{w.party}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Chapter 7: Cities vs. Villages & Sugar Belt */}
        <section id="ch-cities" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 7 · People &amp; Place</div>
              <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
                Why rural Maharashtra votes far more than its cities
              </h2>
            </div>
            <SourceTag label="ECI 2024 + Census 2011" kind="official" />
          </div>
          <p>
            Statewide turnout in 2024 was <strong>66.5%</strong> — yet that single average hides two completely different democracies. Hover over any district dot below: rural, farming-heavy districts routinely push past <strong>70–75%</strong>, while Mumbai, Thane, and Pune lag far behind. Notice too that dot colors represent Maharashtra’s five regions, and dot size reflects the number of registered sugar mills in each district.
          </p>

          {urbanTurnoutData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · 35 Districts: Urban Share vs. 2024 Assembly Turnout (dot size = sugar mills)
              </div>
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 12, right: 20, left: -8, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis
                      type="number"
                      dataKey="urban"
                      name="Urban %"
                      unit="%"
                      domain={[0, 100]}
                      tick={{ fontSize: 10, fill: '#52504A' }}
                      label={{ value: 'Urban population share (Census 2011)', position: 'insideBottom', offset: -8, fontSize: 10.5, fill: '#68645C' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="turnout"
                      name="Turnout %"
                      unit="%"
                      domain={[48, 80]}
                      tick={{ fontSize: 10, fill: '#52504A' }}
                    />
                    <ZAxis type="number" dataKey="factories" range={[45, 360]} name="Sugar mills" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const d = payload[0].payload;
                        return (
                          <div className="rounded border border-[#D6D3CB] bg-white px-3 py-2 text-[11.5px] shadow-md space-y-0.5">
                            <div className="font-bold text-[#171916]">{d.district}</div>
                            <div className="text-[10.5px] text-[#68645C]">{d.region} · {d.seats} seats</div>
                            <div className="tabular pt-1">2024 turnout: <strong>{d.turnout}%</strong></div>
                            <div className="tabular">Urban share: <strong>{d.urban}%</strong></div>
                            <div className="tabular">Sugar mills: <strong>{d.factories}</strong></div>
                            <div className="tabular">Mahayuti seats: <strong>{d.mahayutiPct.toFixed(0)}%</strong></div>
                          </div>
                        );
                      }}
                    />
                    <Scatter data={urbanTurnoutData} isAnimationActive={false}>
                      {urbanTurnoutData.map((entry) => (
                        <Cell key={entry.district} fill={REGION_DOT_COLOR[entry.region] || '#68645C'} fillOpacity={0.82} />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-3 text-[10.5px] text-[#52504A]">
                {Object.entries(REGION_DOT_COLOR).map(([reg, col]) => (
                  <span key={reg} className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: col }} />
                    {reg.replace(' and Mumbai MMR', ' & MMR')}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-[#68645C]">
                Reminder: this describes districts as a whole, not individual voters — part of the urban gap may reflect migration and voter-roll bloat, which requires booth-level roll audits to verify.
              </p>
            </div>
          )}
        </section>

        {/* Chapter 8: Wealth & Accountability */}
        <section id="ch-wealth" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 8 · Political Accountability</div>
              <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
                The rising cost of entering the Assembly
              </h2>
            </div>
            {wealthData.length > 0 && (
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                <button type="button" onClick={() => setAssetMode('pct')} className={`rounded px-2 py-0.5 font-medium ${assetMode === 'pct' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Share %</button>
                <button type="button" onClick={() => setAssetMode('count')} className={`rounded px-2 py-0.5 font-medium ${assetMode === 'count' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Count (n)</button>
              </div>
            )}
          </div>
          <p>
            Every candidate standing for the Assembly files a sworn affidavit listing their declared wealth and any pending court cases. Across our matched winner panels (<code>2014 n=248</code>, <code>2019 n=242</code>, <code>2024 n=255</code>), winners declaring under ₹5 crore fell from <strong>53.6%</strong> to <strong>20.4%</strong>, while winners declaring ₹50 crore or more jumped from <strong>3.6%</strong> to <strong>16.5%</strong>.
          </p>
          <p className="text-[13.5px] text-[#52504A]">
            Two important caveats: these are <em>nominal self-declared rupees</em> (not adjusted for inflation or rising land prices), and a <strong>pending criminal case is never a conviction</strong> — courts have not ruled on guilt.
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

        {/* Chapter 9: 66 Years of Cabinets */}
        <section id="ch-cabinets" className="scroll-mt-28 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 9 · Power After the Vote</div>
              <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
                Winning seats is only half the story: 66 years of cabinets
              </h2>
            </div>
            {disparityData.length > 0 && (
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                <button type="button" onClick={() => setWeightMode('max')} className={`rounded px-2 py-0.5 font-medium ${weightMode === 'max' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>Top Portfolio</button>
                <button type="button" onClick={() => setWeightMode('sum')} className={`rounded px-2 py-0.5 font-medium ${weightMode === 'sum' ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}>All Portfolios</button>
              </div>
            )}
          </div>
          <p>
            Counting seats tells you who won the election; counting <strong>cabinet portfolios</strong> tells you who runs the state. By digitizing all <strong>29 pre-2014 ministries</strong> (923 portfolio records across 255 unique ministers) alongside the four modern ministries from 2014 through the 2026 reshuffles, <span className="font-devanagari">लोकदर्पण</span> tracks where executive weight actually lives.
          </p>
          <p>
            Scoring top ministries (CM, Home, Finance, Urban Development, Revenue, Irrigation) higher than minor departments reveals which regions hold more leverage than their seat count alone would suggest.
          </p>
          {disparityData.length > 0 && (
            <div className="rounded-md border border-[#E5E5E3] bg-[#FAF9F6] p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#68645C]">
                Interactive · 2024–2026 Portfolio Power Share vs. Ruling MLA Share (%)
              </div>
              <div className="h-[245px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={disparityData} margin={{ top: 10, right: 12, left: -12, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E2DA" />
                    <XAxis dataKey="region" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                    <Tooltip content={<InteractiveChartTooltip suffix="%" precision={1} />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Portfolio" name="Portfolio power share %" fill="#171916" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Seats" name="Ruling MLA share %" fill="#0F766E" radius={[2, 2, 0, 0]} isAnimationActive={false} />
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
              <strong>Figure 5.</strong> The Cabinet &amp; Political Economy tab brings weighted portfolios, clearly labeled CSDS–Lokniti survey estimates, 252 sugar mills, and declared assets into one place.
            </figcaption>
          </figure>
        </section>

        {/* Chapter 10: Limitations, Ethics & Open Questions */}
        <section id="ch-limits" className="scroll-mt-28 space-y-4">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">Chapter 10 · What We Still Don’t Know</div>
          <h2 className="font-editorial text-[30px] font-semibold tracking-[-0.02em] text-[#171916]">
            Honest limits make the data stronger
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 text-[13.5px]">
            <div className="rounded border border-[#E5E5E3] bg-[#FAF9F7] p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#171916]">No invented shapes</div>
              <p className="text-[#52504A] leading-relaxed">No open-license constituency map exists for 1962, 1967, or 1972. Those years show district summaries and equal-area seat grids rather than guessed borders.</p>
            </div>
            <div className="rounded border border-[#E5E5E3] bg-[#FAF9F7] p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#171916]">Survey ≠ Official tally</div>
              <p className="text-[#52504A] leading-relaxed">India’s Election Commission never records votes by caste. Every caste vote-share figure is a labeled post-poll survey estimate from CSDS–Lokniti.</p>
            </div>
            <div className="rounded border border-[#E5E5E3] bg-[#FAF9F7] p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#171916]">Pending ≠ Guilty</div>
              <p className="text-[#52504A] leading-relaxed">Affidavit disclosures list self-declared pending cases separately from convictions. A pending case is not a finding of guilt.</p>
            </div>
            <div className="rounded border border-[#E5E5E3] bg-[#FAF9F7] p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#171916]">Open next questions</div>
              <p className="text-[#52504A] leading-relaxed">Linking booth-level Form 20 results, crop-price distress series, and TCPD’s upcoming 2024 person IDs will open a whole new layer of research.</p>
            </div>
          </div>
        </section>

        {/* Closing */}
        <section className="border-t-[1.5px] border-[#171916] pt-8 space-y-4">
          <h2 className="font-editorial text-[28px] font-semibold text-[#171916]">
            Making political memory durable
          </h2>
          <p>
            Political memory fades fast. Within two election cycles, yesterday’s landslide feels inevitable, temporary alliances start sounding permanent, and redrawn borders disappear behind headlines. Putting six decades of public evidence in one open, searchable, honest mirror does not tell anyone how to vote — it simply helps citizens see the room clearly before the next debate begins.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button type="button" onClick={() => onJump({ tab: 'map', year: 2024, layer: 'party' })} className="inline-flex items-center gap-1.5 rounded bg-[#171916] px-4 py-2 text-[12px] font-semibold text-white hover:opacity-90">
              Open Atlas <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => onJump({ tab: 'parties' })} className="rounded border border-[#D6D3CB] px-3.5 py-2 text-[12px] font-medium text-[#171916] hover:border-[#171916]">
              Major Parties (1962–2024)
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
