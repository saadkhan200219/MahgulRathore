// Stripe Tax product tax codes (see the Stripe Tax Categories reference in the Dashboard).
// Clothing gets state-specific clothing exemptions applied automatically; shipping is taxed
// according to each state's shipping-taxability rules. Both require Stripe Tax to be enabled in
// the Dashboard (Tax Settings) — not something app code can turn on.
export const CLOTHING_TAX_CODE = "txcd_30011000";
export const SHIPPING_TAX_CODE = "txcd_92010001";
