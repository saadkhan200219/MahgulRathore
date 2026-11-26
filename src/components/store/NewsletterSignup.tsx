"use client";

import { useState } from "react";
import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function NewsletterSignup() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Please enter your email");
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post("/newsletter", { email });
      toast.success(res.data.alreadySubscribed ? "You're already on the list" : "You're subscribed");
      setEmail("");
      setDone(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to subscribe");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative overflow-hidden bg-bg-inverse">
      {/* Faint oversized serif mark — texture without introducing any new color. */}
      <p
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 font-heading leading-none whitespace-nowrap text-white/[0.04] select-none [font-size:clamp(6rem,22vw,18rem)]"
      >
        MR
      </p>
      <div className="relative mx-auto max-w-[var(--container-max)] px-5 py-24 text-center md:px-8 md:py-32">
        <p className="mb-4 text-[11px] font-semibold tracking-[0.3em] text-accent-light uppercase">The List</p>
        <h2 className="font-heading text-4xl leading-[1.05] font-medium text-white md:text-6xl">Stay in the Loop</h2>
        <p className="mx-auto mt-5 max-w-md leading-relaxed text-text-subtle">
          New arrivals, restocks, and the occasional word from us — no more than that.
        </p>

        <form onSubmit={handleSubmit} className="mx-auto mt-12 flex max-w-lg items-center border-b border-white/30 transition-colors focus-within:border-white">
          <label htmlFor="newsletter-email" className="sr-only">
            Email address
          </label>
          <input
            id="newsletter-email"
            type="email"
            autoComplete="email"
            placeholder="Your email address"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setDone(false);
            }}
            className="min-w-0 flex-1 border-none bg-transparent px-1 py-4 text-base text-white outline-none placeholder:text-text-subtle"
          />
          <button
            type="submit"
            disabled={loading}
            className={cn(
              "group flex shrink-0 cursor-pointer items-center gap-2 border-none bg-transparent px-1 py-4 text-xs font-semibold tracking-[0.2em] text-white uppercase transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
            )}
          >
            {done ? (
              <>
                Subscribed <CheckIcon className="size-4 text-accent-light" />
              </>
            ) : (
              <>
                {loading ? "Subscribing" : "Subscribe"}
                <ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
              </>
            )}
          </button>
        </form>
      </div>
    </section>
  );
}
