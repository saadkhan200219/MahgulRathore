"use client";

import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  MEASUREMENT_FIELDS,
  MEASUREMENT_UNIT,
  sortSizes,
  type MeasurementKey,
} from "@/lib/constants/sizes";
import type { SizeChart } from "@/lib/types/product";

// While editing, values are kept as text (not numbers) so typing "18." or clearing a box
// behaves naturally. They're converted to numbers once, on save.
export type SizeChartText = Record<string, Partial<Record<MeasurementKey, string>>>;

export function sizeChartToText(chart?: SizeChart | null): SizeChartText {
  const text: SizeChartText = {};
  if (!chart) return text;
  for (const [size, entry] of Object.entries(chart)) {
    text[size] = {};
    for (const { key } of MEASUREMENT_FIELDS) {
      const value = entry?.[key];
      if (typeof value === "number") text[size][key] = String(value);
    }
  }
  return text;
}

/** Converts the editor text into a real size chart, checking every filled-in value on the way. */
export function sizeChartFromText(
  text: SizeChartText,
  sizes: string[]
): { chart: SizeChart; error: string | null } {
  const chart: SizeChart = {};

  for (const size of new Set(sizes)) {
    for (const { key, label } of MEASUREMENT_FIELDS) {
      const raw = text[size]?.[key]?.trim();
      if (!raw) continue; // left empty on purpose — that measurement is simply not shown

      const value = Number(raw);
      if (!Number.isFinite(value) || value <= 0) {
        return { chart, error: `Size ${size}: ${label} must be a number greater than 0` };
      }
      if (value > 200) {
        return { chart, error: `Size ${size}: ${label} looks too large — enter it in inches` };
      }
      chart[size] = { ...chart[size], [key]: value };
    }
  }

  return { chart, error: null };
}

interface SizeChartEditorProps {
  /** The distinct sizes currently used by this product's variants. */
  sizes: string[];
  value: SizeChartText;
  onChange: (value: SizeChartText) => void;
}

export function SizeChartEditor({ sizes, value, onChange }: SizeChartEditorProps) {
  const orderedSizes = sortSizes(sizes);

  const setField = (size: string, key: MeasurementKey, next: string) => {
    onChange({ ...value, [size]: { ...value[size], [key]: next } });
  };

  return (
    <div>
      <label className="font-semibold">Size Measurements</label>
      <p className="mb-3 max-w-lg text-sm text-text-muted">
        Garment measurements in inches for each size. Every size has its own values. Leave a box empty to leave that measurement out. Customers see these
        as a size chart on the product page.
      </p>

      {orderedSizes.length === 0 ? (
        <p className="text-sm text-text-muted">
          Choose a size on a variant above and its measurements row will appear here.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Size</TableHead>
              {MEASUREMENT_FIELDS.map(({ key, label }) => (
                <TableHead key={key}>
                  {label} ({MEASUREMENT_UNIT})
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {orderedSizes.map((size) => (
              <TableRow key={size}>
                <TableCell className="font-semibold">{size}</TableCell>
                {MEASUREMENT_FIELDS.map(({ key, label }) => (
                  <TableCell key={key}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.25"
                      min="0"
                      placeholder="—"
                      aria-label={`${size} ${label}`}
                      value={value[size]?.[key] ?? ""}
                      onChange={(e) => setField(size, key, e.target.value)}
                      className="w-24"
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
