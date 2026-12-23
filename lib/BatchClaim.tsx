// The buyer's side of a bulk handover link (app/claim/[code].tsx shows this when the code is a batch): the animals
// being handed over, and asking for them all at once. The seller then approves them together (migration 027).
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { fmt } from './logic';
import { syncFresh } from './store';
import { goPro } from './goPro';
import { Btn, C, confirm, s } from './ui';
import { AboutClutchly } from './AboutClutchly';
import { BUYER_SWAP_TEXT, licenceComplete, requestBatch, withdrawBatch, type BatchPreview, type Licence, type Preview } from './transfers';

const STATE: Record<string, string> = { visual: '', super: 'Super ', het: 'het ', possible_het: 'possible het ' };
const gene = (g: Preview['genes'][number]) => g.state === 'possible_het' && g.het_pct ? `${g.het_pct}% het ${g.name}` : `${STATE[g.state] ?? ''}${g.name}`;

export function BatchClaim({ b, signedIn, lic, reload, signIn }: { b: BatchPreview; signedIn: boolean | null; lic: Licence | null | undefined | 'error';
  reload: () => Promise<unknown>; signIn: () => void }) {
  const r = useRouter(); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const seller = b.from_name || 'the seller';
  const mineDone = b.items.filter(i => i.new_animal_id), waiting = b.items.filter(i => !i.accepted && !i.requested);
  const asked = b.items.filter(i => i.requested_by_me), other = b.items.filter(i => i.requested && !i.requested_by_me);
  const ask = async () => { setBusy(true); setErr(''); try { await requestBatch(b.code); await reload(); } catch (e: any) { setErr(e.message); } setBusy(false); };
  const withdraw = () => confirm('Withdraw your request?', 'The seller won\'t be asked any more, and your details are taken off the request.', 'Withdraw',
    async () => { try { await withdrawBatch(b.code); await reload(); } catch (e: any) { setErr(e.message); } });
  const open = async (id?: string) => { await syncFresh(); r.replace(id ? `/animal/${id}` : '/animals'); };

  return (<>
    <Text style={s.mu}>{b.from_name ? `${b.from_name} is` : 'A breeder is'} handing {b.items.length} animals over to you:</Text>
    {b.items.map(p => <View key={p.code} style={s.card}>
      <View style={s.row}><Text style={[s.h, { flex: 1, marginBottom: 0 }]}>{p.name}</Text>
        {p.new_animal_id ? <Pressable onPress={() => open(p.new_animal_id!)} accessibilityRole="link"><Text style={{ color: C.ink, textDecorationLine: 'underline' }}>Open</Text></Pressable>
          : p.accepted ? <Text style={s.mu}>Taken</Text> : null}</View>
      <Text style={{ color: C.ink }}>{p.species} · {p.sex}{p.dob ? ` · hatched ${fmt(p.dob)}` : ''}</Text>
      {p.genes.length > 0 && <Text style={{ color: C.ink }}>{p.genes.map(gene).join(', ')}</Text>}
      <Text style={s.mu}>{[`${p.feeds} feed${p.feeds === 1 ? '' : 's'}`, `${p.sheds} shed${p.sheds === 1 ? '' : 's'}`, `${p.weights} weight${p.weights === 1 ? '' : 's'}`,
        p.photos ? `${p.photos} photo${p.photos === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}</Text></View>)}

    {b.mine ? <Text style={[s.mu, { marginTop: 8 }]}>These are your own animals. Send this link to the buyer: when they ask for them, you approve on Overview.</Text>
    : signedIn === false ? <>
      <Text style={[s.mu, { marginTop: 8 }]}>Sign in, or create a free account, to add these animals and their records to your collection.</Text>
      <View style={{ marginTop: 10 }}><Btn solid t="Sign in or create account" onPress={signIn} /></View>
      <AboutClutchly /></>
    : !signedIn ? null
    : <>
      {mineDone.length > 0 && <>
        <Text style={[s.h, { marginTop: 8 }]}>{seller[0].toUpperCase() + seller.slice(1)} approved: {mineDone.length} {mineDone.length === 1 ? 'is' : 'are'} in your collection.</Text>
        <View style={{ marginTop: 8 }}><Btn solid t="Open my animals" onPress={() => open()} /></View></>}
      {asked.length > 0 && <>
        <Text style={[s.h, { marginTop: 8 }]}>Waiting for {seller} to approve {asked.length}</Text>
        <Text style={[s.mu, { marginTop: 4 }]}>Once they approve, they appear in your Animals with their records, and you get their licence details. Come back to this link any time to check.</Text>
        <View style={{ marginTop: 10 }}><Btn t="Withdraw request" onPress={withdraw} /></View></>}
      {other.length > 0 && <Text style={[s.h, { marginTop: 8 }]}>Someone else has already asked for {other.length === b.items.length ? 'these animals' : `${other.length} of these`}. If that wasn't you, contact the seller.</Text>}
      {waiting.length > 0 && !asked.length && !other.length && <>
        <Text style={[s.mu, { marginTop: 8 }]}>Ask for {waiting.length === b.items.length ? `all ${waiting.length}` : `the ${waiting.length} still waiting`} and {seller} approves them; you then get your own copies with their history, genes and photos, to keep logging. Link expires {fmt(b.expires_at.slice(0, 10))}.</Text>
        <Text style={[s.mu, { marginTop: 6 }]}>{BUYER_SWAP_TEXT}</Text>
        {lic === undefined ? <Text style={[s.mu, { marginTop: 6 }]}>Checking your licence details…</Text>
        : lic === 'error' ? <Text style={{ color: C.bad, marginTop: 6 }}>Couldn't check your licence details. Check your connection and open this link again.</Text>
        : licenceComplete(lic) ? <>
          <Text style={{ color: C.ink, marginTop: 6 }}>Yours: {lic!.full_name}, licence {lic!.licence_no}, {lic!.address}</Text>
          <View style={{ marginTop: 10 }}><Btn solid disabled={busy} t={busy ? 'Asking…' : `Ask to add all ${waiting.length} to my collection`} onPress={ask} /></View></>
        : <>
          <Text style={{ color: C.ink, marginTop: 6 }}>First, add your full name, wildlife licence number and address. You'll come back here.</Text>
          <View style={{ marginTop: 10 }}><Btn solid t="Add my licence details" onPress={() => r.push('/licence')} /></View></>}</>}
    </>}
    {err ? <View style={{ marginTop: 10 }}><Text style={{ color: C.bad }}>{err}</Text>
      {/Go Pro/.test(err) && <View style={{ marginTop: 8 }}><Btn t="See Pro" onPress={() => goPro()} /></View>}</View> : null}
  </>);
}
