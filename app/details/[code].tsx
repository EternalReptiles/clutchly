// The buyer's side of a buyer details form (lib/buyerForms.ts): a buyer who doesn't use the app fills in their wildlife
// licence details for the seller's records. No account needed; reachable signed in or out.
import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Btn, C, Chips, DateField, Input, Label, s } from '../../lib/ui';
import { REGIONS, cleanCode } from '../../lib/transfers';
import { LINKS } from '../../lib/brand';
import { formInfo, submitForm, type FormInfo } from '../../lib/buyerForms';
import { AboutClutchly } from '../../lib/AboutClutchly';
import { Loading } from '../../lib/Brand';

export default function BuyerDetails() {
  const { code: raw } = useLocalSearchParams<{ code: string }>(); const code = cleanCode(raw ?? '');
  const [info, setInfo] = useState<FormInfo | null | undefined | 'error'>(undefined);
  const [name, setName] = useState(''); const [lic, setLic] = useState(''); const [region, setRegion] = useState<string | null>(null);
  const [cls, setCls] = useState(''); const [exp, setExp] = useState<string | null>(null); const [addr, setAddr] = useState('');
  const [phone, setPhone] = useState(''); const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  useEffect(() => { formInfo(code).then(setInfo, () => setInfo('error')); }, [code]);
  const who = (info && info !== 'error' && info.from_name) || 'The seller';
  const send = async () => {
    if (!name.trim() || !lic.trim() || !exp || !addr.trim()) return setErr('Fill in your full name, licence number, licence expiry date and address.');
    setBusy(true); setErr('');
    try { await submitForm(code, { full_name: name, licence_no: lic, address: addr, region, licence_class: cls, expires: exp, phone, email }); setDone(true); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const page = (body: React.ReactNode) => (<><Stack.Screen options={{ title: 'Your details' }} />
    <ScrollView style={s.page} keyboardShouldPersistTaps="handled">{body}<AboutClutchly /><View style={{ height: 40 }} /></ScrollView></>);
  if (info === undefined) return <Loading />;
  if (info === 'error') return page(<Text style={s.mu}>Couldn't load the form. Check your connection and open the link again.</Text>);
  if (info === null) return page(<><Text style={s.h}>Form not found</Text><Text style={s.mu}>This link has expired or was deleted. Ask the seller for a new one.</Text></>);
  if (done || info.submitted) return page(<><Text style={s.h}>{done ? 'Thanks, all done' : 'Already filled in'}</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>{done ? `Your details have been sent to ${who} for their records of the sale.`
      : 'This form has already been filled in. To change your details, ask the seller for a new link.'}</Text></>);
  if (info.mine) return page(<><Text style={s.h}>This is your form</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>Send this link to the buyer. When they fill it in, their details appear under the buyer PDF in Hand over several, and on the animal's Buyer record.</Text></>);
  return page(<>
    <Text style={s.h}>Your licence details</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>{who} needs your wildlife licence details for their records of the sale. They go only to {who}.</Text>
    <Input label="Full name (as on your licence)" value={name} onChangeText={setName} autoComplete="name" />
    <Input label="Wildlife licence number" value={lic} onChangeText={setLic} autoCapitalize="characters" />
    <Label t="State or territory" /><Chips opts={REGIONS} v={region ?? ''} on={v => setRegion(region === v ? null : v)} />
    <Input label="Licence class (optional)" value={cls} onChangeText={setCls} placeholder="e.g. Recreational, Advanced" />
    <DateField label="Licence expiry date" value={exp} onChange={setExp} />
    <Input label="Address" value={addr} onChangeText={setAddr} autoComplete="street-address" multiline />
    <Input label="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
    <Input label="Email (optional)" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
    {err ? <Text style={{ color: C.bad, marginTop: 8 }}>{err}</Text> : null}
    <View style={{ marginTop: 12 }}><Btn solid disabled={busy} t={busy ? 'Sending…' : `Send to ${who}`} onPress={send} /></View>
    <Text style={[s.mu, { marginTop: 8 }]}>You can only send this once. Your details are stored securely for {who}'s records.{' '}
      <Text onPress={() => Linking.openURL(LINKS.privacy)} style={{ textDecorationLine: 'underline' }}>Privacy policy</Text></Text>
  </>);
}
