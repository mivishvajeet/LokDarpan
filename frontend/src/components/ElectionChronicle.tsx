import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Pause, Play, X } from 'lucide-react';
import { ELECTION_YEARS } from '../lib/constants';
import { ByElectionRow, MetaBundle, YearBundle } from '../types';

type SelectedYear = number | 'current';

interface ElectionChronicleProps {
  selectedYear: SelectedYear;
  onYearChange: (year: SelectedYear) => void;
  meta: MetaBundle;
  yearData: YearBundle | null;
  cabinetsAsOf: string;
  loading: boolean;
  playing: boolean;
  setPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  playSpeed: 0.5 | 1 | 2;
  setPlaySpeed: React.Dispatch<React.SetStateAction<0.5 | 1 | 2>>;
  hasSelectedSeat: boolean;
  byelections: ByElectionRow[];
  onByElectionSelect: (row: ByElectionRow, contextYear: number) => void;
}

const ERA_GROUPS = [
  { id: 'early', label: 'EARLY ASSEMBLIES', detail: '1962–1972', years: [1962, 1967, 1972], tone: 'border-[#A58A52]' },
  { id: 'historical', label: 'HISTORICAL CONSTITUENCIES', detail: '1978–2004', years: [1978, 1980, 1985, 1990, 1995, 1999, 2004], tone: 'border-[#496B58]' },
  { id: 'modern', label: 'POST-DELIMITATION', detail: '2009–2024', years: [2009, 2014, 2019, 2024], tone: 'border-[#A94332]' },
] as const;

const SLIDER_STEPS: SelectedYear[] = [...ELECTION_YEARS, 'current'];

