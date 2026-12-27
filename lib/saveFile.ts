// Saving a text file the user asked for (CSV exports, the data export): a download in a browser, the share sheet in
// the iPhone home-screen app (lib/pdfShare.ts) and in the phone apps (Save to Files, Mail, ...).
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { File as FSFile, Paths } from 'expo-file-system';
import { deliverPdf } from './pdfShare';

export async function saveTextFile(name: string, text: string, mime: string, uti: string) {
  if (Platform.OS === 'web') return deliverPdf(new Blob([text], { type: mime }), name);
  const f = new FSFile(Paths.cache, name);
  if (f.exists) f.delete();
  f.create(); await f.write(text);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(f.uri, { mimeType: mime, UTI: uti, dialogTitle: name });
}

/** Rows as CSV (Excel and Numbers open it). Every value quoted; a leading = + - @ is defused so it isn't run as a formula. */
export function toCsv(header: string[], rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@]/.test(s) && typeof v !== 'number') s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + [header, ...rows].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
