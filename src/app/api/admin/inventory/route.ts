import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { withStockBreakdown } from "@/lib/inventory";

// Live data — never serve a build-time snapshot.
export const dynamic = "force-dynamic";

// Every variant across every product, with its per-warehouse stock breakdown — the day-to-day
// "adjust stock" view, separate from the full product editor (receiving a shipment or doing a
// stock take shouldn't require opening the whole product form). Search matches product name or SKU.
export async function GET(req: NextRequest) {
  try {
    requireAdmin(req);
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "40");

    const where = search
      ? {
          OR: [
            { sku: { contains: search, mode: "insensitive" as const } },
            { product: { name: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {};

    const [variants, total, warehouses] = await Promise.all([
      prisma.productVariant.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, slug: true } },
          stockEntries: { include: { warehouse: true } },
        },
        orderBy: [{ product: { name: "asc" } }, { size: "asc" }, { color: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.productVariant.count({ where }),
      // Every warehouse (active or not) so the table's columns stay stable even if one gets
      // deactivated mid-session; the frontend decides how to gray out inactive columns.
      prisma.warehouse.findMany({ orderBy: { name: "asc" } }),
    ]);

    const rows = variants.map((v) => {
      const { product, ...variant } = withStockBreakdown(v);
      return { ...variant, product };
    });

    return NextResponse.json({
      rows,
      warehouses,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to fetch inventory" }, { status: 500 });
  }
}
