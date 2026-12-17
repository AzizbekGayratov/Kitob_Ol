// The same deposit rule as the API (see server/src/deposit.ts for why these numbers).
// Kept in step by hand: change both files together.

export const DEPOSIT_SHARE = { NEW: 1.0, GOOD: 0.8, WORN: 0.6 } as const;
export const MIN_DEPOSIT = 5_000;

export function depositFor(marketPrice: number, condition: keyof typeof DEPOSIT_SHARE): number {
  const raw = marketPrice * DEPOSIT_SHARE[condition];
  return Math.max(MIN_DEPOSIT, Math.ceil(raw / 1000) * 1000);
}
