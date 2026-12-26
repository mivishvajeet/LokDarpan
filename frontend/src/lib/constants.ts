import { PartyInfo } from '../types';

export const ELECTION_YEARS = [1962, 1967, 1972, 1978, 1980, 1985, 1990, 1995, 1999, 2004, 2009, 2014, 2019, 2024] as const;

export const REGIONS = [
  'Western Maharashtra',
  'Vidarbha',
  'Marathwada',
  'Konkan and Mumbai MMR',
  'North Maharashtra',
] as const;

export const FALLBACK_PARTY_COLOR: Record<string, string> = {
  BJP: '#D97706',
  INC: '#0F766E',
  SHS: '#B45309',
  'SS-UBT': '#9A3412',
  NCP: '#4338CA',
  'NCP-SP': '#3B82F6',
  MNS: '#7C3AED',
  JNP: '#0284C7',
  JD: '#0369A1',
  BJS: '#EA580C',
  'INC(U)': '#14B8A6',
  PWPI: '#BE123C',
  RPI: '#4F46E5',
  CPI: '#9F1239',
  CPM: '#881337',
  PSP: '#0D9488',
  SP: '#15803D',
  AIMIM: '#166534',
  BSP: '#1D4ED8',
  BVA: '#65A30D',
  JSS: '#CA8A04',
  SWP: '#6D28D9',
  IND: '#64748B',
  OTH: '#94A3B8',
};

export function partyColor(code: string | null | undefined, map?: Map<string, PartyInfo>): string {
  if (!code) return '#94A3B8';
  return map?.get(code)?.color_hex || FALLBACK_PARTY_COLOR[code] || '#94A3B8';
}

export function partyGlyph(code: string | null | undefined, map?: Map<string, PartyInfo>): string {
  if (!code) return '·';
  return map?.get(code)?.symbol_glyph || '·';
}

export function fmtNum(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return 'Not available';
  return v.toLocaleString('en-IN');
}

export function fmtPct(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return 'Not available';
  return `${v.toFixed(digits)}%`;
}

export function swingColor(pp: number | null | undefined): string {
  if (pp === null || pp === undefined || Number.isNaN(pp)) return '#E2E8F0';
  if (pp >= 15) return '#0F766E';
  if (pp >= 7) return '#2DD4BF';
  if (pp >= 2) return '#99F6E4';
  if (pp > -2) return '#F1F5F9';
  if (pp > -7) return '#FED7AA';
  if (pp > -15) return '#FB923C';
  return '#C2410C';
}
