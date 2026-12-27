import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BookMarked, Search } from 'lucide-react';
import { MapLayerId, TabId } from '../types';

type GlossaryCategory =
  | 'All'
  | 'Elections'
  | 'Parties & Splits'
  | 'Geography'
  | 'Cabinets & Power'
  | 'Affidavits & Surveys'
  | 'Statistics';

interface GlossaryEntry {
  term: string;
  category: Exclude<GlossaryCategory, 'All'>;
  plain: string;
  why: string;
  example: string;
  ctaLabel: string;
  target: { tab: TabId; year?: number | 'current'; layer?: MapLayerId };
}

const GLOSSARY: GlossaryEntry[] = [
  {
    term: 'Flip (Seat Flip)',
    category: 'Elections',
    plain: 'When a different party wins a constituency than the party that won it in the previous election.',
    why: 'Counting flips lets us separate steady stronghold seats from unpredictable battlegrounds without guessing voter motives.',
    example: 'From 2009 to 2024, 139 of Maharashtra’s 288 seats flipped once, 66 flipped twice, and 36 flipped in every single election. Note: split factions like SHS vs. SS-UBT are kept separate, so some 2024 flips reflect party splits.',
    ctaLabel: 'See flips on map',
    target: { tab: 'map', year: 2024, layer: 'strongholds' },
  },
  {
    term: 'Turnout (%)',
    category: 'Elections',
    plain: 'The share of registered voters who actually cast a vote on polling day.',
    why: 'Headline turnout hides huge gaps between places — high turnout in rural districts and much lower turnout in big cities shape whose voices get counted.',
    example: 'Maharashtra’s 2024 Assembly turnout was 66.5% overall, yet rural Kolhapur reached 77.0% and Gadchiroli reached 75.6% while Mumbai Suburban, Thane, and Pune lagged far behind.',
    ctaLabel: 'View turnout map',
    target: { tab: 'map', year: 2024, layer: 'context' },
  },
  {
    term: 'Victory Margin',
    category: 'Elections',
    plain: 'The gap in votes (or percentage points) between the winner and the second-place runner-up.',
    why: 'Two parties can win the same number of seats, yet a narrow margin shows which victories could swing the other way with just a small shift.',
    example: 'In the 2024 Assembly election, 73 of 288 seats were decided by under 5 percentage points (and 53 seats by under 3%).',
    ctaLabel: 'See close seats',
    target: { tab: 'map', year: 2024, layer: 'swing' },
  },
  {
    term: 'Spoiler Gap',
    category: 'Elections',
    plain: 'A seat where the third-place candidate won more votes than the gap between first and second place.',
    why: 'It highlights close multi-cornered races where minor candidates or rebels mathematically could have changed the result — without assuming how their voters would have chosen otherwise.',
    example: 'Across 288 constituencies in 2024, 93 seats had a third-place tally larger than the winning margin.',
    ctaLabel: 'Inspect 2024 snapshot',
    target: { tab: 'parties' },
  },
  {
    term: 'Fortress Seat',
    category: 'Elections',
    plain: 'A constituency won by the exact same party in every election from 2009 through 2024 (zero flips).',
    why: 'It helps readers spot durable local strongholds built on party organization, cooperatives, or long-serving leaders.',
    example: 'Only 47 of 288 seats stayed with one party across all four elections on post-2008 boundaries: BJP 23, SHS 8, NCP 8, INC 7, and SP 1.',
    ctaLabel: 'Open Strongholds layer',
    target: { tab: 'map', year: 2024, layer: 'strongholds' },
  },
  {
    term: 'Majority Mark (145)',
    category: 'Elections',
    plain: 'The minimum number of seats needed to hold more than half of the 288-member Maharashtra Assembly.',
    why: 'Because the Assembly changed size over time — 264 seats (1962), 270 (1967–72), and 288 (1978 onward) — showing the exact majority line keeps historical comparisons honest.',
    example: 'In 2024, the Mahayuti alliance won 230 seats — 85 seats above the 145 majority mark.',
    ctaLabel: 'Explore Parties',
    target: { tab: 'parties' },
  },
  {
    term: 'By-election',
    category: 'Elections',
    plain: 'A special election held mid-term for one vacant seat (after a death, resignation, or disqualification).',
    why: 'By-elections track real-time political shifts and leadership transitions between general elections.',
    example: 'लोकदर्पण tracks 87 verified by-elections from 1963 through 2026 — including Baramati and Rahuri in May 2026.',
    ctaLabel: 'Open Research Desk',
    target: { tab: 'research' },
  },
  {
    term: 'Swing (Δ Vote %)',
    category: 'Elections',
    plain: 'How much a party’s vote share went up or down compared to the previous election on the same map.',
    why: 'Showing raw vote-share change exposes shifts that seat counts alone can hide — and we never calculate seat-level swing across redrawn boundaries.',
    example: 'Because borders changed completely in 2008, seat-level swing is calculated between 2009→2014, 2014→2019, and 2019→2024 — never 2004→2009.',
    ctaLabel: 'View Swing layer',
    target: { tab: 'map', year: 2024, layer: 'swing' },
  },
  {
    term: 'Pedersen Volatility',
    category: 'Parties & Splits',
    plain: 'A single score (0% to 100%) showing how much total vote share moved between parties from one election to the next.',
    why: 'It answers “how big was the shake-up?” cleanly. If zero voters changed parties, it is 0%; if everyone switched to brand-new parties, it is 100%.',
    example: 'Formula: add every party’s gain or loss in vote share, then divide by 2. In 2019→2024, raw volatility spiked to 23.03%.',
    ctaLabel: 'Compare volatility',
    target: { tab: 'parties' },
  },
  {
    term: 'Lineage-Harmonized',
    category: 'Parties & Splits',
    plain: 'Grouping split factions back into their parent party family so a party breakup does not look like voters abandoning the movement.',
    why: 'Showing both raw and lineage-harmonized numbers lets you see how much change came from voter mood versus party splits.',
    example: 'In 2019→2024, grouping SHS + SS-UBT and NCP + NCP-SP drops volatility by more than two-thirds — from 23.03% down to 7.14%.',
    ctaLabel: 'See Lineage River',
    target: { tab: 'parties' },
  },
  {
    term: 'Strike Rate (%)',
    category: 'Parties & Splits',
    plain: 'The percentage of contested seats a party actually won (seats won ÷ seats contested × 100).',
    why: 'In coalition politics, parties do not contest all 288 seats — so strike rate measures how efficiently a party converted its tickets into wins.',
    example: 'In 2024, BJP contested 149 seats and won 132 — an 88.6% strike rate — compared to INC winning 16 of 101 (15.8%).',
    ctaLabel: 'Check Snapshot table',
    target: { tab: 'parties' },
  },
  {
    term: 'Incumbent & Turncoat',
    category: 'Parties & Splits',
    plain: 'An incumbent is a sitting MLA running again. A turncoat (or party-switcher) is a candidate who changed parties between elections.',
    why: 'It lets us test the common claim that switching parties always helps MLAs survive.',
    example: 'Across 7 comparable TCPD elections (1980–2019, n=1,431), switching parties averaged near-zero advantage once seat safety was counted. In 2024, loyalists won 78.9% vs. 50.0% for split-faction MLAs.',
    ctaLabel: 'Inspect careers',
    target: { tab: 'trees' },
  },
  {
    term: 'Delimitation (2008 Break)',
    category: 'Geography',
    plain: 'The legal redrawing of constituency borders to match updated population counts.',
    why: 'Even if a constituency kept the same seat number, its towns and voters changed — treating pre-2008 and post-2008 maps as identical creates fake swings.',
    example: 'Maharashtra’s 1978–2004 elections use pre-2008 polygons, while 2009–2024 use post-2008 polygons. The two eras are stored separately using (Delimitation_Era, AC_NO).',
    ctaLabel: 'Compare 2009 map',
    target: { tab: 'map', year: 2009, layer: 'party' },
  },
  {
    term: 'IoU (Boundary Overlap Match)',
    category: 'Geography',
    plain: 'Intersection over Union — a 0% to 100% score measuring how closely two maps line up on top of each other.',
    why: 'We use it to verify whether historical constituency maps align accurately with real district borders instead of trusting shapefiles blindly.',
    example: 'Raw TCPD pre-2008 maps scored 93.88% overlap because of an ~7.8 km southward shift; a diagnostic rigid shift raised overlap to 96.61% (source file left unmodified).',
    ctaLabel: 'Read boundary audit',
    target: { tab: 'research' },
  },
  {
    term: 'Reserved Seat (GEN / SC / ST)',
    category: 'Geography',
    plain: 'Constituencies where only Scheduled Caste (SC) or Scheduled Tribe (ST) candidates may contest; all voters in the seat still vote.',
    why: 'Tracking reserved seats alongside Census 2011 shares shows how constitutional representation operates across decades.',
    example: 'In post-2008 Maharashtra, 29 seats are reserved for SC and 25 for ST out of 288 (234 General).',
    ctaLabel: 'Open Browse',
    target: { tab: 'browse' },
  },
  {
    term: 'MLA vs. MLC',
    category: 'Cabinets & Power',
    plain: 'An MLA is directly elected by voters in one constituency (Vidhan Sabha). An MLC enters via the Upper House (Vidhan Parishad) without winning an Assembly seat.',
    why: 'Six Chief Ministers and several senior ministers took office via the MLC route — marking them clearly prevents pretending they represent a direct Assembly seat.',
    example: 'Prithviraj Chavan (2010–14) and Uddhav Thackeray (2019–22) served as Chief Ministers through the Legislative Council (MLC).',
    ctaLabel: 'Open CM Archive',
    target: { tab: 'caste' },
  },
  {
    term: 'Portfolio Weight (W1–W3)',
    category: 'Cabinets & Power',
    plain: 'A simple 3-tier score separating major core ministries from mid-tier and minor departments.',
    why: 'Ten minor departments do not equal Home or Finance. Weighting lets readers compare real executive power across regions fairly.',
    example: 'W3 = CM, Home, Finance, Urban Dev, Revenue, Irrigation/Water Resources. W2 = PWD, Industries, Agriculture, Rural Dev, Health, Excise. W1 = all other departments & MoS.',
    ctaLabel: 'Open Cabinet Power',
    target: { tab: 'caste' },
  },
  {
    term: 'Additional Charge',
    category: 'Cabinets & Power',
    plain: 'When a minister temporarily holds an extra department on top of their main job (usually during a vacancy or reshuffle).',
    why: 'Separating additional charges prevents counting a temporary fill-in as full, dedicated departmental leadership.',
    example: 'After Ajit Pawar’s death on 28 January 2026, CM Devendra Fadnavis assumed Finance & Planning alongside Home and GAD.',
    ctaLabel: 'View Ministry History',
    target: { tab: 'caste' },
  },
  {
    term: 'Cumulative Tenure (Merged)',
    category: 'Cabinets & Power',
    plain: 'A minister’s real total time in office with overlapping portfolio spells counted only once.',
    why: 'If a minister held 5 departments during the same year, naive addition would claim 5 years served. Merging date ranges keeps tenure honest.',
    example: 'Chhagan Bhujbal leads Maharashtra’s archive with 8,133 merged days (~22.3 years) across 10 ministries.',
    ctaLabel: 'Explore Ministers',
    target: { tab: 'caste' },
  },
  {
    term: 'Regional Continuity (%)',
    category: 'Cabinets & Power',
    plain: 'The share of Maharashtra’s 33 ministries (1960–2026) in which a region or district held at least one verified ministerial seat.',
    why: 'It distinguishes places that stay continuously at the cabinet table from places represented only occasionally.',
    example: 'Pune appears in 63.6% of ministries (21 of 33), with 13 unique ministers and 92.1 merged minister-years.',
    ctaLabel: 'See Regional map',
    target: { tab: 'caste' },
  },
  {
    term: 'Survey Estimate (CSDS–Lokniti)',
    category: 'Affidavits & Surveys',
    plain: 'An estimate of how social or caste groups voted, based on post-poll interviews with a sample of voters.',
    why: 'India’s Election Commission never records votes by caste — so we badge every caste vote-share chart clearly so it is never confused with official counts.',
    example: 'Lokniti–CSDS post-poll surveys estimated BJP won 49% of upper-caste votes in 2014 and Mahayuti won 40% of OBC votes in 2024.',
    ctaLabel: 'See Survey Votes',
    target: { tab: 'caste' },
  },
  {
    term: 'Pending Case vs. Conviction',
    category: 'Affidavits & Surveys',
    plain: 'A pending case is an unresolved charge or court matter listed on a candidate’s sworn affidavit. It is NOT a finding of guilt.',
    why: 'Legal fairness and neutral reporting require keeping pending charges strictly separate from actual court convictions.',
    example: 'In 2024, 65.5% of matched winning MLAs declared at least one pending case in their MyNeta/ADR affidavit — self-declared, not convictions.',
    ctaLabel: 'Inspect Affidavits',
    target: { tab: 'caste' },
  },
  {
    term: 'ENP (Effective Number of Parties)',
    category: 'Statistics',
    plain: 'How many “meaningfully sized” parties are actually competing in a seat or across the state.',
    why: 'A constituency with 15 candidates where two win 48% each is really a 2-party race (ENP ≈ 2), not a 15-way race.',
    example: 'In 2024, average seat-level ENP was 2.56 (mostly two-alliance contests), while statewide vote ENP was 7.13 because 6+ distinct parties split the state.',
    ctaLabel: 'Check Parties KPIs',
    target: { tab: 'parties' },
  },
  {
    term: 'Gallagher Index',
    category: 'Statistics',
    plain: 'A measure of how closely a party’s share of seats matches its share of votes (0 = exact match; higher = bigger gap).',
    why: 'Under first-past-the-post voting, small shifts in votes can produce huge seat swings — Gallagher puts a number on that distortion.',
    example: 'In 2024, Maharashtra’s Gallagher Index reached 17.6 (e.g., BJP’s 26.8% vote share produced 45.8% of seats).',
    ctaLabel: 'Explore Parties',
    target: { tab: 'parties' },
  },
];

