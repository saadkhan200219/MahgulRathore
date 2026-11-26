import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

// Live data — never serve a build-time snapshot.
export const dynamic = "force-dynamic";

// Admin: the category tree (active and inactive), searchable and paginated.
// Pagination is over MAIN categories; each one comes with all of its sub-categories.
// Distinct from the public GET /api/categories, which only returns active ones as a
// flat array for the storefront/product-form dropdowns.
//
//   ?parents=true  → every main category as a plain list (no pagination), for the
//                    "Parent category" dropdown in the create/edit form.
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const { searchParams } = new URL(req.url);

    if (searchParams.get("parents") === "true") {
      const categories = await prisma.category.findMany({
        where: { parentId: null },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      });
      return NextResponse.json({ categories });
    }

    const search = searchParams.get("search") || undefined;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "40");

    // A search matches a main category by its own name OR by any of its sub-categories' names.
    const match = search ? { contains: search, mode: "insensitive" as const } : undefined;
    const where = {
      parentId: null,
      ...(match ? { OR: [{ name: match }, { children: { some: { name: match } } }] } : {}),
    };

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        where,
        orderBy: { name: "asc" },
        skip: (page - 1) * limit,
        take: limit,
        include: { children: { orderBy: { name: "asc" } } },
      }),
      prisma.category.count({ where }),
    ]);

    return NextResponse.json({
      categories,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}
