// Brand phrases only — no shipping, returns or other policy promises.
const PHRASES = ["Mahgul Rathore", "Hoodies & Sweatshirts", "Designed In-House", "New Arrivals"];

export function MarqueeBanner() {
  // Rendered twice back-to-back so the CSS animation (translateX 0 -> -50%)
  // loops seamlessly with no visible jump.
  const track = [...PHRASES, ...PHRASES, ...PHRASES, ...PHRASES];

  return (
    <div className="overflow-hidden border-y border-white/10 bg-primary py-5" aria-hidden="true">
      <div className="flex w-max animate-marquee gap-12 whitespace-nowrap">
        {[...track, ...track].map((phrase, i) => (
          <span key={i} className="flex items-center gap-12 font-heading text-xl tracking-[0.06em] text-white italic md:text-2xl">
            {phrase}
            <span className="text-sm text-accent-light not-italic">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
