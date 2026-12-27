import { Text, View } from 'react-native';
import { isSnake, preyFor, preyOf, sizeUp } from './prey';
import { C, s } from './ui';

/** Food size guide on a snake's page, from its latest weight and the food it last took. */
export function PreyGuide({ species, grams, lastFood }: { species: string; grams?: number | null; lastFood?: string | null }) {
  if (!isSnake(species) || !grams || grams <= 0) return null;
  const p = preyFor(grams); const last = preyOf(lastFood); const up = sizeUp(last, grams);
  return (<View style={[s.card, { marginTop: 10 }]}>
    <Text style={s.mu}>Food size guide</Text>
    <Text style={{ color: C.ink, marginTop: 2 }}>At {grams} g, about {p.lo}–{p.hi} g a meal: {p.fits.map(f => `${f.name.toLowerCase()} (${f.min}–${f.max} g)`).join(' or ')}.</Text>
    {up && <Text style={{ color: C.ink, marginTop: 4, fontWeight: '600' }}>Last fed {lastFood?.trim()}: looks ready to size up.</Text>}
    <Text style={[s.mu, { marginTop: 4 }]}>About 10–15% of body weight, for a growing snake. A guide only: adults often eat smaller meals or less often. Go by body condition.</Text>
  </View>);
}
