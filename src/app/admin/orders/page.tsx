"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { formatCentsUsd } from "@/lib/money";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  SHIPPING_STATUSES,
  orderStatusVariant,
  paymentStatusVariant,
  shippingStatusVariant,
} from "@/lib/order-status";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

interface Order {
  id: string;
  orderNumber: string;
  status: (typeof ORDER_STATUSES)[number];
  paymentStatus: (typeof PAYMENT_STATUSES)[number];
  shippingStatus: (typeof SHIPPING_STATUSES)[number];
  totalCents: number;
  createdAt: string;
  user: { name: string; email: string };
}

const ALL = "all";

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(ALL);
  const [paymentStatus, setPaymentStatus] = useState(ALL);
  const [shippingStatus, setShippingStatus] = useState(ALL);
  const [page, setPage] = useState(1);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/orders", {
        params: {
          search: search || undefined,
          status: status === ALL ? undefined : status,
          paymentStatus: paymentStatus === ALL ? undefined : paymentStatus,
          shippingStatus: shippingStatus === ALL ? undefined : shippingStatus,
          page,
        },
      });
      setOrders(res.data.orders);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Failed to load orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, paymentStatus, shippingStatus, page]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchOrders();
  };

  return (
    <div>
      <h1 className="font-heading text-3xl mb-6">Orders</h1>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form onSubmit={handleSearch}>
          <Input
            placeholder="Search order # or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-[260px]"
          />
        </form>

        <Select value={status} onValueChange={(v) => { setStatus(v as string); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Order Status">
              {(v: string) => (v === ALL ? "All Statuses" : v)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Statuses</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={paymentStatus} onValueChange={(v) => { setPaymentStatus(v as string); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Payment">
              {(v: string) => (v === ALL ? "All Payments" : v)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Payments</SelectItem>
            {PAYMENT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={shippingStatus} onValueChange={(v) => { setShippingStatus(v as string); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Shipping">
              {(v: string) => (v === ALL ? "All Shipping" : v)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All Shipping</SelectItem>
            {SHIPPING_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <p className="text-text-muted">Loading...</p>
      ) : orders.length === 0 ? (
        <p className="text-text-muted">No orders match these filters.</p>
      ) : (
        <>
          <div className="rounded-[var(--radius-lg)] border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Shipping</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-semibold">{order.orderNumber}</TableCell>
                    <TableCell className="text-text-muted">
                      {order.user.name}
                      <br />
                      <span className="text-xs">{order.user.email}</span>
                    </TableCell>
                    <TableCell className="text-text-muted">
                      {new Date(order.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>{formatCentsUsd(order.totalCents)}</TableCell>
                    <TableCell>
                      <Badge variant={orderStatusVariant[order.status]}>{order.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={paymentStatusVariant[order.paymentStatus]}>{order.paymentStatus}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={shippingStatusVariant[order.shippingStatus]}>{order.shippingStatus}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" render={<Link href={`/admin/orders/${order.id}`} />}>
                        View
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
            itemLabel="orders"
            onPageChange={setPage}
            className="mt-6"
          />
        </>
      )}
    </div>
  );
}
