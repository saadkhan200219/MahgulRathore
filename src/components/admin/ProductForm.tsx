"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiClient } from "@/lib/api/client";
import { fetchCategories } from "@/lib/api/categories";
import { categoryOptions } from "@/lib/category-tree";
import { fetchWarehouses } from "@/lib/api/warehouses";
import { toast } from "sonner";
import { VariantBuilder } from "@/components/admin/VariantBuilder";
import {
  SizeChartEditor,
  sizeChartToText,
  sizeChartFromText,
  type SizeChartText,
} from "@/components/admin/SizeChartEditor";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category, Product, ProductVariant } from "@/lib/types/product";
import type { Warehouse } from "@/lib/types/warehouse";

interface ProductFormProps {
  initialData?: Product;
}

export function ProductForm({ initialData }: ProductFormProps) {
  const router = useRouter();
  const isEditMode = !!initialData;

  const [categories, setCategories] = useState<Category[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState(initialData?.name ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [categoryId, setCategoryId] = useState(initialData?.categoryId ?? "");
  const [basePrice, setBasePrice] = useState(initialData?.basePrice?.toString() ?? "");
  const [comparePrice, setComparePrice] = useState(initialData?.comparePrice?.toString() ?? "");
  const [costPrice, setCostPrice] = useState(initialData?.costPrice?.toString() ?? "");
  const [status, setStatus] = useState<Product["status"]>(initialData?.status ?? "draft");
  const [isFeatured, setIsFeatured] = useState(initialData?.isFeatured ?? false);
  const [isNewArrival, setIsNewArrival] = useState(initialData?.isNewArrival ?? false);
  const [tags, setTags] = useState(initialData?.tags?.join(", ") ?? "");
  const [weightOz, setWeightOz] = useState(initialData?.weightOz?.toString() ?? "16");
  const [images, setImages] = useState<string[]>(initialData?.images ?? []);
  const [variants, setVariants] = useState<ProductVariant[]>(initialData?.variants ?? []);
  const [sizeChartText, setSizeChartText] = useState<SizeChartText>(() =>
    sizeChartToText(initialData?.sizeChart)
  );

  // Main categories, each followed by its sub-categories.
  const options = categoryOptions(categories);

  // The distinct sizes the variants use — each one gets its own measurements row.
  const variantSizes = Array.from(new Set(variants.map((v) => v.size).filter(Boolean)));

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => toast.error("Failed to load categories"));
    fetchWarehouses()
      .then((all) => setWarehouses(all.filter((w) => w.isActive)))
      .catch(() => toast.error("Failed to load warehouses"));
  }, []);

  const autoSlug = (value: string) => {
    setName(value);
    if (!isEditMode) {
      setSlug(
        value
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "")
      );
    }
  };

  const validate = (): string | null => {
    if (!name.trim()) return "Name is required";
    if (!slug.trim()) return "Slug is required";
    if (!basePrice || parseFloat(basePrice) <= 0) return "Base price must be greater than 0";
    if (!weightOz || parseInt(weightOz, 10) <= 0) return "Weight must be greater than 0";
    if (variants.length === 0) return "At least one variant is required";
    for (const v of variants) {
      // Color is optional — only size and SKU are required.
      if (!v.size.trim() || !v.sku.trim()) {
        return "Every variant needs a size and a SKU filled in";
      }
      if (v.weightOz != null && (!Number.isInteger(v.weightOz) || v.weightOz <= 0)) {
        return "Variant weight must be a whole number of ounces greater than 0";
      }
      if (Object.values(v.stockByWarehouse ?? {}).some((q) => q < 0)) {
        return "Stock cannot be negative";
      }
    }
    return sizeChartFromText(sizeChartText, variantSizes).error;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }

    setSaving(true);
    const payload = {
      name,
      slug,
      description: description || undefined,
      images,
      categoryId: categoryId || undefined,
      basePrice: parseFloat(basePrice),
      comparePrice: comparePrice ? parseFloat(comparePrice) : undefined,
      costPrice: costPrice ? parseFloat(costPrice) : undefined,
      status,
      isFeatured,
      isNewArrival,
      tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
      weightOz: parseInt(weightOz, 10),
      variants: variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        size: v.size,
        color: v.color.trim(),
        sku: v.sku,
        stockByWarehouse: v.stockByWarehouse ?? {},
        priceOverride: v.priceOverride,
        weightOz: v.weightOz ?? null,
      })),
      // Always sent — an empty `{}` is how an existing chart gets cleared.
      sizeChart: sizeChartFromText(sizeChartText, variantSizes).chart,
    };

    try {
      if (isEditMode) {
        await apiClient.put(`/products/${initialData!.id}`, payload);
        toast.success("Product updated");
      } else {
        await apiClient.post("/products", payload);
        toast.success("Product created");
      }
      router.push("/admin/products");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  return (
    // Uses the full admin content width (the layout caps it at 1400px). On wide screens
    // (xl = 1280px and up, e.g. 1920x1080) Basic Information and Pricing & Status sit side by
    // side, so the whole top of the form is visible without scrolling; below that it stacks.
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Stays in view at the top of the scrolling pane, so Save is always one click away. */}
      <div className="sticky top-0 z-10 flex gap-3 border-b border-border bg-bg-subtle/95 py-4 backdrop-blur">
        <Button type="submit" disabled={saving} className="px-8">
          {saving ? "Saving..." : isEditMode ? "Update Product" : "Create Product"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/admin/products")} className="px-8">
          Cancel
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
      <div className="rounded-[var(--radius-lg)] border border-border bg-[var(--color-bg)] p-6 xl:col-span-7">
        <h2 className="font-heading text-xl mb-5">Basic Information</h2>
        <div className="flex flex-col gap-5">
          <div>
            <Label htmlFor="name" required className="mb-2">Product Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => autoSlug(e.target.value)}
              placeholder="e.g. Embroidered Kurta"
            />
          </div>

          <div>
            <Label htmlFor="slug" required className="mb-2">Slug</Label>
            <Input
              id="slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="embroidered-kurta"
            />
          </div>

          <div>
            <Label htmlFor="description" className="mb-2">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-36"
            />
          </div>

          <div>
            <Label className="mb-1">Category</Label>
            <p className="mb-2 text-sm text-text-muted">
              Groups similar products together (e.g. &quot;Hoodies&quot;, &quot;Sweatshirts&quot;) so
              customers can browse and filter by type on the shop page. Pick a sub-category (e.g.
              &quot;Zip Hoodies&quot;) for the most specific match — the product also shows up
              under its main category. Manage the list under{" "}
              <Link href="/admin/categories" className="text-primary hover:underline">
                Categories
              </Link>
              .
            </p>
            <Select
              value={categoryId || "none"}
              onValueChange={(v) => setCategoryId(v === "none" ? "" : (v as string))}
            >
              <SelectTrigger>
                <SelectValue>
                  {(v: string) =>
                    v === "none" || !v ? "— No category —" : options.find((o) => o.id === v)?.label
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— No category —</SelectItem>
                {options.map((o) => (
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
            <Label htmlFor="tags" className="mb-2">Tags (comma-separated)</Label>
            <Input
              id="tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="new-arrival, festive, cotton"
            />
          </div>
        </div>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-border bg-[var(--color-bg)] p-6 xl:col-span-5">
        <h2 className="font-heading text-xl mb-5">Pricing &amp; Status</h2>
        <p className="mb-5 text-sm text-text-muted">
          <span className="font-semibold">Base Price</span> is what this product sells for by
          default. Every variant below uses this price automatically — you only need to set a
          variant&apos;s own price (under Variants) for the rare case where one specific size
          should cost more or less than the rest.
        </p>
        <div className="grid grid-cols-3 gap-4 mb-5">
          <div>
            <Label htmlFor="basePrice" required className="mb-2">Base Price (USD)</Label>
            <Input
              id="basePrice"
              type="number"
              step="0.01"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="comparePrice" className="mb-2">Compare Price</Label>
            <Input
              id="comparePrice"
              type="number"
              step="0.01"
              value={comparePrice}
              onChange={(e) => setComparePrice(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="costPrice" className="mb-2">Cost Price</Label>
            <Input
              id="costPrice"
              type="number"
              step="0.01"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
            />
          </div>
        </div>

        <div className="mb-5">
          <Label className="mb-2">Status</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as Product["status"])}>
            <SelectTrigger className="w-48">
              <SelectValue>
                {(v: string) => ({ draft: "Draft", active: "Active", archived: "Archived" }[v] ?? v)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-8">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="w-4 h-4 cursor-pointer"
            />
            <span className="text-sm font-semibold">Featured Product</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isNewArrival}
              onChange={(e) => setIsNewArrival(e.target.checked)}
              className="w-4 h-4 cursor-pointer"
            />
            <span className="text-sm font-semibold">New Arrival</span>
          </label>
        </div>
      </div>
      </div>

      <div className="rounded-[var(--radius-lg)] border border-border bg-[var(--color-bg)] p-6">
        <h2 className="font-heading text-xl mb-5">Images</h2>
        <ImageUploader images={images} onChange={setImages} />
      </div>

      <div className="rounded-[var(--radius-lg)] border border-border bg-[var(--color-bg)] p-6">
        {/* Weight lives with the variants: this is the default every size uses, and the Weight
            column below overrides it per size. Drives the shipping rate at checkout. */}
        <div className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-2 border-b border-border pb-6">
          <div>
            <Label htmlFor="weightOz" required className="mb-2">Default weight (oz)</Label>
            <Input
              id="weightOz"
              type="number"
              step="1"
              min="1"
              className="w-32"
              value={weightOz}
              onChange={(e) => setWeightOz(e.target.value)}
            />
          </div>
          <p className="max-w-xl pb-2 text-sm text-text-muted">
            Packed weight used to calculate shipping at checkout (16oz = 1lb). Every size uses this
            unless you enter its own weight in the Weight column below.
          </p>
        </div>
        <VariantBuilder
          variants={variants}
          onChange={setVariants}
          basePrice={basePrice}
          warehouses={warehouses}
          defaultWeightOz={weightOz}
        />
      </div>

      <div className="rounded-[var(--radius-lg)] border border-border bg-[var(--color-bg)] p-6">
        <SizeChartEditor sizes={variantSizes} value={sizeChartText} onChange={setSizeChartText} />
      </div>

    </form>
  );
}
