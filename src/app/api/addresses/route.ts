import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { z } from "zod";
import { checkZipForState } from "@/lib/zip-check";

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

export async function GET(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    const addresses = await prisma.address.findMany({
      where: { userId: auth.userId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(addresses);
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch addresses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    const body = await req.json();
    const data = addressSchema.parse(body);

    const zipError = await checkZipForState(data.postalCode, data.state);
    if (zipError) {
      return NextResponse.json({ error: zipError, field: "postalCode" }, { status: 422 });
    }

    const address = await prisma.$transaction(async (tx) => {
      if (data.isDefaultShipping) {
        await tx.address.updateMany({
          where: { userId: auth.userId },
          data: { isDefaultShipping: false },
        });
      }
      if (data.isDefaultBilling) {
        await tx.address.updateMany({
          where: { userId: auth.userId },
          data: { isDefaultBilling: false },
        });
      }
      return tx.address.create({ data: { ...data, userId: auth.userId } });
    });

    return NextResponse.json(address, { status: 201 });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to create address" }, { status: 500 });
  }
}
