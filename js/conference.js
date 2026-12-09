/* ===== Conference page scenes =====
   Hero: an envelope opens on load and the boarding pass slides out; pass and seal tilt with the mouse together.
   The room: the seats in a horseshoe fill with jade as a counter climbs, then fly into the four committee cards and form
   a gavel, a placard, a globe and a microphone. It follows the scroll, so scrolling up rewinds it.
   Committees: topics settle like a departure board. Schedule: each time slot lights as the line reaches it. */
(() => {
  const CM = window.CM, G = CM.G, motion = CM.motion;

  /* ---------- Boarding pass: the envelope opens by itself on load ----------
     The envelope slides in with the crest seal on its flap, the seal lifts, the flap opens, the pass slides out and
     comes forward while the envelope drops away, and the seal settles on the pass's corner (about 2.6 seconds).
     .pass-tilt holds the pass, envelope and seal, so the mouse tilt moves them as one piece. */
  const wrap = document.querySelector(".pass-wrap"), tilt = wrap && wrap.querySelector(".pass-tilt"),
        pass = wrap && wrap.querySelector(".pass"), seal = wrap && wrap.querySelector(".seal-wax");
  if (wrap && motion) {
    const kick = document.querySelector(".ticket-hero .kicker"), acts = document.querySelector(".ticket-actions");
    const env = [...wrap.querySelectorAll(".env-part")], flap = wrap.querySelector(".env-flap");
    wrap.classList.add("enveloped");
    // where the seal sits on the flap's tip, relative to where it ends up on the pass corner
    const sealStart = () => {
      const W = tilt.offsetWidth, H = tilt.offsetHeight, sw = seal.offsetWidth;
      const endX = seal.offsetLeft + sw / 2, endY = seal.offsetTop + sw / 2;
      return { x: W / 2 - endX, y: H * 0.55 - endY - sw * 0.1 };
    };
    const s0 = sealStart();
    G.set(wrap, { y: 140, rotation: -9, opacity: 0 });
    G.set(".portal", { scale: 0.3, opacity: 0 });
    G.set(pass, { y: 0 });
    G.set(flap, { rotationX: 0, transformPerspective: 1100, zIndex: 4 });
    G.set(seal, { x: s0.x, y: s0.y, scale: 1.1, rotate: 0 });
    G.set([kick, acts], { y: 30, opacity: 0 });
    CM.ready(() => {
      const H = tilt.offsetHeight, out = -Math.min(H * 0.62, 300);
      G.timeline({ onComplete: () => { wrap.classList.remove("enveloped"); G.set(env, { clearProps: "all" }); G.set(pass, { clearProps: "transform,zIndex" }); } })
        .to(".portal", { scale: 1, opacity: 1, duration: 1.8, ease: "expo.out" }, 0)
        .to(wrap, { y: 0, rotation: -3, opacity: 1, duration: 0.85, ease: "power3.out" }, 0)        // the envelope arrives
        .to(seal, { y: s0.y - 18, scale: 1.25, duration: 0.3, ease: "power2.out" }, 0.7)             // the seal lifts
        .to(flap, { rotationX: 180, duration: 0.55, ease: "power2.inOut" }, 0.85)                   // the flap opens
        .set(flap, { zIndex: 0 }, 1.12)
        .to(pass, { y: out, duration: 0.5, ease: "power2.out" }, 1.15)                               // the pass slides out
        .set(pass, { zIndex: 5 }, 1.66)
        .to(pass, { y: 0, duration: 0.6, ease: "power3.out" }, 1.66)                                 // and comes forward
        .to(env, { y: () => H * 0.55, opacity: 0, duration: 0.55, ease: "power2.in" }, 1.66)        // the envelope drops away
        .to(wrap, { rotation: 0, duration: 0.8, ease: "power3.inOut" }, 1.66)
        .to(seal, { x: 0, y: 0, scale: 1, rotate: -8, duration: 0.6, ease: "back.out(1.6)" }, 1.7)  // the seal lands on the corner
        .add(() => { const r = seal.getBoundingClientRect(); CM.burstAt(r.left + r.width / 2, r.top + r.height / 2, 24); }, 2.2)
        .to([kick, acts], { y: 0, opacity: 1, duration: 0.9, ease: "power3.out", stagger: 0.1 }, 2.0);
    });
    if (CM.fine) {
      const rx = G.quickTo(tilt, "rotationX", { duration: 0.6, ease: "power2.out" }), ry = G.quickTo(tilt, "rotationY", { duration: 0.6, ease: "power2.out" });
      G.set(tilt, { transformPerspective: 1200 });
      wrap.addEventListener("pointermove", (e) => {
        const r = wrap.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
        ry((nx - 0.5) * 16); rx((0.5 - ny) * 12); pass.style.setProperty("--sx", nx * 100 + "%");
      });
      wrap.addEventListener("pointerleave", () => { rx(0); ry(0); });
    }
    if (CM.ST) {
      G.to(".ticket-stage", { yPercent: -18, rotateX: 22, scale: 0.86, opacity: 0.15, ease: "none", transformPerspective: 1400,
        scrollTrigger: { trigger: ".ticket-hero", start: "center center", end: "bottom top", scrub: true } });
    }
  }

  /* ---------- The room → the committees ----------
     200 seats sit in a horseshoe facing the dais and light up jade as you scroll through "One floor. Every voice.".
     When the room scrolls away the seats stay in the sky, then fly down in four groups of 50 and land inside the four
     committee cards, each group forming one object: a gavel, a placard, a globe and a microphone. They are drawn on
     one page-wide canvas (.seat-sky) that follows the cards, so they stay in place as you keep scrolling. */
  const room = document.querySelector(".room"), stage = room && room.querySelector(".room-stage"), figs = [...document.querySelectorAll(".committee .c-fig")];
  if (room && stage && figs.length === 4) {
    const cv = document.createElement("canvas"); cv.className = "seat-sky"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv);
    const ctx = cv.getContext("2d"), countEl = room.querySelector(".room-count b"), comms = document.querySelector("#committees");
    const SEATS = 200, PER = 50, COLORS = [[79, 191, 168], [228, 207, 159], [160, 163, 255], [169, 199, 255]];

    // the four objects, drawn as outlines in a 100 x 70 box
    const rot = (pts, cx, cy, a) => pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
    const box = (cx, cy, w, h) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2], [cx - w / 2, cy - h / 2]];
    const arc = (cx, cy, rx, ry, a0 = 0, a1 = Math.PI * 2, n = 36) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + ((a1 - a0) * k) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
    const hd = 0.97;  // gavel handle direction, at right angles to the head
    const SHAPES = [
      [rot(box(38, 24, 36, 15), 38, 24, -0.6), [[38 + Math.cos(hd) * 8, 24 + Math.sin(hd) * 8], [38 + Math.cos(hd) * 50, 24 + Math.sin(hd) * 50]], arc(22, 63, 17, 4.5)],          // gavel
      [[[16, 32], [84, 32], [92, 64], [8, 64], [16, 32]], [[16, 32], [22, 15], [78, 15], [84, 32]], [[30, 49], [70, 49]]],                                                               // placard
      [arc(50, 35, 27, 27, 0, Math.PI * 2, 48), arc(50, 35, 11, 27, 0, Math.PI * 2, 32), [[23, 35], [77, 35]]],                                                                         // globe
      [arc(50, 17, 9, 9, Math.PI, Math.PI * 2, 14), [[41, 17], [41, 29]], [[59, 17], [59, 29]], arc(50, 29, 9, 9, 0, Math.PI, 14), arc(50, 25, 16, 16, 0.2, Math.PI - 0.2, 20), [[50, 41], [50, 59]], [[36, 62], [64, 62]]] // microphone
    ];
    const sample = (lines, n) => {
      const segs = []; let total = 0;
      lines.forEach((pl) => { for (let i = 1; i < pl.length; i++) { const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); segs.push([pl[i - 1], pl[i], total, l]); total += l; } });
      const out = []; let s = 0;
      for (let k = 0; k < n; k++) {
        const t = ((k + 0.5) / n) * total;
        while (s < segs.length - 1 && segs[s][2] + segs[s][3] < t) s++;
        const [a, b, start, l] = segs[s], f = l ? (t - start) / l : 0;
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      }
      return out;
    };
    const targets = SHAPES.map((sh) => sample(sh, PER));

    let W = 0, H = 0, dpr = 1, seats = [], progress = motion && CM.ST ? 0 : 1;
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    function layout() {
      dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const sw = stage.clientWidth, sh = stage.clientHeight, hc = Math.min(sh * 0.88, 720), top = (sh - hc) / 2;
      const cx = sw / 2, cy = top + hc * 0.36, S = Math.min(sw, hc);
      const rows = 5, r0 = S * 0.2, dr = S * 0.055, a0 = -0.12 * Math.PI, a1 = 1.12 * Math.PI;
      const lens = Array.from({ length: rows }, (_, r) => (r0 + r * dr) * (a1 - a0)), sum = lens.reduce((a, b) => a + b, 0);
      const counts = lens.map((l) => Math.round((SEATS * l) / sum)); counts[rows - 1] += SEATS - counts.reduce((a, b) => a + b, 0);
      const hs = [];
      counts.forEach((n, r) => { for (let k = 0; k < n; k++) { const a = a0 + ((k + 0.5) / n) * (a1 - a0), rad = r0 + r * dr; hs.push([cx + Math.cos(a) * rad * 1.15, cy + Math.sin(a) * rad]); } });
      const order = hs.map((_, i) => i).sort((a, b) => Math.hypot(hs[a][0] - cx, hs[a][1] - cy) - Math.hypot(hs[b][0] - cx, hs[b][1] - cy) || hs[a][0] - hs[b][0]);
      const rank = new Array(SEATS); order.forEach((s, r) => (rank[s] = r));
      // left quarter of the room goes to the first card, and so on; within a group, top-to-bottom matches top-to-bottom
      const byX = hs.map((_, i) => i).sort((a, b) => hs[a][0] - hs[b][0]);
      seats = [];
      for (let ci = 0; ci < 4; ci++) {
        const group = byX.slice(ci * PER, ci * PER + PER).sort((a, b) => hs[a][1] - hs[b][1] || hs[a][0] - hs[b][0]);
        const tg = targets[ci].map((p, k) => k).sort((a, b) => targets[ci][a][1] - targets[ci][b][1] || targets[ci][a][0] - targets[ci][b][0]);
        group.forEach((si, k) => seats.push({ h: hs[si], t: targets[ci][tg[k]], ci, rank: rank[si], delay: (k / PER) * 0.3, tw: Math.random() * 6.28 }));
      }
      daisBox = { x: cx - S * 0.17, y: cy - S * 0.1, w: S * 0.34 };
    }
    let daisBox = null;
    const docY = (el) => el.getBoundingClientRect().top + scrollY;

    function draw(now) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      const sr = stage.getBoundingClientRect(), ox = sr.left, oy = Math.max(sr.top, 0);   // once the room scrolls away, the seats stay in the sky
      const p = progress, appear = CM.smooth(p / 0.1), fillP = CM.clamp((p - 0.12) / 0.78), filled = Math.round(fillP * SEATS);
      if (countEl) countEl.textContent = filled;
      const sStart = docY(room) + room.offsetHeight - H;
      const fly = figs.map((f) => { const r = f.getBoundingClientRect(), end = r.top + scrollY + r.height / 2 - H * 0.58; return { r, f: motion ? CM.clamp((scrollY - sStart) / Math.max(200, end - sStart)) : 1 }; });
      const anyFly = Math.min(...fly.map((g) => g.f));
      // the dais fades as the seats leave
      const daisA = appear * (1 - CM.smooth(Math.max(...fly.map((g) => g.f)) * 3));
      if (daisA > 0.01 && daisBox) {
        const dx = ox + daisBox.x, dy = oy + daisBox.y;
        ctx.globalAlpha = daisA; ctx.strokeStyle = "rgba(200,162,90,.8)"; ctx.lineWidth = 1; ctx.strokeRect(dx, dy, daisBox.w, 26);
        ctx.fillStyle = "rgba(200,162,90,.9)"; ctx.fillRect(dx, dy, daisBox.w, 3);
        ctx.font = "700 10px Manrope, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#E4CF9F"; ctx.fillText("THE DAIS", dx + daisBox.w / 2, dy + 18); ctx.globalAlpha = 1;
      }
      const t = now / 1000;
      for (const s of seats) {
        const g = fly[s.ci], r = g.r, k = Math.min(r.width / 100, r.height / 70) * 0.92;
        const tx = r.left + r.width / 2 + (s.t[0] - 50) * k, ty = r.top + r.height / 2 + (s.t[1] - 35) * k;
        const e = ease(CM.clamp((g.f - s.delay) / 0.7));
        const hx = ox + s.h[0], hy = oy + s.h[1];
        const x = CM.lerp(hx, tx, e), y = CM.lerp(hy, ty, e) - Math.sin(e * Math.PI) * 60;
        if (y < -20 || y > H + 20) continue;
        const on = s.rank < filled || e > 0;
        const c = e > 0 ? COLORS[s.ci].map((v, i) => Math.round(CM.lerp([79, 191, 168][i], v, e))) : on ? [79, 191, 168] : [200, 162, 90];
        const tw = e >= 1 && motion ? 0.75 + 0.25 * Math.sin(t * 2 + s.tw) : 1;
        const a = (e > 0 ? 1 : appear * (on ? 1 : 0.45)) * tw, rad = on ? 2.4 : 1.9;
        if (on) { ctx.fillStyle = `rgba(${c},${0.16 * a})`; ctx.beginPath(); ctx.arc(x, y, rad * 3.4, 0, 6.283); ctx.fill(); }
        ctx.fillStyle = `rgba(${c},${a})`; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.283); ctx.fill();
      }
      return anyFly;
    }
    layout();
    addEventListener("resize", () => { clearTimeout(layout._t); layout._t = setTimeout(layout, 150); });
    new ResizeObserver(() => layout()).observe(stage);
    let near = false;
    const io = new IntersectionObserver((es) => { es.forEach((e) => (e.target._in = e.isIntersecting)); near = room._in || comms._in; if (!near) ctx.clearRect(0, 0, cv.width, cv.height); }, { rootMargin: "200px 0px" });
    io.observe(room); if (comms) io.observe(comms);
    CM.loop((now) => { if (near && !document.documentElement.classList.contains("modal-open")) draw(now); });
    if (motion && CM.ST) {
      ScrollTrigger.create({ trigger: room, start: "top 60%", end: "bottom bottom", scrub: 0.5, onUpdate: (s) => (progress = s.progress) });
      room.querySelectorAll(".cs-step > div").forEach((d) => G.from(d.children, { y: 40, opacity: 0, duration: 1, ease: "power3.out", stagger: 0.08, scrollTrigger: { trigger: d, start: "top 75%" } }));
    }
  }

  /* ---------- Committees: departure-board topics ---------- */
  const comms = document.querySelector(".committees");
  if (comms && motion && CM.ST) {
    const cards = comms.querySelectorAll(".committee");
    G.set(cards, { transformPerspective: 1000 });
    ScrollTrigger.create({ trigger: comms, start: "top 82%", once: true, onEnter: () => {
      G.from(cards, { y: 80, rotateY: -25, opacity: 0, duration: 1.3, ease: "expo.out", stagger: 0.12, clearProps: "transform" });
      cards.forEach((c, i) => setTimeout(() => { c.querySelectorAll(".abbr:not(:lang(zh)), p").forEach((el) => { if (!/[一-鿿]/.test(el.textContent)) CM.scramble(el, 1.1); }); }, 250 + i * 140));
    } });
  }

  /* ---------- Schedule: the line fills and each slot lights ---------- */
  if (motion && CM.ST) document.querySelectorAll(".day").forEach((day) => {
    G.to(day.querySelector(".tl-fill"), { scaleY: 1, ease: "none", scrollTrigger: { trigger: day.querySelector("ol"), start: "top 58%", end: "bottom 58%", scrub: true } });
    day.querySelectorAll("li").forEach((li) => ScrollTrigger.create({ trigger: li, start: "top 58%", onEnter: () => li.classList.add("lit"), onLeaveBack: () => li.classList.remove("lit") }));
  });
  else document.querySelectorAll(".day li").forEach((li) => li.classList.add("lit"));
})();