const CATEGORIES: GlossaryCategory[] = [
  'All',
  'Elections',
  'Parties & Splits',
  'Geography',
  'Cabinets & Power',
  'Affidavits & Surveys',
  'Statistics',
];

const CAT_BADGE: Record<Exclude<GlossaryCategory, 'All'>, string> = {
  Elections: 'bg-[#F8EFEA] text-[#A94332]',
  'Parties & Splits': 'bg-[#EEF2FF] text-[#3730A3]',
  Geography: 'bg-[#ECFDF5] text-[#065F46]',
  'Cabinets & Power': 'bg-[#FEF3C7] text-[#92400E]',
  'Affidavits & Surveys': 'bg-[#F1F5F9] text-[#334155]',
  Statistics: 'bg-[#F4F1E9] text-[#52504A]',
};

interface GlossarySectionProps {
  onJump: (target: { tab: TabId; year?: number | 'current'; layer?: MapLayerId }) => void;
}

export const GlossarySection: React.FC<GlossarySectionProps> = ({ onJump }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<GlossaryCategory>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.plain.toLowerCase().includes(q) ||
        item.why.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <section
      id="glossary"
      className="scroll-mt-20 rounded-md border border-[#D6D3CB] bg-[#FAF9F6] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2DA] pb-4">
        <div className="max-w-2xl space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#A94332]">
            <BookMarked className="h-3.5 w-3.5" /> Plain-English Guide · Words We Use
          </div>
          <h2 className="font-editorial text-[26px] sm:text-[30px] font-semibold leading-tight text-[#171916]">
            Glossary: Every Term Explained With Examples
          </h2>
          <p className="text-[13px] leading-relaxed text-[#52504A]">
            New to terms like <strong>flip</strong>, <strong>turnout</strong>, <strong>spoiler gap</strong>, or <strong>lineage-harmonized</strong>? Every label used across <span className="font-devanagari">लोकदर्पण</span> is explained below in plain language — with why we use it and a real Maharashtra example.
          </p>
        </div>
        <div className="relative w-full sm:w-[270px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#8E8B82]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a word (flip, turnout, MLC…)"
            className="w-full rounded border border-[#D6D3CB] bg-white pl-8 pr-3 py-1.5 text-[12px] text-[#171916] placeholder:text-[#8E8B82] focus:border-[#171916] focus:outline-none"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                category === cat
                  ? 'border-[#171916] bg-[#171916] text-white'
                  : 'border-[#DCD9D1] bg-white text-[#52504A] hover:border-[#171916] hover:text-[#171916]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <span className="text-[11px] tabular text-[#68645C]">
          Showing <strong>{filtered.length}</strong> of {GLOSSARY.length} terms
        </span>
      </div>

      {/* Term Cards */}
      {filtered.length === 0 ? (
        <div className="rounded border border-dashed border-[#D6D3CB] bg-white px-4 py-8 text-center text-[13px] text-[#68645C]">
          No glossary term matches “{query}”. Try <strong>flip</strong>, <strong>turnout</strong>, <strong>margin</strong>, or <strong>tenure</strong>.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={item.term}
              className="flex flex-col justify-between rounded-md border border-[#E5E2DA] bg-white p-4 space-y-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-editorial text-[20px] font-semibold leading-snug text-[#171916]">
                    {item.term}
                  </h3>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${CAT_BADGE[item.category]}`}>
                    {item.category}
                  </span>
                </div>
                <p className="text-[13px] font-medium leading-relaxed text-[#171916]">
                  {item.plain}
                </p>
                <div className="rounded border-l-2 border-[#496B58] bg-[#496B58]/5 px-3 py-2 text-[11.5px] leading-relaxed text-[#2F2D28]">
                  <strong className="text-[#283E32]">Why we use it: </strong>
                  {item.why}
                </div>
                <div className="rounded border-l-2 border-[#A94332] bg-[#F8EFEA]/70 px-3 py-2 text-[11.5px] leading-relaxed text-[#463F38]">
                  <strong className="text-[#7D3025]">Maharashtra example: </strong>
                  {item.example}
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => onJump(item.target)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#A94332] hover:underline underline-offset-2"
                >
                  {item.ctaLabel} <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
