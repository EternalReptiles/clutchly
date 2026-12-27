// Account > Sales and purchases: every animal handed over or received through Clutchly (with the other person's name,
// licence and address, swapped in every handover), and sales made with a buyer PDF (lib/sales.ts). Each can have a
// price; totals for this financial year (1 July – 30 June) and calendar year. Copy as text or download as CSV.
// Kept even if the animal or the other account is deleted later.
import { useCallback, useState } from 'react';
import { Platform, ScrollView, Share, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { fmt, today } from '../lib/logic';
import { Btn, C, Card, DateField, Input, confirm, notify, s } from '../lib/ui';
import { allTransfers, licenceLines, type Transfer } from '../lib/transfers';
import { deleteSale, financialYear, listSales, money, parsePrice, recordPdfSale, setHandoverPrice, setSalePrice, totalBetween, type Sale } from '../lib/sales';
import { useCollection } from '../lib/derived';
import { saveTextFile, toCsv } from '../lib/saveFile';
import { APP_NAME } from '../lib/brand';

/** One line in the list: a handover (either way) or a PDF sale. */
type Entry = { key: string; day: string; dir: 'Sold' | 'Bought'; how: 'Handover' | 'Buyer PDF' | 'Added by hand'; animals: { id: string | null; name: string; species: string | null }[];
  other: string[]; otherLabel: string; price: number | null; priceText: string | null; transfer?: Transfer; sale?: Sale; note?: string };

function entries(rows: Transfer[], sales: Sale[], uid: string): Entry[] {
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

function recordsCsv(list: Entry[]) {
  return toCsv(['Date', 'Sold or bought', 'How', 'Animals', 'Species', 'Number of animals', 'Other person', 'Their licence and address', 'Price ($)', 'Price as written'],
    list.map(e => [e.day, e.dir, e.how, e.animals.map(a => a.name).join('; '), [...new Set(e.animals.map(a => a.species).filter(Boolean))].join('; '),
      e.animals.length, e.other[0] ?? '', e.other.slice(1).join(', '), e.price ?? '', e.priceText ?? '']));
}

export default function Records() {
  const r = useRouter(); const [list, setList] = useState<Entry[] | null>(null); const { animals } = useCollection();
  // Sold animals not in any sale or handover yet (sold before sales were recorded, or marked Sold on their page).
  const [adding, setAdding] = useState(''); const [addDay, setAddDay] = useState(today()); const [addBuyer, setAddBuyer] = useState(''); const [addPrice, setAddPrice] = useState('');
  const [editing, setEditing] = useState(''); const [val, setVal] = useState('');
  const load = useCallback(async () => {
    const { data } = await supabase.auth.getSession(); const uid = data.session?.user.id ?? '';
    try {
      const [rows, sales] = await Promise.all([allTransfers(), listSales().catch(() => [] as Sale[])]);
      setList(entries(rows, sales, uid));
    } catch (e: any) { notify('Could not load', e.message); setList([]); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!list) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  const recorded = new Set(list.flatMap(e => e.dir === 'Sold' ? e.animals.map(a => a.id) : []));
  const missing = animals.filter(a => a.status === 'Sold' && !recorded.has(a.id));
  const startAdd = (a: typeof animals[number]) => { setAdding(a.id); setAddDay(String((a as any).updated_at ?? '').slice(0, 10) || today()); setAddBuyer(''); setAddPrice(''); };
  const saveAdd = async (a: typeof animals[number]) => {
    if (addPrice.trim() && parsePrice(addPrice) == null) return notify('Type an amount', 'For example 450 or $1,200.');
    try { await recordPdfSale([{ id: a.id, name: a.name, species: a.species }], addDay, addBuyer.trim() ? { name: addBuyer.trim() } : null, addPrice, 'manual'); setAdding(''); load(); }
    catch (x: any) { notify('Couldn\'t add it', x.message); }
  };

  const savePrice = async (e: Entry) => {
    const p = val.trim() ? parsePrice(val) : null;
    if (val.trim() && p == null) return notify('Type an amount', 'For example 450 or $1,200.');
    try {
      if (e.sale) await setSalePrice(e.sale.id, p);
      else { const t = e.transfer!; await setHandoverPrice(t.code, e.day, { id: e.animals[0].id ?? '', name: e.animals[0].name, species: e.animals[0].species ?? '' }, p); }
      setEditing(''); load();
    } catch (x: any) { notify('Couldn\'t save the price', x.message); }
  };
  const remove = (e: Entry) => confirm('Remove this sale?', 'It comes off Sales and purchases. The animals stay marked Sold.', 'Remove',
    () => deleteSale(e.sale!.id).then(load, x => notify('Couldn\'t remove it', x.message)));

  const t = today(); const fy = financialYear(t); const year = t.slice(0, 4);
  const sum = (dir: Entry['dir'], from: string, to: string) => totalBetween(list.filter(e => e.dir === dir).map(e => ({ day: e.day, animals: e.animals.length, price: e.price })), from, to);
  const line = (label: string, from: string, to: string) => {
    const a = sum('Sold', from, to), b = sum('Bought', from, to);
    if (!a.animals && !b.animals) return null;
    return <View style={{ marginTop: 6 }}><Text style={{ color: C.ink, fontWeight: '700' }}>{label}</Text>
      {a.animals > 0 && <Text style={{ color: C.ink }}>Sold {a.animals} animal{a.animals === 1 ? '' : 's'} · {money(a.money)}{a.unpriced ? <Text style={s.mu}> ({a.unpriced} without a price)</Text> : null}</Text>}
      {b.animals > 0 && <Text style={{ color: C.ink }}>Bought {b.animals} animal{b.animals === 1 ? '' : 's'} · {money(b.money)}{b.unpriced ? <Text style={s.mu}> ({b.unpriced} without a price)</Text> : null}</Text>}</View>;
  };
  const text = () => list.map(e => [`${fmt(e.day)} · ${e.dir}: ${e.animals.map(a => a.name).join(', ')}${e.price != null ? ` · ${money(e.price)}` : ''}`,
    `${e.otherLabel}: ${e.other.join(', ') || 'not recorded'}`].join('\n')).join('\n\n');
  const shareAll = async () => {
    if (Platform.OS !== 'web') return Share.share({ message: text() });
    try { await (globalThis.navigator as any).clipboard.writeText(text()); notify('Copied', 'Paste it into a document or email.'); } catch { notify('Could not copy'); }
  };
  const csv = () => saveTextFile(`${APP_NAME} sales and purchases ${t}.csv`, recordsCsv(list), 'text/csv', 'public.comma-separated-values-text')
    .catch(e => notify('Couldn\'t save the file', String(e?.message ?? e)));

  return (<ScrollView style={s.page} keyboardShouldPersistTaps="handled">
    <Text style={s.mu}>Animals you've handed over or received with a handover link, and sales made with a buyer PDF (when you tick Mark them Sold).</Text>
    {list.length > 0 && <Card>{line(`This financial year (${fy.label})`, fy.from, fy.to)}{line(`This calendar year (${year})`, `${year}-01-01`, `${year}-12-31`)}
      {!line(`x`, fy.from, fy.to) && !line('x', `${year}-01-01`, `${year}-12-31`) && <Text style={s.mu}>No sales or purchases this year yet.</Text>}</Card>}
    {missing.length > 0 && <Card><Text style={s.h}>Sold, not in your records yet ({missing.length})</Text>
      <Text style={s.mu}>Marked Sold before sales were recorded here, or on their own page. Add each one with its date, buyer and price.</Text>
      {missing.map(a => <View key={a.id} style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: C.bd, paddingTop: 8 }}>
        <Text style={{ color: C.ink, fontWeight: '700' }}>{a.name} <Text style={s.mu}>· {a.species} · {a.sex}</Text></Text>
        {adding === a.id ? <>
          <DateField label="Date sold" value={addDay} onChange={v => setAddDay(v || today())} />
          <Input label="Buyer (optional)" value={addBuyer} onChangeText={setAddBuyer} />
          <Input label="Price (optional)" value={addPrice} onChangeText={setAddPrice} keyboardType="decimal-pad" placeholder="e.g. 450" />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}><Btn solid t="Add to records" onPress={() => saveAdd(a)} /><Btn t="Cancel" onPress={() => setAdding('')} /></View></>
        : <View style={{ marginTop: 4, alignSelf: 'flex-start' }}><Btn t="Add sale" onPress={() => startAdd(a)} /></View>}
      </View>)}</Card>}
    {!list.length && !missing.length && <Text style={[s.mu, { marginTop: 12 }]}>Nothing yet. Make a handover link on an animal's page when you sell one, or tick Mark them Sold when you make a buyer PDF.</Text>}
    {list.map(e => { const id = e.animals.length === 1 ? e.animals[0].id : null;
      return <Card key={e.key} onPress={id && editing !== e.key ? () => r.push(`/animal/${id}`) : undefined}>
        <Text style={s.mu}>{fmt(e.day)} · {e.dir}{e.how === 'Buyer PDF' ? ' · buyer PDF' : e.how === 'Added by hand' ? ' · added by hand' : ''}</Text>
        <Text style={s.h}>{e.animals.map(a => a.name).join(', ')}{e.animals.length === 1 && e.animals[0].species ? <Text style={s.mu}> · {e.animals[0].species}</Text> : null}</Text>
        <Text style={[s.mu, { marginTop: 4 }]}>{e.otherLabel}</Text>
        {e.other.length ? e.other.map((x, i) => <Text key={i} selectable style={{ color: C.ink }}>{x}</Text>) : <Text style={s.mu}>Not recorded</Text>}
        {e.note && <Text style={[s.mu, { marginTop: 4 }]}>{e.note}</Text>}
        {editing === e.key
          ? <View style={{ marginTop: 6 }}><Input label={e.animals.length > 1 ? `Price for all ${e.animals.length}` : 'Price'} value={val} onChangeText={setVal} keyboardType="decimal-pad" placeholder="e.g. 450" autoFocus />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}><Btn solid t="Save price" onPress={() => savePrice(e)} /><Btn t="Cancel" onPress={() => setEditing('')} /></View></View>
          : <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <Text style={{ color: C.ink, fontWeight: '700' }}>{e.price != null ? money(e.price) : ''}</Text>
            <Btn t={e.price != null ? 'Change price' : 'Add price'} onPress={() => { setVal(e.price != null ? String(e.price) : ''); setEditing(e.key); }} />
            {e.sale && <Btn t="Remove" onPress={() => remove(e)} />}</View>}
      </Card>; })}
    {list.length > 0 && <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
      <Btn t="Download CSV (Excel)" onPress={csv} /><Btn t={Platform.OS === 'web' ? 'Copy as text' : 'Share as text'} onPress={shareAll} /></View>}
    <View style={{ height: 60 }} /></ScrollView>);
}
