// Animals > Food stock: how many of each food you have (frozen rats, mice...). Feeds logged as Fed with that food take
// one off; adding stock can also go into Expenses. A warning shows on Overview when an item runs low.
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { today } from '../lib/logic';
import { useCollection } from '../lib/derived';
import { Btn, C, Card, Chips, Input, confirm, notify, s } from '../lib/ui';
import { addFood, deleteFood, isLow, listFood, setFood, type Food } from '../lib/food';
import { addExpense } from '../lib/expenses';
import { money, parsePrice } from '../lib/sales';

export default function FoodStock() {
  const { events } = useCollection();
  const [list, setList] = useState<Food[] | null | 'error'>(null); const [open, setOpen] = useState('');
  const [item, setItem] = useState(''); const [count, setCount] = useState(''); const [low, setLow] = useState(''); const [busy, setBusy] = useState(false);
  const [n, setN] = useState(''); const [cost, setCost] = useState(''); const [lowEdit, setLowEdit] = useState('');
  const load = useCallback(() => listFood().then(setList, () => setList('error')), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // Foods you've logged in feeds, to add as items with one tap.
  const logged = useMemo(() => { const c = new Map<string, number>();
    for (const e of events as any[]) if (e.kind === 'feed' && e.food?.trim()) c.set(e.food.trim(), (c.get(e.food.trim()) ?? 0) + 1);
    return [...c].sort((a, b) => b[1] - a[1]).map(([f]) => f).slice(0, 8); }, [events]);
  if (list === null) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  if (list === 'error') return <View style={s.page}><Text style={s.mu}>Food stock needs the internet. Try again when you're online.</Text></View>;
  const have = new Set(list.map(f => f.item.trim().toLowerCase()));
  const add = async () => {
    const c = parseInt(count || '0', 10), l = parseInt(low || '0', 10);
    if (!item.trim()) return notify('Name the food', 'Use the same words you type when you log a feed, e.g. medium rat.');
    if (isNaN(c) || c < 0 || isNaN(l) || l < 0) return notify('Counts are whole numbers');
    setBusy(true); try { await addFood(item, c, l); setItem(''); setCount(''); setLow(''); load(); } catch (e: any) { notify('Couldn\'t add it', e.message); } setBusy(false);
  };
  const restock = async (f: Food) => {
    const k = parseInt(n, 10); if (!k || k < 1) return notify('How many did you get?');
    const c = cost.trim() ? parsePrice(cost) : null; if (cost.trim() && c == null) return notify('Type the cost', 'For example 45 or $120.');
    try { await setFood(f.id, { count: f.count + k });
      if (c != null) await addExpense({ spent_on: today(), amount: c, category: 'Food', note: `${k} × ${f.item}` });
      setN(''); setCost(''); setOpen(''); load(); if (c != null) notify('Added', `${k} ${f.item}, and ${money(c)} to Expenses.`); }
    catch (e: any) { notify('Couldn\'t save', e.message); }
  };
  const setLowAt = async (f: Food) => { const l = parseInt(lowEdit || '0', 10); if (isNaN(l) || l < 0) return notify('A whole number');
    try { await setFood(f.id, { low_at: l }); setOpen(''); load(); } catch (e: any) { notify('Couldn\'t save', e.message); } };
  return (<ScrollView style={s.page} keyboardShouldPersistTaps="handled">
    <Text style={s.mu}>When you log a feed as Fed with a food named exactly like an item here, one comes off. Refused and not-offered feeds don't count.</Text>
    {list.map(f => <Card key={f.id}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={[s.h, { flex: 1 }]}>{f.item}</Text>
        <Text style={{ color: isLow(f) ? C.bad : C.ink, fontSize: 22, fontWeight: '700' }} accessibilityLabel={`${f.count} left`}>{f.count}</Text></View>
      {isLow(f) && <Text style={{ color: C.bad }}>Running low (warning at {f.low_at})</Text>}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        <Btn t="− 1" onPress={() => setFood(f.id, { count: Math.max(0, f.count - 1) }).then(load, e => notify('Couldn\'t save', e.message))} />
        <Btn t="+ 1" onPress={() => setFood(f.id, { count: f.count + 1 }).then(load, e => notify('Couldn\'t save', e.message))} />
        <Btn solid={open !== f.id} t="Add stock" onPress={() => { setOpen(open === f.id ? '' : f.id); setN(''); setCost(''); setLowEdit(String(f.low_at || '')); }} />
        <Btn t="Delete" onPress={() => confirm(`Delete ${f.item}?`, 'Feeds already logged stay as they are.', 'Delete', () => deleteFood(f.id).then(load, e => notify('Couldn\'t delete', e.message)))} /></View>
      {open === f.id && <View style={{ marginTop: 8 }}>
        <Input label="How many you got" value={n} onChangeText={setN} keyboardType="number-pad" autoFocus />
        <Input label="Cost (optional, goes into Expenses)" value={cost} onChangeText={setCost} keyboardType="decimal-pad" placeholder="e.g. 120" />
        <View style={{ marginTop: 6, alignSelf: 'flex-start' }}><Btn solid t="Add to stock" onPress={() => restock(f)} /></View>
        <Input label="Warn me when down to" value={lowEdit} onChangeText={setLowEdit} keyboardType="number-pad" placeholder="e.g. 10 (0: no warning)" />
        <View style={{ marginTop: 6, alignSelf: 'flex-start' }}><Btn t="Save warning" onPress={() => setLowAt(f)} /></View></View>}
    </Card>)}
    <Card><Text style={s.h}>Add a food</Text>
      {logged.filter(x => !have.has(x.toLowerCase())).length > 0 && <><Text style={s.mu}>Foods in your feed log:</Text>
        <Chips opts={logged.filter(x => !have.has(x.toLowerCase()))} v={item} on={setItem} /></>}
      <Input label="Food" value={item} onChangeText={setItem} placeholder="e.g. medium rat" />
      <Input label="How many you have" value={count} onChangeText={setCount} keyboardType="number-pad" />
      <Input label="Warn me when down to (optional)" value={low} onChangeText={setLow} keyboardType="number-pad" placeholder="e.g. 10" />
      <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Btn solid disabled={busy} t={busy ? 'Adding…' : 'Add food'} onPress={add} /></View></Card>
    <View style={{ height: 60 }} /></ScrollView>);
}
