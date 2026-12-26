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

const TABS: { id: TabId; label: string; short: string }[] = [
  { id: 'map', label: 'Map Explorer', short: 'Map' },
  { id: 'parties', label: 'Party Rise and Fall', short: 'Parties' },
  { id: 'caste', label: 'Caste and Cabinet Power', short: 'Power' },
  { id: 'trees', label: 'Ministers and Political Trees', short: 'Trees' },
  { id: 'research', label: 'Research Desk', short: 'Desk' },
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

  return (
    <header className="sticky top-0 z-[1000] h-14 border-b border-[#D6D3CB] bg-[#FAF9F6]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 md:px-4 overflow-hidden">
        {/* Brand */}
        <button
          onClick={() => onTabChange('map')}
          className="flex shrink-0 items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded"
          title={`Maharashtra Electoral Atlas · Data as of ${asOfDate}`}
        >
          <span className="flex h-7 w-7 items-center justify-center border border-[#171916] bg-[#171916] font-editorial text-sm font-bold text-[#FAF9F6]">
            V
          </span>
          <div className="hidden sm:block leading-none">
            <div className="font-editorial text-[16px] font-bold tracking-tight text-[#171916]">VidhanAtlas</div>
            <div className="text-[9px] font-medium uppercase tracking-[0.12em] text-[#52504A] tabular">MH · 1962–2026</div>
          </div>
        </button>

        {/* Tabs */}
        <nav className="flex h-full items-center gap-0.5 overflow-x-auto no-scrollbar" aria-label="Primary navigation">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onTabChange(t.id)}
                className={`relative flex h-full shrink-0 items-center px-1.5 sm:px-2.5 md:px-3 text-[11px] sm:text-[12px] md:text-[13px] font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 ${
                  active ? 'text-[#171916]' : 'text-[#52504A] hover:text-[#171916]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className="hidden lg:inline">{t.label}</span>
                <span className="lg:hidden">{t.short}</span>
                {active && (
                  <span className="absolute bottom-0 left-2 right-2 h-[2px] rounded-t bg-[#171916]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Search + Sources */}
        <div className="flex shrink-0 items-center gap-2">
          <div ref={wrapRef} className="relative hidden sm:block">
            <div className="flex items-center rounded-md border border-[#D6D3CB] bg-[#FAF9F6] px-2 py-1 focus-within:border-slate-400 focus-within:bg-white">
              <Search className="mr-1.5 h-3.5 w-3.5 text-[#52504A]" />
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
                  if (e.key === 'Enter' && matches.length > 0) {
                    onSelectSearch(matches[0]);
                    setQuery('');
                    setOpen(false);
                  }
                }}
                placeholder="Search AC, मराठी, leader, party…"
                aria-label="Global search for constituencies, ministers, and parties"
                className="w-36 md:w-52 bg-transparent text-[12px] text-[#171916] placeholder:text-slate-400 focus:outline-none"
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {open && query.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-80 overflow-hidden rounded-lg border border-[#D6D3CB] bg-white shadow-xl z-[1200]">
                {matches.length === 0 ? (
                  <div className="px-3 py-3 text-[12px] text-[#52504A]">
                    No matches for “{query}”. Try old/new names (e.g. Aurangabad / Sambhajinagar, Poona, अहमदनगर).
                  </div>
                ) : (
                  <ul className="max-h-72 divide-y divide-[#EFECE4] overflow-y-auto">
                    {matches.map((it) => (
                      <li key={`${it.type}-${it.id}`}>
                        <button
                          onClick={() => {
                            onSelectSearch(it);
                            setQuery('');
                            setOpen(false);
                          }}
                          className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left hover:bg-[#FAF9F6]"
                        >
                          <div>
                            <div className="text-[12px] font-semibold text-[#171916]">{it.label}</div>
                            <div className="text-[11px] text-[#52504A]">{it.sublabel}</div>
                          </div>
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600">
                            {it.type}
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
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="sm:hidden inline-flex items-center justify-center rounded-md border border-[#D6D3CB] bg-white p-1.5 text-[#171916] hover:bg-[#FAF9F6]"
            aria-label="Toggle search"
            title="Search constituencies, leaders, parties"
          >
            {mobileSearchOpen ? <X className="h-3.5 w-3.5 text-[#52504A]" /> : <Search className="h-3.5 w-3.5 text-[#52504A]" />}
          </button>

          <button
            onClick={onOpenSources}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6D3CB] bg-white px-2 sm:px-2.5 py-1.5 text-[12px] font-medium text-[#171916] hover:bg-[#FAF9F6] transition-colors"
            title="View sources, methodology, licences, and data coverage report"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#52504A]" />
            <span className="hidden md:inline">Sources & Methodology</span>
          </button>
        </div>
      </div>

      {/* Mobile inline search drawer */}
      {mobileSearchOpen && (
        <div className="sm:hidden border-b border-[#D6D3CB] bg-[#FAF9F6] px-3 py-2 shadow-md">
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
