// Photo history captions (pure; tests/photoHistory.test.mjs): when a photo was added, the animal's age then, and
// the weight logged closest to it (within 30 days).
import { diffDays, fmt } from './logic';

/** "3 weeks old", "4 months old", "2 years 3 months old"; '' without a hatch date or before it. */
export function ageText(dob: string | null | undefined, on: string) {
  if (!dob || on < dob) return '';
  const d = diffDays(on, dob); if (d < 14) return `${d} day${d === 1 ? '' : 's'} old`;
  if (d < 60) return `${Math.floor(d / 7)} weeks old`;
  const [y1, m1, d1] = dob.split('-').map(Number), [y2, m2, d2] = on.split('-').map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0); const y = Math.floor(months / 12), m = months % 12;
  return y ? `${y} year${y === 1 ? '' : 's'}${m ? ` ${m} month${m === 1 ? '' : 's'}` : ''} old` : `${m} months old`;
}
/** The weight logged closest to `on` (within 30 days), or null. */
export function weightNear(weights: { date: string; grams: number }[], on: string) {
  let best: { date: string; grams: number } | null = null;
  for (const w of weights) { const d = Math.abs(diffDays(w.date, on)); if (d <= 30 && (!best || d < Math.abs(diffDays(best.date, on)))) best = w; }
  return best;
}
export function photoCaption(on: string, dob: string | null | undefined, weights: { date: string; grams: number }[]) {
  const w = weightNear(weights, on);
  return [fmt(on), ageText(dob, on), w && `${w.grams} g${w.date !== on ? ` (weighed ${fmt(w.date)})` : ''}`].filter(Boolean).join(' · ');
}
