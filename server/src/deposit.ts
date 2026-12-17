/**
 * How the deposit is worked out.
 *
 * The owner enters what the book costs to buy today (the market price of a
 * new copy). The deposit is a share of that price, set by the copy's condition:
 *
 *   Like new   100%   the owner would have to pay the full price to replace it
 *   Good        80%   a used copy in good shape sells for less than a new one
 *   Well read   60%   an old, much-read copy is worth less again
 *
 * Why these numbers:
 * - The deposit should cover what the owner actually loses if the book never
 *   comes back. That is the value of their copy, not of a new one, so a worn
 *   copy needs a smaller deposit.
 * - It must not be cheaper for a reader to keep the book than to return it.
 *   At these levels, keeping a book costs about what buying that same copy
 *   second-hand would cost, so there is no gain in keeping it.
 * - A lower deposit lets more readers borrow, which is the point of KitobOL,
 *   so we don't ask for more than the copy is worth.
 *
 * The result is rounded up to the next 1,000 so'm and is never below 5,000.
 * The website uses the same rule (src/lib/deposit.ts) to show it while typing.
 */

export const DEPOSIT_SHARE = { NEW: 1.0, GOOD: 0.8, WORN: 0.6 } as const;
export const MIN_DEPOSIT = 5_000;
export const MIN_PRICE = 5_000;

export type Condition = keyof typeof DEPOSIT_SHARE;

export function depositFor(marketPrice: number, condition: Condition): number {
  const raw = marketPrice * DEPOSIT_SHARE[condition];
  return Math.max(MIN_DEPOSIT, Math.ceil(raw / 1000) * 1000);
}
