// The one place Decimal <-> cents conversion happens. Do not reimplement
// the multiply/divide inline anywhere else — Order/OrderItem money fields
// are integer cents, while Product/ProductVariant prices are Decimal.
export function toCents(decimalAmount: number): number {
  return Math.round(decimalAmount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

// The store sells in US dollars (Stripe charges USD) — every price shown to a
// user goes through these two helpers so the currency is never hand-typed.
// Shown as the code ("USD 99.00"), never the "$" symbol — the client wants the currency spelled out.
const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  currencyDisplay: "code",
});

/** Formats a dollar amount (number, or a numeric string like Prisma's Decimal JSON) as "USD 99.00". */
export function formatUsd(amount: number | string | null | undefined): string {
  const value = Number(amount);
  return usdFormatter.format(Number.isFinite(value) ? value : 0);
}

/** Formats an integer-cents amount (Order/OrderItem fields) as "USD 99.00". */
export function formatCentsUsd(cents: number): string {
  return formatUsd(fromCents(cents));
}
