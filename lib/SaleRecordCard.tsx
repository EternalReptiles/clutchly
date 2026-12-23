// On an animal's page: "Buyer record (PDF)", a one-page record for a buyer who doesn't use the app (details, genes,
// parents, both sides' licence details, the whole history). Buyer details and price are optional; left empty, the PDF
// has lines to fill in by hand. Built in lib/saleRecord.ts; works offline apart from the photo and your licence.
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { today } from './logic';
import { APP_NAME } from './brand';
import { Btn, C, Check, DateField, Input, notify, s } from './ui';
import { useMorphs } from './useGenes';
import { handoversOf } from './transfers';
import { NO_LICENCE_TEXT, makeBuyerPdf } from './buyerPdf';
import { BuyerFormsCard } from './BuyerFormsCard';

export function SaleRecordCard({ animalId }: { animalId: string }) {
  const morphs = useMorphs();
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [buyer, setBuyer] = useState(''); const [licNo, setLicNo] = useState(''); const [licExp, setLicExp] = useState<string | null>(null); const [addr, setAddr] = useState('');
  const [price, setPrice] = useState(''); const [day, setDay] = useState(today()); const [notes, setNotes] = useState(false);

  // Opening the form fills in the buyer from an accepted handover, if there was one.
  const start = async () => {
    setOpen(true);
    const h = await handoversOf(animalId).catch(() => undefined); const b = h?.out?.accepted_at ? h.out.buyer_licence : null;
    if (b && !buyer && !licNo) { setBuyer(b.full_name ?? ''); setLicNo(b.licence_no ?? ''); setLicExp(b.expires ?? null); setAddr(b.address ?? ''); setDay(h!.out!.accepted_at!.slice(0, 10)); }
  };
  const make = async () => {
    setBusy(true);
    try {
      const x = await makeBuyerPdf([animalId], morphs, { name: buyer, licence: licNo, expires: licExp, address: addr, day, price, includeNotes: notes });
      if (!x.licence) notify('No licence details', NO_LICENCE_TEXT);
    } catch (e: any) { notify('Couldn\'t make the PDF', String(e?.message ?? e)); }
    setBusy(false);
  };

  return (<View style={[s.card, { marginTop: 14 }]} accessibilityLabel="Buyer record">
    <Text style={s.h}>Buyer record (PDF)</Text>
    {!open ? <>
      <Text style={s.mu}>For a buyer who doesn't use {APP_NAME}: a PDF with its details, genes, parents, your licence details and its whole feeding, shed and weight history, to print or send.</Text>
      <View style={{ marginTop: 10 }}><Btn t="Make buyer record" onPress={start} /></View></>
    : <>
      <Text style={s.mu}>Buyer's details are optional. Left empty, the PDF has lines to write them in.</Text>
      <Input label="Buyer's name" value={buyer} onChangeText={setBuyer} />
      <Input label="Buyer's licence number" value={licNo} onChangeText={setLicNo} />
      <DateField optional label="Buyer's licence expiry (optional)" value={licExp} onChange={setLicExp} />
      <Input label="Buyer's address" value={addr} onChangeText={setAddr} />
      <BuyerFormsCard onUse={x => { setBuyer(x.name); setLicNo(x.licence); setLicExp(x.expires); setAddr(x.address); }} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><DateField label="Date of sale" value={day} onChange={v => setDay(v || today())} /></View>
        <View style={{ flex: 1 }}><Input label="Price (optional)" value={price} onChangeText={setPrice} placeholder="e.g. $450" /></View></View>
      <Check on={notes} set={setNotes} t="Include my notes" />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        <Btn solid disabled={busy} t={busy ? 'Making PDF…' : Platform.OS === 'web' ? 'Make PDF' : 'Make and share PDF'} onPress={make} />
        <Btn t="Close" onPress={() => setOpen(false)} /></View>
      <Text style={[s.mu, { marginTop: 6, color: C.mu }]}>It doesn't mark the animal Sold. Change its status yourself, or use a handover link if they have {APP_NAME}.</Text></>}
  </View>);
}
