// Subscriptions on the website, through RevenueCat Web Billing (card payments by Stripe, in RevenueCat's own checkout).
// Like the app, the website only starts purchases: whether someone is Pro is decided on the server
// (revenuecat-webhook -> subscriptions table). The same RevenueCat customer (the Supabase user id) is used on every
// platform, so Pro bought here also unlocks the iPhone and Android apps, and the other way round.
import { ErrorCode, Purchases, PurchasesError } from '@revenuecat/purchases-js';
import brand from '../brand.json';
import type { BuyResult, Pkg } from './purchaseTypes';
export type { BuyResult, Pkg } from './purchaseTypes';

const key: string = (brand.revenuecat as { webApiKey?: string }).webApiKey ?? '';
/** False until a real RevenueCat Web Billing key (rcb_…) is put in brand.json. */
export const purchasesAvailable = !!key && !key.includes('REPLACE_ME');
let rc: Purchases | null = null; let user: string | null = null; let email: string | undefined;

/** RevenueCat needs to know who is buying before anything else: the Supabase user id, as in the apps. */
export async function purchasesLogIn(uid: string, userEmail?: string) {
  user = uid; email = userEmail;
  if (!purchasesAvailable) return;
  try { if (!rc) rc = Purchases.configure({ apiKey: key, appUserId: uid }); else if (rc.getAppUserId() !== uid) await rc.changeUser(uid); }
  catch { rc = null; }
}
export async function purchasesLogOut() { user = null; email = undefined; try { rc?.close(); } catch { /* already closed */ } rc = null; }
const ready = () => { if (!rc && user) purchasesLogIn(user, email); return rc; };

export async function yearlyPackage(): Promise<Pkg | null> {
  const r = ready(); if (!r) return null;
  const o = await r.getOfferings({ currency: 'AUD' }).catch(() => r.getOfferings());
  const pkgs = o.current?.availablePackages ?? [];
  const p = o.current?.annual ?? pkgs.find(x => x.webBillingProduct.identifier === brand.revenuecat.products.yearly) ?? pkgs[0] ?? null;
  return p && { price: p.webBillingProduct.currentPrice.formattedPrice, raw: p };
}
/** Shows RevenueCat's checkout over the page (card details go to Stripe, never to Clutchly). */
export async function buy(pkg: Pkg): Promise<BuyResult> {
  const r = ready(); if (!r) return { error: 'Purchases are not available right now.' };
  try { await r.purchase({ rcPackage: pkg.raw as any, customerEmail: email, selectedLocale: 'en' }); return 'purchased'; }
  catch (e) {
    if (e instanceof PurchasesError && e.errorCode === ErrorCode.UserCancelledError) return 'cancelled';
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
/** Nothing to restore on the website: Pro follows the Clutchly account. */
export async function restore(): Promise<{ hasPro: boolean } | { error: string }> { return { error: 'Not needed on the website.' }; }
export async function redeemCode() {}
export const isWebStore = (store: string | null) => store === 'RC_BILLING' || store === 'STRIPE' || store === 'PADDLE';
/** Where to manage it: RevenueCat's page for a website subscription, otherwise the store it was bought in. */
export async function manageUrl(store: string | null): Promise<string | null> {
  if (store === 'PLAY_STORE') return 'https://play.google.com/store/account/subscriptions';
  if (store === 'APP_STORE' || store === 'MAC_APP_STORE') return 'https://apps.apple.com/account/subscriptions';
  const r = ready(); if (!r) return null;
  try { return (await r.getCustomerInfo()).managementURL; } catch { return null; }
}
