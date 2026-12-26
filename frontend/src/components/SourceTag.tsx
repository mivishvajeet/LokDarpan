import React from 'react';
import { Info } from 'lucide-react';

interface SourceBadgeProps {
  label: string;
  url?: string;
  kind?: 'official' | 'survey' | 'derived' | 'commission' | 'affidavit' | 'news';
  title?: string;
}

const KIND_STYLES: Record<NonNullable<SourceBadgeProps['kind']>, string> = {
  official: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  survey: 'bg-amber-50 text-amber-900 border-amber-300',
  derived: 'bg-slate-100 text-slate-700 border-slate-200',
  commission: 'bg-orange-50 text-orange-900 border-orange-200',
  affidavit: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  news: 'bg-sky-50 text-sky-800 border-sky-200',
};

export const SourceTag: React.FC<SourceBadgeProps> = ({
  label,
  url,
  kind = 'official',
  title,
}) => {
  const cls = `inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium leading-tight ${KIND_STYLES[kind]} hover:opacity-85 transition-opacity`;
  if (url) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        title={title || `Open source: ${label}`}
        className={cls}
      >
        <Info className="h-3 w-3 shrink-0" />
        <span>{label}</span>
      </a>
    );
  }
  return (
    <span title={title || label} className={cls}>
      <Info className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
