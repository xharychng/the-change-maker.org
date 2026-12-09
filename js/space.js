/* ===== The Change Makers · space engine (shared by every page) =====
   - #sky: the starfield behind everything, with depth parallax, twinkle, shooting stars and the warp jump
   - #route: the comet trail. It runs through every section marked data-stop (and data-way), lights each stop's star
     as the comet passes, and ends at the "Next stop" gate. Scrolling up rewinds it.
   - the star-map rail, page-to-page warp transitions, the first-visit intro, and the small shared effects
   Page scripts (home.js, conference.js, apply.js) add their own scenes on top through window.CM. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;
  const G = window.gsap;
  const ST = !!(G && window.ScrollTrigger);
  const motion = !!G && !reduce;
  if (ST) G.registerPlugin(ScrollTrigger);
  const PAGE = document.body.dataset.page || "home";
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  const readyFns = [];
  const CM = (window.CM = {
    G, ST, motion, reduce, fine, PAGE, warp: 0, arrive: 1, lenis: null, started: false,
    ready(fn) { this.started ? fn() : readyFns.push(fn); },
    clamp, smooth, lerp,
  });
  const begin = () => { if (CM.started) return; CM.started = true; readyFns.splice(0).forEach((f) => f()); };

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (motion && window.Lenis) {
    lenis = CM.lenis = new Lenis({ duration: 1.2, smoothWheel: true, wheelMultiplier: 0.95 });
    if (ST) {
      lenis.on("scroll", ScrollTrigger.update);
      ScrollTrigger.addEventListener("refreshInit", () => lenis.stop());
      ScrollTrigger.addEventListener("refresh", () => { lenis.resize(); if (!root.classList.contains("modal-open")) lenis.start(); });
    }
    G.ticker.add((t) => lenis.raf(t * 1000));
    G.ticker.lagSmoothing(0);
  }
  CM.scrollTo = (target, offset = -80) => {
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.6 });
    else (typeof target === "number" ? scrollTo({ top: target, behavior: reduce ? "auto" : "smooth" })
      : target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }));
  };

  /* one animation loop for every canvas on the page */
  const loops = [];
  CM.loop = (fn) => loops.push(fn);
  const runLoops = () => { const now = performance.now(); for (const f of loops) f(now); };
  if (G) G.ticker.add(runLoops); else (function raf() { runLoops(); requestAnimationFrame(raf); })();

  /* ---------- Text splitting ---------- */
  CM.splitWords = (el) => {
    const label = el.textContent.trim().replace(/\s+/g, " ");
    const frag = document.createDocumentFragment();
    [...el.childNodes].forEach((node) => {
      if (node.nodeType === 3) {
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          const m = document.createElement("span"); m.className = "word-mask"; m.setAttribute("aria-hidden", "true");
          const w = document.createElement("span"); w.className = "word"; w.textContent = part;
          m.appendChild(w); frag.appendChild(m);
        });
      } else {
        const m = document.createElement("span"); m.className = "word-mask"; m.setAttribute("aria-hidden", "true");
        const w = document.createElement("span"); w.className = "word"; w.appendChild(node.cloneNode(true));
        m.appendChild(w); frag.appendChild(m);
      }
    });
    el.innerHTML = ""; el.appendChild(frag); el.setAttribute("aria-label", label);
    return el.querySelectorAll(".word");
  };
  CM.splitChars = (el) => {
    const text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.innerHTML = text.split(/\s+/).map((w) => '<span class="char-wrap" aria-hidden="true">' +
      [...w].map((c) => '<span class="char">' + c + "</span>").join("") + "</span>").join(" ");
    return el.querySelectorAll(".char");
  };
  // letters cycle through random characters before settling, like a departure board
  CM.scramble = (el, dur = 0.9) => {
    if (!motion || !el) return;
    const final = el.textContent, glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    const st = { p: 0 };
    G.to(st, { p: 1, duration: dur, ease: "power2.out", onUpdate() {
      const n = Math.floor(st.p * final.length);
      el.textContent = final.slice(0, n) + [...final.slice(n)].map((c) => (c === " " ? " " : glyphs[(Math.random() * glyphs.length) | 0])).join("");
    }, onComplete() { el.textContent = final; } });
  };
  CM.countUp = (el) => {
    if (!motion || !el) return;
    const final = el.textContent, nums = final.match(/\d+/g);
    if (!nums) return;
    const st = { p: 0 };
    G.to(st, { p: 1, duration: 1.6, ease: "power3.out", onUpdate() {
      let i = 0; el.textContent = final.replace(/\d+/g, () => String(Math.round(+nums[i++] * st.p)));
    }, onComplete() { el.textContent = final; } });
  };

  /* =====================================================================
     STARFIELD
     ===================================================================== */
  const sky = document.getElementById("sky");
  const sctx = sky.getContext("2d");
  let W = 0, H = 0, DPR = 1, stars = [], mx = 0, my = 0, tmx = 0, tmy = 0;
  const TINTS = ["236,239,248", "236,239,248", "236,239,248", "228,207,159", "228,207,159", "79,191,168", "169,179,214", "160,163,255"];
  function makeStars() {
    const n = Math.min(fine ? 780 : 280, Math.round((W * H) / (fine ? 1800 : 2400)));
    stars = Array.from({ length: n }, () => {
      const z = Math.random() ** 2.2;
      return { x: Math.random(), y: Math.random(), z, r: 0.35 + z * 1.55, tw: Math.random() * 6.3, sp: 0.4 + Math.random() * 1.6, c: TINTS[(Math.random() * TINTS.length) | 0] };
    });
  }
  function sizeCanvases() {
    DPR = Math.min(devicePixelRatio || 1, 1.75);
    W = innerWidth; H = innerHeight;
    [sky, routeCv].forEach((c) => { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); });
    makeStars();
  }
  if (fine) addEventListener("pointermove", (e) => { tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5; }, { passive: true });

  const shooters = [];
  let nextShoot = performance.now() + 4000;
  function drawSky(now) {
    const t = now / 1000, sy = scrollY, k = CM.warp, k2 = k * k;
    mx += (tmx - mx) * 0.03; my += (tmy - my) * 0.03;
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    sctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    if (k > 0.01) {                                                     // warp: a glow opens in the centre
      const g = sctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6);
      g.addColorStop(0, `rgba(228,207,159,${0.25 * k})`); g.addColorStop(0.4, `rgba(91,95,214,${0.12 * k})`); g.addColorStop(1, "rgba(8,14,43,0)");
      sctx.fillStyle = g; sctx.fillRect(0, 0, W, H);
    }
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      let x = s.x * W + mx * s.z * 26, y = ((s.y * H - sy * (0.03 + s.z * 0.2) + my * s.z * 18) % H + H) % H;
      let a = (0.22 + 0.7 * s.z) * (reduce ? 0.85 : 0.62 + 0.38 * Math.sin(t * s.sp + s.tw));
      sctx.fillStyle = `rgb(${s.c})`;
      if (k > 0.01) {
        const dx = x - cx, dy = y - cy, push = 1 + k2 * (0.5 + s.z * 2.6), tail = 1 + k2 * (0.15 + s.z * 0.9);
        const x2 = cx + dx * push, y2 = cy + dy * push, x1 = cx + dx * tail, y1 = cy + dy * tail;
        sctx.globalAlpha = Math.min(1, a + k * 0.6);
        sctx.strokeStyle = `rgb(${s.c})`; sctx.lineWidth = s.r * (1 + k);
        sctx.beginPath(); sctx.moveTo(x1, y1); sctx.lineTo(x2, y2); sctx.stroke();
        continue;
      }
      sctx.globalAlpha = a;
      if (s.r < 1.05) sctx.fillRect(x - s.r, y - s.r, s.r * 2, s.r * 2);
      else {
        sctx.beginPath(); sctx.arc(x, y, s.r, 0, 6.283); sctx.fill();
        if (s.z > 0.82) {                                               // the brightest stars get a small glint
          sctx.globalAlpha = a * 0.45; const L = s.r * 4.5;
          sctx.fillRect(x - L, y - 0.35, L * 2, 0.7); sctx.fillRect(x - 0.35, y - L, 0.7, L * 2);
        }
      }
    }
    sctx.globalAlpha = 1;
    if (!reduce && k < 0.01) {                                          // an occasional shooting star
      if (now > nextShoot) {
        nextShoot = now + 6000 + Math.random() * 7000;
        const fromLeft = Math.random() < 0.5;
        shooters.push({ x: fromLeft ? Math.random() * W * 0.5 : W * (0.5 + Math.random() * 0.5), y: Math.random() * H * 0.4, vx: (fromLeft ? 1 : -1) * (9 + Math.random() * 6), vy: 3 + Math.random() * 3, life: 1 });
      }
      for (let i = shooters.length - 1; i >= 0; i--) {
        const s = shooters[i]; s.x += s.vx; s.y += s.vy; s.life -= 0.018;
        if (s.life <= 0) { shooters.splice(i, 1); continue; }
        const g = sctx.createLinearGradient(s.x, s.y, s.x - s.vx * 9, s.y - s.vy * 9);
        g.addColorStop(0, `rgba(255,248,228,${s.life})`); g.addColorStop(1, "rgba(255,248,228,0)");
        sctx.strokeStyle = g; sctx.lineWidth = 1.4; sctx.beginPath(); sctx.moveTo(s.x, s.y); sctx.lineTo(s.x - s.vx * 9, s.y - s.vy * 9); sctx.stroke();
      }
    }
  }

  /* =====================================================================
     COMET ROUTE
     ===================================================================== */
  const routeCv = document.getElementById("route");
  const rctx = routeCv.getContext("2d");
  let LUT = [], YMAX = [], total = 0, stops = [], startInfo = null, firstWayL = 1, gateStop = null;
  let Lcur = 0, Lprev = 0, speed = 0, built = false;
  const sparks = [];

  function docRect(el) {                    // document position, correct even inside a pinned section
    const r = el.getBoundingClientRect();
    const spacer = el.closest(".pin-spacer");
    if (spacer && spacer.firstElementChild) {
      const pinned = spacer.firstElementChild, pr = pinned.getBoundingClientRect(), sr = spacer.getBoundingClientRect();
      return { left: r.left, top: sr.top + scrollY + (r.top - pr.top), width: r.width, height: r.height };
    }
    return { left: r.left, top: r.top + scrollY, width: r.width, height: r.height };
  }
  function gutterX(sec) {
    const w = sec.querySelector(".wrap") || sec.closest(".wrap");
    if (!w) return 28;
    const r = w.getBoundingClientRect(), cs = getComputedStyle(w), pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight);
    return r.left + pl - (pl - pr) * 0.55;
  }

  function build() {
    const vw = innerWidth;
    const pts = [];
    const live = PAGE === "home" && CM.taipeiDoc ? CM.taipeiDoc() : null;
    startInfo = live && isFinite(live.x) && isFinite(live.y) ? { x: live.x, y: live.y } : { x: vw * (PAGE === "home" ? 0.7 : 0.5), y: PAGE === "home" ? innerHeight * 0.45 : -90 };
    pts.push({ x: startInfo.x, y: startInfo.y });
    const marks = [];
    document.querySelectorAll("[data-stop],[data-way]").forEach((el) => {
      if (el.offsetParent === null && !el.closest(".pin-spacer")) return;
      if (el.hasAttribute("data-stop")) {
        if (el.dataset.stopAt === "start") { marks.push({ x: startInfo.x, y: startInfo.y, stop: el, atStart: true }); return; }
        const a = el.querySelector("[data-stop-anchor]") || el.querySelector(".kicker") || el.querySelector("h1,h2");
        const r = docRect(a);
        marks.push({ x: gutterX(el), y: r.top + r.height / 2, stop: el });
      } else {
        const r = docRect(el);
        marks.push({ x: r.left + r.width / 2, y: r.top + r.height / 2, way: el });
      }
    });
    marks.sort((a, b) => a.y - b.y);
    marks.forEach((m) => { if (!m.atStart) pts.push(m); });

    // Catmull-Rom through the waypoints, with a gentle meander on the long straight runs
    const amp = vw < 760 ? 3.5 : 8;
    LUT = []; total = 0;
    const wayIndex = new Map();
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const steps = Math.max(6, Math.ceil(dist / 7));
      const vert = clamp(1 - (Math.abs(p2.x - p1.x) / (Math.abs(p2.y - p1.y) + 1)) * 3);
      if (i === 0) wayIndex.set(p1, 0);
      for (let s = i === 0 ? 0 : 1; s <= steps; s++) {
        const t = s / steps, t2 = t * t, t3 = t2 * t;
        let x = 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y = 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        x += amp * vert * Math.sin(Math.PI * t) * Math.sin(y / 150);
        x = clamp(x, 4, vw - 4);
        const prev = LUT[LUT.length - 1];
        if (prev) total += Math.hypot(x - prev.x, y - prev.y);
        LUT.push({ x, y, l: total });
      }
      wayIndex.set(p2, LUT.length - 1);
    }
    YMAX = new Float32Array(LUT.length);
    let m = -Infinity; LUT.forEach((p, i) => { m = Math.max(m, p.y); YMAX[i] = m; });

    // stops in page order
    const old = new Map(stops.map((s) => [s.el, s]));
    stops = marks.filter((mk) => mk.stop).map((mk) => {
      const idx = mk.atStart ? 0 : wayIndex.get(mk);
      const prev = old.get(mk.stop);
      return { el: mk.stop, label: mk.stop.dataset.stop, x: mk.x, y: mk.y, l: LUT[idx] ? LUT[idx].l : 0, lit: prev ? prev.lit : false, litAt: prev ? prev.litAt : -1e9, atStart: !!mk.atStart };
    });
    const gm = marks.find((mk) => mk.way && mk.way.closest(".gate"));
    const at = (mk) => (LUT[wayIndex.get(mk)] || LUT[LUT.length - 1] || { l: 0 }).l;
    gateStop = gm ? { el: gm.way.closest(".gate"), x: gm.x, y: gm.y, l: at(gm), lit: gateStop ? gateStop.lit : false, litAt: -1e9 } : null;
    const second = pts[1];
    firstWayL = second ? Math.max(1, at(second)) : 1;
    if (!built) buildRail();
    built = true;
  }

  // index of the first LUT point whose (running max) y reaches Y
  function idxForY(Y) { let lo = 0, hi = LUT.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; YMAX[mid] < Y ? (lo = mid + 1) : (hi = mid); } return lo; }
  function idxForL(L) { let lo = 0, hi = LUT.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; LUT[mid].l < L ? (lo = mid + 1) : (hi = mid); } return lo; }
  function lengthForY(Y) {
    if (!LUT.length) return 0;
    const i = idxForY(Y); if (i === 0) return 0;
    const a = LUT[i - 1], b = LUT[i], span = YMAX[i] - YMAX[i - 1];
    return span > 0 ? lerp(a.l, b.l, clamp((Y - YMAX[i - 1]) / span)) : b.l;
  }
  // viewport position of LUT point i (the first stretch on the home page follows the globe as it recedes)
  let tpeDX = 0, tpeDY = 0;
  function P(i, sy) {
    const p = LUT[i]; let x = p.x, y = p.y - sy;
    if ((tpeDX || tpeDY) && p.l < firstWayL) { const w = 1 - smooth(p.l / firstWayL); x += tpeDX * w; y += tpeDY * w; }
    return [x, y];
  }
  function pointAtL(L, sy) {
    const i = idxForL(L); if (i === 0) return P(0, sy);
    const a = P(i - 1, sy), b = P(i, sy), la = LUT[i - 1].l, lb = LUT[i].l, t = lb > la ? (L - la) / (lb - la) : 0;
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  }
  function starPath(ctx, x, y, r, rot = 0) {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const ang = rot + (k * Math.PI) / 4, rr = k % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr); }
    ctx.closePath();
  }
  const PLANE = [[6, 0], [-3, -1.4], [-5, -5], [-6.5, -5], [-5, -1.2], [-7, -1], [-8, -3], [-9, -3], [-8.4, 0], [-9, 3], [-8, 3], [-7, 1], [-5, 1.2], [-6.5, 5], [-5, 5], [-3, 1.4]];

  function targetL() {
    const sy = scrollY, vh = innerHeight, maxS = Math.max(1, root.scrollHeight - vh);
    const rest = stops.length && !stops[0].atStart && PAGE !== "home" ? stops[0].y : startInfo.y;
    const ideal = vh * 0.56;
    let anchor = lerp(clamp(rest, 40, vh * 0.8), ideal, smooth(sy / (vh * 0.5)));
    if (gateStop) {
      // reach the gate while it sits around the middle of the screen, not only at the very bottom
      const gEnd = Math.min(maxS, Math.max(vh * 0.7, gateStop.y - vh * 0.55));
      anchor = lerp(anchor, gateStop.y - sy, smooth((sy - (gEnd - vh * 0.7)) / (vh * 0.7)));
    }
    return lengthForY(sy + anchor);
  }

  let current = -1, onRail = null, prevComet = 0;
  function drawRoute(now) {
    if (!built || !LUT.length) return;
    const sy = scrollY, vh = innerHeight, t = now / 1000;
    rctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    rctx.clearRect(0, 0, W, H);

    // where the head should be
    let L = reduce ? total : targetL();
    Lcur += (L - Lcur) * (reduce ? 1 : 0.16);
    const Ld = reduce ? total : Lcur * CM.arrive;
    speed = speed * 0.85 + Math.abs(Ld - Lprev) * 0.15; Lprev = Ld;

    // home page: the first stretch is anchored to Taipei on the receding globe
    if (PAGE === "home" && CM.taipeiLive) {
      const lv = CM.taipeiLive();
      if (lv) { tpeDX = lv.x - startInfo.x; tpeDY = lv.y - (startInfo.y - sy); }
    }

    const i0 = Math.max(0, idxForY(sy - 120) - 1), i1 = Math.min(LUT.length - 1, idxForY(sy + vh + 120) + 1);
    const ih = idxForL(Ld);
    // travelled route
    rctx.lineCap = "round"; rctx.lineJoin = "round";
    if (ih > i0) {
      rctx.strokeStyle = "rgba(228,207,159,.42)"; rctx.lineWidth = 1.3; rctx.setLineDash([]);
      rctx.beginPath(); for (let i = i0; i <= Math.min(ih, i1); i++) { const p = P(i, sy); i === i0 ? rctx.moveTo(p[0], p[1]) : rctx.lineTo(p[0], p[1]); } rctx.stroke();
    }
    // the route still ahead: a faint dotted flight plan
    if (ih < i1) {
      rctx.strokeStyle = "rgba(200,162,90,.24)"; rctx.lineWidth = 1.1; rctx.setLineDash([1.5, 7]);
      rctx.beginPath(); for (let i = Math.max(ih, i0); i <= i1; i++) { const p = P(i, sy); i === Math.max(ih, i0) ? rctx.moveTo(p[0], p[1]) : rctx.lineTo(p[0], p[1]); } rctx.stroke();
      rctx.setLineDash([]);
    }

    // stops
    let cur = -1;
    stops.forEach((s, n) => {
      const was = s.lit;
      if (Ld >= s.l - 2) s.lit = true; else if (Ld < s.l - 40) s.lit = false;
      if (s.lit && !was) { s.litAt = now; s.el.classList.add("is-lit"); s.el.dispatchEvent(new CustomEvent("stop:lit")); }
      if (!s.lit && was) s.el.classList.remove("is-lit");
      if (s.lit) cur = n;
      if (s.atStart) return;
      const y = s.y - sy; if (y < -40 || y > vh + 40) return;
      const age = (now - s.litAt) / 1000;
      if (s.lit) {
        const pulse = 0.8 + 0.2 * Math.sin(t * 2 + n);
        const g = rctx.createRadialGradient(s.x, y, 0, s.x, y, 22);
        g.addColorStop(0, `rgba(255,246,220,${0.55 * pulse})`); g.addColorStop(1, "rgba(228,207,159,0)");
        rctx.fillStyle = g; rctx.beginPath(); rctx.arc(s.x, y, 22, 0, 6.283); rctx.fill();
        rctx.fillStyle = "#F6E9C6"; starPath(rctx, s.x, y, 8 * (age < 0.5 ? 0.6 + 0.8 * Math.sin(Math.min(1, age / 0.5) * Math.PI * 0.5) : 1), t * 0.2); rctx.fill();
        if (age < 1) { rctx.strokeStyle = `rgba(228,207,159,${(1 - age) * 0.8})`; rctx.lineWidth = 1.2; rctx.beginPath(); rctx.arc(s.x, y, 6 + age * 36, 0, 6.283); rctx.stroke(); }
      } else {
        rctx.strokeStyle = "rgba(200,162,90,.55)"; rctx.lineWidth = 1; starPath(rctx, s.x, y, 5, Math.PI / 4); rctx.stroke();
      }
    });
    if (gateStop) {
      const was = gateStop.lit;
      if (Ld >= gateStop.l - 4) gateStop.lit = true; else if (Ld < gateStop.l - 60) gateStop.lit = false;
      if (gateStop.lit !== was) CM.gateLit && CM.gateLit(gateStop.lit);
    }
    if (cur !== current) { current = cur; onRail && onRail(cur); }
    if (onRail && stops.length > 1) railFill(Ld);

    if (reduce) return;
    // the head: a plane over the hero on the home page, a comet everywhere else
    const comet = PAGE === "home" ? smooth((sy - vh * 0.22) / (vh * 0.45)) : 1;
    if (PAGE === "home" && comet > 0.5 && prevComet <= 0.5) burst(pointAtL(Ld, sy), 26);
    prevComet = comet;
    const head = pointAtL(Ld, sy), behind = pointAtL(Math.max(0, Ld - 8), sy);
    const ang = Math.atan2(head[1] - behind[1], head[0] - behind[0]);
    if (head[1] < -60 || head[1] > vh + 60) return;
    const tailLen = (W < 760 ? 100 : 170) * (1 + Math.min(1.6, speed / 14));
    // tail
    if (Ld > 2) {
      const steps = 28;
      for (let k = 0; k < steps; k++) {
        const f0 = k / steps, f1 = (k + 1) / steps;
        const a = pointAtL(Math.max(0, Ld - tailLen * f0), sy), b = pointAtL(Math.max(0, Ld - tailLen * f1), sy);
        const c = [Math.round(lerp(255, 79, f0)), Math.round(lerp(240, 191, f0)), Math.round(lerp(210, 168, f0))];
        rctx.strokeStyle = `rgba(${c},${(1 - f0) ** 1.4 * 0.95 * comet})`;
        rctx.lineWidth = (W < 760 ? 2.4 : 3.6) * (1 - f0) ** 1.1 + 0.3;
        rctx.beginPath(); rctx.moveTo(a[0], a[1]); rctx.lineTo(b[0], b[1]); rctx.stroke();
        if (comet < 1) {                                                // contrail behind the plane
          rctx.strokeStyle = `rgba(79,191,168,${(1 - f0) * 0.7 * (1 - comet)})`; rctx.lineWidth = 1.2;
          rctx.beginPath(); rctx.moveTo(a[0], a[1]); rctx.lineTo(b[0], b[1]); rctx.stroke();
        }
      }
    }
    // sparks
    if (speed > 0.6 && comet > 0.3 && sparks.length < 90) for (let k = 0; k < Math.min(3, speed / 3); k++) {
      const back = ang + Math.PI + (Math.random() - 0.5) * 0.9, v = 0.6 + Math.random() * 1.6;
      sparks.push({ x: head[0], y: head[1] + sy, vx: Math.cos(back) * v, vy: Math.sin(back) * v, life: 1, d: 0.012 + Math.random() * 0.02 });
    }
    for (let k = sparks.length - 1; k >= 0; k--) {
      const s = sparks[k]; s.x += s.vx; s.y += s.vy; s.vx *= 0.97; s.vy *= 0.97; s.life -= s.d;
      if (s.life <= 0) { sparks.splice(k, 1); continue; }
      rctx.fillStyle = `rgba(255,236,190,${s.life * 0.9})`; rctx.fillRect(s.x - 0.9, s.y - sy - 0.9, 1.8, 1.8);
    }
    // glow + core
    if (comet > 0) {
      const R = (W < 760 ? 18 : 26) * (1 + Math.min(0.5, speed / 30));
      const g = rctx.createRadialGradient(head[0], head[1], 0, head[0], head[1], R);
      g.addColorStop(0, `rgba(255,252,240,${comet})`); g.addColorStop(0.18, `rgba(255,236,190,${0.85 * comet})`);
      g.addColorStop(0.45, `rgba(228,207,159,${0.28 * comet})`); g.addColorStop(1, "rgba(79,191,168,0)");
      rctx.fillStyle = g; rctx.beginPath(); rctx.arc(head[0], head[1], R, 0, 6.283); rctx.fill();
    }
    if (comet < 1) {
      rctx.save(); rctx.translate(head[0], head[1]); rctx.rotate(ang); rctx.scale(1.9, 1.9);
      rctx.globalAlpha = 1 - comet; rctx.fillStyle = "#F4E6C0";
      rctx.beginPath(); PLANE.forEach((p, k) => (k ? rctx.lineTo(p[0], p[1]) : rctx.moveTo(p[0], p[1]))); rctx.closePath(); rctx.fill();
      rctx.restore(); rctx.globalAlpha = 1;
    }
  }
  function burst(p, n) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 3;
      sparks.push({ x: p[0], y: p[1] + scrollY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: 0.015 + Math.random() * 0.015 }); }
  }
  CM.burstAt = (x, y, n = 20) => burst([x, y], n);

  /* ---------- Star-map rail ---------- */
  let railBtns = [], railFillEl = null, railNow = null;
  function buildRail() {
    if (!stops.length) return;
    const nav = document.createElement("nav");
    nav.className = "rail"; nav.setAttribute("aria-label", "Sections on this page");
    nav.innerHTML = '<span class="rail-now" aria-hidden="true"></span><ol><li class="fill" aria-hidden="true"></li>' +
      stops.map((s) => '<li><button type="button" aria-label="' + s.label + '"><span>' + s.label + "</span><i></i></button></li>").join("") + "</ol>";
    document.body.appendChild(nav);
    railBtns = [...nav.querySelectorAll("button")]; railFillEl = nav.querySelector(".fill"); railNow = nav.querySelector(".rail-now");
    railBtns.forEach((b, n) => b.addEventListener("click", () => {
      const s = stops[n];
      if (s.atStart || n === 0) CM.scrollTo(0, 0);
      else CM.scrollTo(Math.max(0, s.y - innerHeight * 0.56), 0);
    }));
    onRail = (cur) => {
      railBtns.forEach((b, n) => { b.classList.toggle("seen", n <= cur); b.classList.toggle("now", n === cur); if (n === cur) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
      if (railNow) railNow.textContent = cur >= 0 ? stops[cur].label : stops[0].label;
    };
    onRail(current);
  }
  function railFill(L) {
    if (!railFillEl) return;
    const a = stops[0].l, b = stops[stops.length - 1].l;
    railFillEl.style.transform = "scaleY(" + clamp((L - a) / Math.max(1, b - a)).toFixed(4) + ")";
  }

  /* ---------- Next-stop gate: the visited stars snap into a constellation ---------- */
  const SHAPES = {
    laurel: { p: [[100, 132], [74, 122], [52, 102], [42, 76], [46, 50], [62, 26], [126, 122], [148, 102], [158, 76], [154, 50], [138, 26]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [0, 6], [6, 7], [7, 8], [8, 9], [9, 10]] },
    gavel: { p: [[58, 46], [98, 18], [120, 48], [80, 76], [100, 62], [128, 92], [156, 122], [36, 132], [104, 132]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [7, 8]] },
    quill: { p: [[34, 134], [62, 104], [90, 76], [118, 50], [156, 14], [160, 44], [138, 74], [108, 100], [130, 22]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 1], [4, 8], [8, 3]] },
  };
  function setupGate() {
    const svg = document.querySelector(".gate svg[data-shape]");
    if (!svg) return;
    const shape = SHAPES[svg.dataset.shape]; if (!shape) return;
    const NS = "http://www.w3.org/2000/svg";
    const lines = shape.e.map(([a, b]) => { const l = document.createElementNS(NS, "line");
      l.setAttribute("class", "c-line"); l.setAttribute("x1", shape.p[a][0]); l.setAttribute("y1", shape.p[a][1]); l.setAttribute("x2", shape.p[b][0]); l.setAttribute("y2", shape.p[b][1]);
      svg.appendChild(l); const len = Math.hypot(shape.p[a][0] - shape.p[b][0], shape.p[a][1] - shape.p[b][1]); l.style.strokeDasharray = len; l.style.strokeDashoffset = motion ? len : 0; return l; });
    const dots = shape.p.map(([x, y], i) => { const g = document.createElementNS(NS, "g");
      g.innerHTML = '<circle class="c-glow" r="9"></circle><circle class="c-star" r="2.4"></circle>';
      const sx = motion ? 100 + (Math.sin(i * 12.9898) * 43758.5453 % 1) * 90 : x, syy = motion ? 70 + (Math.sin(i * 78.233) * 12345.678 % 1) * 70 : y;
      g.setAttribute("transform", `translate(${sx} ${syy})`); g._to = [x, y]; g._from = [sx, syy]; svg.appendChild(g); if (motion) g.style.opacity = 0.35; return g; });
    let tl = null;
    CM.gateLit = (on) => {
      const gate = svg.closest(".gate"); gate.classList.toggle("ready", on);
      if (!motion) return;
      if (tl) tl.kill();
      tl = G.timeline();
      dots.forEach((g, i) => { const st = { p: on ? 0 : 1 }; const [fx, fy] = g._from, [tx, ty] = g._to;
        tl.to(st, { p: on ? 1 : 0, duration: on ? 1 : 0.5, ease: on ? "expo.out" : "power2.in", onUpdate() { g.setAttribute("transform", `translate(${lerp(fx, tx, st.p)} ${lerp(fy, ty, st.p)})`); } }, i * (on ? 0.05 : 0.01))
          .to(g, { opacity: on ? 1 : 0.35, duration: 0.5 }, i * 0.05); });
      tl.to(lines, { strokeDashoffset: (i, l) => (on ? 0 : l.style.strokeDasharray), duration: on ? 0.9 : 0.3, ease: "power2.inOut", stagger: on ? 0.06 : 0 }, on ? 0.5 : 0);
      if (on) { const r = svg.getBoundingClientRect(); burst([r.left + r.width / 2, r.top + r.height / 2], 30); }
    };
  }

  /* ---------- Sizing, building, the loop ---------- */
  sizeCanvases();
  let rz;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { sizeCanvases(); ST ? ScrollTrigger.refresh() : build(); }, 160); });
  if (ST) ScrollTrigger.addEventListener("refresh", build);
  new ResizeObserver(() => { clearTimeout(CM._ro); CM._ro = setTimeout(() => (ST ? ScrollTrigger.refresh() : build()), 250); }).observe(document.querySelector("main"));
  requestAnimationFrame(() => { build(); setupGate(); if (reduce) { CM.arrive = 1; } });
  CM.rebuild = build;
  CM.loop((now) => { drawSky(now); drawRoute(now); });

  /* =====================================================================
     PAGE TRANSITIONS: first-visit intro, warp out, warp in
     ===================================================================== */
  const flash = document.querySelector(".flash");
  const chrome = () => [...document.querySelectorAll("main, footer, .nav, .rail")];
  const markSeen = () => { try { sessionStorage.setItem("cm-seen", "1"); } catch (e) {} };

  function warpTo(href) {
    if (CM.leaving) return; CM.leaving = true;
    try { sessionStorage.setItem("cm-warp", "1"); } catch (e) {}
    if (lenis) lenis.stop();
    G.timeline({ onComplete: () => (location.href = href) })
      .to(CM, { warp: 1, duration: 1.05, ease: "power3.in" }, 0)
      .to(chrome(), { opacity: 0, scale: 0.97, filter: "blur(6px)", duration: 0.55, ease: "power2.in" }, 0)
      .to(routeCv, { opacity: 0, duration: 0.4 }, 0)
      .to(flash, { opacity: 1, duration: 0.3, ease: "power2.in" }, 0.82);
  }

  if (motion && root.classList.contains("warp-in")) {
    CM.warp = 1; CM.arrive = 0;
    G.set(chrome(), { opacity: 0, scale: 1.04, filter: "blur(8px)" });
    root.classList.remove("warp-in");
    G.set(flash, { opacity: 1 });
    G.timeline({ onComplete: () => G.set(chrome(), { clearProps: "opacity,scale,filter,transform" }) })
      .to(CM, { warp: 0, duration: 1.4, ease: "power3.out" }, 0)
      .to(flash, { opacity: 0, duration: 0.8, ease: "power2.out" }, 0)
      .to(chrome(), { opacity: 1, scale: 1, filter: "blur(0px)", duration: 1, ease: "expo.out" }, 0.25)
      .to(CM, { arrive: 1, duration: 1.6, ease: "power3.out" }, 0.4)
      .add(begin, 0.45);
    markSeen();
  } else if (motion && root.classList.contains("intro")) {
    const intro = document.querySelector(".intro"), mark = intro.querySelector(".intro-mark"), rings = intro.querySelectorAll("circle");
    rings.forEach((c) => { const l = c.getTotalLength(); c.style.strokeDasharray = l; c.style.strokeDashoffset = l; });
    CM.arrive = 0;
    let done = false;
    const finish = () => { if (done) return; done = true; root.classList.remove("intro"); G.set([intro, mark, rings, intro.querySelectorAll(".intro-bg, .intro-name, img")], { clearProps: "all" }); markSeen(); begin(); if (CM.arrive < 1) G.to(CM, { arrive: 1, duration: 1.6, ease: "power3.out" }); };
    const tl = G.timeline({ onComplete: finish });
    tl.from(mark.querySelector("img"), { scale: 0.6, opacity: 0, duration: 0.9, ease: "expo.out" }, 0.1)
      .to(rings, { strokeDashoffset: 0, duration: 1.1, ease: "power2.inOut", stagger: 0.12 }, 0)
      .from(intro.querySelector(".intro-name"), { opacity: 0, letterSpacing: "0.8em", duration: 1, ease: "expo.out" }, 0.3)
      .add(() => {
        const dest = document.querySelector(".nav .mark");
        if (!dest) return;
        const a = mark.getBoundingClientRect(), b = dest.getBoundingClientRect();
        G.to(mark, { x: b.left + b.width / 2 - (a.left + a.width / 2), y: b.top + b.height / 2 - (a.top + a.height / 2), scale: b.width / a.width, duration: 0.9, ease: "expo.inOut" });
        G.to(rings, { opacity: 0, duration: 0.4 });
      }, 1.35)
      .to(intro.querySelector(".intro-name"), { opacity: 0, duration: 0.3 }, 1.35)
      .to(intro.querySelector(".intro-bg"), { opacity: 0, duration: 0.7, ease: "power2.inOut" }, 1.6)
      .add(() => { begin(); G.to(CM, { arrive: 1, duration: 1.6, ease: "power3.out" }); }, 1.7);
    intro.addEventListener("click", () => tl.progress(1));
  } else {
    root.classList.remove("intro", "warp-in");
    markSeen();
    CM.arrive = motion ? 0 : 1;
    if (motion) G.to(CM, { arrive: 1, duration: 1.4, ease: "power3.out", delay: 0.2 });
    requestAnimationFrame(begin);
  }
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    CM.leaving = false; CM.warp = 0; CM.arrive = 1;
    if (G) { G.set(chrome(), { clearProps: "opacity,scale,filter,transform" }); G.set([flash, routeCv], { clearProps: "opacity" }); }
    root.classList.remove("intro", "warp-in");
    if (lenis) lenis.start();
  });

  // links: other pages warp, same-page anchors glide
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || e.defaultPrevented || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const href = a.getAttribute("href");
    if (href.startsWith("#")) {
      if (href === "#") return;
      let target = null; try { target = document.querySelector(href); } catch (err) {}
      if (target) { e.preventDefault(); CM.scrollTo(target, -90); history.replaceState(null, "", href); }
      return;
    }
    if (!motion || /^(https?:|mailto:|tel:)/.test(href) || !/\.html($|#)/.test(href)) return;
    e.preventDefault();
    warpTo(href);
  });

  /* =====================================================================
     SHARED EFFECTS
     ===================================================================== */
  // nav
  const nav = document.querySelector(".nav");
  const onScroll = () => nav && nav.classList.toggle("scrolled", scrollY > 30);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const menuBtn = document.querySelector(".menu-btn");
  if (menuBtn) menuBtn.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open); menuBtn.textContent = open ? "Close" : "Menu";
  });

  // section reveals
  if (motion && ST) {
    document.querySelectorAll("[data-reveal]").forEach((el) => {
      const words = CM.splitWords(el);
      G.from(words, { yPercent: 118, rotate: 3, duration: 1.25, ease: "expo.out", stagger: 0.07, scrollTrigger: { trigger: el, start: "top 86%" } });
    });
    G.utils.toArray(".kicker").forEach((el) => { if (el.closest(".hero")) return;
      G.from(el, { x: -24, opacity: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }); });
    G.utils.toArray(".lead, [data-rise]").forEach((el) => { if (el.closest(".hero") || el.closest(".cs-step")) return;
      G.from(el, { y: 36, opacity: 0, duration: 1.1, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%" } }); });
    G.utils.toArray("[data-card]").forEach((el) => {
      G.from(el, { y: 90, rotateX: 8, opacity: 0, transformPerspective: 1100, transformOrigin: "50% 100%", duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%" } });
    });
  }

  // spotlight + gentle tilt on cards
  document.querySelectorAll(".spot").forEach((card) => {
    const tilt = motion && fine && card.hasAttribute("data-tilt");
    const max = 6;
    const toX = tilt ? G.quickTo(card, "rotationX", { duration: 0.5, ease: "power2.out" }) : null;
    const toY = tilt ? G.quickTo(card, "rotationY", { duration: 0.5, ease: "power2.out" }) : null;
    if (tilt) G.set(card, { transformPerspective: 1100 });
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      card.style.setProperty("--mx", x + "px"); card.style.setProperty("--my", y + "px");
      if (tilt) { toY(clamp(x / r.width, 0, 1) * 2 * max - max); toX(max - clamp(y / r.height, 0, 1) * 2 * max); }
    });
    card.addEventListener("pointerleave", () => { if (tilt) { toX(0); toY(0); } });
  });

  // magnetic buttons
  if (motion && fine) document.querySelectorAll(".btn").forEach((el) => {
    const xTo = G.quickTo(el, "x", { duration: 0.5, ease: "power3" }), yTo = G.quickTo(el, "y", { duration: 0.5, ease: "power3" });
    el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.25); yTo((e.clientY - r.top - r.height / 2) * 0.35); });
    el.addEventListener("pointerleave", () => G.to(el, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1,0.4)" }));
  });

  // logo spins while hovered
  if (motion) document.querySelectorAll(".brand").forEach((brand) => {
    const logo = brand.querySelector(".mark"); if (!logo) return;
    let spin = null;
    brand.addEventListener("pointerenter", () => { if (!spin) spin = G.to(logo, { rotation: "+=360", duration: 1.6, ease: "none", repeat: -1 }); });
    brand.addEventListener("pointerleave", () => { if (!spin) return; spin.kill(); spin = null;
      const r = G.getProperty(logo, "rotation"); G.to(logo, { rotation: Math.ceil(r / 360) * 360, duration: 0.8, ease: "power3.out", onComplete: () => G.set(logo, { rotation: 0 }) }); });
  });

  // cursor
  const ring = document.querySelector(".cursor"), dot = document.querySelector(".cursor-dot");
  if (ring && dot && motion && fine) {
    root.classList.add("has-cursor");
    const rx = G.quickTo(ring, "x", { duration: 0.45, ease: "power3" }), ry = G.quickTo(ring, "y", { duration: 0.45, ease: "power3" });
    const dx = G.quickTo(dot, "x", { duration: 0.08 }), dy = G.quickTo(dot, "y", { duration: 0.08 });
    addEventListener("pointermove", (e) => { ring.classList.add("on"); dot.classList.add("on"); rx(e.clientX); ry(e.clientY); dx(e.clientX); dy(e.clientY); });
    document.addEventListener("pointerover", (e) => ring.classList.toggle("hover", !!e.target.closest("a, button, summary, .committee, .st")));
  }

  // marquee speeds up with the scroll and follows its direction
  const track = document.querySelector(".marquee-track");
  if (track && motion) {
    const loop = G.to(track, { xPercent: -50, duration: 30, ease: "none", repeat: -1 });
    loop.totalTime(loop.duration() * 50);
    let dir = 1, target = 1, cur = 1;
    if (lenis) lenis.on("scroll", (e) => { if (e.direction) dir = e.direction; target = dir * (1 + Math.min(Math.abs(e.velocity) / 6, 5)); });
    G.ticker.add(() => { target += (dir - target) * 0.04; cur += (target - cur) * 0.12; loop.timeScale(cur); });
  }

  // FAQ opens smoothly
  document.querySelectorAll(".faq details").forEach((d) => {
    const summary = d.querySelector("summary"), body = d.querySelector(".answer");
    if (!body || !motion) return;
    summary.addEventListener("click", (e) => {
      e.preventDefault();
      if (d.open) G.to(body, { height: 0, opacity: 0, duration: 0.5, ease: "expo.inOut", onComplete: () => { d.open = false; body.style.height = ""; ScrollTrigger.refresh(); } });
      else { d.open = true; G.fromTo(body, { height: 0, opacity: 0 }, { height: "auto", opacity: 1, duration: 0.6, ease: "expo.out", onComplete: () => ScrollTrigger.refresh() }); }
    });
  });

  // countdowns with flip digits
  const pad = (n) => String(n).padStart(2, "0");
  CM.renderCountdown = (el) => {
    if (!el.dataset.countdown) { el.hidden = true; return; }
    el.hidden = false;
    const left = Math.max(0, new Date(el.dataset.countdown).getTime() - Date.now());
    const v = [String(Math.floor(left / 864e5)), pad(Math.floor(left / 36e5) % 24), pad(Math.floor(left / 6e4) % 60), pad(Math.floor(left / 1e3) % 60)];
    const L = el.closest('[lang^="zh"]') ? ["天", "時", "分", "秒"] : ["days", "hours", "minutes", "seconds"];
    const key = L.join();
    if (el._key !== key || !el._b) {
      el.innerHTML = v.map((x, i) => "<div><b>" + x + "</b><small>" + L[i] + "</small></div>").join("");
      el._key = key; el._b = [...el.querySelectorAll("b")]; return;
    }
    el._b.forEach((b, i) => { if (b.textContent !== v[i]) { b.textContent = v[i]; if (motion) { b.classList.remove("flip"); void b.offsetWidth; b.classList.add("flip"); } } });
  };
  const cds = [...document.querySelectorAll("[data-countdown]")];
  if (cds.length) { const tick = () => cds.forEach(CM.renderCountdown); tick(); setInterval(tick, 1000); }

  // footer wordmark fills the width exactly
  const wm = document.querySelector(".wordmark");
  function fitWordmark() {
    if (!wm) return;
    wm.style.fontSize = "";
    const size = parseFloat(getComputedStyle(wm).fontSize), avail = wm.parentElement.clientWidth - parseFloat(getComputedStyle(wm.parentElement).paddingLeft) - parseFloat(getComputedStyle(wm.parentElement).paddingRight);
    wm.style.fontSize = (size * avail / wm.scrollWidth) * 0.99 + "px";
  }
  fitWordmark(); addEventListener("resize", () => { clearTimeout(CM._wm); CM._wm = setTimeout(fitWordmark, 150); });
  if (motion && ST && wm) G.from(wm, { yPercent: 60, opacity: 0, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: "footer", start: "top 92%" } });

  // email bubble: copy button, tap to open on touch screens
  document.querySelectorAll(".copy-email").forEach((btn) => btn.addEventListener("click", async (e) => {
    e.preventDefault();
    const email = btn.dataset.email;
    try { await navigator.clipboard.writeText(email); }
    catch (err) { const t = document.createElement("textarea"); t.value = email; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e2) {} t.remove(); }
    btn.textContent = "Copied"; setTimeout(() => (btn.textContent = "Copy"), 1600);
  }));
  if (!fine) document.querySelectorAll(".email-wrap").forEach((wrap) => {
    const link = wrap.querySelector(".email-link");
    link.addEventListener("click", (e) => { if (!wrap.classList.contains("open")) { e.preventDefault(); wrap.classList.add("open"); } });
    document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) wrap.classList.remove("open"); });
  });
  const y = document.querySelector("[data-year]"); if (y) y.textContent = new Date().getFullYear();

  // one final measurement once fonts and images have settled
  Promise.all([document.fonts ? document.fonts.ready : null, new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r)))])
    .then(() => { fitWordmark(); ST ? ScrollTrigger.refresh() : build(); });
})();
