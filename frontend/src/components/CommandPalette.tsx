import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Briefcase, Building2, Flag, Landmark, MapPin, Search, User, X } from 'lucide-react';
import { SearchItem } from '../types';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  searchIndex: SearchItem[];
  districts: string[];
  onSelectSearch: (item: SearchItem) => void;
  onSelectDistrict: (district: string) => void;
}

type PaletteEntry =
  | { id: string; kind: 'district'; label: string; sublabel: string; district: string }
  | { id: string; kind: 'item'; label: string; sublabel: string; item: SearchItem };

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  searchIndex,
  districts,
  onSelectSearch,
  onSelectDistrict,
}) => {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const distMatches: PaletteEntry[] = districts
      .filter((d) => !q || d.toLowerCase().includes(q))
      .slice(0, q ? 6 : 8)
      .map((d) => ({
        id: `dist-${d}`,
        kind: 'district',
        label: d,
        sublabel: 'District profile · constituencies & peer benchmarks',
        district: d,
      }));

    const itemMatches: PaletteEntry[] = (
      q
        ? searchIndex.filter(
            (it) =>
              it.label.toLowerCase().includes(q) ||
              it.sublabel.toLowerCase().includes(q) ||
              it.aliases.toLowerCase().includes(q)
          )
        : searchIndex.slice(0, 6)
    )
      .slice(0, q ? 12 : 6)
      .map((it, idx) => ({
        id: `it-${it.type}-${it.label}-${idx}`,
        kind: 'item',
        label: it.label,
        sublabel: it.sublabel,
        item: it,
      }));

    return [...distMatches, ...itemMatches].slice(0, 16);
  }, [query, districts, searchIndex]);

  useEffect(() => {
    setCursor(0);
  }, [query]);

  if (!open) return null;

  const choose = (entry: PaletteEntry) => {
    if (entry.kind === 'district') onSelectDistrict(entry.district);
    else onSelectSearch(entry.item);
    onClose();
  };

  const iconFor = (entry: PaletteEntry) => {
    if (entry.kind === 'district') return <Building2 className="h-3.5 w-3.5 text-[#A94332]" />;
    const t = entry.item.type;
    if (t === 'politician') return <User className="h-3.5 w-3.5 text-[#4338CA]" />;
    if (t === 'minister') return <Landmark className="h-3.5 w-3.5 text-[#A94332]" />;
    if (t === 'department') return <Briefcase className="h-3.5 w-3.5 text-[#0F766E]" />;
    if (t === 'party') return <Flag className="h-3.5 w-3.5 text-[#B45309]" />;
    return <MapPin className="h-3.5 w-3.5 text-[#496B58]" />;
  };

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-start justify-center bg-[#171916]/35 px-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global search palette"
    >
      <div
        className="w-full max-w-[580px] overflow-hidden rounded-lg border border-[#D4D2CC] bg-white shadow-[0_24px_60px_rgba(23,25,22,0.22)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 border-b border-[#E5E5E3] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#77736A]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setCursor((c) => Math.min(entries.length - 1, c + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setCursor((c) => Math.max(0, c - 1));
              } else if (e.key === 'Enter' && entries[cursor]) {
                e.preventDefault();
                choose(entries[cursor]);
              }
            }}
            placeholder="Jump to any district, constituency, minister, department, or party…"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-[#171916] placeholder:text-[#8E8B82] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="rounded border border-[#E2E2E0] p-1 text-[#77736A] hover:border-[#171916] hover:text-[#171916]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[52vh] overflow-y-auto py-1.5">
          {entries.length === 0 ? (
            <div className="px-4 py-8 text-center text-[13px] text-[#77736A]">
              No matching districts, constituencies, leaders, or parties.
            </div>
          ) : (
            entries.map((entry, idx) => {
              const active = idx === cursor;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onMouseEnter={() => setCursor(idx)}
                  onClick={() => choose(entry)}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors ${
                    active ? 'bg-[#F4F3EF]' : 'bg-white'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#EAEAE7] bg-[#FAF9F7]">
                      {iconFor(entry)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[#171916]">
                        {entry.label}
                      </div>
                      <div className="truncate text-[11px] text-[#77736A]">{entry.sublabel}</div>
                    </div>
                  </div>
                  <ArrowRight className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#171916]' : 'text-transparent'}`} />
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-[#EFECE7] bg-[#FAF9F7] px-4 py-2 text-[10.5px] text-[#77736A]">
          <div className="flex items-center gap-3">
            <span><kbd className="rounded border border-[#DCDAD3] bg-white px-1 py-0.5 font-mono text-[9.5px]">↑↓</kbd> navigate</span>
            <span><kbd className="rounded border border-[#DCDAD3] bg-white px-1 py-0.5 font-mono text-[9.5px]">↵</kbd> open</span>
            <span><kbd className="rounded border border-[#DCDAD3] bg-white px-1 py-0.5 font-mono text-[9.5px]">esc</kbd> close</span>
          </div>
          <span className="tabular">{districts.length} districts · {searchIndex.length} entities</span>
        </div>
      </div>
    </div>
  );
};
