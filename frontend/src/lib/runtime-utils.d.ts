export type InitialParams = {
  tab: string;
  year: number | 'current';
  layer: string;
  seat: string | null;
};

export function parseInitialParams(
  search: string,
  validTabs: readonly string[],
  validYears: readonly number[],
  validLayers: readonly string[]
): InitialParams;

export function csvCell(value: unknown): string;
export function serializeCsv(headers: string[], rows: unknown[][]): string;
