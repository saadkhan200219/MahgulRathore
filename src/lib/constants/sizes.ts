// Locked sizing standard — see MahgulRathore-SRS.md Section 12.
// Always store the short code (e.g. "M"), never the spelled-out word.
// Do not add a size here without documenting it in the SRS first.
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;

export type Size = (typeof SIZES)[number];

// For display only (tooltips, size guides) — never stored in the DB.
export const SIZE_LABELS: Record<Size, string> = {
  XS: "Extra Small",
  S: "Small",
  M: "Medium",
  L: "Large",
  XL: "Extra Large",
  XXL: "Extra Extra Large",
};

// Garment measurements defined per size on each product (inches — the store sells in the US).
// The order here is the column order everywhere (admin editor and product page).
export const MEASUREMENT_FIELDS = [
  { key: "chest", label: "Chest" },
  { key: "shoulder", label: "Shoulder" },
  { key: "sleeves", label: "Sleeves" },
  { key: "length", label: "Length" },
] as const;

export type MeasurementKey = (typeof MEASUREMENT_FIELDS)[number]["key"];

export const MEASUREMENT_UNIT = "in";

/** Sorts size codes into the standard order (XS → XXL); anything unrecognised goes last. */
export function sortSizes(sizes: string[]): string[] {
  const rank = (size: string) => {
    const index = (SIZES as readonly string[]).indexOf(size);
    return index === -1 ? SIZES.length : index;
  };
  return [...sizes].sort((a, b) => rank(a) - rank(b));
}

// US numeric equivalency, for customer-facing display (size guide, product page hints).
export const SIZE_US_NUMERIC: Record<Size, string> = {
  XS: "0–2",
  S: "4–6",
  M: "8–10",
  L: "12–14",
  XL: "16–18",
  XXL: "20–22",
};
