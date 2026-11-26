/**
 * ZIP-code check for saved addresses. Shipping and tax are priced off the destination ZIP, so this
 * confirms the ZIP is a real US ZIP and belongs to the state the customer entered. The street is
 * deliberately NOT verified — it doesn't affect the price.
 *
 * Uses the free zippopotam.us lookup (no key). If that service is slow or down, the check is
 * skipped ("fail open") so a third-party outage can never block checkout.
 */

export const ZIP_FORMAT = /^\d{5}(-\d{4})?$/;

type ZipLookup = { states: string[] } | "not-found" | "unavailable";

const LOOKUP_TIMEOUT_MS = 4000;
// ZIP -> state data basically never changes; remember results for the life of the server process.
const cache = new Map<string, ZipLookup>();

async function lookupZip(zip5: string): Promise<ZipLookup> {
  const cached = cache.get(zip5);
  if (cached) return cached;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LOOKUP_TIMEOUT_MS);
  try {
    const res = await fetch(`https://api.zippopotam.us/us/${zip5}`, {
      signal: controller.signal,
      cache: "no-store",
    });
    if (res.status === 404) {
      cache.set(zip5, "not-found");
      return "not-found";
    }
    if (!res.ok) return "unavailable";

    const body = (await res.json()) as { places?: { state?: string; "state abbreviation"?: string }[] };
    const states = (body.places ?? []).flatMap((p) => [p["state abbreviation"], p.state]).filter(Boolean) as string[];
    if (states.length === 0) return "unavailable";

    const result: ZipLookup = { states: states.map((s) => s.toLowerCase()) };
    cache.set(zip5, result);
    return result;
  } catch {
    return "unavailable";
  } finally {
    clearTimeout(timer);
  }
}

/** Returns an error message for the customer, or null when the ZIP is fine (or can't be checked). */
export async function checkZipForState(postalCode: string, state: string): Promise<string | null> {
  const zip = postalCode.trim();
  if (!ZIP_FORMAT.test(zip)) return "Enter a valid 5-digit ZIP code (e.g. 90012)";

  const result = await lookupZip(zip.slice(0, 5));
  if (result === "unavailable") return null;
  if (result === "not-found") return "We couldn't find this ZIP code — please check it";

  if (!result.states.includes(state.trim().toLowerCase())) {
    return "This ZIP code doesn't match the state you entered — please check both";
  }
  return null;
}
