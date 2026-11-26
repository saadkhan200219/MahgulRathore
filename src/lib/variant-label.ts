/**
 * "M · Black" when the variant has a colour, just "M" when it doesn't. Colour is optional: a
 * product without a specific colour stores an empty string, and nothing customer- or
 * admin-facing should ever show a dangling separator or an empty colour for it.
 */
export function withColor(size: string, color?: string | null, separator = " · "): string {
  const c = color?.trim();
  return c ? `${size}${separator}${c}` : size;
}
