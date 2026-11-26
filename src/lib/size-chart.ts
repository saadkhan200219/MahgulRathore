import { z } from "zod";
import { MEASUREMENT_FIELDS } from "@/lib/constants/sizes";

// One measurement in inches. Upper bound is only a typo guard (e.g. 400 instead of 40).
const measurement = z.number().positive().max(200);

const sizeMeasurementSchema = z.object({
  chest: measurement.optional(),
  shoulder: measurement.optional(),
  sleeves: measurement.optional(),
  length: measurement.optional(),
});

// { "M": { chest: 40, ... }, "L": { ... } } — keyed by size code.
export const sizeChartSchema = z.record(z.string(), sizeMeasurementSchema);

/**
 * Turns whatever the admin form sent into what gets stored:
 *  - only sizes that actually have a variant on this product (a size removed from the
 *    variants can't leave orphaned measurements behind),
 *  - only measurements that were actually filled in,
 *  - always a plain object — `{}` when there are none, which is also how a saved chart is cleared.
 */
export function cleanSizeChart(
  chart: z.infer<typeof sizeChartSchema> | undefined,
  variantSizes: string[]
): Record<string, Record<string, number>> {
  const cleaned: Record<string, Record<string, number>> = {};
  if (!chart) return cleaned;

  for (const size of new Set(variantSizes)) {
    const entry = chart[size];
    if (!entry) continue;

    const values: Record<string, number> = {};
    for (const { key } of MEASUREMENT_FIELDS) {
      const value = entry[key];
      if (typeof value === "number") values[key] = value;
    }
    if (Object.keys(values).length > 0) cleaned[size] = values;
  }

  return cleaned;
}
