import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { getCategoryScopeIds } from "@/lib/categories";
import { withComputedStock } from "@/lib/inventory";

export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const categoryId = searchParams.get("categoryId") || undefined;
    const status = searchParams.get("status") || undefined;
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const dateFrom = searchParams.get("dateFrom");
    const dateTo = searchParams.get("dateTo");
    // Default true: hide any product with a variant at 0 stock unless explicitly turned off.
    const hasStock = searchParams.get("hasStock") !== "false";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "40");

    // A main category matches its own products and those of all its sub-categories.
    const categoryIds = categoryId ? await getCategoryScopeIds(categoryId) : undefined;

    const baseWhere = {
      ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}),
      ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
      ...(status ? { status } : {}),
      ...(minPrice || maxPrice
        ? {
            basePrice: {
              ...(minPrice ? { gte: Number(minPrice) } : {}),
              ...(maxPrice ? { lte: Number(maxPrice) } : {}),
            },
          }
        : {}),
      ...(dateFrom || dateTo
        ? {
            createdAt: {
              ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
              // include the whole "to" day, not just midnight
              ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
            },
          }
        : {}),
    };

    // "Out of stock" now means zero units across every active warehouse, not a scalar column.
    const variantOutOfStock = {
      stockEntries: { none: { quantity: { gt: 0 }, warehouse: { isActive: true } } },
    };

    const where = hasStock
      ? { ...baseWhere, variants: { every: { NOT: variantOutOfStock } } }
      : baseWhere;

    const [products, total, hiddenByStock] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { include: { parent: true } },
          variants: { include: { stockEntries: { where: { warehouse: { isActive: true } }, select: { quantity: true } } } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
      // How many products the "Has Stock" filter is hiding right now, so the
      // admin UI can say so instead of the list just silently looking empty.
      hasStock
        ? prisma.product.count({
            where: { ...baseWhere, variants: { some: variantOutOfStock } },
          })
        : Promise.resolve(0),
    ]);

    return NextResponse.json({
      products: products.map((p) => ({ ...p, variants: p.variants.map(withComputedStock) })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      hiddenByStock,
    });
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}
