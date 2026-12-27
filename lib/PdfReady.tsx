// "Your PDF is ready" with a Share button: the fresh tap iOS needs to open the share sheet (see lib/pdfShare.ts).
import { useEffect, useState } from 'react';
import { Modal, Text, View } from 'react-native';
import { Btn, C, notify } from './ui';
import { onPdfReady, pdfReady, setPdfReady, sharePdf, downloadPdf } from './pdfShare';

export function PdfReady() {
  const [r, setR] = useState(pdfReady());
  useEffect(() => onPdfReady(setR), []);
  if (!r) return null;
  const pdf = /\.pdf$/i.test(r.name);
  const share = () => {
    // Called straight from the tap, so iOS allows it.
    sharePdf(r.blob, r.name).then(ok => { if (!ok) downloadPdf(r.blob, r.name); setPdfReady(null); })
      .catch((e: any) => notify('Couldn\'t share the PDF', String(e?.message ?? e)));
  };
  return (
    <Modal transparent animationType="fade" onRequestClose={() => setPdfReady(null)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: C.bg, borderRadius: 14, padding: 20, gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: C.ink }}>{pdf ? 'Your PDF is ready' : 'Your file is ready'}</Text>
          <Text style={{ color: C.ink }}>{r.name}</Text>
          <Text style={{ color: C.mu }}>{pdf ? 'Tap Share PDF, then choose Print, Save to Files, Mail or Messages.' : 'Tap Share file, then choose Save to Files, Mail or Messages.'}</Text>
          <Btn t={pdf ? 'Share PDF' : 'Share file'} solid onPress={share} />
          <Btn t="Close" onPress={() => setPdfReady(null)} />
        </View>
      </View>
    </Modal>);
}
