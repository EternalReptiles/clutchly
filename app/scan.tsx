// Scan a Clutchly QR label (lib/LabelScanner.tsx), then log a feed, refusal, shed or weight for that animal straight
// away, or open its page. "Scan next label" goes back to the camera for the next enclosure. Any phone's Camera app also
// opens a label, as a link to the web app.
import { useRef, useState } from 'react';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useStore } from '../lib/store';
import { LabelScanner } from '../lib/LabelScanner';
import { QuickLog } from '../lib/QuickLog';
import { C } from '../lib/ui';

export default function Scan() {
  const r = useRouter(); const { animals } = useStore(); const [msg, setMsg] = useState(''); const [hit, setHit] = useState<string | null>(null);
  const busy = useRef(false);
  const open = (id: string) => {
    if (busy.current) return;
    if (!animals.some(a => a.id === id)) return setMsg('That label is for an animal that isn\'t in your collection.');
    busy.current = true; setMsg(''); setHit(id);
  };
  if (hit) return <ScrollView style={{ flex: 1, backgroundColor: C.bg }}>
    <QuickLog key={hit} id={hit} onNext={() => { busy.current = false; setHit(null); }} onOpen={() => r.replace(`/animal/${hit}`)} /></ScrollView>;
  return <LabelScanner onAnimal={open} onOther={() => setMsg('That QR code isn\'t a Clutchly label.')} hint={msg || 'Point the camera at an animal\'s label.'} />;
}
