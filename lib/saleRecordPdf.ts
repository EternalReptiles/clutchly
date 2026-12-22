// Phones make the buyer's record with expo-print from recordHtml (lib/saleRecord.ts); jsPDF is only in the web app
// (lib/saleRecordPdf.web.ts).
import type { SaleRecord } from './saleRecord';
export function recordPdf(_r: SaleRecord | SaleRecord[], _appName?: string): Blob {
  throw new Error('recordPdf is only used on the web');
}
