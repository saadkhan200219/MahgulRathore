import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { prisma } from "@/lib/prisma";
import { sumStock } from "@/lib/stock-math";
import type { SizeChart } from "@/lib/types/product";

// Must always load the current product from the database. A cached copy here
// would show an old price/stock in the form and then save it back over the
// real one.
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: PageProps) {
  const { id } = await params;

  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      // All warehouses (active or not) — an admin editing this product should still see stock
      // sitting in a deactivated one, even though it won't count toward what customers can buy.
      variants: { include: { stockEntries: { include: { warehouse: true } } } },
    },
  });

  if (!product) notFound();

  // Prisma returns Decimal fields as Decimal objects — convert to plain numbers for the client component
  const serialized = {
    ...product,
    basePrice: Number(product.basePrice),
    comparePrice: product.comparePrice ? Number(product.comparePrice) : undefined,
    costPrice: product.costPrice ? Number(product.costPrice) : undefined,
    description: product.description ?? undefined,
    categoryId: product.categoryId ?? undefined,
    category: product.category ?? undefined,
    status: product.status as "draft" | "active" | "archived",
    // Stored as JSON in the database; `unknown` first because Prisma types it as a generic JSON value.
    sizeChart: (product.sizeChart as unknown as SizeChart | null) ?? undefined,
    variants: product.variants.map((v) => {
      const { stockEntries, ...rest } = v;
      return {
        ...rest,
        priceOverride: v.priceOverride ? Number(v.priceOverride) : undefined,
        stock: sumStock(stockEntries.filter((e) => e.warehouse.isActive)),
        stockByWarehouse: Object.fromEntries(stockEntries.map((e) => [e.warehouseId, e.quantity])),
      };
    }),
  };

  return (
    <div>
      <h1 style={{ fontFamily: "var(--font-heading)", fontSize: "var(--text-3xl)", marginBottom: "var(--space-6)" }}>
        Edit Product
      </h1>
      <ProductForm initialData={serialized} />
    </div>
  );
}