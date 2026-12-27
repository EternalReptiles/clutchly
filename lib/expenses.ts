// Expenses (migration 036): what you spend on the collection, so Sales and purchases can show profit. Online only.
import { supabase } from './supabase';

export const EXPENSE_CATEGORIES = ['Food', 'Enclosures and equipment', 'Heating and power', 'Vet', 'Licences and fees', 'Animals (not through Clutchly)', 'Other'];
export type Expense = { id: string; spent_on: string; amount: number; category: string; note: string | null; created_at: string };

export async function listExpenses(): Promise<Expense[]> {
  const r = await supabase.from('expenses').select('*').order('spent_on', { ascending: false }).order('created_at', { ascending: false });
  if (r.error) throw new Error(r.error.message);
  return (r.data as any[]).map(x => ({ ...x, amount: Number(x.amount) }));
}
export async function addExpense(e: { spent_on: string; amount: number; category: string; note: string | null }) {
  const r = await supabase.from('expenses').insert(e);
  if (r.error) throw new Error(r.error.message);
}
export async function deleteExpense(id: string) {
  const r = await supabase.from('expenses').delete().eq('id', id);
  if (r.error) throw new Error(r.error.message);
}
/** Money spent between two dates (inclusive), with a total per category, biggest first. */
export function spentBetween(list: Pick<Expense, 'spent_on' | 'amount' | 'category'>[], from: string, to: string) {
  const inside = list.filter(e => e.spent_on >= from && e.spent_on <= to); const by = new Map<string, number>();
  for (const e of inside) by.set(e.category, (by.get(e.category) ?? 0) + e.amount);
  const round = (n: number) => Math.round(n * 100) / 100;
  return { total: round(inside.reduce((n, e) => n + e.amount, 0)), count: inside.length,
    byCategory: [...by].map(([category, total]) => ({ category, total: round(total) })).sort((a, b) => b.total - a.total) };
}
