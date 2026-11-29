import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";

// Own orders only — customers and admins alike only ever see their own order history here.
export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    const orders = await prisma.order.findMany({
      where: { userId: auth.userId },
      include: {
        // costPrice is internal (what the store paid) — never send it to customers.
        items: { include: { variant: { include: { product: { omit: { costPrice: true } } } } } },
        shippingAddress: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(orders);
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch orders" }, { status: 500 });
  }
}
