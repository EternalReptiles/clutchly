// Family tree (pure; tests/lineage.test.mjs): parents and grandparents from mother_id / father_id, clutchmates
// (same pairing, or the same two parents) and offspring. Parents outside your collection are unknown ("?").
type Kin = { id: string; name: string; mother_id?: string | null; father_id?: string | null; pairing_id?: string | null };

export type Tree<A extends Kin> = { mother?: A; father?: A; mm?: A; mf?: A; fm?: A; ff?: A };
export function pedigree<A extends Kin>(animals: A[], a: Kin): Tree<A> {
  const by = new Map(animals.map(x => [x.id, x])); const get = (id?: string | null) => (id ? by.get(id) : undefined);
  const mother = get(a.mother_id), father = get(a.father_id);
  return { mother, father, mm: get(mother?.mother_id), mf: get(mother?.father_id), fm: get(father?.mother_id), ff: get(father?.father_id) };
}
const byName = (x: Kin, y: Kin) => String(x.name).localeCompare(String(y.name), undefined, { numeric: true });
/** Clutchmates: from the same pairing, or with the same mother and father (both known). */
export const siblings = <A extends Kin>(animals: A[], a: Kin) => animals.filter(x => x.id !== a.id && (
  (a.pairing_id && x.pairing_id === a.pairing_id) || (a.mother_id && a.father_id && x.mother_id === a.mother_id && x.father_id === a.father_id))).sort(byName);
export const offspringOf = <A extends Kin>(animals: A[], id: string) => animals.filter(x => x.mother_id === id || x.father_id === id).sort(byName);

const pair = (m?: Kin, f?: Kin) => `${m?.name ?? '?'} × ${f?.name ?? '?'}`;
/** "Mother's side: A × B. Father's side: C × D", leaving out a side with neither grandparent known; '' if none. */
export function grandparentsText(t: Tree<Kin>) {
  return [t.mm || t.mf ? `Mother's side: ${pair(t.mm, t.mf)}` : '', t.fm || t.ff ? `Father's side: ${pair(t.fm, t.ff)}` : ''].filter(Boolean).join('. ');
}
