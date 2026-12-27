// Overview: a reminder when your own wildlife licence (Account > Wildlife licence) expires within 60 days, or has.
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { diffDays, fmt, today } from './logic';
import { C, Card, s } from './ui';
import { getLicence } from './transfers';

export const licenceDue = (expires: string | null | undefined, on: string) => {
  if (!expires) return null; const d = diffDays(expires, on);
  return d <= 60 ? d : null;
};
export function LicenceReminder() {
  const r = useRouter(); const [exp, setExp] = useState<string | null>(null);
  useFocusEffect(useCallback(() => { getLicence().then(l => setExp(l?.expires ?? null), () => {}); }, []));
  const d = licenceDue(exp, today());
  if (d == null || !exp) return null;
  return (<Card onPress={() => r.push('/licence')}>
    <Text style={s.h}>{d < 0 ? 'Your wildlife licence has expired' : d === 0 ? 'Your wildlife licence expires today' : `Your wildlife licence expires in ${d} day${d === 1 ? '' : 's'}`}</Text>
    <Text style={{ color: C.ink }}>{d < 0 ? `It expired on ${fmt(exp)}.` : `It expires on ${fmt(exp)}.`} Renew it with your state's wildlife department, then update the expiry date here. Tap to change it.</Text></Card>);
}
