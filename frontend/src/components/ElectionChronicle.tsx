import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { ELECTION_YEARS } from '../lib/constants';
import { MetaBundle, YearBundle } from '../types';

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
}

const ERA_GROUPS = [
  { id: 'early', label: 'EARLY ASSEMBLIES', detail: '1962–1972', years: [1962, 1967, 1972], tone: 'border-[#A58A52]' },
  { id: 'historical', label: 'HISTORICAL CONSTITUENCIES', detail: '1978–2004', years: [1978, 1980, 1985, 1990, 1995, 1999, 2004], tone: 'border-[#496B58]' },
  { id: 'modern', label: 'POST-DELIMITATION', detail: '2009–2024', years: [2009, 2014, 2019, 2024], tone: 'border-[#A94332]' },
] as const;

export const ElectionChronicle: React.FC<ElectionChronicleProps> = ({
  selectedYear, onYearChange, meta, yearData, cabinetsAsOf, loading,
  playing, setPlaying, playSpeed, setPlaySpeed, hasSelectedSeat,
}) => {
  const elections = useMemo(
    () => [...meta.elections]
      .filter((e) => ELECTION_YEARS.includes(e.year as (typeof ELECTION_YEARS)[number]))
      .sort((a, b) => a.year - b.year),
    [meta.elections]
  );
  const selectedMeta = elections.find((e) => e.year === selectedYear) ?? null;
  const loadedSeatCount = typeof selectedYear === 'number' && yearData?.year === selectedYear
    ? yearData.seats.length : null;
  const selectedIndex = selectedYear === 'current'
    ? ELECTION_YEARS.length
    : ELECTION_YEARS.indexOf(selectedYear as (typeof ELECTION_YEARS)[number]);

  const selectStep = (index: number) => {
    const bounded = Math.max(0, Math.min(ELECTION_YEARS.length, index));
    setPlaying(false);
    onYearChange(bounded === ELECTION_YEARS.length ? 'current' : ELECTION_YEARS[bounded]);
  };

  const wrapperClass = 'absolute bottom-3 md:bottom-4 left-3 right-3 md:right-auto md:-translate-x-1/2 z-[750] overflow-hidden rounded-xl border border-[#D6D3CB] bg-[#FAF9F6]/[0.97] shadow-[0_8px_32px_rgba(23,25,22,0.14)] backdrop-blur-md max-w-[calc(100vw-24px)] ' +
    (hasSelectedSeat ? 'md:left-[calc(50%-230px)] md:w-[min(760px,calc(100%-492px))]' : 'md:left-1/2 md:w-[min(820px,calc(100%-32px))]');

  return (
    <section aria-label="Election Chronicle navigation" className={wrapperClass}>
      <div className="flex items-center justify-between gap-3 border-b border-[#E5E0D6] px-3 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#8B3A2B]">Historical index</span>
            <span className="h-1 w-1 rounded-full bg-[#B8B1A4]" />
            <span className="text-[9px] text-[#77736B]">Maharashtra Legislative Assembly</span>
          </div>
          <div className="mt-0.5 truncate font-editorial text-[15px] font-semibold leading-tight text-[#171916]">
            {selectedYear === 'current' ? 'Current cabinet' : 'Election Chronicle · ' + selectedYear}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={() => selectStep(selectedIndex - 1)} disabled={selectedIndex <= 0}
            aria-label="Previous election"
            className="flex h-7 w-7 items-center justify-center rounded border border-[#D6D3CB] text-[#52504A] hover:bg-[#EFECE4] disabled:opacity-35">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setPlaying((value) => !value)}
            aria-label={playing ? 'Pause election playback' : 'Play election history'}
            className="flex h-7 items-center gap-1.5 rounded-md bg-[#171916] px-2.5 text-[10px] font-semibold text-[#F4F1E9] hover:bg-[#343831]">
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={() => selectStep(selectedIndex + 1)} disabled={selectedIndex >= ELECTION_YEARS.length}
            aria-label="Next election"
            className="flex h-7 w-7 items-center justify-center rounded border border-[#D6D3CB] text-[#52504A] hover:bg-[#EFECE4] disabled:opacity-35">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="px-3 pb-2 pt-2">
        <div className="flex gap-4 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {ERA_GROUPS.map((group, groupIndex) => (
            <div key={group.id} className="min-w-max flex-1">
              <div className={'mb-1.5 border-l-2 pl-1.5 text-[8px] font-bold tracking-[0.12em] text-[#77736B] ' + group.tone}>
                {group.label}<span className="ml-1.5 font-normal tracking-normal text-[#A19A8E]">{group.detail}</span>
              </div>
              <div className="flex gap-1">
                {group.years.map((year) => {
                  const active = selectedYear === year;
                  const event = elections.find((item) => item.year === year);
                  const activeClass = active
                    ? 'border-[#171916] bg-[#171916] text-[#F4F1E9] shadow-sm'
                    : 'border-transparent bg-[#F0EDE6] text-[#393A34] hover:border-[#B8B1A4] hover:bg-white';
                  return (
                    <button key={year} type="button" onClick={() => selectStep(ELECTION_YEARS.indexOf(year as (typeof ELECTION_YEARS)[number]))}
                      aria-pressed={active}
                      title={event ? year + ' Assembly · ' + event.house_size + ' seats · ' + event.era : year + ' Assembly'}
                      className={'group flex min-w-[39px] flex-col items-center rounded-md border px-1.5 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332] ' + activeClass}>
                      <span className="font-mono text-[11px] font-bold tabular-nums">{year}</span>
                      <span className={'mt-0.5 h-1 w-1 rounded-full ' + (active ? 'bg-[#D7B66B]' : groupIndex === 0 ? 'bg-[#A58A52]' : groupIndex === 1 ? 'bg-[#496B58]' : 'bg-[#A94332]')} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="min-w-max border-l border-dashed border-[#B8B1A4] pl-3">
            <div className="mb-1.5 text-[8px] font-bold tracking-[0.12em] text-[#77736B]">PRESENT</div>
            <button type="button" onClick={() => selectStep(ELECTION_YEARS.length)} aria-pressed={selectedYear === 'current'}
              className={'flex min-w-[58px] flex-col items-center rounded-md border px-2 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332] ' +
                (selectedYear === 'current' ? 'border-[#171916] bg-[#171916] text-[#F4F1E9]' : 'border-transparent bg-[#F0EDE6] text-[#393A34] hover:border-[#B8B1A4] hover:bg-white')}>
              <span className="text-[10px] font-bold">NOW</span>
              <span className="mt-0.5 text-[8px] opacity-70">Cabinet</span>
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#E5E0D6] pt-2">
          <div className="min-w-0 flex-1">
            {selectedYear === 'current' ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                <strong className="text-[#171916]">Current cabinet</strong>
                <span className="text-[#77736B]">Roster updated {cabinetsAsOf}</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
                <strong className="text-[#171916]">{selectedMeta?.assembly_no ? 'Assembly #' + selectedMeta.assembly_no : selectedYear + ' election'}</strong>
                <span className="text-[#77736B]">{selectedMeta?.house_size ?? '—'} seats</span>
                <span className="text-[#B8B1A4]">·</span>
                <span className="text-[#77736B]">{selectedMeta?.era ?? 'Historical geography'}</span>
                {loadedSeatCount !== null && <span className="font-semibold text-[#496B58]">{loadedSeatCount.toLocaleString('en-IN')} result records loaded</span>}
                {selectedMeta?.source_url && <a href={selectedMeta.source_url} target="_blank" rel="noreferrer" className="font-semibold text-[#A94332] underline underline-offset-2">Election source ↗</a>}
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded border border-[#D6D3CB] bg-white p-0.5 text-[9px] font-semibold tabular-nums">
            {([0.5, 1, 2] as const).map((speed) => (
              <button key={speed} type="button" onClick={() => setPlaySpeed(speed)} aria-pressed={playSpeed === speed}
                className={'rounded px-1.5 py-1 ' + (playSpeed === speed ? 'bg-[#EAE5DA] text-[#171916]' : 'text-[#77736B] hover:text-[#171916]')}>
                {speed}×
              </button>
            ))}
          </div>
        </div>
        {loading && <div className="mt-1 text-[9px] text-[#8B3A2B]" role="status">Loading {selectedYear === 'current' ? 'current cabinet' : selectedYear + ' election'} data…</div>}
        <div className="mt-1 flex items-center justify-between text-[8px] text-[#969187]">
          <span>2008 delimitation separates historical and modern constituency boundaries.</span>
          <span className="hidden sm:inline">Select an election to update the map</span>
        </div>
      </div>
    </section>
  );
};
