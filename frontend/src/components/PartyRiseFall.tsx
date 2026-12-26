import React, { useMemo, useState } from 'react';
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
import { Download, ExternalLink, RotateCcw } from 'lucide-react';
import { AnalyticsBundle, Bombay1957Bundle, ByElectionRow, DepositRow, PartiesBundle, PartyInfo, StrongholdsBundle, SwingExtremesBundle } from '../types';
import { ELECTION_YEARS, REGIONS, partyColor } from '../lib/constants';
import { SourceTag } from './SourceTag';
import { InteractiveChartTooltip } from './InteractiveChartTooltip';
import { Hemicycle, HemicyclePreset } from './Hemicycle';
import { PartyFlowChart } from './PartyFlowChart';

interface PartyRiseFallProps {
  bundle: PartiesBundle;
  partyMap: Map<string, PartyInfo>;
  deposits?: DepositRow[];
  gallagher?: { year: number; gallagher: number; house_size: number }[];
  swingExtremes?: SwingExtremesBundle | null;
  analytics?: AnalyticsBundle | null;
  byelections?: ByElectionRow[];
  bombay1957?: Bombay1957Bundle | null;
  strongholds?: StrongholdsBundle | null;
  onFilterPartyOnMap: (partyCode: string) => void;
  onJumpToSeat?: (year: number, acKey: string) => void;
}

const ALL_TRACKED = ['INC', 'BJP', 'SHS', 'NCP', 'SS-UBT', 'NCP-SP', 'PWPI', 'JNP', 'INC(U)', 'IND', 'MNS'];
const DEFAULT_ON = ['INC', 'BJP', 'SHS', 'NCP', 'SS-UBT', 'NCP-SP'];

const ERAS: { id: string; label: string; min: number; max: number }[] = [
  { id: 'all', label: 'All (1962–2024)', min: 1962, max: 2024 },
  { id: 'e1', label: 'INC Hegemony (62–77)', min: 1962, max: 1972 },
  { id: 'e2', label: 'Splits & Coalition (78–94)', min: 1978, max: 1990 },
  { id: 'e3', label: 'Yuti vs DF (95–13)', min: 1995, max: 2009 },
  { id: 'e4', label: 'Realignment (14–24)', min: 2014, max: 2024 },
];

type ChartMetric = 'vote_share_pct' | 'seat_share_pct' | 'won' | 'strike_rate_pct';

