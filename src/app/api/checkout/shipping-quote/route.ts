import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-guard";
import { createShippingQuote, ShippingError } from "@/lib/shipping";
import { z } from "zod";
import { hit, tooManyRequests } from "@/lib/rate-limit";

// Always calculates live rates — never cached/prerendered.
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  addressId: z.string(),
  items: z
    .array(z.object({ variantId: z.string().max(64), quantity: z.number().int().positive().max(999) }))
    .min(1)
    .max(50),
});

// Requires login (no guest checkout, enforced server-side here too, not just by proxy.ts).
// Never trusts price/warehouse/shipping cost from the client — this is the one place a shipping
// fee gets computed, and it's always re-derived from the DB + a live EasyPost rate lookup.
export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (!hit(`shipping-quote:${auth.userId}`, 30, 10 * 60 * 1000)) return tooManyRequests();
    const body = await req.json();
    const data = bodySchema.parse(body);

    const quote = await createShippingQuote(auth.userId, data.addressId, data.items);
    return NextResponse.json(quote);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof ShippingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("POST /api/checkout/shipping-quote failed:", err);
    return NextResponse.json({ error: "Failed to calculate shipping" }, { status: 500 });
  }
}
