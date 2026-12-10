import { MUSCLE_LABELS, type Muscle } from '../shared/validation/gym.schema';

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const plain = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

export const formatNumber = (n: number) => plain.format(n);
export const formatCompact = (n: number) => (Math.abs(n) >= 10_000 ? compact.format(n) : plain.format(n));
export const formatWeight = (kg: number) => `${plain.format(kg)} kg`;

/** "60 kg", or for bodyweight exercises "BW" / "BW + 10 kg". */
export const formatLoad = (kg: number, bodyweight: boolean) =>
  bodyweight ? (kg > 0 ? `BW + ${plain.format(kg)} kg` : 'BW') : formatWeight(kg);

/** Compact set: "8 × 60", "8 × BW", "8 × BW+10". */
export const formatSet = (reps: number, kg: number, bodyweight: boolean) =>
  `${reps} × ${bodyweight ? (kg > 0 ? `BW+${plain.format(kg)}` : 'BW') : plain.format(kg)}`;

export function percentChange(value: number, previous: number): number | null {
  if (previous === 0) return value === 0 ? 0 : null;
  return Math.round(((value - previous) / previous) * 100);
}

export function formatDuration(sec: number): string {
  const minutes = Math.max(1, Math.round(sec / 60));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "Chest · triceps, front delts": primary muscle, then the synergists. */
export function formatMuscles(primary: Muscle | null, secondary: readonly Muscle[] = []): string {
  if (!primary) return '';
  const rest = secondary.map((m) => MUSCLE_LABELS[m].toLowerCase());
  return rest.length ? `${MUSCLE_LABELS[primary]} · ${rest.join(', ')}` : MUSCLE_LABELS[primary];
}

/** A number typed by hand, accepting a decimal comma ("32,5") as well as a point. NaN when it isn't one. */
export function parseDecimal(raw: string): number {
  const text = raw.trim().replace(',', '.');
  return /^\d*\.?\d+$|^\d+\.$/.test(text) ? Number(text) : NaN;
}
