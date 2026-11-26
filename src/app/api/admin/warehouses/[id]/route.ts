import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { assertWarehouseDeletable, WarehouseRuleError } from "@/lib/warehouses";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  code: z.string().min(1).optional(),
  addressLine1: z.string().nullable().optional(),
  addressLine2: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  country: z.string().min(2).optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const body = await req.json();
    const data = updateSchema.parse(body);

    const warehouse = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.warehouse.updateMany({
          where: { isDefault: true, NOT: { id } },
          data: { isDefault: false },
        });
      }
      return tx.warehouse.update({ where: { id }, data });
    });

    return NextResponse.json(warehouse);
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
    return NextResponse.json({ error: "Failed to update warehouse" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;

    await assertWarehouseDeletable(id);
    await prisma.warehouse.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof WarehouseRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to delete warehouse" }, { status: 500 });
  }
}
