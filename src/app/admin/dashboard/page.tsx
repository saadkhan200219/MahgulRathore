import { prisma } from "@/lib/prisma";
import { formatCentsUsd } from "@/lib/money";
import { countLowStockVariants } from "@/lib/inventory";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";

// Live counts straight from the database — must not be frozen at build time.
export const dynamic = "force-dynamic";

const LOW_STOCK_THRESHOLD = 5;

export default async function AdminDashboardPage() {
  const [productCount, orderCount, revenue, lowStockCount] = await Promise.all([
    prisma.product.count(),
    prisma.order.count(),
    prisma.order.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { totalCents: true },
    }),
    // Total across active warehouses, not the deprecated scalar column — see src/lib/inventory.ts.
    countLowStockVariants(LOW_STOCK_THRESHOLD),
  ]);

  const stats = [
    { label: "Total Products", value: productCount },
    { label: "Total Orders", value: orderCount },
    { label: "Revenue", value: formatCentsUsd(revenue._sum.totalCents ?? 0) },
    { label: "Low Stock Variants", value: lowStockCount },
  ];

  return (
    <div>
      <h1 className="font-heading text-3xl mb-8">Dashboard</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <Card key={stat.label} className="gap-2">
            <CardDescription>{stat.label}</CardDescription>
            <CardTitle className="text-3xl">{stat.value}</CardTitle>
          </Card>
        ))}
      </div>
    </div>
  );
}
