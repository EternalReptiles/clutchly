// Overview: foods at or below their warning level (lib/food.ts).
import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { C, Card, s } from './ui';
import { isLow, listFood, type Food } from './food';

export function FoodLow() {
  const r = useRouter(); const [list, setList] = useState<Food[]>([]);
  useFocusEffect(useCallback(() => { listFood().then(setList, () => {}); }, []));
  const low = list.filter(isLow);
  if (!low.length) return null;
  return (<Card onPress={() => r.push('/food')}><Text style={s.h}>Food running low</Text>
    <Text style={{ color: C.ink }}>{low.map(f => `${f.item}: ${f.count} left`).join(' · ')}. Tap to update your stock.</Text></Card>);
}
