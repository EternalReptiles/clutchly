import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { morphName } from '../../lib/genetics';
import { useGeneLib } from '../../lib/useGenes';
import { FlatList, Platform, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { fmt, today } from '../../lib/logic';
import { useCollection } from '../../lib/derived';
import { sync } from '../../lib/store';
import { Btn, C, Card, Chips, Input, s } from '../../lib/ui';
import { ANY, DEFAULT_FILTER, NOT_FED, OWNED, LOST_F, SEXES_F, SORTS, STATUSES_F, activeFilters, filterAnimals, upgradeFilter, type ListFilter } from '../../lib/animalFilter';
import { useStore } from '../../lib/store';
import { coverOf, useSignedUrls } from '../../lib/photos';
import { Thumb } from '../../lib/PhotoGallery';
import { AnimalAvatar, EmptyState } from '../../lib/Brand';
import { webCameraAvailable } from '../../lib/WebScanner';
import { usePlan } from '../../lib/plan';
import { collectionSummary } from '../../lib/derived';

const FILTER_KEY = 'clutchly.animalFilter';
const notFedLabel = (n: number) => n ? `${n}+ days` : ANY;

export default function Animals() {
  const { ready, animals: rows } = useCollection(); const [q, setQ] = useState(''); const r = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => { setRefreshing(true); await sync(); setRefreshing(false); };
  // Sort and filters (remembered on this device); search is not.
  const [f, setF] = useState<Omit<ListFilter, 'q'>>(DEFAULT_FILTER); const [showF, setShowF] = useState(false);
  useEffect(() => { AsyncStorage.getItem(FILTER_KEY).then(v => { if (v) setF(upgradeFilter({ ...DEFAULT_FILTER, ...JSON.parse(v) })); }).catch(() => {}); }, []);
  const setFilter = (patch: Partial<ListFilter>) => setF(x => { const n = { ...x, ...patch }; AsyncStorage.setItem(FILTER_KEY, JSON.stringify(n)).catch(() => {}); return n; });
  const speciesList = useMemo(() => [...new Set(rows.map(a => a.species))].sort(), [rows]);
  const nActive = activeFilters({ ...f, q: '' });
  const plan = usePlan(); const sum = collectionSummary(rows);
  const { animal_photos } = useStore(); // eslint-disable-line
  const covers = useMemo(() => Object.fromEntries(rows.flatMap(a => { const c = coverOf(animal_photos, a.id); return c ? [[a.id, c.path]] : []; })), [rows, animal_photos]);
  const urls = useSignedUrls(Object.values(covers) as string[]);
  const genes = useGeneLib(); const { animal_genes } = useStore();
  const morphs = useMemo(() => { const by: Record<string, any[]> = {}; for (const g of animal_genes) (by[g.animal_id] ??= []).push(g);
    return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, morphName(genes, v)])); }, [animal_genes, genes]);
  const l = useMemo(() => filterAnimals(rows, { ...f, q }, morphs, today()), [rows, f, q, morphs]);
  // Sold animals matching everything else, for the "Sold animals" button under the owned list.
  const soldHidden = useMemo(() => f.status === OWNED ? filterAnimals(rows, { ...f, q, status: 'Sold' }, morphs, today()).length : 0, [rows, f, q, morphs]);
  const lostHidden = useMemo(() => f.status === OWNED ? filterAnimals(rows, { ...f, q, status: LOST_F }, morphs, today()).length : 0, [rows, f, q, morphs]);
  const goneBtns = (soldHidden > 0 || lostHidden > 0) && <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
    {soldHidden > 0 && <Btn t={`Sold animals (${soldHidden})`} onPress={() => setFilter({ status: 'Sold' })} />}
    {lostHidden > 0 && <Btn t={`Died or escaped (${lostHidden})`} onPress={() => setFilter({ status: LOST_F })} />}</View>;
  return (<View style={s.page}><View style={s.row}><View style={{ flex: 1 }}><Input placeholder="Search ID, species or genes" value={q} onChangeText={setQ} /></View>
    <View style={{ marginTop: 8 }}><Btn solid t="+ Add" onPress={() => r.push('/animal/new')} /></View></View>
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 8, flexWrap: 'wrap' }}><Btn t="Feed" onPress={() => r.push('/feed')} />
      {(Platform.OS !== 'web' || webCameraAvailable()) && <Btn t="Scan" onPress={() => r.push('/scan')} />}<Btn t="Labels" onPress={() => r.push('/labels')} />
      <Btn t="Bulk add" onPress={() => r.push('/import')} /><Btn t="Hand over" onPress={() => r.push('/handover')} /><Btn t="Waitlist" onPress={() => r.push('/waitlist')} />
      <Btn t="Food stock" onPress={() => r.push('/food')} /><Btn t="Cleaning" onPress={() => r.push('/cleaning')} /><Btn t="Calendar" onPress={() => r.push('/calendar')} /><Btn t="Set parents" onPress={() => r.push('/parents')} />
      <Btn solid={nActive > 0} t={`Sort & filter${nActive ? ` (${nActive})` : ''}`} onPress={() => setShowF(v => !v)} /></View>
    {showF && <View style={[s.card, { marginTop: 8 }]} accessibilityLabel="Sort and filter">
      <Text style={s.mu}>Sort</Text><Chips opts={SORTS} v={f.sort} on={v => setFilter({ sort: v })} />
      <Text style={[s.mu, { marginTop: 6 }]}>Sex</Text><Chips opts={SEXES_F} v={f.sex} on={v => setFilter({ sex: v })} />
      {speciesList.length > 1 && <><Text style={[s.mu, { marginTop: 6 }]}>Species</Text>
        <Chips opts={[ANY, ...speciesList]} v={speciesList.includes(f.species) ? f.species : ANY} on={v => setFilter({ species: v })} /></>}
      <Text style={[s.mu, { marginTop: 6 }]}>Owned, sold, died or escaped</Text><Chips opts={STATUSES_F} v={f.status} on={v => setFilter({ status: v })} />
      <Text style={[s.mu, { marginTop: 6 }]}>Not fed for</Text>
      <Chips opts={NOT_FED.map(notFedLabel)} v={notFedLabel(f.notFed)} on={v => setFilter({ notFed: NOT_FED.find(n => notFedLabel(n) === v) ?? 0 })} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {nActive > 0 && <Btn t="Clear filters" onPress={() => setFilter({ sex: ANY, species: ANY, status: OWNED, notFed: 0 })} />}
        <Btn t="Done" onPress={() => setShowF(false)} /></View></View>}
    <FlatList data={l} keyExtractor={a => a.id}
      ListHeaderComponent={ready && rows.length ? <View style={{ marginTop: 12, marginBottom: 2 }} accessibilityLabel={`${sum.total}. ${sum.detail}`}>
        <Text style={s.mu}><Text style={{ color: C.ink, fontWeight: '700' }}>{sum.total}</Text>{sum.detail ? ` · ${sum.detail}` : ''}
          {!plan.isPro ? ` · ${plan.count} of ${plan.freeAnimals} on the free plan` : ''}</Text>
        {f.status === 'Sold' || f.status === LOST_F ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
            <Text style={{ color: C.ink, fontWeight: '700' }}>{f.status === 'Sold' ? 'Showing sold animals' : 'Showing animals that died or escaped'}</Text><Btn t="Back to my animals" onPress={() => setFilter({ status: OWNED })} /></View>
          : q.trim() || nActive ? <Text style={s.mu}>Showing {l.length} of {rows.length}</Text> : null}
        {goneBtns && <View style={{ marginTop: 6 }}>{goneBtns}</View>}</View> : undefined}
      ListFooterComponent={goneBtns ? <View style={{ marginTop: 10, marginBottom: 24 }}>{goneBtns}</View> : undefined}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={C.ink} />}
      ListEmptyComponent={!ready || rows.length ? <Text style={[s.mu, { marginTop: 12 }]}>{!ready ? 'Loading your collection…' : 'No matches.'}</Text>
        : <EmptyState title="No animals yet" text="No animals yet. Tap + Add, or Bulk add to paste a list or import a CSV." />}
      renderItem={({ item: a }) => (<Card onPress={() => r.push(`/animal/${a.id}`)}><View style={s.row}>
      {covers[a.id] ? <Thumb uri={urls[covers[a.id]]} size={52} label={a.name} /> : <AnimalAvatar size={52} />}
      <View style={{ flex: 1 }}><Text style={s.h}>{a.name}</Text>{morphs[a.id] ? <Text style={{ color: C.ink }}>{morphs[a.id]}</Text> : null}<Text style={s.mu}>{a.species} · {a.sex}{a.status !== 'Active' ? ` · ${a.status}` : ''}{a.last_weight ? ` · ${a.last_weight} g` : ''} · fed {fmt(a.last_feed)} · shed {fmt(a.last_shed)}</Text></View></View></Card>)} /></View>);
}
