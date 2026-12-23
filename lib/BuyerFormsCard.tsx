// Under a buyer PDF's buyer fields: send a buyer who doesn't use the app a form for their licence details, and fill
// the fields from their answers. Needs a connection (forms live on the server); offline it just says so.
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fmt } from './logic';
import { Btn, C, confirm, notify, s } from './ui';
import { FROM_KEY, showCode } from './transfers';
import { createBuyerForm, deleteBuyerForm, formLink, myBuyerForms, pdfFields, shareFormLink, type BuyerForm } from './buyerForms';

export function BuyerFormsCard({ onUse }: { onUse: (x: { name: string; licence: string; expires: string | null; address: string }) => void }) {
  const [forms, setForms] = useState<BuyerForm[] | null | 'error'>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(() => myBuyerForms().then(setForms, () => setForms('error')), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const share = async (code: string) => {
    const x = await shareFormLink(code);
    if (x === 'copied') notify('Link copied', 'Paste it into a message to the buyer.');
    else if (x === 'failed') notify('Couldn\'t share the link', `Send them this link: ${formLink(code)}`);
  };
  const make = async () => {
    setBusy(true);
    try { const code = await createBuyerForm((await AsyncStorage.getItem(FROM_KEY).catch(() => null)) ?? ''); await load(); await share(code); }
    catch (e: any) { notify('Couldn\'t make the form', e.message); }
    setBusy(false);
  };
  const del = (f: BuyerForm) => confirm('Delete this form?', f.full_name ? `${f.full_name}'s details will be deleted.` : 'The link will stop working.', 'Delete',
    () => deleteBuyerForm(f.code).then(load, e => notify('Couldn\'t delete it', e.message)));
  const list = Array.isArray(forms) ? forms : [];
  return (<View style={{ marginTop: 10 }}>
    <Btn t={busy ? 'Making link…' : 'Send the buyer a form for their details'} disabled={busy} onPress={make} />
    <Text style={[s.mu, { marginTop: 4 }]}>They fill in their name, licence number and expiry, and address on their phone, no account needed. Their answers appear here.</Text>
    {forms === 'error' && <Text style={[s.mu, { marginTop: 6 }]}>Forms need the internet; you can still type the details in.</Text>}
    {list.map(f => (<View key={f.code} style={[s.card, { marginTop: 8 }]}>
      {f.submitted_at ? <>
        <Text style={{ color: C.ink, fontWeight: '700' }}>{f.full_name}</Text>
        <Text style={{ color: C.ink }}>Licence {f.licence_no}{f.region ? ` · ${f.region}` : ''}{f.licence_class ? ` · ${f.licence_class}` : ''}{f.expires ? ` · expires ${fmt(f.expires)}` : ''}</Text>
        <Text style={{ color: C.ink }}>{f.address}</Text>
        {(f.phone || f.email) && <Text style={{ color: C.ink }}>{[f.phone, f.email].filter(Boolean).join(' · ')}</Text>}
        <Text style={s.mu}>Filled in {fmt(f.submitted_at.slice(0, 10))}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <Btn solid t="Use these details" onPress={() => { onUse(pdfFields(f)); notify('Buyer details filled in', 'Check them, then make the PDF.'); }} />
          <Btn t="Delete" onPress={() => del(f)} /></View></>
      : <>
        <Text style={{ color: C.ink }}>Waiting for the buyer · {showCode(f.code)}</Text>
        <Text style={s.mu}>Sent {fmt(f.created_at.slice(0, 10))} · link works until {fmt(f.expires_at.slice(0, 10))}</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <Btn t="Share again" onPress={() => share(f.code)} /><Btn t="Check for answers" onPress={load} /><Btn t="Delete" onPress={() => del(f)} /></View></>}
    </View>))}
  </View>);
}
