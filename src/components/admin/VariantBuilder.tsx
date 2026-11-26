"use client";

import type { ProductVariant } from "@/lib/types/product";
import type { Warehouse } from "@/lib/types/warehouse";
import { SIZES } from "@/lib/constants/sizes";
import { sumStockMap } from "@/lib/stock-math";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { XIcon } from "lucide-react";
import Link from "next/link";

interface VariantBuilderProps {
  variants: ProductVariant[];
  onChange: (variants: ProductVariant[]) => void;
  basePrice?: string;
  /** Active warehouses — one stock column is rendered per warehouse. */
  warehouses: Warehouse[];
  /** The product-level weight (oz), shown as the placeholder for variants without their own. */
  defaultWeightOz?: string;
}

export function VariantBuilder({ variants, onChange, basePrice, warehouses, defaultWeightOz }: VariantBuilderProps) {
  const basePriceLabel = basePrice ? `Base: USD ${basePrice}` : "Base price";
  const addVariant = () => {
    onChange([...variants, { size: "", color: "", sku: "", stock: 0, stockByWarehouse: {} }]);
  };

  const updateVariant = (
    index: number,
    field: keyof ProductVariant,
    value: string | number | Record<string, number> | undefined
  ) => {
    const updated = [...variants];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const updateStock = (index: number, warehouseId: string, quantity: number) => {
    const current = variants[index].stockByWarehouse ?? {};
    updateVariant(index, "stockByWarehouse", { ...current, [warehouseId]: quantity });
  };

  const removeVariant = (index: number) => {
    onChange(variants.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <label className="font-semibold">Variants <span aria-hidden="true" className="text-error">*</span></label>
          <p className="text-sm text-text-muted max-w-lg">
            One row = one purchasable size. Color is optional — leave it empty if the product has no
            specific color (customers are never asked to pick one). SKU is your own internal code for
            that exact variant (e.g. <span className="font-mono">HOODIE-BLK-M</span>) — used to
            track inventory, must be unique across every product in your store. Stock is tracked
            separately for each warehouse; the Total is calculated automatically. Weight is the packed
            weight of that size, used to price shipping — leave it empty to use the product&apos;s
            weight from Pricing &amp; Status.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={addVariant}>
          + Add Variant
        </Button>
      </div>

      {warehouses.length === 0 && (
        <p className="mb-3 text-sm text-text-muted">
          No warehouses set up yet, so stock can&apos;t be entered here. Set one up under{" "}
          <Link href="/admin/warehouses" className="text-primary hover:underline">
            Warehouses
          </Link>{" "}
          first — you can still fill in everything else about this product now.
        </p>
      )}

      {variants.length === 0 ? (
        <p className="text-sm text-text-muted">
          No variants yet. Add at least one (e.g. size M) before saving.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Size</TableHead>
              <TableHead>Color (optional)</TableHead>
              <TableHead>SKU</TableHead>
              {warehouses.map((w) => (
                <TableHead key={w.id}>{w.code}</TableHead>
              ))}
              <TableHead>Total</TableHead>
              <TableHead>Weight (oz)</TableHead>
              <TableHead>Price Override (optional)</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {variants.map((v, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Select
                    value={v.size || undefined}
                    onValueChange={(value) => updateVariant(i, "size", value as string)}
                  >
                    <SelectTrigger className="w-24">
                      <SelectValue placeholder="Size">{(val: string) => val}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {SIZES.map((size) => (
                        <SelectItem key={size} value={size}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </TableCell>
                <TableCell>
                  <Input
                    placeholder="None"
                    value={v.color}
                    onChange={(e) => updateVariant(i, "color", e.target.value)}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    placeholder="e.g. HOODIE-M"
                    value={v.sku}
                    onChange={(e) => updateVariant(i, "sku", e.target.value)}
                  />
                </TableCell>
                {warehouses.map((w) => {
                  const quantity = v.stockByWarehouse?.[w.id] ?? 0;
                  return (
                    <TableCell key={w.id}>
                      <Input
                        type="number"
                        placeholder="0"
                        aria-label={`${w.name} stock`}
                        value={quantity === 0 ? "" : quantity}
                        onChange={(e) =>
                          updateStock(i, w.id, e.target.value === "" ? 0 : parseInt(e.target.value) || 0)
                        }
                        className="w-20"
                      />
                    </TableCell>
                  );
                })}
                <TableCell className="font-semibold">{sumStockMap(v.stockByWarehouse ?? {})}</TableCell>
                <TableCell>
                  <Input
                    type="number"
                    step="1"
                    min="1"
                    aria-label="Variant weight in ounces"
                    placeholder={defaultWeightOz ? `Product: ${defaultWeightOz}` : "Product weight"}
                    value={v.weightOz ?? ""}
                    onChange={(e) =>
                      updateVariant(i, "weightOz", e.target.value ? parseInt(e.target.value, 10) || undefined : undefined)
                    }
                    className="w-28"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder={basePriceLabel}
                    value={v.priceOverride ?? ""}
                    onChange={(e) =>
                      updateVariant(i, "priceOverride", e.target.value ? parseFloat(e.target.value) : undefined)
                    }
                  />
                </TableCell>
                <TableCell>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removeVariant(i)}
                    aria-label="Remove variant"
                  >
                    <XIcon className="text-[var(--color-error)]" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
