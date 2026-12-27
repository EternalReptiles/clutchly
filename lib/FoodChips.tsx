// Under a feed's Food box: your food stock items, so the food you log matches one (and comes off the stock).
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Chips } from './ui';
import { listFood } from './food';

export function FoodChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [items, setItems] = useState<string[]>([]);
  useFocusEffect(useCallback(() => { listFood().then(l => setItems(l.map(f => f.item)), () => {}); }, []));
  if (!items.length) return null;
  return <View accessibilityLabel="Foods in your stock"><Chips opts={items} v={items.find(i => i.toLowerCase() === value.trim().toLowerCase()) ?? ''} on={v => onChange(v)} /></View>;
}
