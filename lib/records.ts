// The Sales and purchases list (app/records.tsx), shared with the licence record report (app/record-report.tsx):
// handovers either way and sales made with a buyer PDF or added by hand.
import { fmt } from './logic';
import { licenceLines, type Transfer } from './transfers';
import type { Sale } from './sales';

/** One line in the list: a handover (either way) or a PDF sale. */
export type Entry = { key: string; day: string; dir: 'Sold' | 'Bought'; how: 'Handover' | 'Buyer PDF' | 'Added by hand'; animals: { id: string | null; name: string; species: string | null }[];
  other: string[]; otherLabel: string; price: number | null; priceText: string | null; transfer?: Transfer; sale?: Sale; note?: string };

export function entries(rows: Transfer[], sales: Sale[], uid: string): Entry[] {
  const priceOf = new Map(sales.filter(x => x.kind === 'handover' && x.ref).map(x => [x.ref!, x]));
  const hand: Entry[] = rows.map(t => {
    const out = t.seller_id === uid || t.accepted_by !== uid; const other = out ? t.buyer_licence : t.seller_licence; const p = priceOf.get(t.code);
    return { key: t.code, day: t.accepted_at!.slice(0, 10), dir: out ? 'Sold' : 'Bought', how: 'Handover',
      animals: [{ id: out ? t.animal_id : t.new_animal_id, name: t.animal_name ?? 'Animal', species: t.species }],
      otherLabel: out ? 'Buyer' : 'Seller',
      other: other ? licenceLines(other) : [!out && t.from_name ? `${t.from_name} (no licence details: handed over before they were required)` : 'No licence details (handed over before they were required)'],
      price: p?.price ?? null, priceText: null, transfer: t,
      note: (out ? t.seller_licence : t.buyer_licence) ? `They received your details (licence ${(out ? t.seller_licence : t.buyer_licence)!.licence_no ?? ''}).` : undefined };
  });
  const pdf: Entry[] = sales.filter(x => x.kind !== 'handover').map(x => ({ key: x.id, day: x.sold_on, dir: 'Sold', how: x.kind === 'pdf' ? 'Buyer PDF' : 'Added by hand',
    animals: x.animals.map(a => ({ id: a.id, name: a.name, species: a.species })), otherLabel: 'Buyer',
    other: x.buyer ? [x.buyer.name, x.buyer.licence && `Licence ${x.buyer.licence}`, x.buyer.expires && `Licence expires ${fmt(x.buyer.expires)}`, x.buyer.address].filter(Boolean) as string[] : [],
    price: x.price, priceText: x.price_text, sale: x }));
  return [...hand, ...pdf].sort((a, b) => b.day.localeCompare(a.day));
}

