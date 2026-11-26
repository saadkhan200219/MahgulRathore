import Image from "next/image";

/**
 * Split layout for /login and /register: brand image on the left (desktop only), form on the right.
 */
export function AuthSplit({
  eyebrow,
  title,
  description,
  image,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  children: React.ReactNode;
}) {
  return (
    // `data-fill-main` + flex-1: the store layout turns <main> into a flex column for this page, so
    // the split fills exactly the viewport space left under the header — no hard-coded heights —
    // and grows naturally if the form is taller than that. Both columns share the grid row, so
    // the image always matches the form column's height and meets the footer flush.
    <div data-fill-main className="grid flex-1 grid-cols-1 lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-primary lg:block">
        {/* Anchored near the top (where the faces are) and zoomed from the top edge, so the crop
            on wide/short screens trims the background rather than the model's head. */}
        <Image
          src={image}
          alt=""
          fill
          priority
          sizes="50vw"
          className="origin-top object-cover object-[50%_18%] opacity-90 animate-kenburns"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/5 to-transparent" />
        <div className="absolute right-12 bottom-12 left-12 text-white">
          <p className="text-[11px] font-semibold tracking-[0.28em] uppercase opacity-80">MahgulRathore</p>
          <p className="mt-3 max-w-md font-heading text-4xl leading-tight">Hoodies and sweatshirts, designed in-house.</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-14 md:px-10 lg:py-16">
        <div className="w-full max-w-md animate-in fade-in-0 slide-in-from-bottom-3 duration-700">
          <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">{eyebrow}</p>
          <h1 className="font-heading text-5xl leading-[1] font-medium">{title}</h1>
          <p className="mt-3 text-sm text-text-muted">{description}</p>
          <div className="mt-10">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Only same-site paths are honoured as post-login destinations (no open redirects). */
export function safeRedirect(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-xs text-error">
      {message}
    </p>
  );
}
