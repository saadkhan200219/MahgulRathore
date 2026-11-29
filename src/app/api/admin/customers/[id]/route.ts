import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { z } from "zod";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const patchSchema = z.object({
  isActive: z.boolean(),
});

// The only mutation this endpoint supports: activate/deactivate a customer's login.
// Customers own their own name/password via /profile — admin does not edit those here.
export async function PATCH(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const body = await req.json();
    const { isActive } = patchSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user || user.role !== "CUSTOMER") {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, name: true, email: true, isActive: true },
    });

    // Deactivating ends the customer's sessions: their refresh tokens are revoked, so they're
    // signed out within the access token's 15-minute lifetime.
    if (!isActive) {
      await prisma.refreshToken.deleteMany({ where: { userId: id } });
    }

    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to update customer" }, { status: 500 });
  }
}
