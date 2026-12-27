// Cleaning reminders (pure; tests/cleaning.test.mjs): how often each enclosure gets a full clean (the animal's own
// setting, or its species routine on the Season tab), when it was last cleaned (a "clean" entry), and which are due.
import { addDays, isOwned, seasonFor, type Season } from './logic';

type A = { id: string; name: string; species: string; status: string; clean_every?: number | null };
type E = { animal_id: string; kind: string; on_date: string };
export const cleanEvery = (a: A, seasons: Season[]) => a.clean_every ?? seasonFor(seasons, a.species).clean_every ?? null;
/** Owned animals with a cleaning interval: when last cleaned (null: never logged) and when next due (never cleaned: today). */
export function cleans(animals: A[], events: E[], seasons: Season[], today: string) {
  const last = new Map<string, string>();
  for (const e of events) if (e.kind === 'clean' && (!last.has(e.animal_id) || e.on_date > last.get(e.animal_id)!)) last.set(e.animal_id, e.on_date);
  return animals.filter(isOwned).flatMap(a => { const every = cleanEvery(a, seasons); if (!every) return [];
    const l = last.get(a.id) ?? null; const due = l ? addDays(l, every) : today;
    return [{ animal: a, every, last: l, due, isDue: due <= today }]; })
    .sort((x, y) => x.due.localeCompare(y.due) || x.animal.name.localeCompare(y.animal.name, undefined, { numeric: true }));
}
