const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });

export const formatNumber = (n: number) => plain.format(n);
export const formatCompact = (n: number) => (Math.abs(n) >= 10_000 ? compact.format(n) : plain.format(n));
export const formatWeight = (kg: number) => `${plain.format(kg)} kg`;

export function percentChange(value: number, previous: number): number | null {
  if (previous === 0) return value === 0 ? 0 : null;
  return Math.round(((value - previous) / previous) * 100);
}
