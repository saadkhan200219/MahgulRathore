import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { backfillWarehouseAcrossVariants } from "@/lib/inventory";
import { z } from "zod";

// Live data — never serve a build-time snapshot.
export const dynamic = "force-dynamic";

const warehouseSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(1),
  addressLine1: z.string().optional(),
  addressLine2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().min(2).default("US"),
  isActive: z.boolean().default(true),
  isDefault: z.boolean().default(false),
});

// Admin-only — warehouses are never shown to a customer.
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const warehouses = await prisma.warehouse.findMany({ orderBy: { name: "asc" } });
    return NextResponse.json(warehouses);
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to fetch warehouses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const body = await req.json();
    const data = warehouseSchema.parse(body);

    const warehouse = await prisma.$transaction(async (tx) => {
      // Only one warehouse can be default at a time.
      if (data.isDefault) {
        await tx.warehouse.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
      }

      const created = await tx.warehouse.create({ data });

      // Every product variant that already exists needs an explicit (0) row for this warehouse —
      // otherwise it would be invisible to aggregate queries that group by warehouse, like the
      // low-stock count. See src/lib/inventory.ts for why this invariant matters.
      await backfillWarehouseAcrossVariants(tx, created.id);

      return created;
    });

    return NextResponse.json(warehouse, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if ((err as { code?: string } | null)?.code === "P2002") {
      return NextResponse.json({ error: "A warehouse with this code already exists" }, { status: 409 });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to create warehouse" }, { status: 500 });
  }
}