export const ElectionChronicle: React.FC<ElectionChronicleProps> = ({
  selectedYear,
  onYearChange,
  meta,
  yearData,
  cabinetsAsOf,
  loading,
  playing,
  setPlaying,
  playSpeed,
  setPlaySpeed,
  hasSelectedSeat,
  byelections,
  onByElectionSelect,
}) => {
  const [drawerPanel, setDrawerPanel] = useState<'none' | 'eras' | 'byelections'>('none');
  const [selectedByElection, setSelectedByElection] = useState<ByElectionRow | null>(null);

  const elections = useMemo(
    () =>
      [...meta.elections]
        .filter((e) => ELECTION_YEARS.includes(e.year as (typeof ELECTION_YEARS)[number]))
        .sort((a, b) => a.year - b.year),
    [meta.elections]
  );

  const selectedMeta = elections.find((e) => e.year === selectedYear) ?? null;
  const loadedSeatCount =
    typeof selectedYear === 'number' && yearData?.year === selectedYear ? yearData.seats.length : null;
  const selectedIndex =
    selectedYear === 'current'
      ? ELECTION_YEARS.length
      : ELECTION_YEARS.indexOf(selectedYear as (typeof ELECTION_YEARS)[number]);

  const orderedByElections = useMemo(
    () =>
      [...byelections].sort(
        (a, b) =>
          a.election_year - b.election_year ||
          (a.election_month ?? 0) - (b.election_month ?? 0) ||
          a.ac_name.localeCompare(b.ac_name)
      ),
    [byelections]
  );

  const openByElection = (row: ByElectionRow) => {
    setSelectedByElection(row);
    setPlaying(false);
    const eligibleYears = ELECTION_YEARS.filter((year) => year <= row.election_year);
    const contextYear = eligibleYears.length ? eligibleYears[eligibleYears.length - 1] : ELECTION_YEARS[0];
    onByElectionSelect(row, contextYear);
  };

  const selectStep = (index: number) => {
    const bounded = Math.max(0, Math.min(ELECTION_YEARS.length, index));
    setPlaying(false);
    onYearChange(bounded === ELECTION_YEARS.length ? 'current' : ELECTION_YEARS[bounded]);
  };

  const wrapperClass =
    'absolute bottom-2.5 md:bottom-3 left-3 right-3 md:right-auto md:-translate-x-1/2 z-[750] flex flex-col gap-1.5 max-w-[calc(100vw-24px)] ' +
    (hasSelectedSeat
      ? 'md:left-[calc(50%-230px)] md:w-[min(700px,calc(100%-492px))]'
      : 'md:left-1/2 md:w-[min(860px,calc(100%-264px))] lg:w-[min(880px,calc(100%-340px))]');

  return (
    <section aria-label="Election Chronicle navigation" className={wrapperClass}>
      {/* Optional expandable popover drawer (hidden by default so full Maharashtra map is visible!) */}
      {drawerPanel !== 'none' && (
        <div className="rounded-lg border border-[#D6D3CB] bg-[#FAF9F6]/[0.98] shadow-[0_10px_30px_rgba(23,25,22,0.16)] backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-[#E5E0D6] px-3 py-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDrawerPanel('eras')}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                  drawerPanel === 'eras' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:bg-[#EFECE4]'
                }`}
              >
                All Assemblies &amp; Eras
              </button>
              <button
                type="button"
                onClick={() => setDrawerPanel('byelections')}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                  drawerPanel === 'byelections' ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#52504A] hover:bg-[#EFECE4]'
                }`}
              >
                By-election Archive ({orderedByElections.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setDrawerPanel('none')}
              aria-label="Collapse chronicle panel"
              className="rounded p-1 text-[#52504A] hover:bg-[#EFECE4]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {drawerPanel === 'eras' && (
            <div className="px-3 py-2.5">
              <div className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:thin]">
                {ERA_GROUPS.map((group, groupIndex) => (
                  <div key={group.id} className="min-w-max flex-1">
                    <div className={'mb-1.5 border-l-2 pl-1.5 text-[8.5px] font-bold tracking-[0.12em] text-[#77736B] ' + group.tone}>
                      {group.label}
                      <span className="ml-1.5 font-normal tracking-normal text-[#A19A8E]">{group.detail}</span>
                    </div>
                    <div className="flex gap-1">
                      {group.years.map((year) => {
                        const active = selectedYear === year;
                        const event = elections.find((item) => item.year === year);
                        const activeClass = active
                          ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                          : 'border-transparent bg-[#F0EDE6] text-[#393A34] hover:border-[#B8B1A4] hover:bg-white';
                        return (
                          <button
                            key={year}
                            type="button"
                            onClick={() => selectStep(ELECTION_YEARS.indexOf(year as (typeof ELECTION_YEARS)[number]))}
                            aria-pressed={active}
                            title={event ? `${year} Assembly · ${event.house_size} seats · ${event.era}` : `${year} Assembly`}
                            className={
                              'flex min-w-[40px] flex-col items-center rounded border px-1.5 py-1 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332] ' +
                              activeClass
                            }
                          >
                            <span className="font-mono text-[10.5px] font-bold tabular-nums">{year}</span>
                            <span
                              className={
                                'mt-0.5 h-1 w-1 rounded-full ' +
                                (active ? 'bg-[#D7B66B]' : groupIndex === 0 ? 'bg-[#A58A52]' : groupIndex === 1 ? 'bg-[#496B58]' : 'bg-[#A94332]')
                              }
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="min-w-max border-l border-dashed border-[#B8B1A4] pl-3">
                  <div className="mb-1.5 text-[8.5px] font-bold tracking-[0.12em] text-[#77736B]">PRESENT</div>
                  <button
                    type="button"
                    onClick={() => selectStep(ELECTION_YEARS.length)}
                    aria-pressed={selectedYear === 'current'}
                    className={
                      'flex min-w-[56px] flex-col items-center rounded border px-2 py-1 transition-colors ' +
                      (selectedYear === 'current'
                        ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                        : 'border-transparent bg-[#F0EDE6] text-[#393A34] hover:border-[#B8B1A4] hover:bg-white')
                    }
                  >
                    <span className="text-[10px] font-bold">NOW</span>
                    <span className="mt-0.5 text-[8px] opacity-70">Cabinet</span>
                  </button>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D6] pt-1.5 text-[9.5px] text-[#77736B]">
                <span>
                  {selectedYear === 'current' ? (
                    <>
                      <strong className="text-[#171916]">Current cabinet</strong> · Roster updated {cabinetsAsOf}
                    </>
                  ) : (
                    <>
                      <strong className="text-[#171916]">
                        {selectedMeta?.assembly_no ? `Assembly #${selectedMeta.assembly_no}` : `${selectedYear} election`}
                      </strong>{' '}
                      · {selectedMeta?.house_size ?? '—'} seats · {selectedMeta?.era ?? 'Historical geography'}
                      {loadedSeatCount !== null && (
                        <span className="ml-2 font-semibold text-[#496B58]">
                          {loadedSeatCount.toLocaleString('en-IN')} records loaded
                        </span>
                      )}
                    </>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <span>2008 delimitation separates pre- and post-2008 boundaries.</span>
                  {selectedMeta?.source_url && (
                    <a
                      href={selectedMeta.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#A94332] underline underline-offset-2"
                    >
                      Source ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {drawerPanel === 'byelections' && (
            <div className="px-3 py-2.5">
              <div className="max-h-36 overflow-y-auto rounded border border-[#E5E0D6] bg-white/85 p-1.5">
                <div className="flex flex-wrap gap-1">
                  {orderedByElections.map((row) => (
                    <button
                      key={row.result_id}
                      type="button"
                      onClick={() => openByElection(row)}
                      aria-pressed={selectedByElection?.result_id === row.result_id}
                      title={`${row.election_year} by-election · ${row.ac_name}${row.district ? ` · ${row.district}` : ''}`}
                      className={
                        'rounded border px-1.5 py-1 text-[9.5px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332] ' +
                        (selectedByElection?.result_id === row.result_id
                          ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                          : 'border-[#E5E0D6] bg-[#F7F5F0] text-[#393A34] hover:border-[#A58A52]')
                      }
                    >
                      <span className="font-mono font-bold">{row.election_year}</span>
                      <span className="ml-1">{row.ac_name}</span>
                    </button>
                  ))}
                </div>
              </div>
              {selectedByElection && (
                <div className="mt-2 rounded border border-[#D6D3CB] bg-[#F4F1E9] px-2.5 py-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[8.5px] font-bold uppercase tracking-[0.12em] text-[#8B3A2B]">
                        {selectedByElection.election_year} by-election
                        {selectedByElection.election_month ? ` · month ${selectedByElection.election_month}` : ''}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] font-semibold text-[#171916]">
                        {selectedByElection.ac_name}
                        {selectedByElection.district ? ` · ${selectedByElection.district}` : ''}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[#52504A]">
                        Winner: <strong>{selectedByElection.winner_name}</strong> · {selectedByElection.winner_party}
                        {selectedByElection.contest_status === 'Unopposed'
                          ? ' · Elected unopposed'
                          : selectedByElection.winner_votes !== null
                          ? ` · ${selectedByElection.winner_votes.toLocaleString('en-IN')} votes${
                              selectedByElection.winner_vote_pct !== null ? ` (${selectedByElection.winner_vote_pct}%)` : ''
                            }`
                          : ' · Vote totals unavailable'}
                      </div>
                      <div className="mt-0.5 text-[8.5px] text-[#77736B]">
                        Map context: nearest Assembly record (
                        {ELECTION_YEARS.filter((year) => year <= selectedByElection.election_year).slice(-1)[0] ?? ELECTION_YEARS[0]}
                        ).
                        {selectedByElection.election_year < 1978
                          ? ' Historical polygons unavailable for this period.'
                          : ' Does not replace the general-election polygon result.'}
                      </div>
                    </div>
                    <a
                      href={selectedByElection.contest_status_source_url || selectedByElection.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 text-[9px] font-semibold text-[#A94332] underline underline-offset-2"
                    >
                      Source ↗
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Compact single-row bottom dock (~50px tall so full Maharashtra map stays visible!) */}
      <div className="flex items-center gap-2 rounded-lg border border-[#D6D3CB] bg-[#FAF9F6]/[0.97] px-2.5 py-2 shadow-[0_6px_20px_rgba(23,25,22,0.12)] backdrop-blur-md">
        <button
          type="button"
          onClick={() => setPlaying((value) => !value)}
          aria-label={playing ? 'Pause election playback' : 'Play election history'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#171916] text-[#F4F1E9] hover:bg-[#343831]"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
        </button>

        <button
          type="button"
          onClick={() => selectStep(selectedIndex - 1)}
          disabled={selectedIndex <= 0}
          aria-label="Previous election"
          className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#D6D3CB] text-[#52504A] hover:bg-[#EFECE4] disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center justify-between gap-2 text-[10.5px]">
            <span className="truncate font-bold text-[#171916] tabular-nums">
              {selectedYear === 'current'
                ? `Current Cabinet (${cabinetsAsOf})`
                : `${selectedYear} Assembly${selectedMeta?.assembly_no ? ` · #${selectedMeta.assembly_no}` : ''}`}
            </span>
            <span className="hidden sm:inline shrink-0 text-[9.5px] text-[#77736B] tabular-nums">
              {loading
                ? 'Loading…'
                : selectedYear === 'current'
                ? 'Active ministry'
                : `${selectedMeta?.house_size ?? '—'} seats · ${selectedMeta?.era ?? ''}`}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={SLIDER_STEPS.length - 1}
            step={1}
            value={Math.max(0, selectedIndex)}
            onChange={(e) => selectStep(Number(e.target.value))}
            aria-label="Select election year"
            className="sg-slider w-full"
          />
        </div>

        <button
          type="button"
          onClick={() => selectStep(selectedIndex + 1)}
          disabled={selectedIndex >= ELECTION_YEARS.length}
          aria-label="Next election"
          className="hidden sm:flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#D6D3CB] text-[#52504A] hover:bg-[#EFECE4] disabled:opacity-35"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <div className="hidden lg:flex shrink-0 items-center rounded border border-[#D6D3CB] bg-white p-0.5 text-[9px] font-semibold tabular-nums">
          {([0.5, 1, 2] as const).map((speed) => (
            <button
              key={speed}
              type="button"
              onClick={() => setPlaySpeed(speed)}
              aria-pressed={playSpeed === speed}
              className={
                'rounded px-1.5 py-0.5 ' +
                (playSpeed === speed ? 'bg-[#171916] text-[#F4F1E9]' : 'text-[#77736B] hover:text-[#171916]')
              }
            >
              {speed}×
            </button>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1 border-l border-[#E5E0D6] pl-2">
          <button
            type="button"
            onClick={() => setDrawerPanel((p) => (p === 'eras' ? 'none' : 'eras'))}
            aria-expanded={drawerPanel === 'eras'}
            className={`inline-flex h-7 items-center gap-1 rounded border px-2 text-[9.5px] font-semibold transition-colors ${
              drawerPanel === 'eras'
                ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                : 'border-[#D6D3CB] bg-white text-[#171916] hover:bg-[#EFECE4]'
            }`}
          >
            <span>Years</span>
            {drawerPanel === 'eras' ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => setDrawerPanel((p) => (p === 'byelections' ? 'none' : 'byelections'))}
            aria-expanded={drawerPanel === 'byelections'}
            className={`hidden sm:inline-flex h-7 items-center gap-1 rounded border px-2 text-[9.5px] font-semibold transition-colors ${
              drawerPanel === 'byelections'
                ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]'
                : 'border-[#D6D3CB] bg-white text-[#171916] hover:bg-[#EFECE4]'
            }`}
          >
            <span>By-polls</span>
            <span className={drawerPanel === 'byelections' ? 'text-[#D7B66B]' : 'text-[#A94332]'}>
              {orderedByElections.length}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
