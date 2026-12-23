// Shown on handover links to people who aren't signed in, so a buyer can see what Clutchly is before signing up.
import { Linking, Platform, Pressable, Text, View } from 'react-native';
import brand from '../brand.json';
import { APP_NAME } from './brand';
import { DEFAULT_PLAN } from './store';
import { C, s } from './ui';

const POINTS = ['Feeding, shed and weight records, with reminders when feeds are due',
  'Genes, pairings, clutches and incubation, with a morph calculator',
  'Labels, sale records and handovers like this one'];

export function AboutClutchly() {
  // Website only: someone in the iPhone or Android app already has Clutchly, and the website links to buying Pro there,
  // which app stores don't allow apps to point to.
  if (Platform.OS !== 'web') return null;
  return (<View style={[s.card, { marginTop: 16 }]}>
    <Text style={[s.h, { fontSize: 16 }]}>New to {APP_NAME}?</Text>
    <Text style={{ color: C.ink, marginTop: 4 }}>{APP_NAME} is a record keeper for reptile keepers and breeders:</Text>
    {POINTS.map(p => <Text key={p} style={{ color: C.ink, marginTop: 4 }}>• {p}</Text>)}
    <Text style={[s.mu, { marginTop: 6 }]}>Free for up to {DEFAULT_PLAN.freeAnimals} animals. Works on your phone and computer.</Text>
    <Pressable onPress={() => Linking.openURL(brand.siteUrl)} accessibilityRole="link" style={{ marginTop: 8 }}>
      <Text style={{ color: C.ink, textDecorationLine: 'underline', fontWeight: '600' }}>Learn more about {APP_NAME}</Text></Pressable>
  </View>);
}
