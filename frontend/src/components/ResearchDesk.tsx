import React, { useEffect, useState } from 'react';
import { serializeCsv } from '../lib/runtime-utils.mjs';
import { ArrowUpRight, BookOpen, Check, Download, Share2 } from 'lucide-react';
import {
  AnalyticsBundle,
  AssetDistributionBundle,
  CabinetsBundle,
  CoverageBundle,
  DistrictMatrixBundle,
  MapLayerId,
  PartiesBundle,
  StrongholdsBundle,
  TabId,
} from '../types';
import { SourceTag } from './SourceTag';
import { CaseStudyBlog } from './CaseStudyBlog';
import { GlossarySection } from './GlossarySection';

interface ResearchDeskProps {
  coverage: CoverageBundle | null;
  districtMatrix: DistrictMatrixBundle | null;
  strongholds: StrongholdsBundle | null;
  parties?: PartiesBundle | null;
  analytics?: AnalyticsBundle | null;
  assetDist?: AssetDistributionBundle | null;
  cabinets?: CabinetsBundle | null;
  asOfDate: string;
  onJump: (target: { tab: TabId; year?: number | 'current'; layer?: MapLayerId }) => void;
  onOpenSources: () => void;
}

interface Brief {
  id: string;
  tag: string;
  title: string;
  dek: string;
  period: string;
  level: string;
  sample: string;
  evidence: string[];
  interpretation: string;
  hypothesis: string;
  sourceLabel: string;
  sourceUrl: string;
  ctaLabel: string;
  target: { tab: TabId; year?: number | 'current'; layer?: MapLayerId };
}

