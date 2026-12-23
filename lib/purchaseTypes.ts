/** The yearly package as the paywall needs it, the same on every platform. */
export type Pkg = { price: string; raw: unknown };
export type BuyResult = 'purchased' | 'cancelled' | { error: string };
