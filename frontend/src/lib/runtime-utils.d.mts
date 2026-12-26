export type InitialParams<TTab extends string, TLayer extends string> = {
  tab: TTab;
  year: number | 'current';
  layer: TLayer;
  seat: string | null;
};

export function parseInitialParams<TTab extends string, TLayer extends string>(
  search: string,
  validTabs: readonly TTab[],
  validYears: readonly number[],
  validLayers: readonly TLayer[]
): InitialParams<TTab, TLayer>;

export function csvCell(value: unknown): string;
export function serializeCsv(headers: string[], rows: unknown[][]): string;
