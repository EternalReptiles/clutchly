// Animals > Waitlist: your public waitlist link (lib/waitlist.ts, migration 035). Share it on social media or in a
// message; people add themselves without an account, and you get an email.
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Btn, C, Card, confirm, notify, s } from './ui';
import { FROM_KEY } from './transfers';
import { currentJoinCode, joinLink, myJoinCode, shareJoinLink, turnOffJoinLink } from './waitlist';

export function WaitlistLinkCard() {
  const [code, setCode] = useState<string | null | undefined>(undefined); const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => { currentJoinCode().then(setCode, () => setCode(undefined)); }, []));
  const from = async () => (await AsyncStorage.getItem(FROM_KEY).catch(() => null)) ?? '';
  const share = async (c: string) => {
    const x = await shareJoinLink(c, await from());
    if (x === 'copied') notify('Link copied', 'Paste it into a post, your bio or a message.');
    else if (x === 'failed') notify('Couldn\'t share the link', `Share this link: ${joinLink(c)}`);
  };
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e: any) { notify('Couldn\'t do that', e.message); } setBusy(false); };
  const make = (fresh: boolean) => run(async () => { const c = await myJoinCode(await from(), fresh); setCode(c); await share(c); });
  if (code === undefined) return null;
  return (<Card><Text style={s.h}>Your waitlist link</Text>
    <Text style={s.mu}>Share it on Instagram, Facebook or in a message. People add themselves (name, contact, and what they're after), no account needed, and you get an email.</Text>
    {code ? <>
      <Text selectable style={{ color: C.ink, marginTop: 6 }}>{joinLink(code)}</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <Btn solid disabled={busy} t="Share link" onPress={() => share(code)} />
        <Btn disabled={busy} t="New link" onPress={() => confirm('Make a new link?', 'The old link stops working. People already on your waitlist stay on it.', 'New link', () => make(true))} />
        <Btn disabled={busy} t="Turn off" onPress={() => confirm('Turn off your waitlist link?', 'Nobody new can join with it. People already on your waitlist stay on it.', 'Turn off',
          () => run(async () => { await turnOffJoinLink(); setCode(null); }))} /></View></>
    : <View style={{ marginTop: 8, alignSelf: 'flex-start' }}><Btn solid disabled={busy} t={busy ? 'Making…' : 'Make my waitlist link'} onPress={() => make(false)} /></View>}
  </Card>);
}
