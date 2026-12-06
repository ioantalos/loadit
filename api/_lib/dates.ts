const DAY = 86_400_000;

export const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
export const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, days: number) => toIso(new Date(toDate(iso).getTime() + days * DAY));
export const weekday = (iso: string) => toDate(iso).getUTCDay();
export const startOfWeek = (iso: string) => addDays(iso, -((weekday(iso) + 6) % 7));
