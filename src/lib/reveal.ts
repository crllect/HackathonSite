import { gsap, prefersReducedMotion, ScrollTrigger } from "./motion";

export const setupReveals = () => {
  if (prefersReducedMotion()) return () => undefined;

  const context = gsap.context(() => {
    const cards = gsap.utils.toArray<HTMLElement>("[data-reveal]");
    const resting = getComputedStyle(document.documentElement).getPropertyValue("--lift-card").trim() || "13px";
    const tilts = new Map(cards.map((card) => [card, parseFloat(getComputedStyle(card).getPropertyValue("--tilt")) || 0]));
    cards.forEach((card) => (card.style.rotate = "0deg"));
    gsap.set(cards, {
      autoAlpha: 0,
      x: 26,
      y: -48,
      scale: 1.07,
      rotation: (_: number, card: HTMLElement) => (tilts.get(card) ?? 0) + gsap.utils.random(-7, 7),
      rotationX: -24,
      transformPerspective: 1100,
      transformOrigin: "50% 0%",
      "--rest": "46px",
      "--tape": 0,
    });
    ScrollTrigger.batch(cards, {
      start: "top 88%",
      once: true,
      onEnter: (batch) =>
        (batch as HTMLElement[]).forEach((card, index) =>
          gsap
            .timeline({ delay: index * 0.14, onComplete: () => gsap.set(card, { clearProps: "--rest,--tape" }) })
            .to(card, { autoAlpha: 1, duration: 0.18, ease: "none" })
            .to(card, { x: 0, y: 0, scale: 1, rotation: tilts.get(card) ?? 0, "--rest": resting, duration: 0.42, ease: "power3.in" }, 0)
            .to(card, { rotationX: 6, duration: 0.42, ease: "power2.in" }, 0)
            .to(card, { rotationX: 0, duration: 0.55, ease: "elastic.out(1, 0.45)" })
            .to(card, { "--tape": 1, duration: 0.32, ease: "power3.out" }, "-=0.42"),
        ),
    });

    gsap.utils.toArray<SVGPathElement>("[data-scribble]").forEach((path) => {
      gsap.fromTo(
        path,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.9, ease: "power2.out", scrollTrigger: { trigger: path, start: "top 85%", once: true } },
      );
    });
  });

  return () => context.revert();
};
