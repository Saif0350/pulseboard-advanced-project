/*
  <AmbientLayers> — the static aurora orbs + grid (no JS). Used directly on
  non-scrolling pages; <Backdrop> wraps it with scroll parallax.
  Orbs are radial-gradients, not CSS blur filters, so transforming them
  stays cheap on the compositor.
*/

const ORBS = [
  { className: "left-[-10%] top-[-12%] h-[44rem] w-[44rem]", color: "var(--brand)", alpha: 0.16, speed: -18 },
  { className: "right-[-14%] top-[18%] h-[38rem] w-[38rem]", color: "var(--brand-2)", alpha: 0.1, speed: -34 },
  { className: "left-[22%] top-[62%] h-[36rem] w-[36rem]", color: "250 85% 65%", alpha: 0.08, speed: -52 },
];

const GRID_MASK = "radial-gradient(ellipse 80% 55% at 50% 0%, #000 30%, transparent 80%)";

export function AmbientLayers() {
  return (
    <>
      {ORBS.map((orb, i) => (
        <div
          key={i}
          data-speed={orb.speed}
          className={`absolute rounded-full will-change-transform ${orb.className}`}
          style={{ background: `radial-gradient(circle at center, hsl(${orb.color} / ${orb.alpha}), transparent 65%)` }}
        />
      ))}
      <div data-grid className="bg-grid absolute inset-0 opacity-60" style={{ maskImage: GRID_MASK, WebkitMaskImage: GRID_MASK }} />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/40 to-transparent" />
    </>
  );
}

export function StaticBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <AmbientLayers />
    </div>
  );
}
