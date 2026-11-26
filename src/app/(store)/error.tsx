"use client"; // Error boundaries must be Client Components

import { useEffect } from "react";
import Link from "next/link";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";

export default function StoreError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-5 py-24 text-center md:py-36">
      <p className="text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Something Went Wrong</p>
      <h1 className="mt-4 font-heading text-4xl leading-tight font-medium md:text-5xl">We hit an unexpected snag</h1>
      <p className="mt-4 max-w-md text-text-muted">
        This page didn&apos;t load properly. Please try again — if it keeps happening, let us know.
      </p>
      {error.digest && <p className="mt-3 text-xs text-text-muted">Reference: {error.digest}</p>}

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Button variant="default" size="xl" onClick={() => retry()}>
          Try Again
        </Button>
        <Button variant="outline-strong" size="xl" render={<Link href={routes.home} />}>
          Back to Home
        </Button>
      </div>
    </div>
  );
}
