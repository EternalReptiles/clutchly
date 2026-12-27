// Prey size guide for snakes (pure; tests/prey.test.mjs): a growing snake usually takes a meal of about 10-15% of its
// body weight. From the latest weight, suggests the usual frozen-rodent size, and says when the food last fed looks
// smaller than that. A guide only: adults are often fed smaller or less often; body condition is what counts.
import { speciesInfo } from './species';

export type Prey = { name: string; min: number; max: number; aliases: string[] };
export const PREY: Prey[] = [
  { name: 'Pinkie mouse', min: 1, max: 3, aliases: ['pinkie mouse', 'mouse pinkie', 'pinky mouse', 'pinkie', 'pinky'] },
  { name: 'Fuzzy mouse', min: 3, max: 6, aliases: ['fuzzy mouse', 'mouse fuzzy', 'fuzzie', 'fuzzy'] },
  { name: 'Hopper mouse', min: 6, max: 10, aliases: ['hopper mouse', 'hopper'] },
  { name: 'Weaner mouse', min: 10, max: 15, aliases: ['weaner mouse', 'mouse weaner', 'small mouse'] },
  { name: 'Adult mouse', min: 15, max: 25, aliases: ['adult mouse', 'medium mouse', 'mouse', 'mice'] },
  { name: 'Large mouse', min: 25, max: 35, aliases: ['large mouse', 'jumbo mouse', 'xl mouse'] },
  { name: 'Rat pup', min: 10, max: 25, aliases: ['rat pup', 'rat fuzzy', 'fuzzy rat', 'rat pinkie', 'pinkie rat', 'rat pink'] },
  { name: 'Weaner rat', min: 25, max: 50, aliases: ['weaner rat', 'rat weaner', 'weaner'] },
  { name: 'Small rat', min: 50, max: 100, aliases: ['small rat', 'rat small'] },
  { name: 'Medium rat', min: 100, max: 180, aliases: ['medium rat', 'rat medium', 'med rat'] },
  { name: 'Large rat', min: 180, max: 300, aliases: ['large rat', 'rat large'] },
  { name: 'XL rat', min: 300, max: 450, aliases: ['xl rat', 'extra large rat', 'x-large rat', 'rat xl'] },
  { name: 'Jumbo rat', min: 450, max: 700, aliases: ['jumbo rat', 'rat jumbo', 'xxl rat'] },
];
const ALIASES = PREY.flatMap(p => p.aliases.map(a => [a, p] as const)).sort((x, y) => y[0].length - x[0].length); // longest first

export const isSnake = (species?: string | null) => speciesInfo(species).group === 'Pythons';
/** The prey size named in a food entry ("2 x medium rats" → Medium rat), or null. */
export function preyOf(food?: string | null): Prey | null {
  const f = ` ${(food ?? '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/s\b/g, '').replace(/\s+/g, ' ').trim()} `;
  return ALIASES.find(([a]) => f.includes(` ${a} `))?.[1] ?? null;
}
const r5 = (n: number) => (n < 20 ? Math.round(n) : Math.round(n / 5) * 5);
/** Suggested meal for a snake of `grams`: target range, and the sizes whose middle falls in it (else the nearest). */
export function preyFor(grams: number) {
  const lo = grams * 0.1, hi = grams * 0.15, mid = (p: Prey) => (p.min + p.max) / 2;
  let fits = PREY.filter(p => mid(p) >= lo && mid(p) <= hi);
  if (!fits.length) { const best = Math.min(...PREY.map(p => Math.abs(mid(p) - (lo + hi) / 2))); fits = PREY.filter(p => Math.abs(mid(p) - (lo + hi) / 2) === best); }
  return { lo: r5(lo), hi: r5(hi), fits };
}
/** True if the last food looks too small for the suggestion (its largest size is under the target's low end). */
export const sizeUp = (last: Prey | null, grams: number) => !!last && last.max < grams * 0.1;
