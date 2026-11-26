export function Hero() {
  return (
    <section className="relative h-[80vh] min-h-[500px] overflow-hidden bg-[var(--color-bg-inverse)]">
      <video
        autoPlay
        muted
        loop
        playsInline
        className="absolute inset-0 h-full w-full object-cover opacity-60"
      >
        <source src="/hero-loop.mp4" type="video/mp4" />
      </video>

      <div className="relative z-[1] flex h-full flex-col items-center justify-center p-8 text-center text-[var(--color-text-inverse)]">
        <h1 className="font-heading text-6xl mb-6">
          MahgulRathore
        </h1>
        <p className="text-lg max-w-[500px] mb-8 text-[var(--color-text-subtle)]">
          Timeless pieces, crafted with intention.
        </p>
        <a
          href="/products"
          className="bg-accent text-[var(--color-text-inverse)] py-4 px-12 no-underline text-sm tracking-wider"
        >
          SHOP THE COLLECTION
        </a>
      </div>
    </section>
  );
}
