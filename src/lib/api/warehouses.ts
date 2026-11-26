import { apiClient } from "@/lib/api/client";
import type { Warehouse } from "@/lib/types/warehouse";

// Admin-only (unlike fetchCategories) — warehouses are never shown to a customer, so there's no
// public counterpart to this endpoint. Every caller (ProductForm, VariantBuilder, the Inventory
// page) already runs inside an authenticated admin route.
export async function fetchWarehouses(): Promise<Warehouse[]> {
  const res = await apiClient.get<Warehouse[]>("/admin/warehouses");
  return res.data;
}
