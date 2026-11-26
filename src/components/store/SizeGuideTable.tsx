"use client";

import { useState } from "react";
import { MEASUREMENT_FIELDS } from "@/lib/constants/sizes";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Unit = "in" | "cm";

/** One row of the size chart. Measurements are authored in inches. */
export type SizeRow = { size: string; chest: number; shoulder: number; sleeves: number; length: number };

// Centimetres are a pure display conversion of the inch values.
function convert(inches: number, unit: Unit) {
  if (unit === "in") return String(inches);
  return String(Math.round(inches * 2.54 * 10) / 10);
}

export function SizeGuideTable({ rows, title }: { rows: SizeRow[]; title?: string }) {
  const [unit, setUnit] = useState<Unit>("in");

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="text-xs tracking-[0.16em] text-text-muted uppercase">
          {title ? `${title} · ` : ""}
          {unit === "in" ? "inches" : "centimetres"}
        </p>
        <div role="group" aria-label="Measurement unit" className="flex border border-border-strong">
          {(["in", "cm"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              aria-pressed={unit === u}
              className={cn(
                "h-9 min-w-12 cursor-pointer border-none px-3 text-xs font-semibold tracking-[0.14em] uppercase transition-colors duration-200",
                unit === u ? "bg-primary text-white" : "bg-transparent text-[var(--color-text)] hover:bg-bg-subtle"
              )}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border border-border">
        <Table>
          <TableHeader>
            <TableRow className="bg-bg-subtle">
              <TableHead className="px-5 text-[11px] tracking-[0.16em] uppercase">Size</TableHead>
              {MEASUREMENT_FIELDS.map(({ key, label }) => (
                <TableHead key={key} className="px-5 text-[11px] tracking-[0.16em] uppercase">
                  {label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.size}>
                <TableCell className="px-5 py-4 font-semibold">{row.size}</TableCell>
                {MEASUREMENT_FIELDS.map(({ key }) => (
                  <TableCell key={key} className="px-5 py-4 text-text-muted tabular-nums">
                    {convert(row[key], unit)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
