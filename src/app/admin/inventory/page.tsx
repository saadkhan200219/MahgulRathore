"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Warehouse } from "@/lib/types/warehouse";
import { withColor } from "@/lib/variant-label";

const LOW_STOCK_THRESHOLD = 5;

interface InventoryRow {
  id: string; // variantId
  sku: string;
  size: string;
  color: string;
  stock: number;
  stockByWarehouse: { warehouseId: string; quantity: number }[];
  product: { id: string; name: string; slug: string };
}

export default function InventoryPage() {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 40, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // Draft edits keyed by "variantId:warehouseId", so typing doesn't save on every keystroke.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingRow, setSavingRow] = useState<string | null>(null);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/inventory", { params: { search: search || undefined, page } });
      setRows(res.data.rows);
      setWarehouses(res.data.warehouses);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchInventory();
  };

  const draftKey = (variantId: string, warehouseId: string) => `${variantId}:${warehouseId}`;

  const currentValue = (row: InventoryRow, warehouseId: string) => {
    const key = draftKey(row.id, warehouseId);
    if (key in drafts) return drafts[key];
    const saved = row.stockByWarehouse.find((s) => s.warehouseId === warehouseId)?.quantity ?? 0;
    return saved === 0 ? "" : String(saved);
  };

  const saveStock = async (row: InventoryRow, warehouseId: string) => {
    const key = draftKey(row.id, warehouseId);
    const draft = drafts[key];
    if (draft === undefined) return; // nothing changed

    const quantity = draft === "" ? 0 : parseInt(draft, 10);
    if (!Number.isFinite(quantity) || quantity < 0) {
      toast.error("Stock must be a number that isn't negative");
      return;
    }
    const previous = row.stockByWarehouse.find((s) => s.warehouseId === warehouseId)?.quantity ?? 0;
    if (quantity === previous) {
      setDrafts((d) => {
        const next = { ...d };
        delete next[key];
        return next;
      });
      return;
    }

    setSavingRow(key);
    try {
      const res = await apiClient.put(`/admin/inventory/${row.id}`, {
        stockByWarehouse: { [warehouseId]: quantity },
      });
      setRows((current) => current.map((r) => (r.id === row.id ? { ...r, ...res.data } : r)));
      setDrafts((d) => {
        const next = { ...d };
        delete next[key];
        return next;
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to update stock");
    } finally {
      setSavingRow(null);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl">Inventory</h1>
          <p className="mt-1 text-sm text-text-muted">
            Adjust stock per warehouse without opening the full product editor. Press Enter or
            click away from a field to save it.
          </p>
        </div>
        <Button variant="outline" render={<Link href="/admin/warehouses" />}>
          Manage Warehouses
        </Button>
      </div>

      {warehouses.length === 0 ? (
        <p className="text-text-muted">
          No warehouses set up yet. Go to{" "}
          <Link href="/admin/warehouses" className="text-primary hover:underline">
            Warehouses
          </Link>{" "}
          first.
        </p>
      ) : (
        <>
          <form onSubmit={handleSearch} className="mb-4">
            <Input
              placeholder="Search by product name or SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-[300px]"
            />
          </form>

          {loading ? (
            <p className="text-text-muted">Loading...</p>
          ) : rows.length === 0 ? (
            <p className="text-text-muted">No variants found.</p>
          ) : (
            <div className="rounded-[var(--radius-lg)] border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Size / Color</TableHead>
                    <TableHead>SKU</TableHead>
                    {warehouses.map((w) => (
                      <TableHead key={w.id}>
                        {w.code}
                        {!w.isActive && <span className="ml-1 text-text-muted">(inactive)</span>}
                      </TableHead>
                    ))}
                    <TableHead>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <Link href={`/admin/products/${row.product.id}/edit`} className="hover:underline">
                          {row.product.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-text-muted">
                        {withColor(row.size, row.color, " / ")}
                      </TableCell>
                      <TableCell className="text-text-muted">{row.sku}</TableCell>
                      {warehouses.map((w) => {
                        const key = draftKey(row.id, w.id);
                        return (
                          <TableCell key={w.id}>
                            <Input
                              type="number"
                              value={currentValue(row, w.id)}
                              placeholder="0"
                              disabled={savingRow === key}
                              onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
                              onBlur={() => saveStock(row, w.id)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                              }}
                              className="w-20"
                            />
                          </TableCell>
                        );
                      })}
                      <TableCell className="font-semibold">
                        {row.stock}
                        {row.stock < LOW_STOCK_THRESHOLD && (
                          <Badge variant="warning" className="ml-2">
                            Low
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            itemLabel="variants"
            onPageChange={setPage}
            className="mt-6"
          />
        </>
      )}
    </div>
  );
}
