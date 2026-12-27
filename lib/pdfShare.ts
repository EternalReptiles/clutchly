// Getting a PDF to the user in the web app. Added to an iPhone's home screen, the web app can't print or download
// (iOS ignores both there), but it can open the share sheet with the file, which has Print, Save to Files and Mail.
/** True in the web app added to the home screen (iOS standalone mode). */
export const inHomeScreenApp = () => typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true);
/** The share sheet with the PDF; false if this browser can't share files. */
export async function sharePdf(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type || 'application/pdf' }); const nav = navigator as any;
  if (!nav.canShare?.({ files: [file] })) return false;
  try { await nav.share({ files: [file] }); } catch (e: any) { if (e?.name !== 'AbortError') throw e; }
  return true;
}
export function downloadPdf(blob: Blob, name: string) {
  const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60_000);
}
// iOS only opens the share sheet straight after a tap. When making the PDF took a moment (photos, licence), that tap has
// expired and iOS refuses (NotAllowedError), so the PDF waits here and <PdfReady> asks for a fresh tap to share it.
type Ready = { blob: Blob; name: string } | null;
let ready: Ready = null; const listeners = new Set<(r: Ready) => void>();
export const pdfReady = () => ready;
export const setPdfReady = (r: Ready) => { ready = r; listeners.forEach(f => f(r)); };
export const onPdfReady = (f: (r: Ready) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** Home-screen app: share sheet (download if sharing files isn't supported); a browser: download. */
export async function deliverPdf(blob: Blob, name: string) {
  if (!inHomeScreenApp()) return downloadPdf(blob, name);
  try { if (!await sharePdf(blob, name)) downloadPdf(blob, name); }
  catch (e: any) { if (e?.name === 'NotAllowedError') setPdfReady({ blob, name }); else throw e; }
}
