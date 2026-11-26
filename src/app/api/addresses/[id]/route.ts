import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { z } from "zod";
import { checkZipForState } from "@/lib/zip-check";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const addressSchema = z.object({
  label: z.string().min(1).default("Default"),
  fullName: z.string().min(1),
  phone: z.string().min(1),
  addressLine1: z.string().min(1),
  addressLine2: z.string().optional(),
  city: z.string().min(1),
  // Required, not optional: this store only ships within the US, and EasyPost can't rate a
  // shipment without a state + ZIP on the destination address.
  state: z.string().min(1),
  postalCode: z.string().min(1),
  country: z.string().min(1),
  isDefaultShipping: z.boolean().default(false),
  isDefaultBilling: z.boolean().default(false),
});

async function assertOwnership(userId: string, id: string) {
  const address = await prisma.address.findUnique({
    where: { id },
    include: { _count: { select: { orders: true, shippingQuotes: true } } },
  });
  if (!address || address.userId !== userId || address.deletedAt) {
    return null;
  }
  return address;
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const auth = requireAuth(req);
    const { id } = await params;
    const existing = await assertOwnership(auth.userId, id);
    if (!existing) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }

    const body = await req.json();
    const data = addressSchema.parse(body);

    // Only re-check the ZIP when it (or the state) actually changed — e.g. "make default" re-sends
    // the same address and shouldn't depend on the lookup service.
    const zipChanged =
      data.postalCode.trim() !== (existing.postalCode ?? "") ||
      data.state.trim().toLowerCase() !== (existing.state ?? "").toLowerCase();
    if (zipChanged) {
      const zipError = await checkZipForState(data.postalCode, data.state);
      if (zipError) {
        return NextResponse.json({ error: zipError, field: "postalCode" }, { status: 422 });
      }
    }

    // A change to where/who it ships to must not rewrite history: past orders (and their shipping
    // labels) and any active shipping quote still point at this row. So when an address in use is
    // edited, save the edit as a NEW address and retire the old one. Label/default-only changes
    // are applied in place.
    const inUse = existing._count.orders > 0 || existing._count.shippingQuotes > 0;
    const changedWhereOrWho =
      data.fullName !== existing.fullName ||
      data.phone !== existing.phone ||
      data.addressLine1 !== existing.addressLine1 ||
      (data.addressLine2 ?? null) !== existing.addressLine2 ||
      data.city !== existing.city ||
      data.state !== (existing.state ?? "") ||
      data.postalCode !== (existing.postalCode ?? "") ||
      data.country !== existing.country;

    const address = await prisma.$transaction(async (tx) => {
      const copyOnEdit = inUse && changedWhereOrWho;
      if (data.isDefaultShipping) {
        await tx.address.updateMany({
          where: { userId: auth.userId, id: { not: id } },
          data: { isDefaultShipping: false },
        });
      }
      if (data.isDefaultBilling) {
        await tx.address.updateMany({
          where: { userId: auth.userId, id: { not: id } },
          data: { isDefaultBilling: false },
        });
      }
      if (!copyOnEdit) {
        return tx.address.update({ where: { id }, data });
      }
      await tx.address.update({
        where: { id },
        data: { deletedAt: new Date(), isDefaultShipping: false, isDefaultBilling: false },
      });
      return tx.address.create({ data: { ...data, userId: auth.userId } });
    });

    return NextResponse.json(address);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update address" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const auth = requireAuth(req);
    const { id } = await params;
    const existing = await assertOwnership(auth.userId, id);
    if (!existing) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }

    if (existing._count.orders > 0 || existing._count.shippingQuotes > 0) {
      // Past orders (and their shipping labels) still point at this row, so it can't be erased —
      // it's hidden from the customer's address book instead.
      await prisma.address.update({
        where: { id },
        data: { deletedAt: new Date(), isDefaultShipping: false, isDefaultBilling: false },
      });
    } else {
      await prisma.address.delete({ where: { id } });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to delete address" }, { status: 500 });
  }
}
