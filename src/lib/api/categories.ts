import { apiClient } from "@/lib/api/client";
import type { Category } from "@/lib/types/product";

export async function fetchCategories(): Promise<Category[]> {
  const res = await apiClient.get<Category[]>("/categories");
  return res.data;
}