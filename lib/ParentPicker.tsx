import { useState } from 'react';
import { Text, View } from 'react-native';
import { AnimalChooser } from './AnimalChooser';
import { Btn, C, s } from './ui';

type A = { id: string; name: string; species: string; sex?: string | null; dob?: string | null; created_at?: string | null; status?: string | null };

/** Mother or father of an animal: shows the chosen one with Change / Clear, or a chooser of that sex (sold, died
 *  and escaped animals included, since parents often are). */
export function ParentPicker({ label, sex, animals, value, onChange, morphs, exclude }: { label: 'Mother' | 'Father'; sex: string; animals: A[];
  value: string | null; onChange: (id: string | null) => void; morphs: Record<string, string>; exclude: string[] }) {
  const [open, setOpen] = useState(false);
  const chosen = animals.find(a => a.id === value);
  const list = animals.filter(a => (a.sex === sex || a.id === value) && !exclude.includes(a.id));
  return (<View style={{ marginTop: 8 }}>
    <Text style={s.mu}>{label}</Text>
    {!open ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 2, flexWrap: 'wrap' }}>
      <Text style={{ color: chosen ? C.ink : C.mu, fontWeight: chosen ? '600' : '400' }}>{chosen ? `${chosen.name}${morphs[chosen.id] ? ` · ${morphs[chosen.id]}` : ''}` : value ? 'Not in your collection' : 'Not set'}</Text>
      <Btn t={value ? `Change ${label.toLowerCase()}` : `Set ${label.toLowerCase()}`} onPress={() => setOpen(true)} />
      {value && <Btn t={`Clear ${label.toLowerCase()}`} onPress={() => onChange(null)} />}</View>
      : <>{list.length ? <AnimalChooser animals={list} value={value} morphs={morphs} label={label} onChange={id => { onChange(id); setOpen(false); }} />
          : <Text style={[s.mu, { marginTop: 4 }]}>No {sex.toLowerCase()}s in your collection.</Text>}
        <View style={{ alignSelf: 'flex-start', marginTop: 6 }}><Btn t="Cancel" onPress={() => setOpen(false)} /></View></>}
  </View>);
}
