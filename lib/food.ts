// Food stock (migration 038): how many of each food you have. A feed logged as Fed with a food matching an item's name
// takes one off on the server (so offline feeds count when they sync). Online only.
import { supabase } from './supabase';

export type Food = { id: string; item: string; count: number; low_at: number; updated_at: string };
export const isLow = (f: Pick<Food, 'count' | 'low_at'>) => f.low_at > 0 && f.count <= f.low_at;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** The stock item a feed's food would come off, if any. */
export const stockFor = (list: Pick<Food, 'item'>[], food: string) => food.trim() ? list.find(f => same(f.item, food)) : undefined;

export async function listFood(): Promise<Food[]> {
  const r = await supabase.from('food_stock').select('*').order('item');
  if (r.error) throw new Error(r.error.message);
  return r.data as Food[];
}
export async function addFood(item: string, count: number, lowAt: number) {
  const r = await supabase.from('food_stock').insert({ item: item.trim(), count, low_at: lowAt });
  if (r.error) throw new Error(/food_stock_item|duplicate/.test(r.error.message) ? 'You already have that food. Change its count instead.' : r.error.message);
}
export async function setFood(id: string, patch: Partial<Pick<Food, 'count' | 'low_at' | 'item'>>) {
  const r = await supabase.from('food_stock').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
export async function deleteFood(id: string) {
  const r = await supabase.from('food_stock').delete().eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
