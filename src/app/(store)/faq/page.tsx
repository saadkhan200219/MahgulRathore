import type { Metadata } from "next";
import Link from "next/link";
import { routes } from "@/lib/navigation";
import { JsonLd } from "@/components/seo/JsonLd";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers to common questions about Mahgul Rathore (MahgulRathore) — who we are, sizing, and getting in touch.",
  alternates: { canonical: "/faq" },
};

// No shipping, returns or other policy answers here — those aren't decided yet. The brand
// answers only restate facts already published on the site (About page, home page).
const faqs = [
  {
    question: "What is Mahgul Rathore?",
    answer:
      "Mahgul Rathore (also written MahgulRathore) is a direct-to-consumer clothing label. We design refined hoodies and sweatshirts in-house, in small runs, built around one idea: restraint.",
  },
  {
    question: "Is mahgulrathore.com the official Mahgul Rathore store?",
    answer:
      "Yes. mahgulrathore.com is the official online store of Mahgul Rathore, where the full collection is available to shop.",
  },
  {
    question: "How do I know what size to order?",
    answer:
      "Check our Size Guide for measurements. If you're between sizes, we recommend sizing up for a more relaxed fit.",
  },
  {
    question: "How can I contact you?",
    answer:
      "Use the form on our Contact page — we read every message and reply as soon as we can.",
  },
];

export default function FaqPage() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-14 pb-24 md:px-8 md:pt-20">
      <JsonLd data={faqJsonLd} />
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <header className="lg:col-span-4">
          <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Help</p>
          <h1 className="font-heading text-5xl leading-[1] font-medium md:text-6xl">Frequently Asked Questions</h1>
          <div className="mt-8 h-px w-16 bg-accent" />
        </header>

        <div className="lg:col-span-7 lg:col-start-6">
          <Accordion multiple={false} className="border-t border-border">
            {faqs.map((faq) => (
              <AccordionItem key={faq.question} value={faq.question} className="border-b border-border">
                <AccordionTrigger className="py-6 font-heading text-2xl font-normal hover:no-underline">{faq.question}</AccordionTrigger>
                <AccordionContent>
                  <p className="max-w-xl pb-4 leading-relaxed text-text-muted">{faq.answer}</p>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="mt-16 flex flex-col items-start gap-5 border border-border bg-bg-subtle p-8 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-heading text-2xl">Still have a question?</p>
              <p className="mt-1 text-sm text-text-muted">We&apos;re happy to help.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline-strong" size="xl" render={<Link href={routes.sizeGuide} />}>
                Size Guide
              </Button>
              <Button variant="default" size="xl" render={<Link href={routes.contact} />}>
                Contact Us
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
