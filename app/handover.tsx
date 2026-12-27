// Hand over several (seller): pick the animals going to one buyer, then either make one link for them all (the buyer
// uses the app; share it, then approve or decline their request for the lot) or one PDF of their records (they don't). /handover lists open bulk links and starts a new one;
// /handover?batch=CODE shows one link. Needs a connection (the handovers live on the server). Migration 027.
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fmt, today } from '../lib/logic';
import { useCollection } from '../lib/derived';
import { useMorphs } from '../lib/useGenes';
import { syncFresh, update } from '../lib/store';
import { Btn, C, Check, Chips, DateField, Input, confirm, notify, s } from '../lib/ui';
import { NO_LICENCE_TEXT, makeBuyerPdf } from '../lib/buyerPdf';
import { BuyerFormsCard } from '../lib/BuyerFormsCard';
import { recordPdfSale } from '../lib/sales';
import { Loading } from '../lib/Brand';
import { FROM_KEY, SWAP_TEXT, approveBatch, batchTransfers, cancelBatch, claimLink, createBatch, declineBatch, getLicence, licenceComplete,
  licenceLines, openBatches, shareBatchLink, showCode, type Licence, type Transfer } from '../lib/transfers';

const ALL = 'All species';
const LINK = 'Link (buyer uses Clutchly)', PDF = 'PDF (buyer doesn\'t)'; type Mode = typeof LINK | typeof PDF;

export default function BulkHandover() {
  const { batch } = useLocalSearchParams<{ batch?: string }>();
  return (<><Stack.Screen options={{ title: 'Hand over several' }} />{batch ? <BatchStatus code={batch} /> : <NewBatch />}</>);
}

