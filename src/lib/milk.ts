/**
 * Daily milk figures for buyers. Bills are kept one per month, so "daily"
 * comes from two places: the usual daily quantity on a buyer's milk price,
 * and a month's billed total spread over the days in that month.
 */

/** True for any product that is milk (Milk, Cow milk, Buffalo Milk...). */
export function isMilk(product: string): boolean {
  return /milk/i.test(product);
}

type RateLike = { product: string; unit: string; dailyQty: unknown; active?: boolean };

/** Usual milk per day across a buyer's active milk prices, or null if none set. */
export function usualDailyMilk(rates: RateLike[]): { qty: number; unit: string } | null {
  let qty = 0;
  let unit: string | null = null;
  for (const r of rates) {
    if (r.active === false || !isMilk(r.product) || r.dailyQty === null || r.dailyQty === undefined) continue;
    const n = Number(r.dailyQty);
    if (!Number.isFinite(n) || n <= 0) continue;
    qty += n;
    unit ??= r.unit;
  }
  return unit === null ? null : { qty, unit };
}

/** Days in the month that `date` falls in. */
export function daysInMonth(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

/** A month's billed quantity as an average per day of that month. */
export function perDayForMonth(quantity: number, monthDate: Date): number {
  return quantity / daysInMonth(monthDate);
}
