import { apiClient } from "@/lib/api/client";
import type { CartLineItem, ShippingQuoteSummary } from "@/lib/types/shipping";

export async function fetchShippingQuote(addressId: string, items: CartLineItem[]): Promise<ShippingQuoteSummary> {
  const res = await apiClient.post<ShippingQuoteSummary>("/checkout/shipping-quote", { addressId, items });
  return res.data;
}

/** Preview of the sales tax Stripe Tax will charge. `available: false` = show "at payment". */
export type TaxEstimate =
  | { available: false }
  | {
      available: true;
      totalTaxCents: number;
      shippingTaxCents: number;
      itemsTaxCents: number;
      breakdown: { name: string; ratePercent: string; amountCents: number }[];
      totalCents: number;
    };

export async function fetchTaxEstimate(quoteId: string, items: CartLineItem[]): Promise<TaxEstimate> {
  const res = await apiClient.post<TaxEstimate>("/checkout/tax-estimate", { quoteId, items });
  return res.data;
}

export async function createCheckoutSession(
  addressId: string,
  quoteId: string,
  items: CartLineItem[]
): Promise<{ url: string }> {
  const res = await apiClient.post<{ url: string }>("/checkout/session", { addressId, quoteId, items });
  return res.data;
}
