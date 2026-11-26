export interface Category {
  id: string;
  name: string;
  slug: string;
  /** Set for a sub-category (points at its main category); null/absent for a main category. */
  parentId?: string | null;
  /** Only present where the API includes it (product detail, admin product list). */
  parent?: { id: string; name: string; slug: string } | null;
}

export interface ProductVariant {
  id?: string;
  size: string;
  color: string;
  sku: string;
  // Computed: the sum of this variant's stock across every active warehouse. Read-only — never
  // send this back to the API; send `stockByWarehouse` instead, which is what actually gets saved.
  stock: number;
  // warehouseId -> quantity. Only present where the API includes a full breakdown (admin
  // product/inventory endpoints); absent on public/storefront responses. This is the editable
  // source of truth in the admin UI.
  stockByWarehouse?: Record<string, number>;
  priceOverride?: number;
  /** Packed weight in oz for this variant. null/absent = use the product's weight. */
  weightOz?: number | null;
}

// Measurements (inches) for one size, e.g. { chest: 40, shoulder: 18, sleeves: 25, length: 28 }.
// Every field is optional — a size can have some, all, or none of them.
export type SizeMeasurement = {
  chest?: number;
  shoulder?: number;
  sleeves?: number;
  length?: number;
};

// Keyed by size code ("S", "M", "L"...). Shared by every color of that size.
export type SizeChart = Record<string, SizeMeasurement>;

export interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string;
  images: string[];
  categoryId?: string;
  category?: Category;
  basePrice: number;
  comparePrice?: number;
  costPrice?: number;
  status: "draft" | "active" | "archived";
  isFeatured: boolean;
  isNewArrival: boolean;
  tags: string[];
  variants: ProductVariant[];
  sizeChart?: SizeChart | null;
  // Ounces — used for EasyPost shipping-rate calculation at checkout. Defaults to a generic 16oz
  // (1lb) placeholder; refine per product as real weights become available.
  weightOz: number;
}