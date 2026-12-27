// Sales and purchases (migration 032): prices, and sales made with a buyer PDF. Handovers come from transfers; a
// handover's price is a sales row with ref = its code. Online only, like handovers.
import { supabase } from './supabase';

export type SaleAnimal = { id: string; name: string; species: string };
export type Sale = { id: string; kind: 'pdf' | 'handover' | 'manual'; ref: string | null; sold_on: string; animals: SaleAnimal[];
  buyer: { name?: string; licence?: string; expires?: string | null; address?: string } | null; price: number | null; price_text: string | null };

/** The first amount in what was typed: "$1,200" → 1200, "$900 for all 3" → 900, "" → null. */
export function parsePrice(t: string | null | undefined): number | null {
  const m = String(t ?? '').replace(/,(?=\d{3}\b)/g, '').match(/\d+(?:\.\d{1,2})?/);
  return m ? Math.round(parseFloat(m[0]) * 100) / 100 : null;
}
export const money = (n: number) => `$${n.toLocaleString('en-AU', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export async function listSales(): Promise<Sale[]> {
  const r = await supabase.from('sales').select('id,kind,ref,sold_on,animals,buyer,price,price_text').order('sold_on', { ascending: false });
  if (r.error) throw new Error(r.error.message);
  return (r.data as any[]).map(x => ({ ...x, price: x.price == null ? null : Number(x.price) }));
}
export async function recordPdfSale(animals: SaleAnimal[], soldOn: string, buyer: Sale['buyer'], priceText: string, kind: 'pdf' | 'manual' = 'pdf') {
  const r = await supabase.from('sales').insert({ kind, sold_on: soldOn, animals, buyer, price: parsePrice(priceText), price_text: priceText.trim() || null });
  if (r.error) throw new Error(r.error.message);
}
/** A handover's price (null clears it). */
export async function setHandoverPrice(code: string, soldOn: string, animal: SaleAnimal, price: number | null) {
  const r = await supabase.from('sales').upsert({ kind: 'handover', ref: code, sold_on: soldOn, animals: [animal], price, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,ref' });
  if (r.error) throw new Error(r.error.message);
}
export async function setSalePrice(id: string, price: number | null) {
  const r = await supabase.from('sales').update({ price, updated_at: new Date().toISOString() }).eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
export async function deleteSale(id: string) {
  const r = await supabase.from('sales').delete().eq('id', id);
  if (r.error) throw new Error(r.error.message);
}

/** Australian financial year (1 July – 30 June) containing a date: its first and last day. */
export function financialYear(day: string): { from: string; to: string; label: string } {
  const y = +day.slice(0, 4), start = +day.slice(5, 7) >= 7 ? y : y - 1;
  return { from: `${start}-07-01`, to: `${start + 1}-06-30`, label: `${start}–${String(start + 1).slice(2)}` };
}
/** Animals sold and money taken between two dates (inclusive), from [date, animals, price] entries. */
export function totalBetween(entries: { day: string; animals: number; price: number | null }[], from: string, to: string) {
  const inside = entries.filter(e => e.day >= from && e.day <= to);
  return { animals: inside.reduce((n, e) => n + e.animals, 0), money: inside.reduce((n, e) => n + (e.price ?? 0), 0),
    unpriced: inside.filter(e => e.price == null).length };
}