const BRIEFS: Brief[] = [
  {
    id: 'urban-turnout',
    tag: 'Spatial Demography',
    title: 'The Urban Turnout Paradox Across Maharashtra’s 35 Districts',
    dek: 'More urbanised and LPG-connected districts recorded markedly lower 2024 Assembly turnout than agrarian districts.',
    period: '2024 Assembly vs Census 2011 PCA',
    level: 'District (n = 35; Palghar in Thane)',
    sample: '288 constituencies aggregated to 35 districts',
    evidence: [
      'Urban share (%) vs 2024 turnout: r = −0.821 (p < 0.0001).',
      'Farm workers (% of workers) vs 2024 turnout: r = +0.757 (p < 0.0001).',
      'LPG/PNG households (%) vs 2024 turnout: r = −0.655 (p < 0.0001).',
      'Registered sugar mills vs 2024 Mahayuti seat share: r = −0.332 (p = 0.0513).',
    ],
    interpretation:
      'Maharashtra’s headline statewide turnout (66.5%) masks a sharp urban–agrarian participation gap. Aggregate correlations describe places, not individual voters.',
    hypothesis:
      'Does booth-level roll inflation (migration, duplicate urban entries) explain part of the Mumbai/Thane/Pune turnout deficit? Requires Form 20 & electoral-roll microdata to test.',
    sourceLabel: 'ECI 2024 + Census 2011 PCA',
    sourceUrl: 'https://censusindia.gov.in/',
    ctaLabel: 'Open Census & Sugar Belt map',
    target: { tab: 'map', year: 2024, layer: 'context' },
  },
  {
    id: 'wealth-escalator',
    tag: 'Political Finance',
    title: 'The Decade-Long Wealth Shift Among Winning MLAs (2014–2024)',
    dek: 'In nominal rupees, the share of matched winning legislators declaring under ₹5 crore fell by more than half across three elections.',
    period: '2014, 2019 & 2024 Assemblies',
    level: 'Matched winning candidates (self-declared)',
    sample: '2014 n = 248 · 2019 n = 242 · 2024 n = 255',
    evidence: [
      'Winners declaring <₹5 Cr: 53.6% (2014) → 35.5% (2019) → 20.4% (2024).',
      'Winners declaring ₹50 Cr+: 3.6% (2014) → 9.9% (2019) → 16.5% (2024).',
      'Winners declaring >₹100 Cr: 1.6% (2014) → 3.7% (2019) → 6.7% (2024).',
      'Repeat-winner matched pairs: 84 (2014–19) and 136 (2019–24).',
    ],
    interpretation:
      'These are nominal self-declared INR figures (not CPI-adjusted). Even allowing for general inflation and land-value appreciation, entry into the upper tail shifted substantially.',
    hypothesis:
      'Are richer nominees crowding out lower-asset contenders at ticket-selection stage, or winning more often conditional on nomination? Testing requires full losing-candidate affidavits.',
    sourceLabel: 'ADR / MyNeta Affidavits',
    sourceUrl: 'https://www.myneta.info/Maharashtra2024/',
    ctaLabel: 'Inspect wealth distribution',
    target: { tab: 'caste' },
  },
  {
    id: 'fortress-vs-flip',
    tag: 'Electoral Geography',
    title: '47 Fortress Seats vs 36 Hyper-Volatile Battlegrounds (2009–2024)',
    dek: 'Under identical post-2008 boundaries, one in six seats never changed party — while one in eight flipped every single election.',
    period: '2009, 2014, 2019 & 2024 (comparable era)',
    level: 'Constituency (288 post-2008 ACs)',
    sample: '1,152 constituency-election observations',
    evidence: [
      '47 Fortress strongholds (0 flips): BJP 23, SHS 8, NCP 8, INC 7, SP 1.',
      '139 seats flipped once; 66 flipped twice; 36 flipped in all three transitions.',
      '9 constituencies elected 4 different parties across 4 consecutive elections.',
      'Global Moran’s I on swings was positive and significant (p < 0.02) in 2009→2014, 2014→2019, and 2019→2024.',
    ],
    interpretation:
      'Split-party names (SHS vs SS-UBT; NCP vs NCP-SP) are kept strictly distinct, so some 2024 “flips” reflect faction realignment rather than full voter defection.',
    hypothesis:
      'Do multi-flip seats cluster in specific agro-ecological distress zones (cotton/soybean Vidarbha)? Requires ICRISAT/district price series to test directly.',
    sourceLabel: 'TCPD / ECI (2009–2024)',
    sourceUrl: 'https://lokdhaba.ashoka.edu.in/',
    ctaLabel: 'Open Strongholds (2009–24) map',
    target: { tab: 'map', year: 2024, layer: 'strongholds' },
  },
  {
    id: 'turncoats-age',
    tag: 'Legislative Careers',
    title: 'Do Party-Switchers Win More? Evidence From 3,737 Recontests',
    dek: 'Across 1967–2019, same-party loyalists edged out turncoats in raw recontest win rates — while median winner age climbed steadily.',
    period: '1967–2019 Assemblies (TCPD pid-linked)',
    level: 'Individual candidate-election records',
    sample: '3,111 loyalists · 626 turncoats · 288 winners/yr (age)',
    evidence: [
      'Recontest win rate: loyalists 41.7% (1,297 / 3,111) vs turncoats 37.4% (234 / 626).',
      'Incumbent survival ranged from 33.0% (1978 post-Emergency) to 60.5% (1999); 55.9% in 2019.',
      'Median winner age rose every cycle from 2004–2019: 48 → 49 → 50 → 51 years (mean 47.7 → 51.4).',
      'Single-cycle logit (2014→2019, n = 227): test AUC = 0.85, Brier = 0.161. Pooled 7-cycle out-of-time check (1985–2014 → 2019, n = 1,431, excl. 2004→2009): AUC = 0.798, Brier = 0.182; turncoat OR = 1.01× (95% CI [−0.099, 0.135]).',
    ],
    interpretation:
      'Raw win-rate gaps do not isolate causal effects of switching — stronger incumbents may face different incentives to defect or stay.',
    hypothesis:
      'Will 2024 pid-linked data (once published by TCPD) reverse the historical turncoat gap after the 2022–2023 Shiv Sena and NCP splits?',
    sourceLabel: 'TCPD Lok Dhaba (1962–2019)',
    sourceUrl: 'https://lokdhaba.ashoka.edu.in/',
    ctaLabel: 'Open careers & political trees',
    target: { tab: 'trees' },
  },
  {
    id: 'boundary-audit',
    tag: 'Methods & QA',
    title: 'Why Boundary QA Matters: Simplification Errors & the Pre-2008 Shift',
    dek: 'An automated audit caught an invalid region polygon, ~99% preventable overlap error, one missing SC tag, and an ~7.8 km pre-2008 offset.',
    period: 'Pre-2008 (1978–2004) & Post-2008 (2009+)',
    level: 'Statewide vector geometry audit',
    sample: '288 post-2008 · 288 pre-2008 · 35 districts · 5 regions',
    evidence: [
      'Switching from simplify(0.0025°) + 4dp to Albers 25m/50m + 5dp cut display overlap area by 99.2%–99.8% and eliminated the invalid Western Maharashtra polygon.',
      'Analytical Queen contiguity / Moran’s I uses unsimplified geometry (30,404 post-2008 / 55,475 pre-2008 vertices).',
      'AC 57 (Nagpur North) lacked “(SC)” in DataMeet’s shapefile; fixed against TCPD 2019 (now exactly 29 SC, 25 ST).',
      'TCPD Maharashtra_pre2008ac.geojson shows IoU 0.9388 vs 2011 districts (~7.82 km southward offset), compared to IoU 0.9937 for DataMeet post-2008.',
    ],
    interpretation:
      'No raw source files were altered. Pre-2008 ↔ 2011 district overlays carry an explicit historical and registration caveat.',
    hypothesis:
      'Digitised/georeferenced ECI 1978–2004 sheets or SHRUG ac07_id boundaries should replace the offset pre-2008 file once verified.',
    sourceLabel: 'Milestone 1 Geometry QA',
    sourceUrl: 'https://github.com/mivishvajeet/LokDarpan/blob/main/docs/HISTORICAL_GEOGRAPHY_INTEGRITY.md',
    ctaLabel: 'Compare 2004 vs 2009 boundaries',
    target: { tab: 'map', year: 2009, layer: 'party' },
  },
];

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Defer revocation so browsers have time to start consuming the object URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ResearchDesk: React.FC<ResearchDeskProps> = ({
  coverage,
  districtMatrix,
  strongholds,
  parties = null,
  analytics = null,
  assetDist = null,
  cabinets = null,
  asOfDate,
  onJump,
  onOpenSources,
}) => {
  const [copied, setCopied] = useState(false);
  const [view, setView] = useState<'desk' | 'case-study'>(() => {
    if (typeof window === 'undefined') return 'desk';
    return new URLSearchParams(window.location.search).get('view') === 'case-study' ? 'case-study' : 'desk';
  });

  useEffect(() => {
    const sync = () => {
      const v = new URLSearchParams(window.location.search).get('view');
      setView(v === 'case-study' ? 'case-study' : 'desk');
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const openView = (next: 'desk' | 'case-study') => {
    setView(next);
    const p = new URLSearchParams(window.location.search);
    p.set('tab', 'research');
    if (next === 'case-study') p.set('view', 'case-study');
    else p.delete('view');
    window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (view === 'case-study') {
    return (
      <CaseStudyBlog
        parties={parties}
        analytics={analytics}
        assetDist={assetDist}
        cabinets={cabinets}
        districtMatrix={districtMatrix}
        onBack={() => openView('desk')}
        onJump={(target) => {
          const p = new URLSearchParams(window.location.search);
          p.delete('view');
          window.history.replaceState({ sattagraph: true }, '', `${window.location.pathname}?${p.toString()}`);
          onJump(target);
        }}
      />
    );
  }

  const handleCopyShareLink = () => {
    const url = window.location.href;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadDistrictCsv = () => {
    if (!districtMatrix) return;
    const cols = Object.keys(districtMatrix.districts[0] || {});
    const rows = districtMatrix.districts.map((row) => cols.map((key) => (row as unknown as Record<string, unknown>)[key]));
    downloadText(
      'maharashtra_district_matrix_2024.csv',
      '\uFEFF' + serializeCsv(cols, rows),
      'text/csv;charset=utf-8;'
    );
  };

  const handleDownloadStrongholdsCsv = () => {
    if (!strongholds) return;
    const headers = ['ac_no', 'ac_name', 'district', 'region', '2009', '2014', '2019', '2024', 'flips', 'unique_parties'];
    const rows = strongholds.seats.map((row) => [
      row.ac_no,
      row.ac_name,
      row.district,
      row.region,
      row.p2009,
      row.p2014,
      row.p2019,
      row.p2024,
      row.flips,
      row.unique_parties,
    ]);
    downloadText(
      'maharashtra_strongholds_2009_2024.csv',
      '\uFEFF' + serializeCsv(headers, rows),
      'text/csv;charset=utf-8;'
    );
  };

  return (
    <main className="mx-auto max-w-[1160px] px-4 py-8 sm:px-6 space-y-8 bg-white">
      {/* Swiss Civic-Editorial Masthead */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E3] pb-5">
        <div>
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#77736A]">
            लोकदर्पण Research Desk · Chapter V
          </div>
          <h1 className="mt-1 text-[34px] sm:text-[42px] font-bold tracking-[-0.04em] leading-none text-[#171916]">
            Research Desk
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] text-[#52504A]">
            Every brief separates verified <strong>Evidence</strong>, analytical <strong>Interpretation</strong>, and testable <strong>Hypotheses</strong> — linked directly to the underlying maps, charts, and raw datasets (as of {asOfDate}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => document.getElementById('glossary')?.scrollIntoView({ behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-semibold text-[#171916] hover:border-[#171916]"
          >
            Words We Use (Glossary)
          </button>
          <button
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 rounded border border-[#D6D3CB] bg-white px-3 py-1.5 text-[12px] font-medium text-[#171916] hover:bg-[#EFECE4]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#496B58]" /> : <Share2 className="h-3.5 w-3.5" />}
            {copied ? 'Link copied' : 'Copy shareable state'}
          </button>
          <button
            onClick={onOpenSources}
            className="inline-flex items-center gap-1.5 rounded bg-[#171916] px-3 py-1.5 text-[12px] font-medium text-[#F4F1E9] hover:opacity-90"
          >
            <BookOpen className="h-3.5 w-3.5" /> Sources &amp; Coverage
          </button>
        </div>
      </header>

      {/* Featured Case Study Dispatch */}
      <section className="rounded-md border border-[#E5E5E3] bg-[#F8EFEA] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
              Featured Long-Form Case Study · 10 min read · 6 interactive charts
            </div>
            <h2 className="font-editorial text-[26px] font-semibold leading-snug text-[#171916]">
              Mapping Power: Six Decades of Maharashtra’s Political Evolution
            </h2>
            <p className="text-[13px] leading-relaxed text-[#463F38]">
              An independent computational political science essay tracing electoral volatility, boundary shifts, cooperative sugar economies, declared legislator wealth, and why लोकदर्पण avoids prediction in favor of verifiable public evidence.
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-[11px] tabular font-medium text-[#52504A]">
              <span><strong>14</strong> Assembly cycles (1962–2024)</span>
              <span><strong>288</strong> constituencies</span>
              <span><strong>n = 1,431</strong> pooled incumbents (AUC 0.798)</span>
              <span><strong>87</strong> by-elections</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openView('case-study')}
            className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#171916] px-4 py-2 text-[12px] font-semibold text-white hover:opacity-90"
          >
            Read interactive story <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* Research Briefs */}
      <section className="space-y-5">
        {BRIEFS.map((b) => (
          <article key={b.id} className="rounded-md border border-[#D6D3CB] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
                  <span className="text-[#A94332]">{b.tag}</span>
                  <span className="text-[#A8A29E]">·</span>
                  <span className="text-[#52504A]">{b.period}</span>
                </div>
                <h2 className="font-editorial text-[24px] font-semibold text-[#171916] leading-snug">{b.title}</h2>
                <p className="text-[13.5px] text-[#52504A]">{b.dek}</p>
              </div>
              <SourceTag label={b.sourceLabel} url={b.sourceUrl} kind="official" />
            </div>

            <div className="flex flex-wrap gap-3 text-[11px] tabular border-y border-[#EFECE4] py-2 text-[#52504A]">
              <span><strong>Unit / Level:</strong> {b.level}</span>
              <span><strong>Sample:</strong> {b.sample}</span>
            </div>

            <div className="grid gap-4 md:grid-cols-3 text-[12.5px]">
              <div className="rounded border-l-2 border-[#496B58] bg-[#496B58]/5 p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#283E32]">Evidence (Verified Data)</div>
                <ul className="space-y-1 text-[#171916] list-disc list-inside text-[12px]">
                  {b.evidence.map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded border-l-2 border-[#A58A52] bg-[#A58A52]/8 p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6A552A]">Interpretation</div>
                <p className="text-[#171916] leading-relaxed text-[12px]">{b.interpretation}</p>
              </div>
              <div className="rounded border-l-2 border-[#A94332] bg-[#A94332]/5 p-3 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6E2318]">Open Hypothesis / Next Test</div>
                <p className="text-[#171916] leading-relaxed text-[12px]">{b.hypothesis}</p>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => onJump(b.target)}
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#171916] underline-offset-4 hover:underline"
              >
                {b.ctaLabel} <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        ))}
      </section>

      {/* Historical geography exceptions */}
      <section className="rounded-md border border-[#D6D3CB] bg-[#FAF9F6] p-6 space-y-5">
        <div className="max-w-3xl space-y-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#A94332]">Historical geography · unresolved registration cases</div>
          <h2 className="font-editorial text-[25px] font-semibold text-[#171916]">Two boundaries that should not be force-fitted</h2>
          <p className="text-[13px] leading-relaxed text-[#52504A]">
            These are diagnostics from intersecting the TCPD 1978–2004 constituency polygons with Census 2011 district boundaries. They are not historical district assignments. Both constituency records remain unresolved until their source geometry is independently reconciled.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded border border-[#D6D3CB] bg-white p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A94332]">1978–2004 · AC 148</div>
                <h3 className="font-editorial text-[21px] font-semibold text-[#171916]">Amgaon</h3>
              </div>
              <span className="font-mono text-[10px] text-[#706B62]">1978-2004_148</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#FAF9F6] p-3"><div className="text-[10px] uppercase tracking-wide text-[#706B62]">Largest overlap · Gondia</div><div className="font-editorial text-[27px] tabular-nums text-[#171916]">59.27%</div></div>
              <div className="bg-[#FAF9F6] p-3"><div className="text-[10px] uppercase tracking-wide text-[#706B62]">Total district coverage</div><div className="font-editorial text-[27px] tabular-nums text-[#171916]">76.91%</div></div>
            </div>
            <p className="text-[12px] leading-relaxed text-[#52504A]">Gadchiroli is the next-largest overlap at 17.64%. The centroid falls outside every 2011 district polygon; 23.09% of the constituency polygon is uncovered.</p>
            <p className="border-l-2 border-[#A94332] pl-3 text-[11.5px] font-medium leading-relaxed text-[#6E2318]">Do not assign Gondia from the majority overlap. Gondia district was created in 1999; the historical district context also changes across this constituency’s election period.</p>
          </article>

          <article className="rounded border border-[#D6D3CB] bg-white p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A94332]">1978–2004 · AC 278</div>
                <h3 className="font-editorial text-[21px] font-semibold text-[#171916]">Ichalkaranji</h3>
              </div>
              <span className="font-mono text-[10px] text-[#706B62]">1978-2004_278</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#FAF9F6] p-3"><div className="text-[10px] uppercase tracking-wide text-[#706B62]">Largest overlap · Kolhapur</div><div className="font-editorial text-[27px] tabular-nums text-[#171916]">3.24%</div></div>
              <div className="bg-[#FAF9F6] p-3"><div className="text-[10px] uppercase tracking-wide text-[#706B62]">Total district coverage</div><div className="font-editorial text-[27px] tabular-nums text-[#171916]">3.24%</div></div>
            </div>
            <p className="text-[12px] leading-relaxed text-[#52504A]">The centroid also falls outside every 2011 district polygon. The tiny intersection is a registration warning, not evidence that the constituency belongs to a different district.</p>
            <p className="border-l-2 border-[#A94332] pl-3 text-[11.5px] font-medium leading-relaxed text-[#6E2318]">Do not assign Kolhapur from the constituency or town name. Reconcile the historical polygon against the 1976 delimitation schedule and independent geometry.</p>
          </article>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#D6D3CB] pt-4">
          <p className="max-w-2xl text-[11.5px] leading-relaxed text-[#52504A]">Both district fields remain blank in the data. Overlap percentages describe geometric intersection only; they are not legal, historical, or administrative classifications.</p>
          <a href="https://github.com/mivishvajeet/LokDarpan/blob/main/docs/HISTORICAL_GEOGRAPHY_INTEGRITY.md" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#171916] underline-offset-4 hover:underline">Read the source and methodology audit <ArrowUpRight className="h-3.5 w-3.5" /></a>
        </div>
      </section>

      {/* Plain-English Glossary: Words We Use */}
      <GlossarySection onJump={onJump} />

      {/* Downloadable Research Outputs */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-editorial text-[22px] font-semibold text-[#171916]">Downloadable Research Outputs</h2>
            <p className="text-[12px] text-[#52504A]">
              Direct CSV &amp; JSON extracts served from the live observatory bundles — cite upstream sources listed in the Sources modal.
            </p>
          </div>
          {coverage && (
            <span className="tabular text-[11px] text-[#52504A]">
              {Object.values(coverage.table_counts).reduce((a, b) => a + b, 0).toLocaleString('en-IN')} total DB rows
            </span>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-[12px]">
          <button
            onClick={handleDownloadDistrictCsv}
            className="flex items-center justify-between rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3.5 py-2.5 text-left hover:border-[#171916]"
          >
            <div>
              <div className="font-semibold text-[#171916]">District Cross-Dataset Matrix</div>
              <div className="text-[10.5px] text-[#52504A]">35 districts · CSV · 2024 + PCA + Sugar</div>
            </div>
            <Download className="h-4 w-4 text-[#52504A]" />
          </button>

          <button
            onClick={handleDownloadStrongholdsCsv}
            className="flex items-center justify-between rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3.5 py-2.5 text-left hover:border-[#171916]"
          >
            <div>
              <div className="font-semibold text-[#171916]">Strongholds &amp; Flips (2009–24)</div>
              <div className="text-[10.5px] text-[#52504A]">288 post-delimitation ACs · CSV</div>
            </div>
            <Download className="h-4 w-4 text-[#52504A]" />
          </button>

          {[
            ['census_2011_pca.json', 'Census 2011 PCA (35 Districts)', 'JSON · SC/ST/religion/ag/HH'],
            ['mla_careers.json', 'MLA Careers & Turncoats', 'JSON · 1967–2019 TCPD'],
            ['asset_distribution.json', 'Winner Wealth Bins', 'JSON · 2014/2019/2024'],
            ['reserved_seats.json', 'SC & ST Reserved Series', 'JSON · 1962–2024'],
            ['byelections.json', 'By-Elections Archive', 'JSON · 87 contests (1963–26)'],
            ['district_correlations.json', 'Ecological Correlations', 'JSON · 20 Pearson r pairs'],
          ].map(([file, title, sub]) => (
            <a
              key={file}
              href={`/data/${file}`}
              download={file}
              className="flex items-center justify-between rounded border border-[#D6D3CB] bg-[#FAF9F6] px-3.5 py-2.5 hover:border-[#171916]"
            >
              <div>
                <div className="font-semibold text-[#171916]">{title}</div>
                <div className="text-[10.5px] text-[#52504A]">{sub}</div>
              </div>
              <Download className="h-4 w-4 text-[#52504A]" />
            </a>
          ))}
        </div>
      </section>
    </main>
  );
};
