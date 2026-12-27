import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { SearchItem, TabId } from '../types';

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  searchIndex: SearchItem[];
  onSelectSearch: (item: SearchItem) => void;
  onOpenSources: () => void;
  asOfDate: string;
}

const TABS: { id: TabId; label: string; short: string; description: string }[] = [
  { id: 'home', label: 'Home', short: 'Home', description: 'Minimal overview & 35-district ranking' },
  { id: 'map', label: 'Atlas', short: 'Atlas', description: 'Full interactive Maharashtra map' },
  { id: 'browse', label: 'Browse', short: 'Browse', description: 'Directory of 35 districts and 288 constituencies' },
  { id: 'parties', label: 'Parties', short: 'Parties', description: 'Party performance and electoral change' },
  { id: 'caste', label: 'Cabinet', short: 'Cabinet', description: 'Representation and cabinet power' },
  { id: 'trees', label: 'Networks', short: 'Networks', description: 'Ministers and political networks' },
  { id: 'research', label: 'Research', short: 'Research', description: 'Investigations, evidence and methods' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  searchIndex,
  onSelectSearch,
  onOpenSources,
  asOfDate,
}) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const activeEl = navRef.current?.querySelector('[aria-current="page"]') as HTMLElement | null;
    activeEl?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [activeTab]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return searchIndex
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          it.sublabel.toLowerCase().includes(q) ||
          it.aliases.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [query, searchIndex]);

  const chooseResult = (item: SearchItem) => {
    onSelectSearch(item);
    setQuery('');
    setOpen(false);
  };

  return (
    <header className="sg-site-header sticky top-0 z-[1000] h-14 border-b border-[#D6D3CB] bg-[#FAF9F6]/95">
      <div className="mx-auto flex h-full max-w-[1680px] items-center gap-2 px-2.5 sm:gap-3 sm:px-4 lg:px-6">
        <button
          onClick={() => onTabChange('home')}
          className="sg-brand group flex shrink-0 items-center gap-2.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332] focus-visible:ring-offset-2"
          title={`SattaGraph · Maharashtra Political Research Observatory · Data as of ${asOfDate}`}
          aria-label="SattaGraph home — open overview"
        >
          <span className="flex h-8 w-8 items-center justify-center border border-[#171916] bg-[#171916] font-editorial text-[17px] font-semibold text-[#FAF9F6] transition-colors group-hover:bg-[#A94332] group-hover:border-[#A94332]">
            S
          </span>
          <span className="min-w-0 leading-none">
            <span className="hidden sm:block font-editorial text-[17px] font-semibold tracking-[-0.035em] text-[#171916]">
              SattaGraph
            </span>
            <span className="mt-1 hidden text-[8px] font-semibold uppercase tracking-[0.15em] text-[#77736A] sm:block">
              Maharashtra · 1962—2026
            </span>
          </span>
        </button>

        <div className="mx-1 hidden h-7 w-px shrink-0 bg-[#D6D3CB] md:block" />

        <nav
          ref={navRef}
          className="sg-primary-nav flex h-full min-w-0 flex-1 items-center gap-0.5 overflow-x-auto"
          aria-label="Primary navigation"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                title={tab.description}
                aria-current={active ? 'page' : undefined}
                className={`sg-nav-link relative flex h-9 shrink-0 items-center justify-center rounded-sm px-1.5 sm:px-2.5 lg:px-3 text-[10.5px] sm:text-[11px] lg:text-[12px] font-semibold tracking-[-0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A94332] ${
                  active
                    ? 'bg-[#EEEAE1] text-[#171916]'
                    : 'text-[#68645C] hover:bg-[#F1EEE7] hover:text-[#171916]'
                }`}
              >
                {tab.short}
                {active && (
                  <span className="absolute inset-x-2 bottom-[-9px] h-[2px] bg-[#A94332] sm:inset-x-2.5" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div ref={wrapRef} className="relative hidden lg:block">
            <div className="sg-search-shell flex h-8 w-[clamp(165px,20vw,255px)] items-center gap-2 border border-[#D6D3CB] bg-white/70 px-2.5 transition-colors focus-within:border-[#8B857A] focus-within:bg-white">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#77736A]" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setOpen(false);
                  if (e.key === 'Enter' && matches.length > 0) chooseResult(matches[0]);
                }}
                placeholder="Search seats, MLAs, parties…"
                aria-label="Search constituencies, ministers, politicians and parties"
                aria-expanded={open && query.trim().length > 0}
                aria-controls="sg-search-results"
                className="min-w-0 flex-1 bg-transparent text-[11px] text-[#171916] placeholder:text-[#969187] focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setOpen(false);
                  }}
                  aria-label="Clear search"
                  className="shrink-0 text-[#77736A] hover:text-[#171916]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="hidden rounded-sm border border-[#E4E0D7] px-1 py-0.5 font-mono text-[9px] text-[#969187] md:inline">
                  /
                </kbd>
              )}
            </div>
            {open && query.trim().length > 0 && (
              <div
                id="sg-search-results"
                role="listbox"
                aria-label="Search results"
                className="absolute right-0 mt-2 w-[min(360px,calc(100vw-24px))] overflow-hidden border border-[#D6D3CB] bg-[#FAF9F6] shadow-[0_12px_32px_rgba(23,25,22,0.16)]"
              >
                <div className="flex items-center justify-between border-b border-[#E7E3DA] px-3 py-2">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#77736A]">
                    {matches.length ? `${matches.length} matching results` : 'Search'}
                  </span>
                  <span className="font-mono text-[9px] text-[#969187]">ENTER TO OPEN · ESC TO CLOSE</span>
                </div>
                {matches.length === 0 ? (
                  <div className="px-3 py-4 text-[11px] leading-relaxed text-[#68645C]">
                    No matches for “{query}”. Try an older constituency name, Marathi spelling or party abbreviation.
                  </div>
                ) : (
                  <ul className="max-h-80 overflow-y-auto">
                    {matches.map((item) => (
                      <li key={`${item.type}-${item.id}`}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={false}
                          onClick={() => chooseResult(item)}
                          className="flex w-full items-center justify-between gap-3 border-b border-[#EEEAE1] px-3 py-2.5 text-left last:border-0 hover:bg-white focus-visible:bg-white focus-visible:outline-none"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-semibold text-[#171916]">{item.label}</span>
                            <span className="mt-0.5 block truncate text-[10px] text-[#77736A]">{item.sublabel}</span>
                          </span>
                          <span className="shrink-0 border border-[#E1DDD3] px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-[0.1em] text-[#68645C]">
                            {item.type}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="lg:hidden inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#D6D3CB] bg-white/70 text-[#3F3D37] transition-colors hover:border-[#A8A297] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332]"
            aria-label="Toggle search"
            title="Search constituencies, leaders, parties"
          >
            {mobileSearchOpen ? <X className="h-3.5 w-3.5" aria-hidden="true" /> : <Search className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onOpenSources}
            className="sg-source-button inline-flex h-8 shrink-0 items-center justify-center gap-1.5 border border-[#D6D3CB] bg-white/70 px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-semibold text-[#3F3D37] transition-colors hover:border-[#A8A297] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A94332] focus-visible:ring-offset-1"
            title="View sources, methodology, licences and data coverage"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Sources & Methods</span>
            <span className="lg:hidden">Sources</span>
          </button>
        </div>
      </div>

      {/* Mobile inline search drawer */}
      {mobileSearchOpen && (
        <div className="lg:hidden border-b border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2 shadow-md">
          <div className="flex items-center rounded-md border border-[#D6D3CB] bg-white px-2.5 py-1.5">
            <Search className="mr-2 h-3.5 w-3.5 text-[#52504A]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setMobileSearchOpen(false);
                if (e.key === 'Enter' && matches.length > 0) {
                  onSelectSearch(matches[0]);
                  setQuery('');
                  setMobileSearchOpen(false);
                }
              }}
              placeholder="Search AC, मराठी, leader, party…"
              aria-label="Mobile global search"
              className="w-full bg-transparent text-[13px] text-[#171916] placeholder:text-slate-400 focus:outline-none"
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Clear search" className="text-slate-400">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          {query.trim().length > 0 && (
            <ul className="mt-1.5 max-h-60 divide-y divide-[#EFECE4] overflow-y-auto rounded-md border border-[#D6D3CB] bg-white">
              {matches.length === 0 ? (
                <li className="px-3 py-2.5 text-[12px] text-[#52504A]">No matches for “{query}”.</li>
              ) : (
                matches.map((it) => (
                  <li key={`m-${it.type}-${it.id}`}>
                    <button
                      onClick={() => {
                        onSelectSearch(it);
                        setQuery('');
                        setMobileSearchOpen(false);
                      }}
                      className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left hover:bg-[#FAF9F6]"
                    >
                      <div>
                        <div className="text-[12px] font-semibold text-[#171916]">{it.label}</div>
                        <div className="text-[11px] text-[#52504A]">{it.sublabel}</div>
                      </div>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                        {it.type}
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
    </header>
  );
};
