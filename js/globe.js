/* ===== Home hero: dotted Earth with jade routes leaving Taipei =====
   Taipei faces the viewer so the comet's plane can take off from it. space.js reads CM.taipeiDoc() to start the
   route there and CM.taipeiLive() to keep the first stretch attached while the globe recedes on scroll. */
(() => {
  const box = document.querySelector(".globe");
  if (!box || typeof LAND === "undefined") return;
  const inner = box.querySelector(".globe-in");
  const cv = document.createElement("canvas");
  inner.appendChild(cv);
  const ctx = cv.getContext("2d");
  const CM = window.CM || {};
  const reduce = !!CM.reduce;
  const D2R = Math.PI / 180;
  const GOLD = "200,162,90", GOLD_SOFT = "228,207,159", JADE = "79,191,168";
  const TPE = [25.03, 121.56];
  const CITIES = [[40.71, -74.0], [46.2, 6.14], [51.5, -0.12], [-1.29, 36.82], [35.68, 139.69], [-33.87, 151.21], [28.61, 77.2], [-23.55, -46.63], [1.35, 103.82], [55.75, 37.62], [37.57, 126.98], [-26.2, 28.05]];
  const N = LAND.length / 2, Pt = new Float32Array(N * 3), seed = new Float32Array(N);
  const vec = (la, lo) => [Math.cos(la * D2R) * Math.sin(lo * D2R), Math.sin(la * D2R), Math.cos(la * D2R) * Math.cos(lo * D2R)];
  const T = vec(TPE[0], TPE[1]);
  for (let i = 0; i < N; i++) { const v = vec(LAND[2 * i], LAND[2 * i + 1]); Pt.set(v, 3 * i); seed[i] = Math.acos(Math.max(-1, Math.min(1, v[0] * T[0] + v[1] * T[1] + v[2] * T[2]))); }
  const slerp = (a, b, t) => { const d = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))), s = Math.sin(d);
    const k1 = Math.sin((1 - t) * d) / s, k2 = Math.sin(t * d) / s; return [a[0] * k1 + b[0] * k2, a[1] * k1 + b[1] * k2, a[2] * k1 + b[2] * k2]; };
  const ARCS = CITIES.map((c, i) => { const b = vec(c[0], c[1]), pts = [], d = Math.acos(T[0] * b[0] + T[1] * b[1] + T[2] * b[2]);
    for (let s = 0; s <= 48; s++) { const t = s / 48, v = slerp(T, b, t), h = 1 + Math.sin(Math.PI * t) * (0.02 + d * 0.03); pts.push([v[0] * h, v[1] * h, v[2] * h]); }
    if (i % 2) pts.reverse();
    return { pts, end: i % 2 ? T : b, inbound: !!(i % 2), delay: i * 0.9 }; });

  let W = 0, H = 0, R = 0, dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = inner.offsetWidth; H = inner.offsetHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); R = Math.min(W, H) * 0.4; };
  size(); new ResizeObserver(size).observe(inner);

  const lon0 = -TPE[1] * D2R, tilt = 0.32;
  let mx = 0, my = 0, tmx = 0, tmy = 0;
  if (CM.fine) addEventListener("pointermove", (e) => { tmx = e.clientX / innerWidth - 0.5; tmy = e.clientY / innerHeight - 0.5; }, { passive: true });
  function project(x, y, z, cl, sl, ct, st) { const x1 = x * cl + z * sl, z1 = -x * sl + z * cl; return [x1, y * ct - z1 * st, y * st + z1 * ct]; }
  function rot() { const L = lon0 + mx * 0.22, TT = tilt + my * 0.12; return [Math.cos(L), Math.sin(L), Math.cos(TT), Math.sin(TT)]; }
  function tpeFrac() { if (!W || !H) size(); if (!W || !H) return { x: 0.5, y: 0.4 }; const [cl, sl, ct, st] = rot(), p = project(T[0], T[1], T[2], cl, sl, ct, st); return { x: (W / 2 + p[0] * R) / W, y: (H / 2 - p[1] * R) / H }; }

  CM.taipeiDoc = () => {                   // where Taipei sits in the page layout, ignoring the scroll animation
    const r = box.getBoundingClientRect(), f = tpeFrac();
    return { x: r.left + f.x * r.width, y: r.top + scrollY + f.y * r.height };
  };
  CM.taipeiLive = () => {                  // where Taipei is on screen right now
    const r = cv.getBoundingClientRect(); if (r.bottom < -200) return null;
    const f = tpeFrac(); return { x: r.left + f.x * r.width, y: r.top + f.y * r.height };
  };

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(box);
  const t0 = performance.now();
  function frame(now) {
    if (!visible || !W) return;
    const t = (now - t0) / 1000;
    mx += (tmx - mx) * 0.04; my += (tmy - my) * 0.04;
    const [cl, sl, ct, st] = rot(), cx = W / 2, cy = H / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const AR = Math.min(R * 1.45, W / 2 - 1);
    let g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, AR);
    g.addColorStop(0, `rgba(${JADE},.24)`); g.addColorStop(0.35, `rgba(${JADE},.07)`); g.addColorStop(1, "rgba(15,26,69,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, AR, 0, 7); ctx.fill();
    g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    g.addColorStop(0, "#22336f"); g.addColorStop(0.7, "#121e50"); g.addColorStop(1, "#0b1438");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.lineWidth = 0.6; ctx.strokeStyle = `rgba(${GOLD},.16)`;
    const line = (fn) => { ctx.beginPath(); let pen = false; for (let s = 0; s <= 96; s++) { const v = fn(s / 96), p = project(v[0], v[1], v[2], cl, sl, ct, st);
      if (p[2] > 0) { pen ? ctx.lineTo(cx + p[0] * R, cy - p[1] * R) : ctx.moveTo(cx + p[0] * R, cy - p[1] * R); pen = true; } else pen = false; } ctx.stroke(); };
    for (let lo = -180; lo < 180; lo += 30) line((u) => vec(-90 + u * 180, lo));
    for (let la = -60; la <= 60; la += 30) line((u) => vec(la, -180 + u * 360));
    const intro = reduce ? 9 : t * 1.5;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) {
      const a = intro - seed[i]; if (a <= 0) continue;
      const p = project(Pt[3 * i], Pt[3 * i + 1], Pt[3 * i + 2], cl, sl, ct, st);
      if ((pass === 0) !== (p[2] < 0)) continue;
      const fade = Math.min(1, a * 2.5);
      if (p[2] < 0) { ctx.fillStyle = `rgba(${GOLD},${0.06 * fade})`; ctx.fillRect(cx + p[0] * R - 0.6, cy - p[1] * R - 0.6, 1.2, 1.2); continue; }
      ctx.fillStyle = `rgba(${p[2] > 0.82 ? GOLD_SOFT : GOLD},${(0.35 + 0.65 * p[2]) * fade})`;
      ctx.beginPath(); ctx.arc(cx + p[0] * R, cy - p[1] * R, 0.7 + p[2], 0, 7); ctx.fill();
    }
    const cycle = 11;
    ARCS.forEach((arc) => {
      if (t < 1.6 + arc.delay && !reduce) return;
      const k = ((t - 1.6 - arc.delay) % cycle + cycle) % cycle;
      const grow = reduce ? 1 : Math.min(1, k / 1.8), fadeOut = reduce ? 1 : Math.max(0, 1 - Math.max(0, k - 6) / 2);
      if (fadeOut <= 0) return;
      const n = Math.floor(grow * (arc.pts.length - 1));
      ctx.lineWidth = 1.3; ctx.lineCap = "round";
      for (let s = 0; s < n; s++) {
        const a = project(...arc.pts[s], cl, sl, ct, st), b = project(...arc.pts[s + 1], cl, sl, ct, st);
        const vis = (q) => q[2] > 0 || q[0] * q[0] + q[1] * q[1] > 1;
        if (!vis(a) || !vis(b)) continue;
        ctx.strokeStyle = `rgba(${JADE},${(0.25 + 0.6 * s / n) * fadeOut})`;
        ctx.beginPath(); ctx.moveTo(cx + a[0] * R, cy - a[1] * R); ctx.lineTo(cx + b[0] * R, cy - b[1] * R); ctx.stroke();
      }
      if (grow >= 1 && !arc.inbound) { const e = project(...arc.end, cl, sl, ct, st); if (e[2] > 0) {
        ctx.fillStyle = `rgba(${JADE},${0.9 * fadeOut})`; ctx.beginPath(); ctx.arc(cx + e[0] * R, cy - e[1] * R, 2.2, 0, 7); ctx.fill(); } }
    });
    const tp = project(T[0], T[1], T[2], cl, sl, ct, st);
    if (tp[2] > 0) {
      const x = cx + tp[0] * R, y = cy - tp[1] * R;
      for (let k = 0; k < 2; k++) { const ph = reduce ? 0.4 : ((t * 0.6 + k * 0.5) % 1);
        ctx.strokeStyle = `rgba(${GOLD},${(1 - ph) * 0.8})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 4 + ph * 26, 0, 7); ctx.stroke(); }
      ctx.fillStyle = "#F3E3B8"; ctx.beginPath(); ctx.arc(x, y, 3.8, 0, 7); ctx.fill();
    }
    g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, `rgba(${GOLD_SOFT},.85)`); g.addColorStop(0.5, `rgba(${GOLD},.15)`); g.addColorStop(1, `rgba(${JADE},.5)`);
    ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  }
  if (CM.loop) CM.loop(frame); else (function raf(n) { frame(n); requestAnimationFrame(raf); })(performance.now());
})();
