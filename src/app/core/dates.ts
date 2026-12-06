const pad = (n: number) => String(n).padStart(2, '0');

export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 86_400_000);
}

const long = new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long' });
const short = new Intl.DateTimeFormat('en', { weekday: 'short', day: 'numeric', month: 'short' });
const monthDay = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
const weekdayName = new Intl.DateTimeFormat('en', { weekday: 'long' });

export const formatLong = (iso: string) => long.format(parseIso(iso));
export const formatShort = (iso: string) => short.format(parseIso(iso));
export const formatMonthDay = (iso: string) => monthDay.format(parseIso(iso));
export const formatWeekday = (iso: string) => weekdayName.format(parseIso(iso));

export function relativeDay(iso: string, today = todayIso()): string {
  const diff = daysBetween(today, iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff < 0 && diff > -7) return `${-diff} days ago`;
  if (diff > 1 && diff < 7) return formatWeekday(iso);
  return formatShort(iso);
}
