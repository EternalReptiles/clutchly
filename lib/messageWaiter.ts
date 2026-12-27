// Message someone on the waitlist about matching animals: opens an email or text message with the offer written, or
// copies it for Instagram or Facebook.
import { Linking, Platform, Share } from 'react-native';
import { notify } from './ui';
import { contactKind, offerText, type Wait } from './waitlist';

export async function messageWaiter(w: Wait, animals: { name: string; sex: string; species: string; morph?: string }[]) {
  const body = offerText(w, animals); const c = contactKind(w.contact);
  const url = c.kind === 'email' ? `mailto:${c.to}?subject=${encodeURIComponent('From my waitlist')}&body=${encodeURIComponent(body)}`
    : c.kind === 'sms' ? `sms:${c.to}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(body)}` : null;
  if (url) { try { await Linking.openURL(url); return; } catch { /* fall through to copy */ } }
  if (Platform.OS !== 'web') { await Share.share({ message: body }).catch(() => {}); return; }
  try { await (globalThis.navigator as any).clipboard.writeText(body); notify('Message copied', `Paste it to ${w.name}${w.contact ? ` (${w.contact})` : ''}.`); }
  catch { notify(`Send ${w.name} this`, body); }
}
