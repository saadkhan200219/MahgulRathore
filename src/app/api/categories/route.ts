import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { assertValidParent, CategoryRuleError, isUniqueViolation } from "@/lib/categories";
import { z } from "zod";

// Live catalog data — never serve a build-time snapshot.
export const dynamic = "force-dynamic";

const categorySchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  isActive: z.boolean().optional(),
  // null / omitted = a main category; an id = a sub-category of that main category.
  parentId: z.string().nullable().optional(),
});

// Flat list of active categories; each carries `parentId` so callers can build the tree
// (see src/lib/category-tree.ts). A sub-category is hidden while its main category is inactive.
export async function GET() {
  const categories = await prisma.category.findMany({
    where: {
      isActive: true,
      OR: [{ parentId: null }, { parent: { isActive: true } }],
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json(categories);
}

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const body = await req.json();
    const data = categorySchema.parse(body);

    if (data.parentId) await assertValidParent(data.parentId);

    const category = await prisma.category.create({ data });
    return NextResponse.json(category, { status: 201 });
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
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
