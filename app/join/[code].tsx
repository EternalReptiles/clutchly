// A breeder's public waitlist link (lib/waitlist.ts): anyone adds themselves to the breeder's waitlist, no account
// needed. Reachable signed in or out.
import { useEffect, useState } from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Btn, C, Chips, Input, Label, s } from '../../lib/ui';
import { cleanCode } from '../../lib/transfers';
import { LINKS } from '../../lib/brand';
import { joinInfo, joinWaitlist, type JoinInfo } from '../../lib/waitlist';
import { AboutClutchly } from '../../lib/AboutClutchly';
import { Loading } from '../../lib/Brand';

const ANY = 'Not sure';
export default function JoinWaitlist() {
  const { code: raw } = useLocalSearchParams<{ code: string }>(); const code = cleanCode(raw ?? '');
  const [info, setInfo] = useState<JoinInfo | null | undefined | 'error'>(undefined);
  const [name, setName] = useState(''); const [contact, setContact] = useState(''); const [species, setSpecies] = useState(ANY); const [other, setOther] = useState('');
  const [sex, setSex] = useState('Any'); const [wants, setWants] = useState(''); const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  useEffect(() => { joinInfo(code).then(setInfo, () => setInfo('error')); }, [code]);
  const who = (info && info !== 'error' && info.from_name) || 'the breeder';
  const whose = who === 'the breeder' ? 'the' : /s$/i.test(who) ? `${who}'` : `${who}'s`;
  const send = async () => {
    if (!name.trim() || !contact.trim()) return setErr('Add your name and a way to contact you.');
    setBusy(true); setErr('');
    const sp = species === 'Other' ? other.trim() || null : species === ANY ? null : species;
    try { await joinWaitlist(code, { name, contact, species: sp, sex, wants, notes }); setDone(true); }
    catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  const page = (body: React.ReactNode) => (<><Stack.Screen options={{ title: 'Join the waitlist' }} />
    <ScrollView style={s.page} keyboardShouldPersistTaps="handled">{body}<AboutClutchly /><View style={{ height: 40 }} /></ScrollView></>);
  if (info === undefined) return <Loading />;
  if (info === 'error') return page(<Text style={s.mu}>Couldn't load the page. Check your connection and open the link again.</Text>);
  if (info === null) return page(<><Text style={s.h}>Link not found</Text><Text style={s.mu}>This waitlist link has been turned off. Ask the breeder for a new one.</Text></>);
  if (done) return page(<><Text style={s.h}>You're on the waitlist</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>{who} will be in touch when they have something that suits.</Text></>);
  if (info.mine) return page(<><Text style={s.h}>This is your waitlist link</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>Share it. People who fill it in appear in Animals › Waitlist, and you get an email.</Text></>);
  const opts = [ANY, ...info.species, 'Other'];
  return page(<>
    <Text style={s.h}>Join {whose} waitlist</Text>
    <Text style={{ color: C.ink, marginTop: 6 }}>Tell {who} what you're after, and they'll contact you when they have one. Your details go only to {who}.</Text>
    <Input label="Your name" value={name} onChangeText={setName} autoComplete="name" />
    <Input label="Phone, email or Instagram" value={contact} onChangeText={setContact} />
    <Label t="Species" /><Chips opts={opts} v={species} on={setSpecies} />
    {species === 'Other' && <Input label="Which species?" value={other} onChangeText={setOther} />}
    <Label t="Male or female" /><Chips opts={['Any', 'Female', 'Male']} v={sex} on={setSex} />
    <Input label="Morph or genes (optional)" value={wants} onChangeText={setWants} placeholder="e.g. jaguar, het albino" />
    <Input label="Anything else (optional)" value={notes} onChangeText={setNotes} placeholder="e.g. budget, when you're ready" multiline />
    {err ? <Text style={{ color: C.bad, marginTop: 8 }}>{err}</Text> : null}
    <View style={{ marginTop: 12 }}><Btn solid disabled={busy} t={busy ? 'Sending…' : 'Join the waitlist'} onPress={send} /></View>
    <Text style={[s.mu, { marginTop: 8 }]}>Your details are stored securely for {who}.{' '}
      <Text onPress={() => Linking.openURL(LINKS.privacy)} style={{ textDecorationLine: 'underline' }}>Privacy policy</Text></Text>
  </>);
}
