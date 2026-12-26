import React from 'react';

interface TooltipEntry {
  name?: string;
  value?: string | number | null;
  color?: string;
  dataKey?: string;
}

interface InteractiveChartTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  suffix?: string;
  precision?: number;
}

/** Shared, keyboard-compatible visual language for Recharts data inspection. */
export const InteractiveChartTooltip: React.FC<InteractiveChartTooltipProps> = ({
  active,
  payload,
  label,
  suffix = '',
  precision = 1,
}) => {
  if (!active || !payload?.length) return null;

  const rows = payload.filter((entry) => entry.value !== null && entry.value !== undefined);
  if (!rows.length) return null;

  const formatValue = (value: string | number) => {
    if (typeof value !== 'number') return value;
    return value.toLocaleString('en-IN', {
      maximumFractionDigits: precision,
      minimumFractionDigits: Number.isInteger(value) ? 0 : Math.min(precision, 1),
    });
  };

  return (
    <div className="min-w-[164px] max-w-[260px] rounded-md border border-[#CFC9BC] bg-[#FAF9F6] px-3 py-2.5 text-[#171916] shadow-[0_8px_28px_rgba(23,25,22,0.16)]">
      {label !== undefined && (
        <div className="mb-2 border-b border-[#E7E3DA] pb-1.5 font-editorial text-[14px] font-semibold">
          {label}
        </div>
      )}
      <div className="space-y-1.5">
        {rows.map((entry, index) => (
          <div key={`${entry.dataKey || entry.name || 'series'}-${index}`} className="flex items-center justify-between gap-4 text-[11px]">
            <span className="flex min-w-0 items-center gap-1.5 text-[#68645C]">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: entry.color || '#A58A52' }} />
              <span className="truncate">{entry.name || entry.dataKey || 'Value'}</span>
            </span>
            <strong className="shrink-0 tabular text-[12px] text-[#171916]">
              {formatValue(entry.value as string | number)}{suffix}
            </strong>
          </div>
        ))}
      </div>
      <div className="mt-2 border-t border-[#E7E3DA] pt-1.5 text-[9px] uppercase tracking-[0.1em] text-[#969187]">
        Hover to inspect · select enabled charts to drill down
      </div>
    </div>
  );
};

export default InteractiveChartTooltip;
