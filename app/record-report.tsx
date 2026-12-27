// Account > Sales and purchases > Licence record report: animals in (hatched, bought) and out (sold) over a period, by
// species, with the other person's name and licence. To help fill in your official wildlife records.
import { useCallback, useMemo, useState } from 'react';
import { Platform, ScrollView, Share, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { supabase } from '../lib/supabase';
import { fmt, today } from '../lib/logic';
import { Btn, C, Card, Chips, DateField, notify, s } from '../lib/ui';
import { allTransfers } from '../lib/transfers';
import { entries, type Entry } from '../lib/records';
import { financialYear, listSales, type Sale } from '../lib/sales';
import { useCollection } from '../lib/derived';
import { recordReport } from '../lib/recordReport';
import { saveTextFile, toCsv } from '../lib/saveFile';
import { APP_NAME } from '../lib/brand';

const PERIODS = ['This financial year', 'Last financial year', 'This calendar year', 'Last calendar year', 'Choose dates'];
export default function RecordReport() {
  const { ready, animals } = useCollection(); const [list, setList] = useState<Entry[] | null>(null);
  const [period, setPeriod] = useState(PERIODS[0]); const t = today();
  const [from, setFrom] = useState(financialYear(t).from); const [to, setTo] = useState(t);
  useFocusEffect(useCallback(() => { (async () => {
    const { data } = await supabase.auth.getSession(); const uid = data.session?.user.id ?? '';
    try { const [rows, sales] = await Promise.all([allTransfers(), listSales().catch(() => [] as Sale[])]); setList(entries(rows, sales, uid)); }
    catch { setList([]); notify('Couldn\'t load sales and purchases', 'The report shows hatchlings only. Try again when you\'re online.'); }
  })(); }, []));
  const range = useMemo(() => {
    const fy = financialYear(t), y = +t.slice(0, 4);
    if (period === 'This financial year') return { from: fy.from, to: fy.to };
    if (period === 'Last financial year') { const l = financialYear(`${+fy.from.slice(0, 4) - 1}-07-01`); return { from: l.from, to: l.to }; }
    if (period === 'This calendar year') return { from: `${y}-01-01`, to: `${y}-12-31` };
    if (period === 'Last calendar year') return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
    return { from, to };
  }, [period, from, to, t]);
  const x = useMemo(() => recordReport(list ?? [], animals as any, range.from, range.to), [list, animals, range]);
  if (!ready || !list) return <View style={s.page}><Text style={s.mu}>Loading…</Text></View>;
  const title = `${fmt(range.from)} to ${fmt(range.to)}`;
  const text = () => [`Animal movements, ${title}`, ...x.species.map(sp => [``, `${sp.species}: ${sp.hatched} hatched or born, ${sp.bought} bought, ${sp.sold} sold, ${sp.died} died, ${sp.escaped} escaped`,
    ...sp.moves.map(m => `${fmt(m.day)} · ${m.move}: ${m.animal}${m.sex ? ` (${m.sex})` : ''}${m.person ? ` · ${m.move === 'Sold' ? 'to' : 'from'} ${m.person}` : ''}${m.details ? `, ${m.details}` : ''}`)].join('\n'))].join('\n');
  const share = async () => {
    if (Platform.OS !== 'web') return Share.share({ message: text() });
    try { await (globalThis.navigator as any).clipboard.writeText(text()); notify('Copied', 'Paste it into a document or email.'); } catch { notify('Could not copy'); }
  };
  const csv = () => saveTextFile(`${APP_NAME} licence record ${range.from} to ${range.to}.csv`,
    toCsv(['Date', 'Species', 'Animal', 'Sex', 'Movement', 'Other person', 'Their licence and address', 'Notes'],
      x.moves.map(m => [m.day, m.species, m.animal, m.sex, m.move, m.person, m.person ? m.details : '', m.person ? '' : m.details])),
    'text/csv', 'public.comma-separated-values-text').catch(e => notify('Couldn\'t save the file', String(e?.message ?? e)));
  return (<ScrollView style={s.page}>
    <Text style={s.mu}>Every animal that hatched, was bought, sold, died or escaped in a period, by species, with the other person's name and licence. Use it to fill in your official wildlife records; it doesn't replace them.</Text>
    <Chips opts={PERIODS} v={period} on={setPeriod} />
    {period === 'Choose dates' && <><DateField label="From" value={from} onChange={v => setFrom(v || t)} /><DateField label="To" value={to} onChange={v => setTo(v || t)} /></>}
    <Card><Text style={s.h}>{title}</Text>
      {!x.moves.length && <Text style={s.mu}>Nothing hatched, bought, sold, died or escaped in this period.</Text>}
      {x.species.map(sp => <Text key={sp.species} style={{ color: C.ink, marginTop: 4 }}><Text style={{ fontWeight: '700' }}>{sp.species}</Text>: {sp.hatched} hatched or born · {sp.bought} bought · {sp.sold} sold{sp.died ? ` · ${sp.died} died` : ''}{sp.escaped ? ` · ${sp.escaped} escaped` : ''} · {sp.keptNow} kept now</Text>)}
      <Text style={[s.mu, { marginTop: 6 }]}>Deaths and escapes count when the animal is marked Died or Escaped with a date. Sales only count if they're in Sales and purchases.</Text></Card>
    {x.species.map(sp => <Card key={sp.species}><Text style={s.h}>{sp.species}</Text>
      {sp.moves.map((m, i) => <View key={i} style={{ marginTop: 6 }}>
        <Text style={{ color: C.ink }}><Text style={{ fontWeight: '700' }}>{m.move}</Text> · {fmt(m.day)} · {m.animal}{m.sex ? ` (${m.sex})` : ''}</Text>
        {m.person ? <Text selectable style={{ color: C.ink }}>{m.move === 'Sold' ? 'To' : 'From'} {m.person}</Text> : null}
        {m.details ? <Text selectable style={s.mu}>{m.details}</Text> : null}</View>)}</Card>)}
    {x.moves.length > 0 && <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
      <Btn t="Download CSV (Excel)" onPress={csv} /><Btn t={Platform.OS === 'web' ? 'Copy as text' : 'Share as text'} onPress={share} /></View>}
    <View style={{ height: 60 }} /></ScrollView>);
}
