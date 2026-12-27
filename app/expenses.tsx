// Account > Sales and purchases > Expenses: add what you spend (food, enclosures, power, vet...), see this financial
// year by category, and download a CSV. Profit shows on Sales and purchases.
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { fmt, today } from '../lib/logic';
import { Btn, C, Card, Chips, DateField, Input, Label, confirm, notify, s } from '../lib/ui';
import { EXPENSE_CATEGORIES, addExpense, deleteExpense, listExpenses, spentBetween, type Expense } from '../lib/expenses';
import { financialYear, money, parsePrice } from '../lib/sales';
import { saveTextFile, toCsv } from '../lib/saveFile';
import { APP_NAME } from '../lib/brand';

export default function Expenses() {
  const [list, setList] = useState<Expense[] | null | 'error'>(null); const [showAll, setShowAll] = useState(false);
  const [day, setDay] = useState(today()); const [amount, setAmount] = useState(''); const [cat, setCat] = useState('Food'); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(() => listExpenses().then(setList, () => setList('error')), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (list === null) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  if (list === 'error') return <View style={s.page}><Text style={s.mu}>Expenses need the internet. Try again when you're online.</Text></View>;
  const save = async () => {
    const n = parsePrice(amount); if (n == null) return notify('Type an amount', 'For example 45 or $1,200.');
    setBusy(true);
    try { await addExpense({ spent_on: day, amount: n, category: cat, note: note.trim() || null }); setAmount(''); setNote(''); load(); }
    catch (e: any) { notify('Couldn\'t save', e.message); }
    setBusy(false);
  };
  const fy = financialYear(today()); const x = spentBetween(list, fy.from, fy.to);
  const shown = showAll ? list : list.slice(0, 30);
  const csv = () => saveTextFile(`${APP_NAME} expenses ${today()}.csv`, toCsv(['Date', 'Category', 'Amount ($)', 'Note'], list.map(e => [e.spent_on, e.category, e.amount, e.note ?? ''])),
    'text/csv', 'public.comma-separated-values-text').catch(e => notify('Couldn\'t save the file', String(e?.message ?? e)));
  return (<ScrollView style={s.page} keyboardShouldPersistTaps="handled">
    <Card><Text style={s.h}>Add an expense</Text>
      <Input label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="e.g. 45" />
      <Label t="What for" /><Chips opts={EXPENSE_CATEGORIES} v={cat} on={setCat} />
      <DateField label="Date" value={day} onChange={v => setDay(v || today())} />
      <Input label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. 50 weaner rats" />
      <View style={{ marginTop: 10, alignSelf: 'flex-start' }}><Btn solid disabled={busy} t={busy ? 'Saving…' : 'Add expense'} onPress={save} /></View></Card>
    <Card><Text style={s.h}>This financial year ({fy.label})</Text>
      <Text style={{ color: C.ink, fontWeight: '700', marginTop: 4 }}>Spent {money(x.total)}</Text>
      {x.byCategory.map(c => <Text key={c.category} style={{ color: C.ink }}>{c.category}: {money(c.total)}</Text>)}
      {!x.count && <Text style={s.mu}>Nothing this financial year yet.</Text>}</Card>
    {shown.map(e => <Card key={e.id}>
      <Text style={s.mu}>{fmt(e.spent_on)} · {e.category}</Text>
      <Text style={{ color: C.ink, fontWeight: '700' }}>{money(e.amount)}{e.note ? <Text style={{ fontWeight: '400' }}> · {e.note}</Text> : null}</Text>
      <View style={{ marginTop: 6, alignSelf: 'flex-start' }}><Btn t="Delete" onPress={() => confirm('Delete this expense?', `${money(e.amount)} on ${fmt(e.spent_on)}`, 'Delete', () => deleteExpense(e.id).then(load, er => notify('Couldn\'t delete', er.message)))} /></View>
    </Card>)}
    {list.length > shown.length && <View style={{ marginTop: 8 }}><Btn t={`Show all (${list.length})`} onPress={() => setShowAll(true)} /></View>}
    {list.length > 0 && <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Btn t="Download CSV (Excel)" onPress={csv} /></View>}
    <View style={{ height: 60 }} /></ScrollView>);
}
