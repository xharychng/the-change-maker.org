/* ===== Home page scenes =====
   Hero: the title arrives, the Earth recedes and the moon slips past as you scroll (the plane becomes a comet in space.js).
   The ten: ten stars ignite into the number 10, one per member, linked to the faces below the copy.
   What we do: the three planets slide sideways while the section is pinned (desktop).
   Team: a constellation line joins the portraits and lights each one as it reaches them. */
(() => {
  const CM = window.CM, G = CM.G, motion = CM.motion;

  /* ---------- Hero ---------- */
  const hero = document.querySelector(".hero");
  const title = hero.querySelector("[data-split]");
  if (motion) {
    const chars = CM.splitChars(title);
    const rest = hero.querySelectorAll(".kicker, .lead, .motto, .actions, .ribbon, .coords, .scroll-cue");
    G.set(chars, { yPercent: 120, rotateX: -90, opacity: 0, filter: "blur(12px)" });
    G.set(rest, { y: 34, opacity: 0 });
    G.set(".globe canvas", { scale: 0.72, opacity: 0 });
    CM.ready(() => {
      G.timeline()
        .to(".globe canvas", { scale: 1, opacity: 1, duration: 2.2, ease: "expo.out" }, 0)
        .to(chars, { yPercent: 0, rotateX: 0, opacity: 1, filter: "blur(0px)", duration: 1.3, ease: "expo.out", stagger: 0.04 }, 0.1)
        .to(rest, { y: 0, opacity: 1, duration: 1.1, ease: "power4.out", stagger: 0.1 }, 0.55);
    });
    if (CM.ST) {
      const st = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
      G.to(".globe-in", { scale: 0.42, yPercent: -34, xPercent: 12, opacity: 0.3, ease: "none", scrollTrigger: st });
      G.to(".moon", { y: () => -innerHeight * 1.25, scale: 2.1, ease: "none", scrollTrigger: { ...st, invalidateOnRefresh: true } });
      G.to(hero.querySelector(".wrap"), { yPercent: -18, opacity: 0, ease: "none", scrollTrigger: { trigger: hero, start: "center center", end: "bottom top", scrub: true } });
    }
  }

  /* ---------- The ten: stars ignite into "10" and pair with the faces ---------- */
  const sky = document.querySelector(".ten-sky svg");
  const faces = [...document.querySelectorAll(".faces a")];
  if (sky) {
    const starsEl = [...sky.querySelectorAll(".st")];
    const shapes = [...sky.querySelectorAll(".shape")];
    starsEl.forEach((s, i) => {
      const f = faces[i];
      const on = () => { s.classList.add("hl", "on"); f && f.classList.add("hl"); };
      const off = () => { s.classList.remove("hl"); f && f.classList.remove("hl"); };
      s.addEventListener("pointerenter", on); s.addEventListener("pointerleave", off);
      s.addEventListener("click", () => CM.scrollTo(document.querySelector("#members"), -60));
      if (f) { f.addEventListener("pointerenter", on); f.addEventListener("pointerleave", off); f.addEventListener("focus", on); f.addEventListener("blur", off); }
    });
    if (motion && CM.ST) {
      shapes.forEach((p) => { const l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; });
      G.set(starsEl, { scale: 0, transformOrigin: "50% 50%", transformBox: "fill-box" });
      G.set(faces, { scale: 0, opacity: 0 });
      G.set(sky.querySelectorAll(".ghost"), { opacity: 0 });
      const tl = G.timeline({ paused: true })
        .to(sky.querySelectorAll(".ghost"), { opacity: 1, duration: 1.2, ease: "power2.out" }, 0)
        .to(shapes, { strokeDashoffset: 0, duration: 2, ease: "power2.inOut" }, 0.1);
      starsEl.forEach((s, i) => {
        tl.to(s, { scale: 1, duration: 0.55, ease: "back.out(3)", onStart: () => s.classList.add("on") }, 0.25 + i * 0.16)
          .add(() => setTimeout(() => s.classList.remove("on"), 700), 0.25 + i * 0.16);
        if (faces[i]) tl.to(faces[i], { scale: 1, opacity: 1, duration: 0.5, ease: "back.out(2.2)" }, 0.3 + i * 0.16);
      });
      ScrollTrigger.create({ trigger: ".ten", start: "top 62%", once: true, onEnter: () => tl.play() });
    }
  }

  /* ---------- What we do: pinned sideways scroll on wide screens ---------- */
  const pill = document.querySelector(".pillars");
  if (pill && motion && CM.ST) {
    const track = pill.querySelector(".pillars-track");
    G.matchMedia().add("(min-width: 901px)", () => {
      const dist = () => Math.max(0, track.scrollWidth - (innerWidth - track.getBoundingClientRect().left) + 30);
      G.to(track, { x: () => -dist(), ease: "none", scrollTrigger: { trigger: pill, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 } });
      G.to(pill.querySelectorAll(".pillar .ico"), { rotation: 30, ease: "none", scrollTrigger: { trigger: pill, start: "top top", end: () => "+=" + dist(), scrub: true } });
    });
    G.from(pill.querySelectorAll(".pillar"), { y: 80, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.12, scrollTrigger: { trigger: track, start: "top 85%" } });
  }

  /* ---------- Team: the constellation line ---------- */
  const team = document.querySelector(".team");
  if (team) {
    const svg = team.querySelector(".team-lines"), path = svg.querySelector("path");
    const members = [...team.querySelectorAll(".member")];
    let cum = [], len = 0, prog = motion ? 0 : 1;
    const layout = () => {
      const tr = team.getBoundingClientRect();
      const pts = members.map((m) => { const r = m.querySelector(".portrait").getBoundingClientRect(); return [r.left - tr.left + r.width / 2, r.top - tr.top + r.height * 0.42, r.top]; });
      // join them row by row, snaking back and forth
      const rows = []; pts.forEach((p, i) => { const row = rows.find((r) => Math.abs(r.y - p[2]) < 20); row ? row.items.push(i) : rows.push({ y: p[2], items: [i] }); });
      const order = []; rows.forEach((r, k) => { const it = r.items.slice().sort((a, b) => pts[a][0] - pts[b][0]); if (k % 2) it.reverse(); order.push(...it); });
      let d = "", acc = 0; cum = new Array(members.length).fill(0);
      order.forEach((idx, k) => { const [x, y] = pts[idx]; if (k) { const [px, py] = pts[order[k - 1]]; acc += Math.hypot(x - px, y - py); } cum[idx] = acc; d += (k ? " L" : "M") + x.toFixed(1) + " " + y.toFixed(1); });
      path.setAttribute("d", d); len = acc || 1;
      path.style.strokeDasharray = len; paint();
    };
    const paint = () => { path.style.strokeDashoffset = len * (1 - prog); members.forEach((m, i) => m.classList.toggle("lit", prog * len >= cum[i] - 1)); };
    layout();
    new ResizeObserver(layout).observe(team);
    if (motion && CM.ST) {
      ScrollTrigger.create({ trigger: team, start: "top 72%", end: "bottom 62%", scrub: 0.6, onUpdate: (s) => { prog = s.progress; paint(); } });
      G.from(team.querySelectorAll(".member .portrait"), { clipPath: "inset(100% 0% 0% 0% round 999px 999px 22px 22px)", duration: 1.4, ease: "expo.inOut", stagger: 0.08, scrollTrigger: { trigger: team, start: "top 82%" } });
      G.from(team.querySelectorAll(".member h3, .member .position"), { y: 18, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.03, delay: 0.4, scrollTrigger: { trigger: team, start: "top 82%" } });
    }
  }

  /* ---------- CMMUN I: numbers count up ---------- */
  const stats = document.querySelector(".stats");
  if (stats && motion && CM.ST) ScrollTrigger.create({ trigger: stats, start: "top 88%", once: true, onEnter: () => stats.querySelectorAll("b").forEach(CM.countUp) });

  /* ---------- Mission seal drifts against the scroll ---------- */
  if (motion && CM.ST && document.querySelector(".planet-seal"))
    G.fromTo(".planet-seal", { y: 60 }, { y: -60, ease: "none", scrollTrigger: { trigger: "#mission", start: "top bottom", end: "bottom top", scrub: true } });
})();
