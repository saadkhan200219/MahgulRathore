"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { apiClient } from "@/lib/api/client";
import { fetchCategories } from "@/lib/api/categories";
import { categoryOptions } from "@/lib/category-tree";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product, Category } from "@/lib/types/product";
import { formatUsd } from "@/lib/money";

const ALL = "all";
const STATUS_LABELS: Record<string, string> = { draft: "Draft", active: "Active", archived: "Archived" };

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 40, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [hiddenByStock, setHiddenByStock] = useState(0);

  // Filters
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [hasStock, setHasStock] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/products/admin", {
        params: {
          search: search || undefined,
          categoryId: categoryId === ALL ? undefined : categoryId,
          status: status === ALL ? undefined : status,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          hasStock: hasStock ? undefined : "false",
          page,
        },
      });
      setProducts(res.data.products);
      setPagination(res.data.pagination);
      setHiddenByStock(res.data.hiddenByStock ?? 0);
    } catch {
      toast.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, status, hasStock, page]);

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchProducts();
  };

  const clearFilters = () => {
    setSearch("");
    setCategoryId(ALL);
    setStatus(ALL);
    setMinPrice("");
    setMaxPrice("");
    setDateFrom("");
    setDateTo("");
    setHasStock(true);
    setPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/products/${deleteTarget.id}`);
      toast.success("Product deleted");
      setDeleteTarget(null);
      fetchProducts();
    } catch {
      toast.error("Failed to delete product");
    }
  };

  const totalStock = (p: Product) => p.variants.reduce((sum, v) => sum + v.stock, 0);
  const categoryChoices = categoryOptions(categories);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-heading text-3xl">Products</h1>
        <Button render={<Link href="/admin/products/new" />}>+ Add Product</Button>
      </div>

      <form onSubmit={applyFilters} className="mb-6 flex flex-col gap-3 rounded-[var(--radius-lg)] border border-border p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-muted">Name</label>
            <Input
              placeholder="Search by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-[200px]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-muted">Category</label>
            <Select value={categoryId} onValueChange={(v) => { setCategoryId(v as string); setPage(1); }}>
              <SelectTrigger className="w-52">
                <SelectValue>
                  {(v: string) => (v === ALL ? "All Categories" : categoryChoices.find((o) => o.id === v)?.label)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All Categories</SelectItem>
                {categoryChoices.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {/* padding/weight only — a text color here would vanish on the highlighted row */}
                    <span className={o.depth === 1 ? "pl-4" : "font-semibold"}>
                      {o.depth === 1 ? `↳ ${o.name}` : o.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-muted">Status</label>
            <Select value={status} onValueChange={(v) => { setStatus(v as string); setPage(1); }}>
              <SelectTrigger className="w-36">
                <SelectValue>
                  {(v: string) => (v === ALL ? "All Statuses" : STATUS_LABELS[v] ?? v)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-muted">Price</label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="w-24"
              />
              <span className="text-text-muted">–</span>
              <Input
                type="number"
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="w-24"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-muted">Added From</label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-40" />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-text-muted">Added To</label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-40" />
          </div>

          <Button type="submit" variant="outline">Apply</Button>
          <Button type="button" variant="ghost" onClick={clearFilters}>Clear</Button>
        </div>

        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={hasStock}
            onChange={(e) => { setHasStock(e.target.checked); setPage(1); }}
            className="w-4 h-4 cursor-pointer"
          />
          Has Stock
          <span className="text-text-muted font-normal">
            — hides products where any size/color is at 0 stock. Uncheck to see those too.
          </span>
        </label>
      </form>

      {hasStock && hiddenByStock > 0 && (
        <div className="mb-4 rounded-md border border-border bg-bg-subtle p-3 text-sm">
          {hiddenByStock} product{hiddenByStock === 1 ? " is" : "s are"} hidden because at least one
          size/color is out of stock.{" "}
          <button
            type="button"
            onClick={() => {
              setHasStock(false);
              setPage(1);
            }}
            className="cursor-pointer border-none bg-transparent p-0 underline"
          >
            Show them
          </button>
        </div>
      )}

      {loading ? (
        <p className="text-text-muted">Loading...</p>
      ) : products.length === 0 ? (
        <p className="text-text-muted">No products match these filters.</p>
      ) : (
        <>
          <div className="rounded-[var(--radius-lg)] border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead></TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Stock</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      {p.images[0] ? (
                        <Image
                          src={p.images[0]}
                          alt={p.name}
                          width={48}
                          height={48}
                          className="rounded-[var(--radius-sm)] object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-[var(--radius-sm)] bg-bg-muted" />
                      )}
                    </TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell className="text-text-muted">
                      {p.category
                        ? p.category.parent
                          ? `${p.category.parent.name} › ${p.category.name}`
                          : p.category.name
                        : "—"}
                    </TableCell>
                    <TableCell>{formatUsd(p.basePrice)}</TableCell>
                    <TableCell>
                      {totalStock(p) === 0 ? (
                        <span className="text-[var(--color-error)]">Out of stock</span>
                      ) : (
                        totalStock(p)
                      )}
                    </TableCell>
                    <TableCell>
                      {p.status === "active" ? (
                        <Badge variant="success">Active — visible on store</Badge>
                      ) : p.status === "draft" ? (
                        <Badge variant="warning">Draft — hidden from store</Badge>
                      ) : (
                        <Badge variant="outline">Archived — hidden from store</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" render={<Link href={`/admin/products/${p.id}/edit`} />}>
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-[var(--color-error)]"
                        onClick={() => setDeleteTarget(p)}
                      >
                        Delete
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            itemLabel="products"
            onPageChange={setPage}
            className="mt-6"
          />
        </>
      )}

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete &quot;{deleteTarget?.name}&quot;?</DialogTitle>
          </DialogHeader>
          <p className="text-text-muted">This will permanently remove the product and all its variants.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
