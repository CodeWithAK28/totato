/**
 * Hero illustration: a printed gift card with a QR code, in front of the
 * listening page it opens. Decorative only (hidden from screen readers); the
 * QR code is real and points to this site's home page.
 */
export function GiftPreview({ qrDataUrl }: { qrDataUrl: string }) {
  return (
    <div aria-hidden="true" className="relative mx-auto h-[22rem] w-full max-w-[20rem] sm:max-w-sm select-none sm:h-[27rem]">
      {/* The listening page, as it appears on the recipient's phone. */}
      <div className="absolute top-0 right-1 w-52 rotate-3 rounded-[2rem] border border-border bg-surface p-3 shadow-xl sm:w-64">
        <div className="@container grid aspect-square place-items-center rounded-3xl bg-gradient-to-br from-[#f3c9a8] via-[#d97f5a] to-[#8f3a22] text-white">
          <span className="text-[38cqw] leading-none drop-shadow-sm">♪</span>
        </div>
        <div className="px-1 pt-3 pb-1 text-center">
          <p className="text-[0.6rem] font-semibold tracking-wider text-accent uppercase">A recording for you</p>
          <p className="mt-0.5 font-semibold">Happy birthday, Mum</p>
        </div>
        <div className="mt-2 flex items-center gap-2.5 rounded-2xl border border-border p-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
            <svg viewBox="0 0 24 24" className="ml-0.5 size-4 fill-current">
              <path d="M7 4.5v15a1 1 0 0 0 1.53.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
            </svg>
          </span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
            <span className="block h-full w-2/5 rounded-full bg-accent" />
          </span>
          <span className="text-[0.65rem] text-muted tabular-nums">1:12</span>
        </div>
      </div>

      {/* The printed card with the QR code. */}
      <div className="absolute bottom-2 left-1 w-44 -rotate-6 rounded-2xl bg-[#fffaf4] p-4 text-[#2b2420] shadow-2xl ring-1 ring-black/5 sm:w-52">
        {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
        <img src={qrDataUrl} alt="" className="aspect-square w-full rounded-md bg-white" />
        <p className="mt-3 text-center font-serif text-lg italic">Scan me &amp; listen</p>
        <p className="text-center text-xs text-[#6e625a]">with love, Sam</p>
      </div>
    </div>
  );
}
