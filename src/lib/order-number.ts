// Short, readable order numbers, e.g. "MR-20260926-K3F9" — shown to customers and used in the
// Stripe success-page redirect. Not a database sequence; collisions are astronomically unlikely,
// and Order.orderNumber is @unique in the schema as a hard backstop regardless.
export function generateOrderNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `MR-${date}-${random}`;
}
