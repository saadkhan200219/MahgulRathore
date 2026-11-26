import { notFound } from "next/navigation";

// The shipping & returns policy isn't decided yet, so this page is switched off
// (nothing links to it any more). When the client confirms the policy, replace
// this with the real content and link it from the footer again.
export default function ShippingReturnsPage() {
  notFound();
}
