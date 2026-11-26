// Product colors are free-text names typed in admin ("Black", "Off White", "Navy"). For the shop
// filter and product page we show a real swatch when the name is a recognizable color, and fall
// back to a plain text chip otherwise — so an unusual name like "Storm" still works, just
// without a dot. Isomorphic.

const COLOR_HEX: Record<string, string> = {
  black: "#0a0a0a",
  jetblack: "#0a0a0a",
  white: "#ffffff",
  offwhite: "#f4f1ea",
  ivory: "#f6f1e1",
  cream: "#f1e7d0",
  ecru: "#e9dfc8",
  beige: "#d9c7a7",
  sand: "#cdb48f",
  tan: "#b8956a",
  camel: "#b07d48",
  khaki: "#a89a6a",
  olive: "#6b6b3a",
  green: "#2f6b3a",
  forest: "#25412c",
  forestgreen: "#25412c",
  sage: "#9caf88",
  mint: "#bfe3cf",
  teal: "#1f6b6b",
  navy: "#1b2440",
  navyblue: "#1b2440",
  blue: "#2b4c8c",
  royalblue: "#2a4fbf",
  skyblue: "#8ec1e6",
  lightblue: "#a9cbe8",
  denim: "#3f5e86",
  grey: "#8a8a8a",
  gray: "#8a8a8a",
  lightgrey: "#c9c9c9",
  lightgray: "#c9c9c9",
  heathergrey: "#a7a7a7",
  heathergray: "#a7a7a7",
  charcoal: "#3a3a3a",
  silver: "#c0c0c0",
  red: "#b3261e",
  burgundy: "#6b1f2a",
  maroon: "#5c1a23",
  wine: "#6a1b2d",
  rust: "#a4492b",
  brown: "#5b3a24",
  chocolate: "#4a2c1a",
  coffee: "#4b3426",
  pink: "#e8a5b5",
  blush: "#efc3c3",
  rose: "#c46a7a",
  purple: "#5b3a7a",
  lavender: "#b9a7d6",
  yellow: "#e8c547",
  mustard: "#c9a227",
  orange: "#d9772b",
  coral: "#e0735e",
};

export function colorToHex(name: string): string | null {
  const key = name.toLowerCase().replace(/[^a-z]/g, "");
  return COLOR_HEX[key] ?? null;
}

/** Very light swatches need a visible border to read against a white background. */
export function isLightColor(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 200;
}