function NewBatch() {
  const r = useRouter(); const { ready, animals } = useCollection(); const morphs = useMorphs();
  const [open, setOpen] = useState<{ batch: string; items: Transfer[] }[] | null>(null);
  const [lic, setLic] = useState<Licence | null | undefined | 'error'>(undefined);
  const [picked, setPicked] = useState<Set<string>>(new Set()); const [sp, setSp] = useState(ALL); const [q, setQ] = useState('');
  const [mode, setMode] = useState<Mode>(LINK);
  const [from, setFrom] = useState(''); const [notes, setNotes] = useState(false); const [busy, setBusy] = useState(false);
  // Buyer PDF (buyer doesn't use the app): their details, all optional.
  const [buyer, setBuyer] = useState(''); const [licNo, setLicNo] = useState(''); const [licExp, setLicExp] = useState<string | null>(null); const [addr, setAddr] = useState('');
  const [day, setDay] = useState(today()); const [price, setPrice] = useState(''); const [markSold, setMarkSold] = useState(false);
  useFocusEffect(useCallback(() => {
    openBatches().then(setOpen, () => setOpen([]));
    getLicence().then(setLic, () => setLic('error'));
    AsyncStorage.getItem(FROM_KEY).then(v => v && setFrom(f => f || v), () => {});
  }, []));
  const rows = useMemo(() => animals.filter(a => a.status !== 'Sold'), [animals]);
  const species = [...new Set(rows.map(a => a.species))].sort();
  const shown = rows.filter(a => (sp === ALL || a.species === sp) && (!q.trim() || `${a.name} ${morphs[a.id] ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())));
  const toggle = (id: string) => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const n = picked.size, many = `${n} animal${n === 1 ? '' : 's'}`;
  const make = async () => {
    setBusy(true);
    try {
      const code = await createBatch([...picked], from.trim(), notes); AsyncStorage.setItem(FROM_KEY, from.trim()).catch(() => {});
      r.replace(`/handover?batch=${code}`);
    } catch (e: any) { notify('Could not make the link', e.message); }
    setBusy(false);
  };
  const makePdf = async () => {
    setBusy(true);
    try {
      // In the order shown on screen.
      const ids = rows.filter(a => picked.has(a.id)).map(a => a.id);
      const x = await makeBuyerPdf(ids, morphs, { name: buyer, licence: licNo, expires: licExp, address: addr, day, price, includeNotes: notes });
      let saved = true;
      if (markSold) {
        for (const id of ids) update('animals', id, { status: 'Sold' }); setPicked(new Set());
        // Also kept in Sales and purchases, with the price.
        const sold = ids.map(id => animals.find(a => a.id === id)!).filter(Boolean).map(a => ({ id: a.id, name: a.name, species: a.species }));
        await recordPdfSale(sold, day, { name: buyer.trim(), licence: licNo.trim(), expires: licExp, address: addr.trim() }, price).catch(() => { saved = false; });
      }
      notify('PDF made', `${ids.length === 1 ? 'The record' : `Records for ${ids.length} animals`}${markSold ? `, and ${ids.length === 1 ? 'it\'s' : 'they\'re'} marked Sold` : ''}.${x.licence ? '' : ` ${NO_LICENCE_TEXT}`}`
        + (saved ? '' : ' The sale couldn\'t be added to Sales and purchases (no connection).'));
    } catch (e: any) { notify('Couldn\'t make the PDF', String(e?.message ?? e)); }
    setBusy(false);
  };
  const linkReady = mode === LINK && licenceComplete(lic === 'error' ? null : lic);
  if (!ready) return <Loading />;
  return (<View style={{ flex: 1, backgroundColor: C.bg }}><ScrollView style={s.page} keyboardShouldPersistTaps="handled">
    {open && open.length > 0 && <>
      <Text style={s.h}>Open links</Text>
      {open.map(b => { const req = b.items.find(t => t.requested_by && !t.accepted_at); const done = b.items.filter(t => t.accepted_at).length;
        return (<Pressable key={b.batch} onPress={() => r.push(`/handover?batch=${b.batch}`)} accessibilityRole="button" style={s.card}>
          <Text style={{ color: C.ink, fontWeight: '700' }}>{b.items.length} animals · {showCode(b.batch)}</Text>
          <Text style={req ? { color: C.ink } : s.mu}>{req ? `${req.buyer_licence?.full_name ?? 'Someone'} has asked for them. Tap to approve.`
            : done ? `${done} of ${b.items.length} handed over` : `Waiting for the buyer · expires ${fmt(b.items[0].expires_at.slice(0, 10))}`}</Text></Pressable>); })}
      <Text style={[s.h, { marginTop: 14 }]}>New handover</Text></>}
    <Text style={s.mu}>Pick the animals going to one buyer.</Text>
    <Chips opts={[LINK, PDF]} v={mode} on={v => setMode(v as Mode)} />
    <Text style={[s.mu, { marginTop: 4 }]}>{mode === LINK
      ? 'They get one link, ask for them all at once, and you approve them together. Each gets its own copy with its history, genes and photos, and yours are marked Sold.'
      : 'One PDF with a page (or more) per animal: details, genes, parents, photo, your licence details and its whole feeding, shed and weight history, to print or send.'}</Text>
    {mode === LINK && (lic === undefined ? <Text style={[s.mu, { marginTop: 8 }]}>Checking your licence details…</Text>
      : lic === 'error' ? <Text style={{ color: C.bad, marginTop: 8 }}>No connection. Links need the internet; try again when you're online, or make a PDF.</Text>
      : !licenceComplete(lic) ? <View style={{ marginTop: 8 }}>
          <Text style={{ color: C.ink }}>First, add your full name, wildlife licence number and address. {SWAP_TEXT}</Text>
          <View style={{ marginTop: 8 }}><Btn solid t="Add my licence details" onPress={() => r.push('/licence')} /></View></View> : null)}
    {(mode === PDF || linkReady) && <>
      <Input label="Search" value={q} onChangeText={setQ} placeholder="ID or genes" />
      {species.length > 1 && <Chips opts={[ALL, ...species]} v={sp} on={setSp} />}
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        <Btn t={`Select all shown (${shown.length})`} onPress={() => setPicked(p => new Set([...p, ...shown.map(a => a.id)]))} />
        {n > 0 && <Btn t="Clear" onPress={() => setPicked(new Set())} />}</View>
      {shown.map(a => { const on = picked.has(a.id);
        return (<Pressable key={a.id} onPress={() => toggle(a.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={a.name}
          style={[s.card, { flexDirection: 'row', alignItems: 'center', gap: 10 }, on && { borderColor: C.ink, borderWidth: 2 }]}>
          <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.ink, backgroundColor: on ? C.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {on && <Text style={{ color: C.bg, fontWeight: '800' }}>✓</Text>}</View>
          <View style={{ flex: 1 }}><Text style={{ color: C.ink, fontWeight: '700' }}>{a.name}</Text>
            {morphs[a.id] ? <Text style={{ color: C.ink }}>{morphs[a.id]}</Text> : null}
            <Text style={s.mu}>{a.species} · {a.sex}{a.dob ? ` · ${fmt(a.dob)}` : ''}</Text></View></Pressable>); })}
      {mode === LINK ? <>
        <Input label="Your name or business (shown to the buyer)" value={from} onChangeText={setFrom} placeholder="e.g. your business name" />
        <Check on={notes} set={setNotes} t="Include my notes (otherwise only the records are sent)" />
        <Text style={[s.mu, { marginTop: 8 }]}>{SWAP_TEXT}</Text></>
      : <>
        <Text style={[s.h, { marginTop: 14, fontSize: 16 }]}>Buyer (optional)</Text>
        <Text style={s.mu}>Left empty, the PDF has lines to write them in.</Text>
        <Input label="Buyer's name" value={buyer} onChangeText={setBuyer} />
        <Input label="Buyer's licence number" value={licNo} onChangeText={setLicNo} />
        <DateField optional label="Buyer's licence expiry (optional)" value={licExp} onChange={setLicExp} />
        <Input label="Buyer's address" value={addr} onChangeText={setAddr} />
        <BuyerFormsCard onUse={x => { setBuyer(x.name); setLicNo(x.licence); setLicExp(x.expires); setAddr(x.address); }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><DateField label="Date of sale" value={day} onChange={v => setDay(v || today())} /></View>
          <View style={{ flex: 1 }}><Input label="Price (optional)" value={price} onChangeText={setPrice} placeholder={n > 1 ? `e.g. $900 for all ${n}` : 'e.g. $450'} /></View></View>
        <Check on={notes} set={setNotes} t="Include my notes" />
        <Check on={markSold} set={setMarkSold} t="Mark them Sold (and add the sale to Sales and purchases)" /></>}
    </>}
    <View style={{ height: 90 }} /></ScrollView>
    {(mode === PDF || linkReady) && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, paddingBottom: 24, backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.bd }}>
      {mode === LINK
        ? <Btn solid disabled={!n || busy} onPress={make} t={busy ? 'Making link…' : n ? `Make one link for ${many}` : 'Pick animals'} />
        : <Btn solid disabled={!n || busy} onPress={makePdf} t={busy ? 'Making PDF…' : n ? `Make PDF for ${many}` : 'Pick animals'} />}</View>}
  </View>);
}

function BatchStatus({ code }: { code: string }) {
  const r = useRouter();
  const [items, setItems] = useState<Transfer[] | null | undefined>(undefined); const [busy, setBusy] = useState('');
  const load = useCallback(() => batchTransfers(code).then(x => setItems(x ?? null)), [code]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (items === undefined) return <Loading />;
  if (items === null) return <View style={s.page}><Text style={s.mu}>No connection. Handovers need the internet; try again when you're online.</Text></View>;
  const live = items.filter(t => !t.accepted_at && t.expires_at > new Date().toISOString());
  if (!items.length || (!live.length && !items.some(t => t.accepted_at))) return <View style={s.page}><Text style={s.h}>Link not found</Text>
    <Text style={s.mu}>It was cancelled or has expired. You can make a new one.</Text><View style={{ marginTop: 10 }}><Btn t="New link" onPress={() => r.replace('/handover')} /></View></View>;
  const req = live.filter(t => t.requested_by); const buyer = req[0]?.buyer_licence; const done = items.filter(t => t.accepted_at);
  const share = async () => {
    const x = await shareBatchLink(live.length, code);
    if (x === 'copied') notify('Link copied', 'Paste it into a message to the buyer.');
    else if (x === 'failed') notify('Couldn\'t share the link', 'Copy the link shown above instead, or tell the buyer the code.');
  };
  const approve = async () => {
    setBusy(`Handing over 0 of ${req.length}…`);
    const x = await approveBatch(req, n => setBusy(`Handing over ${n} of ${req.length}…`));
    setBusy(''); await load(); syncFresh();
    if (x.error) notify(x.done ? `Handed over ${x.done} of ${req.length}` : 'Couldn\'t hand them over', `${x.error}${x.done ? ' Tap Approve again for the rest.' : ''}`);
    else notify('Handed over', `${x.done} animal${x.done === 1 ? ' is' : 's are'} in ${buyer?.full_name ?? 'the buyer'}'s collection${x.photos ? ` with ${x.photos} photo${x.photos === 1 ? '' : 's'}` : ''}, and marked Sold here.`
      + (x.photosFailed ? ` ${x.photosFailed} photo${x.photosFailed === 1 ? '' : 's'} couldn't be copied.` : ''));
  };
  const decline = () => confirm('Decline this request?', `${buyer?.full_name ?? 'They'} won't get these animals. The link works again for someone else, or you can cancel it.`, 'Decline',
    async () => { try { await declineBatch(code); await load(); } catch (e: any) { notify('Couldn\'t decline', e.message); } });
  const cancel = () => confirm('Cancel this link?', 'The buyer won\'t be able to use it. Animals already handed over stay handed over.', 'Cancel link',
    async () => { try { await cancelBatch(code); r.replace('/handover'); } catch (e: any) { notify('Could not cancel', e.message); } });

  return (<ScrollView style={s.page}>
    {req.length > 0 ? <View style={s.card}>
        <Text style={s.h}>{buyer?.full_name ?? 'Someone'} has asked for {req.length === live.length ? `all ${req.length}` : req.length}</Text>
        <Text style={s.mu}>Check this is your buyer before approving. Approving gives them their own copies with records and photos, sends them your licence details, and marks these Sold here.</Text>
        {buyer && <View style={{ marginTop: 4 }}>{licenceLines(buyer).map((l, i) => <Text key={i} selectable style={{ color: C.ink }}>{l}</Text>)}</View>}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <Btn solid disabled={!!busy} t={busy || `Approve ${req.length}`} onPress={approve} /><Btn disabled={!!busy} t="Decline" onPress={decline} /></View></View>
    : live.length > 0 ? <View style={s.card}>
        <Text style={s.h}>Waiting for the buyer</Text>
        <Text style={s.mu}>Send them this link. It works once and expires {fmt(live[0].expires_at.slice(0, 10))}. When they ask for the animals, you'll see their name, licence and address here (and on Overview) to approve.</Text>
        <Text selectable style={{ color: C.ink, fontWeight: '700', fontSize: 20, marginTop: 8, letterSpacing: 1 }} accessibilityLabel={`Handover code ${showCode(code)}`}>{showCode(code)}</Text>
        <Text selectable style={[s.mu, { marginTop: 2 }]}>{claimLink(code)}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}><Btn solid t="Share link" onPress={share} /><Btn t="Cancel link" onPress={cancel} /></View></View>
    : <View style={s.card}><Text style={s.h}>All handed over</Text>
        <Text style={s.mu}>{done.length} animal{done.length === 1 ? '' : 's'} went to {done[0]?.buyer_licence?.full_name ?? 'the buyer'} on {fmt(done[0].accepted_at!.slice(0, 10))}. Their details are on each animal's page and in Account › Sales and purchases.</Text></View>}
    <Text style={[s.h, { marginTop: 14 }]}>Animals ({items.length})</Text>
    {items.map(t => <Pressable key={t.code} onPress={() => t.animal_id && r.push(`/animal/${t.animal_id}`)} accessibilityRole="link" style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.bd }}>
      <Text style={{ color: C.ink }}><Text style={{ fontWeight: '700' }}>{t.animal_name}</Text>{t.species ? ` · ${t.species}` : ''}</Text>
      <Text style={s.mu}>{t.accepted_at ? `Handed over ${fmt(t.accepted_at.slice(0, 10))}` : t.requested_by ? 'Asked for' : 'Waiting'}</Text></Pressable>)}
    <View style={{ height: 40 }} /></ScrollView>);
}
