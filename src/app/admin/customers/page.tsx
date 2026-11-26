"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { formatUsd } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface Customer {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  lifetimeSpend: number;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 40, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmTarget, setConfirmTarget] = useState<Customer | null>(null);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/customers", {
        params: { search: search || undefined, page },
      });
      setCustomers(res.data.customers);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Failed to load customers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCustomers();
  };

  const confirmToggle = async () => {
    if (!confirmTarget) return;
    try {
      await apiClient.patch(`/admin/customers/${confirmTarget.id}`, {
        isActive: !confirmTarget.isActive,
      });
      toast.success(confirmTarget.isActive ? "Customer deactivated" : "Customer reactivated");
      setConfirmTarget(null);
      fetchCustomers();
    } catch {
      toast.error("Failed to update customer");
    }
  };

  return (
    <div>
      <h1 className="font-heading text-3xl mb-6">Customers</h1>

      <form onSubmit={handleSearch} className="mb-4">
        <Input
          placeholder="Search by name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-[300px]"
        />
      </form>

      {loading ? (
        <p className="text-text-muted">Loading...</p>
      ) : customers.length === 0 ? (
        <p className="text-text-muted">No customers found.</p>
      ) : (
        <div className="rounded-[var(--radius-lg)] border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Lifetime Spend</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Active</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell className="text-text-muted">{c.email}</TableCell>
                  <TableCell className="text-text-muted">
                    {new Date(c.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell>{c.orderCount}</TableCell>
                  <TableCell>{formatUsd(c.lifetimeSpend)}</TableCell>
                  <TableCell>
                    <Badge variant={c.isActive ? "success" : "error"}>
                      {c.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Switch
                      checked={c.isActive}
                      onCheckedChange={() => setConfirmTarget(c)}
                    />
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
        itemLabel="customers"
        onPageChange={setPage}
        className="mt-6"
      />

      <Dialog open={!!confirmTarget} onOpenChange={(open) => !open && setConfirmTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirmTarget?.isActive ? "Deactivate" : "Reactivate"} &quot;{confirmTarget?.name}&quot;?
            </DialogTitle>
          </DialogHeader>
          <p className="text-text-muted">
            {confirmTarget?.isActive
              ? "This immediately blocks this customer from logging in. Their orders and data are kept."
              : "This restores this customer's ability to log in."}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmTarget(null)}>
              Cancel
            </Button>
            <Button
              variant={confirmTarget?.isActive ? "destructive" : "default"}
              onClick={confirmToggle}
            >
              {confirmTarget?.isActive ? "Deactivate" : "Reactivate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
