import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { upsertVariantStock, withStockBreakdown } from "@/lib/inventory";
import { z } from "zod";

const patchSchema = z.object({
  stockByWarehouse: z.record(z.string(), z.number().int().min(0)),
  note: z.string().optional(),
});

interface RouteParams {
  params: Promise<{ variantId: string }>;
}

// Quick stock adjustment from the Inventory page — doesn't touch anything else about the variant.
export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { variantId } = await params;
    const body = await req.json();
    const data = patchSchema.parse(body);

    const variant = await prisma.$transaction(async (tx) => {
      const exists = await tx.productVariant.findUnique({ where: { id: variantId }, select: { id: true } });
      if (!exists) throw new Error("NOT_FOUND");

      await upsertVariantStock(tx, variantId, data.stockByWarehouse, "manual_adjustment", data.note);

      return tx.productVariant.findUniqueOrThrow({
        where: { id: variantId },
        include: { stockEntries: { include: { warehouse: true } } },
      });
    });

    return NextResponse.json(withStockBreakdown(variant));
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to update stock" }, { status: 500 });
  }
}
