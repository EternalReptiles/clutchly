// Calendar (pure; tests/calendar.test.mjs): the coming weeks day by day. Feeds (each animal's next one), estimated
// pre-lay sheds, lays and hatches, pairing season and feeding pause dates, enclosure cleans and treatment doses.
// Things already overdue are listed under today. Works from the local store, plus health records when online.
import { addDays, estimates, feedHold, isOwned, isPaused, nextFeed, seasonFor, type Animal, type Pairing, type Season } from './logic';
import { speciesInfo } from './species';
import { cleans } from './cleaning';

export type CalItem = { kind: 'feed' | 'prelay' | 'lay' | 'hatch' | 'season' | 'clean' | 'dose'; text: string; href?: string; since?: string };
type Ev = { animal_id: string; kind: string; on_date: string };
type Dose = { id: string; animal_id: string; title: string; on_date: string; created_at: string; due_on: string | null };

/** Next date on or after `from` that a yearly 'MM-DD' falls on (29 Feb: 28 Feb in other years). */
export function nextYearly(md: string, from: string) {
  const at = (y: number) => { const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; return `${y}-${md === '02-29' && !leap ? '02-28' : md}`; };
  const y = +from.slice(0, 4); return at(y) >= from ? at(y) : at(y + 1);
}
const byName = (x: { name: string }, y: { name: string }) => x.name.localeCompare(y.name, undefined, { numeric: true });

export function calendar(animals: (Animal & { clean_every?: number | null })[], events: Ev[], pairings: Pairing[], seasons: Season[], t: string,
  days = 60, doses: Dose[] = []): { date: string; items: CalItem[] }[] {
  const end = addDays(t, days - 1); const out = new Map<string, CalItem[]>();
  const add = (d: string, it: CalItem) => { const day = d < t ? t : d; if (day > end) return; (out.get(day) ?? out.set(day, []).get(day)!).push(d < t ? { ...it, since: d } : it); };
  const own = animals.filter(isOwned); const byId = new Map(animals.map(a => [a.id, a]));

  // Feeds: each animal's next one, grouped per day (overdue ones under today).
  const feeds = new Map<string, Animal[]>();
  for (const a of own) { const sc = seasonFor(seasons, a.species); const d = nextFeed(a, sc, t); const day = d < t ? t : d;
    if (day <= end && !isPaused(sc, day) && !feedHold(a, pairings, day)) (feeds.get(day) ?? feeds.set(day, []).get(day)!).push(a); }
  for (const [d, list] of feeds) add(d, { kind: 'feed', text: `Feed ${list.length}: ${list.sort(byName).map(a => a.name).join(', ')}`, href: '/feed' });

  for (const p of pairings.filter(p => !p.hatched)) {
    const f = byId.get(p.female_id!), m = byId.get(p.male_id!); if (!f) continue;
    const e = estimates(p, seasonFor(seasons, f.species)); const who = `${f.name}${m ? ` × ${m.name}` : ''}`; const href = `/pairing/${p.id}`;
    const live = speciesInfo(f.species).repro === 'live';
    if (e.prelay && e.prelay >= t) add(e.prelay, { kind: 'prelay', text: `Pre-lay shed expected · ${who}`, href });
    if (!p.laid && e.lay && e.lay >= addDays(t, -30)) add(e.lay, { kind: 'lay', text: `${live ? 'Birth' : 'Lay'} expected · ${who}`, href });
    if (p.laid && e.hatch && e.hatch >= addDays(t, -30)) add(e.hatch, { kind: 'hatch', text: `Hatch expected · ${who}`, href });
  }
  for (const sp of [...new Set(own.map(a => a.species))]) {
    const sc = seasonFor(seasons, sp);
    if (sc.pair_start) add(nextYearly(sc.pair_start, t), { kind: 'season', text: `Pairing season starts · ${sp}`, href: '/settings' });
    if (sc.pause_from && sc.pause_to) {
      add(nextYearly(sc.pause_from, t), { kind: 'season', text: `Feeding pause starts · ${sp}`, href: '/settings' });
      add(nextYearly(addDays(`2001-${sc.pause_to}`, 1).slice(5), t), { kind: 'season', text: `Feeding starts again · ${sp}`, href: '/settings' });
    }
  }
  const cl = cleans(animals as any, events, seasons, t);
  const cleanDays = new Map<string, string[]>();
  for (const c of cl) (cleanDays.get(c.due) ?? cleanDays.set(c.due, []).get(c.due)!).push(c.animal.name);
  for (const [d, names] of cleanDays) add(d, { kind: 'clean', text: `Clean ${names.length}: ${names.sort((x, y) => x.localeCompare(y, undefined, { numeric: true })).join(', ')}`, href: '/cleaning' });

  // Treatment doses: the latest record of each course (see lib/health.ts), owned animals only.
  const latest = new Map<string, Dose>();
  for (const h of doses) { const k = `${h.animal_id}|${h.title.trim().toLowerCase()}`; const c = latest.get(k);
    if (!c || h.on_date > c.on_date || (h.on_date === c.on_date && h.created_at > c.created_at)) latest.set(k, h); }
  for (const h of latest.values()) { const a = byId.get(h.animal_id); if (h.due_on && a && isOwned(a)) add(h.due_on, { kind: 'dose', text: `${h.title.trim()} · ${a.name}`, href: `/animal/${a.id}` }); }

  const order: CalItem['kind'][] = ['dose', 'feed', 'clean', 'prelay', 'lay', 'hatch', 'season'];
  return [...out.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items: items.sort((x, y) => order.indexOf(x.kind) - order.indexOf(y.kind)) }));
}
