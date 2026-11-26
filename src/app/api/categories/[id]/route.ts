import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { assertValidParent, CategoryRuleError, isUniqueViolation } from "@/lib/categories";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  slug: z.string().min(2).optional(),
  description: z.string().optional(),
  // null clears the image; omitted leaves it untouched.
  imageUrl: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  // null makes it a main category; omitted leaves its parent untouched.
  parentId: z.string().nullable().optional(),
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

    if (data.parentId) await assertValidParent(data.parentId, id);

    const category = await prisma.category.update({ where: { id }, data });
    return NextResponse.json(category);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof CategoryRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (isUniqueViolation(err)) {
      return NextResponse.json({ error: "A category with this slug already exists" }, { status: 409 });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to update category" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;

    // Never silently orphan or delete sub-categories along with their parent.
    const childCount = await prisma.category.count({ where: { parentId: id } });
    if (childCount > 0) {
      throw new CategoryRuleError(
        `This category has ${childCount} sub-categor${childCount === 1 ? "y" : "ies"}. Delete or move ${
          childCount === 1 ? "it" : "them"
        } first`,
        409
      );
    }

    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof CategoryRuleError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
