// Makes the buyer record PDF for one animal or several (one after another, each from a new page) and hands it over:
// the share sheet in the home-screen app, a download in a browser, the share sheet on phones (expo-print).
// Used by the animal page (lib/SaleRecordCard.tsx) and Hand over several (app/handover.tsx).
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { fmt, today } from './logic';
import { APP_NAME } from './brand';
import { getState } from './store';
import { coverOf } from './photos';
import { supabase } from './supabase';
import { getLicence, licenceLines } from './transfers';
import { buildRecord, recordFileName, recordHtml, type SaleRecord } from './saleRecord';
import { recordPdf } from './saleRecordPdf';
import { deliverPdf } from './pdfShare';
import type { Ev } from './history';
import { grandparentsText, pedigree } from './lineage';

export type BuyerDetails = { name: string; licence: string; expires?: string | null; address: string; day: string; price: string; includeNotes: boolean };

/** The cover photo: a data URL on the web (for jsPDF), a signed URL on phones (expo-print loads it). Null if offline. */
async function coverImage(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from('animal-photos').createSignedUrl(path, 600);
  if (!data?.signedUrl) return null;
  if (Platform.OS !== 'web') return data.signedUrl;
  const blob = await (await fetch(data.signedUrl)).blob();
  return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = () => res(null); fr.readAsDataURL(blob); });
}

/** Builds and shares the PDF. `morphs` is the genes text per animal (useMorphs). Returns whether your licence was on it. */
export async function makeBuyerPdf(ids: string[], morphs: Record<string, string>, b: BuyerDetails): Promise<{ licence: boolean }> {
  const st = getState(); const name = (id?: string | null) => id ? st.animals.find(x => x.id === id)?.name : undefined;
  const lic = await getLicence().catch(() => null);
  const buyer = [b.name.trim(), b.licence.trim() && `Licence ${b.licence.trim()}`, b.expires && `Licence expires ${fmt(b.expires)}`, b.address.trim()].filter(Boolean) as string[];
  const recs: SaleRecord[] = [];
  for (const id of ids) {
    const a = st.animals.find(x => x.id === id); if (!a) continue;
    const cover = coverOf(st.animal_photos, id);
    recs.push(buildRecord({
      animal: a as any, morph: morphs[id], mother: name(a.mother_id), father: name(a.father_id), bredBySeller: !!a.pairing_id,
      grandparents: grandparentsText(pedigree(st.animals as any[], a as any)),
      events: (st.events as unknown as Ev[]).filter(e => e.animal_id === id),
      seller: lic ? licenceLines(lic) : [], buyer, saleDate: b.day, price: b.price, includeNotes: b.includeNotes,
      photo: cover ? await coverImage(cover.path).catch(() => null) : null,
    }, fmt, today()));
  }
  if (!recs.length) throw new Error('No animals to put on it.');
  const file = recs.length === 1 ? recordFileName(recs[0]) : `Records for ${recs.length} animals.pdf`;
  if (Platform.OS === 'web') await deliverPdf(recordPdf(recs, APP_NAME), file);
  else {
    const { uri } = await Print.printToFileAsync({ html: recordHtml(recs, APP_NAME), width: 595, height: 842 });
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: file });
  }
  return { licence: !!lic };
}
export const NO_LICENCE_TEXT = 'Your details aren\'t on the record (offline, or not saved in Account › Wildlife licence), so it has lines to fill in instead.';
