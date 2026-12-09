/* ===== Register page: hero entrance, the docking logo and drifting planets ===== */
(() => {
  const CM = window.CM, G = CM.G, seal = document.querySelector(".hero-seal");
  if (!CM.motion) { if (seal) seal.classList.add("seal-docked"); return; }
  const hero = document.querySelector(".hero"), title = hero.querySelector("[data-split]");
  const chars = CM.splitChars(title), rest = hero.querySelectorAll(".kicker, .lead, .actions");
  G.set(chars, { yPercent: 120, rotateX: -90, opacity: 0, filter: "blur(12px)" });
  G.set(rest, { y: 30, opacity: 0 });
  G.set(".hero-seal", { scale: 0.6, opacity: 0, rotate: -40 });
  CM.ready(() => {
    G.timeline()
      .to(".hero-seal", { scale: 1, opacity: 1, rotate: 0, duration: 2, ease: "expo.out" }, 0)
      .to(chars, { yPercent: 0, rotateX: 0, opacity: 1, filter: "blur(0px)", duration: 1.3, ease: "expo.out", stagger: 0.05 }, 0.1)
      .to(rest, { y: 0, opacity: 1, duration: 1, ease: "power4.out", stagger: 0.1 }, 0.5);
  });
  if (CM.ST) {
    // the logo slides right until its centre sits on the screen edge, fades, and stays docked there (it is fixed, so it no longer scrolls)
    if (seal) G.to(seal, { x: () => innerWidth - (seal.offsetLeft + seal.offsetWidth / 2), "--seal-fade": () => (innerWidth <= 860 ? 0.3 : 0.4), ease: "power1.inOut",
      scrollTrigger: { trigger: hero, start: "top top", end: "60% top", scrub: 0.6, invalidateOnRefresh: true } });
    document.querySelectorAll(".role .planet").forEach((p) =>
      G.fromTo(p, { y: 40 }, { y: -40, ease: "none", scrollTrigger: { trigger: p.closest(".role"), start: "top bottom", end: "bottom top", scrub: true } }));
  }
})();
