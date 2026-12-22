// On an animal's page: "Buyer record (PDF)", a one-page record for a buyer who doesn't use the app (details, genes,
// parents, both sides' licence details, the whole history). Buyer details and price are optional; left empty, the PDF
// has lines to fill in by hand. Built in lib/saleRecord.ts; works offline apart from the photo and your licence.
import { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { fmt, today } from './logic';
import { APP_NAME } from './brand';
import { useStore } from './store';
import { Btn, C, Check, DateField, Input, notify, s } from './ui';
import { useAnimalGenes, useGeneLib } from './useGenes';
import { morphName } from './genetics';
import { coverOf } from './photos';
import { supabase } from './supabase';
import { getLicence, handoversOf, licenceLines } from './transfers';
import { buildRecord, recordFileName, recordHtml } from './saleRecord';
import { recordPdf } from './saleRecordPdf';
import { deliverPdf } from './pdfShare';
import type { Ev } from './history';

/** The cover photo: a data URL on the web (for jsPDF), a signed URL on phones (expo-print loads it). Null if offline. */
async function coverImage(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('animal-photos').createSignedUrl(path, 600);
  if (!data?.signedUrl) return null;
  if (Platform.OS !== 'web') return data.signedUrl;
  const blob = await (await fetch(data.signedUrl)).blob();
  return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => res(null); fr.readAsDataURL(blob); });
}

export function SaleRecordCard({ animalId }: { animalId: string }) {
  const st = useStore(); const lib = useGeneLib(); const genes = useAnimalGenes(animalId);
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [buyer, setBuyer] = useState(''); const [licNo, setLicNo] = useState(''); const [addr, setAddr] = useState('');
  const [price, setPrice] = useState(''); const [day, setDay] = useState(today()); const [notes, setNotes] = useState(false);

  // Opening the form fills in the buyer from an accepted handover, if there was one.
  const start = async () => {
    setOpen(true);
    const h = await handoversOf(animalId).catch(() => undefined); const b = h?.out?.accepted_at ? h.out.buyer_licence : null;
    if (b && !buyer && !licNo) { setBuyer(b.full_name ?? ''); setLicNo(b.licence_no ?? ''); setAddr(b.address ?? ''); setDay(h!.out!.accepted_at!.slice(0, 10)); }
  };
  const make = async () => {
    const a = st.animals.find(x => x.id === animalId); if (!a) return;
    setBusy(true);
    try {
      const byId = (id?: string | null) => id ? st.animals.find(x => x.id === id)?.name : undefined;
      const lic = await getLicence().catch(() => null);
      const cover = coverOf(st.animal_photos, animalId);
      const photo = cover ? await coverImage(cover.path).catch(() => null) : null;
      const rec = buildRecord({
        animal: a as any, morph: morphName(lib, genes) || undefined, mother: byId(a.mother_id), father: byId(a.father_id), bredBySeller: !!a.pairing_id,
        events: (st.events as unknown as Ev[]).filter(e => e.animal_id === animalId),
        seller: lic ? licenceLines(lic) : [], buyer: [buyer.trim(), licNo.trim() && `Licence ${licNo.trim()}`, addr.trim()].filter(Boolean) as string[],
        saleDate: day, price, includeNotes: notes, photo,
      }, fmt, today());
      if (Platform.OS === 'web') await deliverPdf(recordPdf(rec, APP_NAME), recordFileName(rec));
      else {
        const { uri } = await Print.printToFileAsync({ html: recordHtml(rec, APP_NAME), width: 595, height: 842 });
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: recordFileName(rec) });
      }
      if (!lic) notify('No licence details', 'Your details aren\'t on the record (offline, or not saved in Account › Wildlife licence), so it has lines to fill in instead.');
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
      <Input label="Buyer's address" value={addr} onChangeText={setAddr} />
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