export const PartyRiseFall: React.FC<PartyRiseFallProps> = ({
  bundle,
  partyMap,
  deposits = [],
  gallagher = [],
  swingExtremes = null,
  analytics = null,
  byelections = [],
  bombay1957 = null,
  strongholds = null,
  onFilterPartyOnMap,
  onJumpToSeat,
}) => {
  const [metric, setMetric] = useState<ChartMetric>('vote_share_pct');
  const [activeParties, setActiveParties] = useState<string[]>(DEFAULT_ON);
  const [eraId, setEraId] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<number>(2024);
  const [hemiHover, setHemiHover] = useState<string | null>(null);
  const [hemiSelected, setHemiSelected] = useState<string[]>([]);
  const [selectedParty, setSelectedParty] = useState<string>('BJP');
  const [selectedVolPair, setSelectedVolPair] = useState<string | null>(null);
  const [selectedMoranPair, setSelectedMoranPair] = useState<string | null>(null);
  const [selectedReelectionFeature, setSelectedReelectionFeature] = useState<string | null>(null);
  const [selectedSwingSeat, setSelectedSwingSeat] = useState<string | null>(null);
  const [partyDrillYear, setPartyDrillYear] = useState<2009 | 2014 | 2019 | 2024>(2024);
  const [byDecade, setByDecade] = useState<'all' | '2020s' | '2009_19' | '1990_08' | 'pre1990'>('2020s');
  const [bySearch, setBySearch] = useState('');
  const [stMode, setStMode] = useState<'fortress' | 'flip3' | 'uniq4'>('fortress');

  const era = useMemo(() => ERAS.find((e) => e.id === eraId) || ERAS[0], [eraId]);

  const toggleParty = (p: string) => {
    setActiveParties((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  const lineData = useMemo(() => {
    return ELECTION_YEARS.filter((yr) => yr >= era.min && yr <= era.max).map((yr) => {
      const row: Record<string, number | string> = { year: yr };
      ALL_TRACKED.forEach((p) => {
        const hit = bundle.series.find((s) => s.year === yr && s.party === p);
        if (hit) row[p] = hit[metric];
      });
      return row;
    });
  }, [bundle.series, metric, era]);

  const yearSummary = useMemo(
    () => bundle.yearly_summary?.find((y) => y.year === selectedYear) || null,
    [bundle.yearly_summary, selectedYear]
  );

  const strikeTable = useMemo(() => {
    const yrIdx = ELECTION_YEARS.indexOf(selectedYear as (typeof ELECTION_YEARS)[number]);
    const prevYr = yrIdx > 0 ? ELECTION_YEARS[yrIdx - 1] : null;
    const prevMap = new Map<string, number>();
    if (prevYr != null) {
      bundle.series.filter((s) => s.year === prevYr).forEach((s) => prevMap.set(s.party, s.won));
    }
    return bundle.series
      .filter((s) => s.year === selectedYear && s.won > 0)
      .sort((a, b) => b.won - a.won)
      .map((s) => ({
        ...s,
        delta_seats: prevYr != null ? s.won - (prevMap.get(s.party) || 0) : null,
      }));
  }, [bundle.series, selectedYear]);

  const coalitionPresets = useMemo<HemicyclePreset[]>(() => {
    if (selectedYear === 2024) {
      return [
        { id: 'mahayuti', label: 'Mahayuti', parties: ['BJP', 'SHS', 'NCP'] },
        { id: 'mva', label: 'MVA', parties: ['SS-UBT', 'INC', 'NCP-SP'] },
        { id: 'yuti-old', label: 'Old Yuti', parties: ['BJP', 'SHS', 'SS-UBT'] },
      ];
    }
    if (selectedYear === 2019) {
      return [
        { id: 'mva', label: 'MVA', parties: ['SHS', 'NCP', 'INC'] },
        { id: 'nda', label: 'Pre-poll NDA', parties: ['BJP', 'SHS'] },
        { id: 'upa', label: 'INC+NCP', parties: ['INC', 'NCP'] },
      ];
    }
    if (selectedYear === 2014) {
      return [
        { id: 'yuti', label: 'BJP+SHS', parties: ['BJP', 'SHS'] },
        { id: 'df', label: 'INC+NCP', parties: ['INC', 'NCP'] },
      ];
    }
    if (selectedYear >= 1999 && selectedYear <= 2009) {
      return [
        { id: 'df', label: 'INC+NCP', parties: ['INC', 'NCP'] },
        { id: 'yuti', label: 'Yuti', parties: ['SHS', 'BJP'] },
      ];
    }
    if (selectedYear === 1995 || selectedYear === 1990) {
      return [
        { id: 'yuti', label: 'Yuti (SHS+BJP)', parties: ['SHS', 'BJP'] },
        { id: 'inc', label: 'INC', parties: ['INC'] },
      ];
    }
    if (selectedYear === 1978) {
      return [
        { id: 'jnp-pdf', label: 'JNP+PWPI', parties: ['JNP', 'PWPI'] },
        { id: 'inc-all', label: 'INC(I)+INC', parties: ['INC(I)', 'INC'] },
      ];
    }
    return [{ id: 'inc', label: 'INC', parties: ['INC'] }];
  }, [selectedYear]);

  const toggleHemiParty = (party: string) => {
    setHemiSelected((prev) => (prev.includes(party) ? prev.filter((p) => p !== party) : [...prev, party]));
  };

  const selectSnapshotYear = (yr: number) => {
    setSelectedYear(yr);
    setHemiSelected([]);
    setHemiHover(null);
  };

  const volData = useMemo(
    () =>
      bundle.pedersen_volatility.map((v) => ({
        pair: `${v.from_year}–${String(v.to_year).slice(2)}`,
        Raw: v.pedersen_raw_pct,
        Lineage: v.pedersen_lineage_pct,
      })),
    [bundle.pedersen_volatility]
  );

  const womenTrend = useMemo(
    () =>
      (bundle.yearly_summary || []).map((y) => ({
        year: y.year,
        Contested: y.women_contested,
        Won: y.women_won,
      })),
    [bundle.yearly_summary]
  );

  const gallagherPartyRows = useMemo(
    () =>
      bundle.series
        .filter((row) => row.year === selectedYear && (row.votes > 0 || row.won > 0))
        .map((row) => ({
          ...row,
          distortion_pp: row.seat_share_pct - row.vote_share_pct,
        }))
        .sort((a, b) => Math.abs(b.distortion_pp) - Math.abs(a.distortion_pp)),
    [bundle.series, selectedYear]
  );

  const regionalMatrix = useMemo(() => {
    const partyCols = ['BJP', 'SHS', 'NCP', 'SS-UBT', 'INC', 'NCP-SP', 'IND', 'OTH'];
    if (selectedYear < 2009) return [];
    return REGIONS.map((reg) => {
      const row: Record<string, string | number> = { region: reg };
      let total = 0;
      partyCols.forEach((p) => (row[p] = 0));
      bundle.regional_seats_2009_plus
        .filter((r) => r.year === selectedYear && r.region === reg)
        .forEach((r) => {
          const col = partyCols.includes(r.party) ? r.party : 'OTH';
          row[col] = Number(row[col]) + r.seats;
          total += r.seats;
        });
      row.total = total;
      return row;
    });
  }, [bundle.regional_seats_2009_plus, selectedYear]);

  const partyDrillSummary = useMemo(
    () => bundle.series.find((row) => row.year === partyDrillYear && row.party === selectedParty) || null,
    [bundle.series, partyDrillYear, selectedParty]
  );

  const partyDrillSeats = useMemo(() => {
    if (!strongholds) return [];
    const currentKey = `p${partyDrillYear}` as 'p2009' | 'p2014' | 'p2019' | 'p2024';
    const previousYear = partyDrillYear === 2009 ? null : partyDrillYear === 2014 ? 2009 : partyDrillYear === 2019 ? 2014 : 2019;
    const previousKey = previousYear ? (`p${previousYear}` as 'p2009' | 'p2014' | 'p2019') : null;
    return strongholds.seats
      .filter((seat) => seat[currentKey] === selectedParty)
      .map((seat) => ({
        ...seat,
        previousParty: previousKey ? seat[previousKey] : null,
        gained: previousKey ? seat[previousKey] !== selectedParty : false,
      }))
      .sort((a, b) => Number(b.gained) - Number(a.gained) || a.ac_no - b.ac_no);
  }, [strongholds, partyDrillYear, selectedParty]);

  const partyDrillGains = useMemo(
    () => partyDrillSeats.filter((seat) => seat.gained),
    [partyDrillSeats]
  );

  const metricLabel: Record<ChartMetric, string> = {
    vote_share_pct: 'Vote Share (%)',
    seat_share_pct: 'Seat Share (%)',
    won: 'Seats Won',
    strike_rate_pct: 'Strike Rate (Won/Contested %)',
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-6 space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D6D3CB] pb-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#52504A]">
            Chapter II · Interactive Longitudinal Explorer
          </div>
          <h1 className="font-editorial text-[32px] font-semibold tracking-tight text-[#171916] leading-tight">
            Party Rise and Fall (1962–2024)
          </h1>
          <p className="mt-1 text-[13px] text-[#52504A]">
            Click any party chip to toggle lines, zoom by era, or click any election year below to inspect its Vidhan Sabha arc, fragmentation, and gender representation.
          </p>
        </div>
        <SourceTag label="Official TCPD Lok Dhaba / ECI" url="https://lokdhaba.ashoka.edu.in/" kind="official" />
      </div>

      {/* Interactive Chart Card */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Metric switcher */}
          <div className="inline-flex flex-wrap rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
            {(
              [
                ['vote_share_pct', 'Vote %'],
                ['seat_share_pct', 'Seat %'],
                ['won', 'Seats Won'],
                ['strike_rate_pct', 'Strike %'],
              ] as [ChartMetric, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setMetric(k)}
                className={`rounded px-2.5 py-1 font-medium transition-colors ${
                  metric === k ? 'bg-[#171916] text-[#FAF9F6]' : 'text-[#52504A] hover:text-[#171916]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Era zoom pills */}
          <div className="flex flex-wrap gap-1">
            {ERAS.map((e) => (
              <button
                key={e.id}
                onClick={() => setEraId(e.id)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  eraId === e.id
                    ? 'border-[#171916] bg-[#171916] text-[#FAF9F6]'
                    : 'border-[#D6D3CB] bg-white text-[#52504A] hover:border-[#171916]'
                }`}
              >
                {e.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggleable Party Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-y border-[#EFECE4] py-2.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#52504A] mr-1">Compare Parties:</span>
          {ALL_TRACKED.map((p) => {
            const on = activeParties.includes(p);
            return (
              <button
                key={p}
                onClick={() => toggleParty(p)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
                  on
                    ? 'border-transparent text-white '
                    : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A] hover:border-[#171916]'
                }`}
                style={on ? { backgroundColor: partyColor(p, partyMap) } : undefined}
              >
                {p}
              </button>
            );
          })}
          <button
            onClick={() => {
              setActiveParties(DEFAULT_ON);
              setEraId('all');
            }}
            className="ml-auto inline-flex items-center gap-1 text-[11px] text-[#52504A] hover:text-[#171916]"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>

        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={lineData}
              margin={{ top: 12, right: 20, left: 0, bottom: 5 }}
              onClick={(ev) => {
                if (ev?.activeLabel) setSelectedYear(Number(ev.activeLabel));
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#52504A' }} />
              <YAxis unit={metric === 'won' ? '' : '%'} tick={{ fontSize: 11, fill: '#52504A' }} />
              <Tooltip content={<InteractiveChartTooltip suffix={metric === 'won' ? ' seats' : '%'} precision={2} />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {era.min <= 2009 && era.max >= 2009 && (
                <ReferenceLine x={2009} stroke="#78716C" strokeDasharray="4 4" label={{ value: 'Delimitation 2008', position: 'top', fontSize: 10, fill: '#52504A' }} />
              )}
              <ReferenceLine x={selectedYear} stroke="#171916" strokeWidth={1.5} strokeOpacity={0.35} />
              {activeParties.map((p) => (
                <Line
                  key={p}
                  type="monotone"
                  dataKey={p}
                  name={p}
                  stroke={partyColor(p, partyMap)}
                  strokeWidth={2.4}
                  dot={{ r: 3.5, cursor: 'pointer' }}
                  activeDot={{ r: 6 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="text-[11px] text-[#78716C]">
          Showing <strong>{metricLabel[metric]}</strong> · Tip: Click any year on the chart (or strip below) to update the Hemicycle & stats panel.
        </p>
      </section>

      {/* Party-to-constituency drill-down */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#78716C]">From statewide trend to constituency record</div>
            <h2 className="font-editorial text-[22px] font-semibold text-[#171916]">Where did the party win — and where did it break through?</h2>
            <p className="mt-1 text-[12px] text-[#52504A]">Choose a party and election. The seat list compares winners with the previous post-delimitation Assembly and opens the constituency on the map.</p>
          </div>
          <div className="flex flex-wrap gap-1">
            {([2009, 2014, 2019, 2024] as const).map((year) => (
              <button
                key={year}
                onClick={() => setPartyDrillYear(year)}
                className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${partyDrillYear === year ? 'border-[#171916] bg-[#171916] text-white' : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A]'}`}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ALL_TRACKED.map((party) => (
            <button
              key={party}
              onClick={() => setSelectedParty(party)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${selectedParty === party ? 'border-transparent text-white' : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A]'}`}
              style={selectedParty === party ? { backgroundColor: partyColor(party, partyMap) } : undefined}
            >
              {party}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <MiniKpi label={`${selectedParty} seats won · ${partyDrillYear}`} value={String(partyDrillSummary?.won ?? partyDrillSeats.length)} hint="Statewide party series" />
          <MiniKpi label="Constituencies in seat archive" value={partyDrillSeats.length.toLocaleString('en-IN')} hint="Post-delimitation seat panel" />
          <MiniKpi label={partyDrillYear === 2009 ? 'Baseline election' : 'Seats gained vs previous'} value={partyDrillYear === 2009 ? '—' : partyDrillGains.length.toLocaleString('en-IN')} hint={partyDrillYear === 2009 ? 'No prior comparable panel' : 'Different party won previously'} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-[#D6D3CB] text-[#52504A]">
              <tr>
                <th className="py-2 pr-2">Constituency</th>
                <th className="py-2 px-2">District</th>
                <th className="py-2 px-2">Previous winner</th>
                <th className="py-2 px-2">Current winner</th>
                <th className="py-2 pl-2 text-right">Map</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFEA]">
              {partyDrillSeats.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-[#78716C]">No matching constituency records for this party and year in the comparable seat archive.</td></tr>
              ) : (
                partyDrillSeats.slice(0, 12).map((seat) => (
                  <tr key={seat.ac_key} className="hover:bg-[#FAF9F6]">
                    <td className="py-2 pr-2 font-semibold text-[#171916]">{seat.ac_name}</td>
                    <td className="py-2 px-2 text-[#52504A]">{seat.district || '—'}</td>
                    <td className="py-2 px-2 text-[#52504A]">{seat.previousParty || 'Baseline'}</td>
                    <td className="py-2 px-2">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(selectedParty, partyMap) }} />
                        <strong>{selectedParty}</strong>
                        {seat.gained && <span className="rounded bg-[#F3E8D5] px-1.5 py-0.5 text-[9px] font-semibold text-[#7C4A16]">GAIN</span>}
                      </span>
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button onClick={() => onJumpToSeat?.(partyDrillYear, seat.ac_key)} className="font-semibold text-teal-800 hover:underline">Open map ↗</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          {partyDrillSeats.length > 12 && <p className="pt-2 text-[10px] text-[#78716C]">Showing 12 of {partyDrillSeats.length} seats. Use the map to inspect the full constituency set.</p>}
        </div>
        {partyDrillYear > 2009 && <p className="border-t border-[#EFECE4] pt-2 text-[10px] text-[#78716C]">“Gain” means the previous Assembly seat winner belonged to a different party. It is a seat-winner comparison, not a measure of vote swing or a causal explanation. The archive covers comparable 2009–2024 constituencies.</p>}
      </section>

      {/* Interactive Year Selector Strip + Hemicycle + Snapshot KPIs */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-[22px] font-semibold text-[#171916]">
            Election Snapshot — {selectedYear} Assembly
          </h2>
          <div className="flex flex-wrap gap-1">
            {ELECTION_YEARS.map((y) => (
              <button
                key={y}
                onClick={() => selectSnapshotYear(y)}
                className={`rounded border px-2 py-0.5 text-[11px] tabular font-semibold transition-colors ${
                  selectedYear === y
                    ? 'border-[#171916] bg-[#171916] text-[#FAF9F6]'
                    : 'border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A] hover:border-[#171916]'
                }`}
              >
                {y}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[440px_1fr] items-start">
          <Hemicycle
            seatCounts={strikeTable.map((s) => ({
              party: s.party,
              seats: s.won,
              vote_share_pct: s.vote_share_pct,
              delta_seats: s.delta_seats,
            }))}
            houseSize={selectedYear === 1962 ? 264 : selectedYear <= 1972 ? 270 : 288}
            year={selectedYear}
            partyMap={partyMap}
            hoveredParty={hemiHover}
            onHoverParty={setHemiHover}
            selectedParties={hemiSelected}
            onToggleParty={toggleHemiParty}
            onSetSelectedParties={setHemiSelected}
            presets={coalitionPresets}
            onOpenPartyOnMap={onFilterPartyOnMap}
          />
          <div className="space-y-4">
            {yearSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <MiniKpi label="Avg Seat ENP" value={String(yearSummary.avg_seat_enp)} hint={`Statewide ENP(v): ${bundle.statewide_enp[String(selectedYear)]?.enp_votes ?? '—'}`} />
                <MiniKpi label="Avg Turnout" value={`${yearSummary.avg_turnout_pct}%`} hint="AC mean (TCPD/ECI)" />
                <MiniKpi label="Close Seats (<5%)" value={String(yearSummary.close_under_5)} hint={`Under 3%: ${yearSummary.close_under_3} seats`} />
                <MiniKpi label="Spoiler-Gap Seats" value={String(yearSummary.spoiler_seats)} hint="3rd place > margin" />
                <MiniKpi label="Women Won" value={String(yearSummary.women_won)} hint={`${yearSummary.women_contested} contested`} />
                <MiniKpi label="Total Candidates" value={yearSummary.total_candidates.toLocaleString('en-IN')} hint={`Avg ${(yearSummary.total_candidates / yearSummary.seats).toFixed(1)} / seat`} />
              </div>
            )}

            <div className="overflow-x-auto border-t border-[#EFECE4] pt-3">
              <div className="mb-1.5 flex items-center justify-between text-[10px] text-[#77736B]">
                <span>Hover any row to spotlight seats · Click any row to add/remove in coalition</span>
                {hemiSelected.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setHemiSelected([])}
                    className="font-semibold text-[#A94332] hover:underline"
                  >
                    Clear selection
                  </button>
                )}
              </div>
              <table className="w-full text-left text-[12px]">
                <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                  <tr>
                    <th className="py-1 pr-2">Party</th>
                    <th className="py-1 px-2 text-right">Won</th>
                    <th className="py-1 px-2 text-right">Δ</th>
                    <th className="py-1 px-2 text-right">Contested</th>
                    <th className="py-1 px-2 text-right">Strike %</th>
                    <th className="py-1 pl-2 text-right">Vote %</th>
                    <th className="py-1 pl-2 text-right">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA] tabular" onMouseLeave={() => setHemiHover(null)}>
                  {strikeTable.slice(0, 9).map((r) => {
                    const inCoalition = hemiSelected.includes(r.party);
                    const isHvr = hemiHover === r.party;
                    return (
                      <tr
                        key={r.party}
                        onMouseEnter={() => setHemiHover(r.party)}
                        onClick={() => toggleHemiParty(r.party)}
                        className={`cursor-pointer transition-colors ${
                          inCoalition ? 'bg-[#EAE5DA]' : isHvr ? 'bg-[#FAF9F6]' : 'hover:bg-[#FAF9F6]'
                        }`}
                      >
                        <td className="py-1.5 pr-2 font-sans font-semibold text-[#171916]">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor: partyColor(r.party, partyMap),
                                boxShadow: inCoalition ? '0 0 0 2px #171916' : undefined,
                              }}
                            />
                            {r.party}
                            {inCoalition && (
                              <span className="rounded bg-[#171916] px-1 py-0 text-[8.5px] font-bold uppercase text-[#F4F1E9]">
                                IN
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold">{r.won}</td>
                        <td
                          className={`py-1.5 px-2 text-right text-[11px] font-semibold ${
                            r.delta_seats == null || r.delta_seats === 0
                              ? 'text-[#77736B]'
                              : r.delta_seats > 0
                              ? 'text-[#496B58]'
                              : 'text-[#A94332]'
                          }`}
                        >
                          {r.delta_seats == null
                            ? '—'
                            : r.delta_seats > 0
                            ? `+${r.delta_seats}`
                            : r.delta_seats === 0
                            ? '0'
                            : r.delta_seats}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#52504A]">{r.contested}</td>
                        <td className="py-1.5 px-2 text-right">{r.strike_rate_pct.toFixed(1)}%</td>
                        <td className="py-1.5 pl-2 text-right">{r.vote_share_pct.toFixed(2)}%</td>
                        <td className="py-1.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onFilterPartyOnMap(r.party);
                            }}
                            className="inline-flex items-center gap-0.5 text-[11px] font-sans font-medium text-teal-800 hover:underline"
                          >
                            View <ExternalLink className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Party Lineage River */}
      <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
            Party Lineage River — Splits & Mergers (1960–2026)
          </h2>
          <SourceTag label="ECI Orders / Legislature" url="https://www.eci.gov.in/" kind="official" />
        </div>
        <PartyFlowChart edges={bundle.lineage_edges} partyMap={partyMap} onSelectParty={onFilterPartyOnMap} />
      </section>

      {/* Volatility, Deposits Forfeited & Women Representation */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-[#171916]">Pedersen Volatility (%)</h2>
              <p className="text-[11px] text-[#52504A]">Raw vs lineage-harmonized. Click a period to inspect both measures.</p>
            </div>
            <SourceTag label="Derived" kind="derived" />
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volData} margin={{ top: 5, right: 6, left: -16, bottom: 5 }} onClick={(event) => { const pair = event?.activeLabel; if (typeof pair === 'string') setSelectedVolPair(pair); }} style={{ cursor: 'pointer' }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                <XAxis dataKey="pair" tick={{ fontSize: 9, fill: '#52504A' }} />
                <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip suffix="%" precision={2} />} />
                <Bar isAnimationActive={false} dataKey="Raw" name="Raw volatility" fill="#D97706" radius={[2, 2, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="Lineage" name="Lineage-harmonized volatility" fill="#0F766E" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {selectedVolPair && (() => {
            const row = volData.find((item) => item.pair === selectedVolPair);
            const sourceRow = bundle.pedersen_volatility.find((item) => `${item.from_year}–${String(item.to_year).slice(2)}` === selectedVolPair);
            if (!row || !sourceRow) return null;
            return (
              <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3 space-y-2" aria-live="polite">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">Selected election interval</div>
                    <div className="text-[14px] font-semibold text-[#171916]">{sourceRow.from_year}–{sourceRow.to_year}</div>
                  </div>
                  <button type="button" onClick={() => setSelectedVolPair(null)} className="text-[10px] font-semibold text-[#52504A] underline underline-offset-2">Clear</button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Raw volatility</div><strong className="mt-0.5 block tabular text-[17px] text-[#171916]">{row.Raw.toFixed(2)}%</strong></div>
                  <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Lineage-harmonized</div><strong className="mt-0.5 block tabular text-[17px] text-[#171916]">{row.Lineage.toFixed(2)}%</strong></div>
                </div>
                <p className="text-[10px] text-[#68645C]">{sourceRow.boundary_break ? 'This interval crosses a constituency boundary change; the lineage-harmonized series accounts for tracked party lineage.' : 'No boundary-break flag is recorded for this interval.'}</p>
              </div>
            );
          })()}
        </div>

        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-[#171916]">Deposits Forfeited (%)</h2>
              <p className="text-[11px] text-[#52504A]">TCPD 1962–2019 (33,802 cands). Click a year to sync the election snapshot.</p>
            </div>
            <SourceTag label="TCPD" kind="official" />
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deposits} margin={{ top: 5, right: 6, left: -16, bottom: 5 }} onClick={(event) => { const year = Number(event?.activeLabel); if (Number.isFinite(year)) setSelectedYear(year); }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                <XAxis dataKey="year" tick={{ fontSize: 9, fill: '#52504A' }} />
                <YAxis unit="%" tick={{ fontSize: 10, fill: '#52504A' }} domain={[0, 100]} />
                <Tooltip content={<InteractiveChartTooltip suffix="%" precision={2} />} />
                <Bar isAnimationActive={false} dataKey="forfeited_pct" name="Forfeited %" fill="#9A3412" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-[#171916]">Gallagher Disproportionality</h2>
              <p className="text-[11px] text-[#52504A]">FPTP vote→seat distortion (higher = steeper sweep). Click a year to sync the snapshot.</p>
            </div>
            <SourceTag label="Derived" kind="derived" />
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={gallagher} margin={{ top: 5, right: 10, left: -16, bottom: 5 }} onClick={(event) => { const year = Number(event?.activeLabel); if (Number.isFinite(year)) setSelectedYear(year); }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                <XAxis dataKey="year" tick={{ fontSize: 9, fill: '#52504A' }} />
                <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip precision={3} />} />
                <Line isAnimationActive={false} type="monotone" dataKey="gallagher" name="Gallagher Index" stroke="#171916" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-[#E7E4DC] pt-3 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-[12px] font-semibold text-[#171916]">{selectedYear} · Party vote-to-seat conversion</h3>
                <p className="text-[10px] text-[#68645C]">Seat share minus vote share, in percentage points. Select a party to filter the map.</p>
              </div>
              <span className="text-[10px] text-[#68645C]">{gallagherPartyRows.length} parties with recorded votes or seats</span>
            </div>
            {gallagherPartyRows.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-[10px]">
                  <thead>
                    <tr className="border-b border-[#E7E4DC] text-left text-[#68645C]">
                      <th className="py-1.5 pr-2 font-medium">Party</th>
                      <th className="px-2 py-1.5 text-right font-medium">Vote share</th>
                      <th className="px-2 py-1.5 text-right font-medium">Seat share</th>
                      <th className="pl-2 py-1.5 text-right font-medium">Conversion gap</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFEA]">
                    {gallagherPartyRows.map((row) => {
                      const party = partyMap.get(row.party);
                      return (
                        <tr key={row.party}>
                          <td className="py-1.5 pr-2">
                            <button type="button" onClick={() => onFilterPartyOnMap(row.party)} className="inline-flex items-center gap-1.5 font-semibold text-[#171916] underline decoration-[#B9B5AA] underline-offset-2 hover:text-[#0F766E]">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: party?.color_hex || '#777777' }} />
                              {party?.short_label || row.party}
                            </button>
                          </td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.vote_share_pct.toFixed(2)}%</td>
                          <td className="px-2 py-1.5 text-right tabular-nums">{row.seat_share_pct.toFixed(2)}%</td>
                          <td className={`pl-2 py-1.5 text-right font-semibold tabular-nums ${row.distortion_pp > 0 ? 'text-teal-800' : row.distortion_pp < 0 ? 'text-orange-800' : 'text-[#68645C]'}`}>
                            {row.distortion_pp > 0 ? '+' : ''}{row.distortion_pp.toFixed(2)} pp
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-[10px] text-[#68645C]">No party-level vote and seat records are available for this election.</p>
            )}
          </div>
        </div>

        <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14px] font-semibold text-[#171916]">Women MLAs Elected (1962–2024)</h2>
              <p className="text-[11px] text-[#52504A]">All 14 Assembly cycles computed from candidate sex fields (TCPD & ECI). Click a year to inspect its election snapshot.</p>
            </div>
            <SourceTag label="Official" kind="official" />
          </div>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={womenTrend} margin={{ top: 5, right: 10, left: -16, bottom: 5 }} onClick={(event) => { const year = Number(event?.activeLabel); if (Number.isFinite(year)) setSelectedYear(year); }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                <XAxis dataKey="year" tick={{ fontSize: 10, fill: '#52504A' }} />
                <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                <Tooltip content={<InteractiveChartTooltip precision={0} />} />
                <Bar isAnimationActive={false} dataKey="Won" name="Women MLAs Won" fill="#4338CA" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Closest Races & Biggest Swings (click straight to Map Explorer!) */}
      {swingExtremes && swingExtremes[String(selectedYear)] && (
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#171916]">Closest Races ({selectedYear})</h2>
              <span className="text-[10px] text-[#52504A]">Click row → open on map</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                  <tr>
                    <th className="py-1 pr-2">Constituency</th>
                    <th className="py-1 px-1">Winner</th>
                    <th className="py-1 px-1 text-right">Margin %</th>
                    <th className="py-1 pl-1 text-right">Votes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA] tabular">
                  {swingExtremes[String(selectedYear)].closest.slice(0, 8).map((c) => (
                    <tr
                      key={c.ac_key}
                      onClick={() => setSelectedSwingSeat(`closest:${c.ac_key}`)}
                      onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedSwingSeat(`closest:${c.ac_key}`); } }}
                      tabIndex={0}
                      aria-selected={selectedSwingSeat === `closest:${c.ac_key}`}
                      className={`cursor-pointer hover:bg-[#FAF9F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0F766E] ${selectedSwingSeat === `closest:${c.ac_key}` ? 'bg-[#F0F5F2]' : ''}`}
                    >
                      <td className="py-1.5 pr-2 font-sans font-medium text-[#171916]">{c.ac_name}</td>
                      <td className="py-1.5 px-1 font-sans">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(c.winner_party, partyMap) }} />
                          {c.winner_party}
                        </span>
                      </td>
                      <td className="py-1.5 px-1 text-right font-semibold text-rose-800">{c.margin_pct.toFixed(2)}%</td>
                      <td className="py-1.5 pl-1 text-right text-[#52504A]">{c.margin_votes.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[#171916]">Biggest Swings ({selectedYear})</h2>
              <SourceTag label="Comparable era only" kind="derived" />
            </div>
            {swingExtremes[String(selectedYear)].biggest_swings.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[#52504A]">
                No seat-level swing computed for {selectedYear} (boundary break or pre-1995 era).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                    <tr>
                      <th className="py-1 pr-2">Constituency</th>
                      <th className="py-1 px-1">Shift</th>
                      <th className="py-1 pl-1 text-right">NDA Δ pp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1EFEA] tabular">
                    {swingExtremes[String(selectedYear)].biggest_swings.slice(0, 8).map((s) => (
                      <tr
                        key={s.ac_key}
                        onClick={() => setSelectedSwingSeat(`swing:${s.ac_key}`)}
                        onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedSwingSeat(`swing:${s.ac_key}`); } }}
                        tabIndex={0}
                        aria-selected={selectedSwingSeat === `swing:${s.ac_key}`}
                        className={`cursor-pointer hover:bg-[#FAF9F6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0F766E] ${selectedSwingSeat === `swing:${s.ac_key}` ? 'bg-[#F0F5F2]' : ''}`}
                      >
                        <td className="py-1.5 pr-2 font-sans font-medium text-[#171916]">{s.ac_name}</td>
                        <td className="py-1.5 px-1 font-sans text-[#52504A]">{s.winner_party_from} → {s.winner_party_to}</td>
                        <td className={`py-1.5 pl-1 text-right font-bold ${s.nda_vote_pct_change_pp >= 0 ? 'text-teal-800' : 'text-orange-800'}`}>
                          {s.nda_vote_pct_change_pp > 0 ? '+' : ''}{s.nda_vote_pct_change_pp.toFixed(1)} pp
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {selectedSwingSeat && (() => {
            const [kind, key] = selectedSwingSeat.split(':');
            const snapshot = swingExtremes[String(selectedYear)];
            const closest = kind === 'closest' ? snapshot.closest.find((item) => item.ac_key === key) : null;
            const swing = kind === 'swing' ? snapshot.biggest_swings.find((item) => item.ac_key === key) : null;
            const row = closest || swing;
            if (!row || (!closest && !swing)) return null;
            const swingRow = swing;
            return (
              <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3 space-y-2 lg:col-span-2" aria-live="polite">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">{closest ? 'Closest race' : 'Largest comparable swing'} · {selectedYear}</div>
                    <div className="text-[14px] font-semibold text-[#171916]">{row.ac_name}</div>
                    <div className="text-[10px] text-[#68645C]">{row.district || 'District not specified'}{row.region ? ` · ${row.region}` : ''}</div>
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => onJumpToSeat?.(selectedYear, row.ac_key)} className="text-[10px] font-semibold text-[#0F766E] underline underline-offset-2">Open on map</button>
                    <button type="button" onClick={() => setSelectedSwingSeat(null)} className="text-[10px] font-semibold text-[#52504A] underline underline-offset-2">Clear</button>
                  </div>
                </div>
                {closest ? (
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Winning party</div><strong className="mt-0.5 block text-[14px] text-[#171916]">{closest.winner_party}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Runner-up party</div><strong className="mt-0.5 block text-[14px] text-[#171916]">{closest.runnerup_party || 'Not available'}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Victory margin</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{closest.margin_votes.toLocaleString('en-IN')} votes</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Margin of votes polled</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{closest.margin_pct.toFixed(2)}%</strong></div>
                    {closest.winner_vote_pct !== null && <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Winner vote share</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{closest.winner_vote_pct.toFixed(2)}%</strong></div>}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Previous winner</div><strong className="mt-0.5 block text-[14px] text-[#171916]">{swingRow?.winner_party_from || 'Not available'}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Current winner</div><strong className="mt-0.5 block text-[14px] text-[#171916]">{swingRow?.winner_party_to || 'Not available'}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">NDA vote-share change</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{(swingRow?.nda_vote_pct_change_pp ?? 0) > 0 ? '+' : ''}{(swingRow?.nda_vote_pct_change_pp ?? 0).toFixed(2)} pp</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">UPA vote-share change</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{(swingRow?.upa_vote_pct_change_pp ?? 0) > 0 ? '+' : ''}{(swingRow?.upa_vote_pct_change_pp ?? 0).toFixed(2)} pp</strong></div>
                    {swingRow?.margin_pct != null && <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Current victory margin</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{swingRow.margin_pct.toFixed(2)}%</strong></div>}
                  </div>
                )}
                <p className="text-[10px] text-[#68645C]">Vote-share changes are percentage-point differences between comparable election cycles; they are not percentage growth rates.</p>
              </div>
            );
          })()}
        </section>
      )}

      {/* Computational Analytics: Spatial Moran's I & Re-election Logit */}
      {analytics && (
        <section className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-[#171916]">Spatial Swing Clustering (Global Moran’s I)</h2>
                <p className="text-[11px] text-[#52504A]">Queen contiguity, 999 permutations; zero swing across 2004→2009.</p>
              </div>
              <SourceTag label="libpysal / esda" kind="derived" />
            </div>
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.spatial.morans_i.map((m) => ({
                    pair: `${m.from_year}–${String(m.to_year).slice(2)}`,
                    I: m.global_morans_i,
                  }))}
                  margin={{ top: 5, right: 12, left: -12, bottom: 5 }}
                  onClick={(event) => { const pair = event?.activeLabel; if (typeof pair === 'string') setSelectedMoranPair(pair); }}
                  style={{ cursor: 'pointer' }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E4DC" />
                  <XAxis dataKey="pair" tick={{ fontSize: 10, fill: '#52504A' }} />
                  <YAxis tick={{ fontSize: 10, fill: '#52504A' }} />
                  <ReferenceLine y={0} stroke="#171916" />
                  <Tooltip content={<InteractiveChartTooltip precision={3} />} />
                  <Bar isAnimationActive={false} dataKey="I" name="Moran's I" fill="#0F766E" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {selectedMoranPair && (() => {
              const row = analytics.spatial.morans_i.find((item) => `${item.from_year}–${String(item.to_year).slice(2)}` === selectedMoranPair);
              if (!row) return null;
              return (
                <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3 space-y-2" aria-live="polite">
                  <div className="flex flex-wrap items-start justify-between gap-2"><div><div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">Selected transition</div><div className="text-[14px] font-semibold text-[#171916]">{row.from_year} → {row.to_year} · {row.variable}</div></div><button type="button" onClick={() => setSelectedMoranPair(null)} className="text-[10px] font-semibold text-[#52504A] underline underline-offset-2">Clear</button></div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-3">
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Observed Moran’s I</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.global_morans_i.toFixed(3)}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Expected I</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.expected_i.toFixed(3)}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Z-score</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.z_score.toFixed(2)}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Permutation p-value</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.p_perm.toFixed(4)}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">FDR 5% significant</div><strong className="mt-0.5 block text-[16px] text-[#171916]">{row.significant_fdr_05 ? 'Yes' : 'No'}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Polygons / islands</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.n_polygons} / {row.n_islands}</strong></div>
                  </div>
                  <p className="text-[10px] text-[#68645C]">{row.permutations.toLocaleString('en-IN')} permutations · {row.island_rule} · {row.multiple_testing}</p>
                </div>
              );
            })()}
          </div>

          <div className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-semibold text-[#171916]">Incumbent Re-election Model (2014→2019)</h2>
                <p className="text-[11px] text-[#52504A]">
                  n = {analytics.reelection_model.n_total} · Test AUC = <strong>{analytics.reelection_model.test_roc_auc}</strong> · Associations, not causes.
                </p>
              </div>
              <SourceTag label="scikit-learn" kind="derived" />
            </div>
            <div className="space-y-2.5 pt-1">
              <p className="text-[10px] text-[#68645C]">Select a feature to inspect its model estimate and uncertainty.</p>
              {analytics.reelection_model.coefficients.map((c) => {
                const pos = c.std_coef >= 0;
                const w = Math.min(100, Math.abs(c.std_coef) * 42);
                const selected = selectedReelectionFeature === c.feature;
                return (
                  <button
                    key={c.feature}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedReelectionFeature(selected ? null : c.feature)}
                    className={`block w-full rounded p-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] ${selected ? 'bg-[#F0F5F2] ring-1 ring-[#0F766E]' : 'hover:bg-[#FAF9F6]'}`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                      <span className="font-medium text-[#171916]">{c.label}</span>
                      <span className="tabular text-[#52504A]">
                        OR {c.odds_ratio_1sd.toFixed(2)}× · [{c.ci95_low.toFixed(2)}, {c.ci95_high.toFixed(2)}]
                      </span>
                    </span>
                    <span className="mt-1 block h-2.5 w-full overflow-hidden rounded bg-[#EFECE4]">
                      <span
                        className="block h-full rounded"
                        style={{ width: `${w}%`, backgroundColor: pos ? '#0F766E' : '#C2410C' }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            {selectedReelectionFeature && (() => {
              const row = analytics.reelection_model.coefficients.find((c) => c.feature === selectedReelectionFeature);
              if (!row) return null;
              const excludesNull = row.ci95_low > 0 || row.ci95_high < 0;
              return (
                <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3 space-y-2" aria-live="polite">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#68645C]">Selected model feature</div>
                      <div className="text-[14px] font-semibold text-[#171916]">{row.label}</div>
                    </div>
                    <button type="button" onClick={() => setSelectedReelectionFeature(null)} className="text-[10px] font-semibold text-[#52504A] underline underline-offset-2">Clear</button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Standardized coefficient</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.std_coef.toFixed(3)}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">Odds ratio (per 1 SD)</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.odds_ratio_1sd.toFixed(3)}×</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">95% CI lower</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.ci95_low.toFixed(3)}</strong></div>
                    <div className="rounded border border-[#E7E4DC] bg-white p-2"><div className="text-[#68645C]">95% CI upper</div><strong className="mt-0.5 block tabular text-[16px] text-[#171916]">{row.ci95_high.toFixed(3)}</strong></div>
                  </div>
                  <p className="text-[10px] text-[#68645C]">{excludesNull ? 'The reported coefficient interval does not cross zero.' : 'The reported coefficient interval crosses zero.'} The odds ratio describes the modelled change in re-election odds for a one-standard-deviation increase in this feature. This is an association, not a causal effect.</p>
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* Regional Breakdown (2009–2024) */}
      {regionalMatrix.length > 0 && (
        <section className="rounded-md border border-[#D6D3CB] bg-white p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#171916]">Regional Seat Breakdown ({selectedYear})</h2>
            <SourceTag label="2009+ exact seats" kind="official" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[12px]">
              <thead className="border-b border-[#D6D3CB] text-[#52504A]">
                <tr>
                  <th className="py-1.5 pr-2">Region</th>
                  {['BJP', 'SHS', 'NCP', 'UBT', 'INC', 'SP-N', 'IND', 'OTH', 'Tot'].map((h) => (
                    <th key={h} className="py-1.5 px-2 text-right">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EFEA] tabular">
                {regionalMatrix.map((row) => (
                  <tr key={String(row.region)}>
                    <td className="py-1.5 pr-2 font-sans font-medium whitespace-nowrap">
                      {String(row.region).replace(' and Mumbai MMR', ' & MMR')}
                    </td>
                    {['BJP', 'SHS', 'NCP', 'SS-UBT', 'INC', 'NCP-SP', 'IND', 'OTH'].map((p) => (
                      <td key={p} className="py-1.5 px-2 text-right text-[#52504A]">
                        {Number(row[p]) > 0 ? row[p] : '·'}
                      </td>
                    ))}
                    <td className="py-1.5 pl-2 text-right font-bold text-[#171916]">{row.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Strongholds vs Battlegrounds (2009–2024 post-delimitation) */}
      {strongholds && strongholds.seats.length > 0 && (() => {
        const filtered = strongholds.seats.filter((s) =>
          stMode === 'fortress' ? s.flips === 0 : stMode === 'flip3' ? s.flips === 3 : s.unique_parties === 4
        );
        const exportCsv = () => {
          const header = 'ac_no,ac_name,district,region,2009,2014,2019,2024,flips,unique_parties\n';
          const body = filtered
            .map((r) =>
              [r.ac_no, `"${r.ac_name}"`, `"${r.district || ''}"`, `"${r.region || ''}"`, r.p2009, r.p2014, r.p2019, r.p2024, r.flips, r.unique_parties].join(',')
            )
            .join('\n');
          const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `maharashtra_${stMode}_2009_2024.csv`;
          a.click();
          URL.revokeObjectURL(url);
        };
        return (
          <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                  Fortress Strongholds vs Battlegrounds (2009–2024)
                </h2>
                <p className="text-[12px] text-[#52504A]">{strongholds.note}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={exportCsv}
                  className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#171916] hover:bg-[#EFECE4]"
                >
                  <Download className="h-3 w-3" /> CSV ({filtered.length})
                </button>
                <SourceTag label="Derived (4 cycles)" kind="derived" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                {([
                  ['fortress', `4-for-4 Fortresses (${strongholds.flip_distribution[0]?.seats ?? 0})`],
                  ['flip3', `3-Flip Battlegrounds (${strongholds.flip_distribution[3]?.seats ?? 0})`],
                  ['uniq4', `4 Different Parties (${strongholds.unique_party_distribution[3]?.seats ?? 0})`],
                ] as const).map(([id, lbl]) => (
                  <button
                    key={id}
                    onClick={() => setStMode(id)}
                    className={`rounded px-2.5 py-0.5 font-medium ${stMode === id ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] tabular">
                {strongholds.stronghold_by_party.map((sp) => (
                  <span key={sp.party} className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2 py-0.5">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(sp.party, partyMap) }} />
                    <strong>{sp.party}</strong>: {sp.seats} fortresses
                  </span>
                ))}
              </div>
            </div>
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 border-b border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A]">
                  <tr>
                    <th className="py-1.5 pr-2">Constituency</th>
                    <th className="py-1.5 px-2">District</th>
                    <th className="py-1.5 px-2 text-center">2009</th>
                    <th className="py-1.5 px-2 text-center">2014</th>
                    <th className="py-1.5 px-2 text-center">2019</th>
                    <th className="py-1.5 px-2 text-center">2024</th>
                    <th className="py-1.5 pl-2 text-right">Flips</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA] tabular">
                  {filtered.map((s) => (
                    <tr
                      key={s.ac_key}
                      onClick={() => onJumpToSeat?.(2024, s.ac_key)}
                      className="cursor-pointer hover:bg-[#FAF9F6]"
                    >
                      <td className="py-1.5 pr-2 font-sans font-medium text-[#171916]">{s.ac_name} <span className="text-[10px] text-[#78716C]">({s.ac_no})</span></td>
                      <td className="py-1.5 px-2 font-sans text-[#52504A]">{s.district}</td>
                      {([s.p2009, s.p2014, s.p2019, s.p2024] as const).map((p, idx) => (
                        <td key={idx} className="py-1.5 px-1 text-center font-sans">
                          <span
                            className="inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
                            style={{ backgroundColor: partyColor(p, partyMap) }}
                          >
                            {p}
                          </span>
                        </td>
                      ))}
                      <td className="py-1.5 pl-2 text-right font-bold">{s.flips}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}

      {/* Pre-1960 Prologue: Bombay State Assemblies (1952 & 1957) */}
      {bombay1957 && bombay1957.bombay_elections.length > 0 && (
        <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                Pre-1960 Prologue — Bombay State Assemblies (1952 &amp; 1957)
              </h2>
              <p className="text-[12px] text-[#52504A]">
                Maharashtra’s 1st Assembly (1 May 1960) was formed from the Marathi-speaking constituencies of the 1957 Bombay State poll. TCPD PPI indexes <strong>{bombay1957.tcpd_ppi_maharashtra_parties}</strong> Maharashtra party entries (1962–2021).
              </p>
            </div>
            <SourceTag label="TCPD IED 1951–62 & PPI" url={bombay1957.source_url} kind="official" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {bombay1957.bombay_elections.map((be) => (
              <div key={be.year} className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-3.5 space-y-2">
                <div className="flex items-baseline justify-between">
                  <div className="font-editorial text-[18px] font-semibold text-[#171916]">Bombay State {be.year}</div>
                  <div className="text-[11px] tabular text-[#52504A]">
                    {be.constituencies} constituencies · {be.total_candidates.toLocaleString('en-IN')} candidates
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px] tabular">
                  {be.top_parties.map((tp) => (
                    <span key={tp.party} className="inline-flex items-center gap-1 rounded border border-[#D6D3CB] bg-white px-2 py-0.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(tp.party, partyMap) }} />
                      <strong>{tp.party}</strong>: {tp.seats}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Verified By-Elections Archive (1963–2026) */}
      {byelections.length > 0 && (() => {
        const q = bySearch.trim().toLowerCase();
        const rows = byelections
          .filter((r) => {
            if (byDecade === '2020s') return r.election_year >= 2020;
            if (byDecade === '2009_19') return r.election_year >= 2009 && r.election_year <= 2019;
            if (byDecade === '1990_08') return r.election_year >= 1990 && r.election_year <= 2008;
            if (byDecade === 'pre1990') return r.election_year < 1990;
            return true;
          })
          .filter((r) => !q || `${r.ac_name} ${r.winner_name} ${r.winner_party} ${r.district || ''}`.toLowerCase().includes(q))
          .slice()
          .sort((a, b) => b.election_year - a.election_year || (b.election_month ?? 0) - (a.election_month ?? 0));

        return (
          <section className="rounded-md border border-[#D6D3CB] bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[20px] font-semibold text-[#171916]">
                  By-Elections Archive (1963–2026, n = {byelections.length})
                </h2>
                <p className="text-[12px] text-[#52504A]">
                  Verified mid-term Assembly contests from TCPD Lok Dhaba &amp; ECI reports (incl. Baramati &amp; Rahuri, May 2026). Click a post-1978 seat to open it on the map.
                </p>
              </div>
              <SourceTag label="TCPD / ECI Reports" url="https://lokdhaba.ashoka.edu.in/" kind="official" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex flex-wrap rounded border border-[#D6D3CB] bg-[#FAF9F6] p-0.5 text-[11px]">
                {([
                  ['2020s', '2020–26'],
                  ['2009_19', '2009–19'],
                  ['1990_08', '1990–08'],
                  ['pre1990', '1963–89'],
                  ['all', 'All (87)'],
                ] as const).map(([id, lbl]) => (
                  <button
                    key={id}
                    onClick={() => setByDecade(id)}
                    className={`rounded px-2.5 py-0.5 font-medium ${byDecade === id ? 'bg-[#171916] text-white' : 'text-[#52504A]'}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={bySearch}
                onChange={(e) => setBySearch(e.target.value)}
                placeholder="Filter seat, winner, party…"
                className="rounded border border-[#D6D3CB] bg-[#FAF9F6] px-2.5 py-1 text-[12px] outline-none focus:border-[#171916]"
              />
            </div>
            <div className="max-h-[360px] overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 border-b border-[#D6D3CB] bg-[#FAF9F6] text-[#52504A]">
                  <tr>
                    <th className="py-1.5 pr-2">Year</th>
                    <th className="py-1.5 px-2">Constituency</th>
                    <th className="py-1.5 px-2">Winner</th>
                    <th className="py-1.5 px-2">Party</th>
                    <th className="py-1.5 px-2 text-right">Votes</th>
                    <th className="py-1.5 px-2 text-right">Vote %</th>
                    <th className="py-1.5 pl-2 text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EFEA] tabular">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-[#52504A]">No matching by-elections.</td>
                    </tr>
                  ) : (
                    rows.map((r) => {
                      const uncontested = r.winner_votes === -1 || r.n_candidates === 1;
                      const jumpable = r.ac_key.startsWith('2009+_') || r.ac_key.startsWith('1978-2004_');
                      const jumpYear = r.election_year >= 2009 ? Math.min(2024, r.election_year >= 2024 ? 2024 : r.election_year >= 2019 ? 2019 : r.election_year >= 2014 ? 2014 : 2009) : 2004;
                      return (
                        <tr
                          key={r.result_id}
                          onClick={() => jumpable && onJumpToSeat?.(jumpYear, r.ac_key)}
                          className={jumpable ? 'cursor-pointer hover:bg-[#FAF9F6]' : 'hover:bg-[#FAF9F6]'}
                        >
                          <td className="py-1.5 pr-2 font-semibold">{r.election_year}</td>
                          <td className="py-1.5 px-2 font-sans font-medium text-[#171916]">
                            {r.ac_name}
                            {r.district && <span className="ml-1 text-[10px] text-[#78716C]">{r.district}</span>}
                          </td>
                          <td className="py-1.5 px-2 font-sans text-[#171916]">{r.winner_name}</td>
                          <td className="py-1.5 px-2 font-sans">
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: partyColor(r.winner_party, partyMap) }} />
                              {r.winner_party}
                            </span>
                          </td>
                          <td className="py-1.5 px-2 text-right">
                            {uncontested ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-sans text-slate-600">Uncontested</span>
                            ) : r.winner_votes != null ? (
                              r.winner_votes.toLocaleString('en-IN')
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-1.5 px-2 text-right">{r.winner_vote_pct != null ? `${r.winner_vote_pct.toFixed(1)}%` : '—'}</td>
                          <td className="py-1.5 pl-2 text-right font-semibold">{r.margin_pct != null ? `${r.margin_pct.toFixed(2)}%` : '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}
    </main>
  );
};

const MiniKpi: React.FC<{ label: string; value: string; hint?: string }> = ({ label, value, hint }) => (
  <div className="rounded border border-[#D6D3CB] bg-[#FAF9F6] p-2.5">
    <div className="text-[9px] font-semibold uppercase tracking-wider text-[#52504A]">{label}</div>
    <div className="mt-0.5 text-[18px] font-bold tabular text-[#171916]">{value}</div>
    {hint && <div className="text-[10px] text-[#78716C]">{hint}</div>}
  </div>
);
