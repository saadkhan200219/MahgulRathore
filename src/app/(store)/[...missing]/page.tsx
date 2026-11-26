import { notFound } from "next/navigation";

// Catch-all for URLs that match no other route, so they get the branded 404 inside the store
// shell (src/app/(store)/not-found.tsx) instead of Next's bare default page. Every real route is
// more specific than this one, so it only ever matches when nothing else does.
export default function MissingPage() {
  notFound();
}
