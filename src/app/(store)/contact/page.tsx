"use client";

import { useState } from "react";
import Link from "next/link";
import { MailIcon } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { CONTACT_EMAIL } from "@/lib/seo";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = "name" | "email" | "message";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const clearError = (field: Field) => {
    if (errors[field]) setErrors((x) => ({ ...x, [field]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<Field, string>> = {};
    if (!name.trim()) nextErrors.name = "Enter your name";
    if (!email.trim()) nextErrors.email = "Enter your email address";
    else if (!EMAIL_RE.test(email.trim())) nextErrors.email = "Enter a valid email address";
    if (!message.trim()) nextErrors.message = "Write a message";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSending(true);
    try {
      await apiClient.post("/contact", { name, email, message });
      toast.success("Message sent — we'll get back to you soon");
      setName("");
      setEmail("");
      setMessage("");
      setSent(true);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const errorProps = (field: Field) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `${field}-error` : undefined,
  });

  const errorText = (field: Field) =>
    errors[field] ? (
      <p id={`${field}-error`} className="mt-1.5 text-xs text-error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-14 pb-24 md:px-8 md:pt-20">
      <header className="max-w-2xl">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Get in Touch</p>
        <h1 className="font-heading text-6xl leading-[0.95] font-medium md:text-7xl">Contact</h1>
        <p className="mt-6 text-lg leading-relaxed text-text-muted">
          Questions about an order, a product, or anything else — send us a message and we&apos;ll reply as soon as we can.
        </p>
      </header>

      <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6 lg:col-span-7">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <Label htmlFor="name" required className="mb-2">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
                autoComplete="name"
                className="h-11 rounded-none"
                {...errorProps("name")}
              />
              {errorText("name")}
            </div>
            <div>
              <Label htmlFor="email" required className="mb-2">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError("email");
                }}
                autoComplete="email"
                className="h-11 rounded-none"
                {...errorProps("email")}
              />
              {errorText("email")}
            </div>
          </div>

          <div>
            <Label htmlFor="message" required className="mb-2">Message</Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                clearError("message");
              }}
              className="min-h-44 rounded-none"
              {...errorProps("message")}
            />
            {errorText("message")}
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Button type="submit" variant="default" size="xl" disabled={sending} className="min-w-52">
              {sending ? "Sending…" : "Send Message"}
            </Button>
            {sent && <p className="text-sm text-text-muted animate-in fade-in-0">Thanks — your message is on its way.</p>}
          </div>
        </form>

        <aside className="lg:col-span-4 lg:col-start-9">
          <div className="border border-border bg-bg-subtle p-8">
            <MailIcon className="size-6 text-accent" strokeWidth={1.5} />
            <h2 className="mt-5 font-heading text-2xl">Email us directly</h2>
            <a href={`mailto:${CONTACT_EMAIL}`} className="link-underline mt-2 inline-block text-[var(--color-text)] no-underline">
              {CONTACT_EMAIL}
            </a>
            <div className="mt-8 border-t border-border pt-6 text-sm text-text-muted">
              <p>Looking for sizing help?</p>
              <Link href={routes.sizeGuide} className="link-underline mt-1 inline-block text-[var(--color-text)] no-underline">
                See the Size Guide
              </Link>
              <p className="mt-4">Common questions</p>
              <Link href={routes.faq} className="link-underline mt-1 inline-block text-[var(--color-text)] no-underline">
                Read the FAQ
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
