/* ===== Register page: the four roles as real worlds =====
   Each .planet[data-world] gets a canvas. Worlds are drawn from generated surface maps, lit from the upper left and
   slowly turning: "earth" (oceans, continents, clouds, atmosphere), "saturn" (banded gas giant with rings),
   "mars" (red rocky planet with polar cap) and "blackhole" (shadow, photon ring and a glowing accretion disk).
   Only the worlds on screen are animated. With reduced motion each world is drawn once and stays still. */
(() => {
  const CM = window.CM || {};
  const els = [...document.querySelectorAll(".planet[data-world]")];
  if (!els.length) return;
  const still = !!CM.reduce;

  /* ---------- value noise on a sphere (no seams) ---------- */
  const perm = new Uint8Array(512);
  { const p = [...Array(256).keys()]; let s = 20260306;
    for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
  const hash = (x, y, z) => perm[(perm[(perm[x & 255] + (y & 255)) & 511] + (z & 255)) & 511] / 255;
  const fade = (t) => t * t * (3 - 2 * t);
  function noise(x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = fade(x - X), fy = fade(y - Y), fz = fade(z - Z);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), fx), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), fx), fy),
             l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), fx), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), fx), fy), fz);
  }
  function fbm(x, y, z, oct = 5) { let v = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { v += a * noise(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03; } return v / n; }
  const sm = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  const mix = (c1, c2, t) => [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  /* ---------- surface maps (equirectangular, RGBA: A marks water for the sun glint) ---------- */
  const TW = 384, TH = 192;
  function makeMap(paint) {
    const d = new Uint8ClampedArray(TW * TH * 4);
    for (let j = 0; j < TH; j++) {
      const lat = (0.5 - (j + 0.5) / TH) * Math.PI, cl = Math.cos(lat), y = Math.sin(lat);
      for (let i = 0; i < TW; i++) {
        const lon = ((i + 0.5) / TW) * Math.PI * 2, x = cl * Math.cos(lon), z = cl * Math.sin(lon);
        const c = paint(x, y, z, lat), k = (j * TW + i) * 4;
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = c[3] || 0;
      }
    }
    return d;
  }
  const WORLDS = {
    earth: {
      roll: -0.41, pitch: 0.28, spin: 38, atmo: [120, 180, 255], glow: "rgba(110,170,255,", spec: 1,
      map: () => makeMap((x, y, z, lat) => {
        const e = fbm(x * 1.7 + 5, y * 1.7 + 5, z * 1.7 + 5, 6), sea = 0.515;
        const ice = Math.abs(lat) + (fbm(x * 4, y * 4, z * 4, 3) - 0.5) * 0.35 > 1.2;
        if (ice) return [236, 242, 248, 0];
        if (e < sea) { const t = Math.pow(e / sea, 4); const c = mix(hex("#061A40"), hex("#1C5D9E"), t); return e > sea - 0.015 ? [...mix(c, hex("#3C8CC0"), 0.6), 255] : [...c, 255]; }
        const h = (e - sea) / (1 - sea), m = fbm(x * 3 + 20, y * 3 + 20, z * 3 + 20, 4);
        let c = mix(hex("#3F6E34"), hex("#5E8A3E"), sm(0.3, 0.7, m));
        if (m > 0.56 && Math.abs(lat) < 0.75) c = mix(c, hex("#C2A46A"), sm(0.56, 0.66, m));
        c = mix(c, hex("#8A7A62"), sm(0.25, 0.5, h));
        return [...c, 0];
      }),
      clouds: () => makeMap((x, y, z) => { const c = fbm(x * 2.6 + 40, y * 3.4 + 40, z * 2.6 + 40, 6); const a = sm(0.5, 0.72, c) * 235; return [255, 255, 255, a]; }),
      cloudSpin: 27
    },
    saturn: {
      roll: -0.47, pitch: 0.38, spin: 30, limb: 1, rings: true,
      map: () => makeMap((x, y, z) => {
        const t = y * 7 + (fbm(x * 2.2, y * 9, z * 2.2, 4) - 0.5) * 0.9;
        const b1 = 0.5 + 0.5 * Math.sin(t * 3.2), b2 = 0.5 + 0.5 * Math.sin(t * 7.7 + 1.3);
        let c = mix(hex("#B88E57"), hex("#EEDDB2"), b1 * 0.75 + b2 * 0.25);
        c = mix(c, hex("#8C8070"), sm(0.82, 0.97, Math.abs(y)) * 0.6);
        return [...c, 0];
      })
    },
    mars: {
      roll: -0.44, pitch: 0.22, spin: 52, atmo: [230, 140, 90], glow: "rgba(230,140,90,",
      map: () => makeMap((x, y, z, lat) => {
        const e = fbm(x * 2.1 + 3, y * 2.1 + 3, z * 2.1 + 3, 6), m = fbm(x * 5 + 9, y * 5 + 9, z * 5 + 9, 4);
        let c = mix(hex("#5A2210"), hex("#C2602E"), sm(0.3, 0.7, e));
        c = mix(c, hex("#E29A60"), sm(0.55, 0.75, m) * 0.7);
        if (fbm(x * 1.3 + 40, y * 1.3 + 40, z * 1.3 + 40, 4) > 0.57) c = mix(c, hex("#3E1A10"), 0.45);
        if (lat + (fbm(x * 5, y * 5, z * 5, 3) - 0.5) * 0.3 > 1.28) c = hex("#F3ECE4");
        return [...c, 0];
      })
    },
    blackhole: { hole: true }
  };

  /* ---------- per-pixel sphere lookup ---------- */
  const L = (() => { const v = [-0.58, -0.46, 0.67], n = Math.hypot(...v); return v.map((a) => a / n); })();
  const Hh = (() => { const v = [L[0], L[1], L[2] + 1], n = Math.hypot(...v); return v.map((a) => a / n); })();
  function lookup(D, roll, pitch) {
    const idx = [], u0 = [], row = [], shade = [], edge = [], rim = [], spec = [], limb = [];
    const ca = Math.cos(roll), sa = Math.sin(roll), cb = Math.cos(pitch), sb = Math.sin(pitch);
    for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
      const nx = ((px + 0.5) / D) * 2 - 1, ny = ((py + 0.5) / D) * 2 - 1, r2 = nx * nx + ny * ny;
      if (r2 > 1) continue;
      const nz = Math.sqrt(1 - r2);
      const x1 = nx * ca + ny * sa, y1 = -nx * sa + ny * ca;
      const y2 = y1 * cb - nz * sb, z2 = y1 * sb + nz * cb;
      const lat = Math.asin(Math.max(-1, Math.min(1, -y2))), lon = Math.atan2(z2, x1);
      const d = nx * L[0] + ny * L[1] + nz * L[2];
      idx.push(py * D + px);
      u0.push(((lon / (Math.PI * 2)) + 1) % 1 * TW);
      row.push(Math.min(TH - 1, Math.max(0, Math.floor((0.5 - lat / Math.PI) * TH))) * TW);
      shade.push(0.035 + 0.965 * sm(-0.18, 0.62, d));
      edge.push(Math.min(1, (1 - Math.sqrt(r2)) * D * 0.5));
      rim.push(Math.pow(1 - nz, 2.2) * sm(-0.3, 0.5, d));
      spec.push(Math.pow(Math.max(0, nx * Hh[0] + ny * Hh[1] + nz * Hh[2]), 60) * sm(0, 0.4, d));
      limb.push(0.55 + 0.45 * Math.pow(nz, 0.5));
    }
    return { idx, u0: Float32Array.from(u0), row: Int32Array.from(row), shade: Float32Array.from(shade), edge: Float32Array.from(edge), rim: Float32Array.from(rim), spec: Float32Array.from(spec), limb: Float32Array.from(limb) };
  }

  /* ---------- one world ---------- */
  function World(el) {
    const kind = el.dataset.world, W = WORLDS[kind];
    if (!W) return null;
    const cv = document.createElement("canvas"); el.appendChild(cv);
    const ctx = cv.getContext("2d");
    const ball = document.createElement("canvas"), bctx = ball.getContext("2d");
    const disk = document.createElement("canvas"), dctx = disk.getContext("2d");
    let map = null, clouds = null, lut = null, img = null, size = 0, dpr = 1, R = 0, D = 0, visible = false, drawn = false;
    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      const css = cv.clientWidth; if (!css) return false;
      size = Math.round(css * dpr); cv.width = cv.height = size;
      R = size / 4;                                  // the canvas is twice the planet's box, so rings and disks fit
      if (!W.hole) {
        D = Math.max(16, Math.round(R * 2));
        ball.width = ball.height = D;
        if (!map) { map = W.map(); if (W.clouds) clouds = W.clouds(); }
        lut = lookup(D, W.roll, W.pitch);
        img = bctx.createImageData(D, D);
      }
      return true;
    }
    function paintBall(t) {
      const data = img.data, { idx, u0, row, shade, edge, rim, spec, limb } = lut;
      const rot = still ? 0 : ((t / W.spin) % 1) * TW, crot = W.clouds && !still ? ((t / W.cloudSpin) % 1) * TW : 0;
      const atmo = W.atmo;
      for (let k = 0; k < idx.length; k++) {
        let u = u0[k] + rot; u -= Math.floor(u / TW) * TW;
        const ti = (row[k] + (u | 0)) * 4;
        let r = map[ti], g = map[ti + 1], b = map[ti + 2];
        if (clouds) {
          let cu = u0[k] + crot; cu -= Math.floor(cu / TW) * TW;
          const ca = clouds[(row[k] + (cu | 0)) * 4 + 3] / 255;
          r += (245 - r) * ca; g += (248 - g) * ca; b += (252 - b) * ca;
        }
        let s = shade[k]; if (W.limb) s *= limb[k];
        r *= s; g *= s; b *= s;
        if (W.spec && map[ti + 3]) { const sp = spec[k] * 210; r += sp; g += sp; b += sp * 0.95; }
        if (atmo) { const a = rim[k]; r += (atmo[0] - r) * a * 0.75; g += (atmo[1] - g) * a * 0.75; b += (atmo[2] - b) * a * 0.75; }
        const p = idx[k] * 4;
        data[p] = r; data[p + 1] = g; data[p + 2] = b; data[p + 3] = edge[k] * 255;
      }
      bctx.putImageData(img, 0, 0);
    }
    function rings(front) {
      const c = size / 2, rIn = R * 1.22, rOut = R * 1.95;
      ctx.save(); ctx.translate(c, c); ctx.rotate(W.roll); ctx.scale(1, Math.sin(W.pitch));
      ctx.beginPath(); front ? ctx.rect(-size, 0, size * 2, size) : ctx.rect(-size, -size, size * 2, size); ctx.clip();
      const g = ctx.createRadialGradient(0, 0, rIn, 0, 0, rOut);
      [[0, "rgba(150,132,104,0)"], [0.06, "rgba(150,132,104,.3)"], [0.2, "rgba(214,192,148,.75)"], [0.3, "rgba(234,214,168,.95)"], [0.52, "rgba(226,204,158,.9)"],
       [0.565, "rgba(40,30,20,.05)"], [0.62, "rgba(40,30,20,.05)"], [0.64, "rgba(200,180,140,.7)"], [0.86, "rgba(186,166,126,.62)"], [0.885, "rgba(0,0,0,0)"],
       [0.91, "rgba(176,156,120,.35)"], [1, "rgba(176,156,120,0)"]].forEach(([o, col]) => g.addColorStop(o, col));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rOut, 0, Math.PI * 2); ctx.arc(0, 0, rIn, 0, Math.PI * 2, true); ctx.fill();
      // the planet's shadow falls across the rings behind it, away from the light
      if (!front) { ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = "rgba(8,10,24,.55)"; ctx.beginPath(); ctx.ellipse(R * 0.55, -R * 0.2, R * 0.9, R * 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    function glow() {
      if (!W.glow) return;
      const c = size / 2, g = ctx.createRadialGradient(c, c, R * 0.96, c, c, R * 1.22);
      g.addColorStop(0, W.glow + ".5)"); g.addColorStop(0.35, W.glow + ".16)"); g.addColorStop(1, W.glow + "0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, R * 1.22, 0, Math.PI * 2); ctx.fill();
    }
    function paintDisk(t, rIn, rOut) {
      const n = Math.ceil(rOut * 2); if (disk.width !== n) { disk.width = disk.height = n; }
      const c = n / 2; dctx.clearRect(0, 0, n, n); dctx.globalCompositeOperation = "source-over";
      const g = dctx.createRadialGradient(c, c, rIn, c, c, rOut);
      [[0, "rgba(255,250,236,1)"], [0.12, "rgba(255,226,166,1)"], [0.4, "rgba(240,166,84,.75)"], [0.75, "rgba(170,90,44,.3)"], [1, "rgba(120,60,30,0)"]].forEach(([o, col]) => g.addColorStop(o, col));
      dctx.fillStyle = g; dctx.beginPath(); dctx.arc(c, c, rOut, 0, Math.PI * 2); dctx.arc(c, c, rIn, 0, Math.PI * 2, true); dctx.fill();
      dctx.globalCompositeOperation = "source-atop";
      if (dctx.createConicGradient) {                // swirling streaks in the gas
        const k = dctx.createConicGradient(still ? 0 : -t * 0.7, c, c);
        for (let i = 0; i <= 24; i++) k.addColorStop(i / 24, i % 2 ? "rgba(255,240,210,.22)" : (i % 3 ? "rgba(40,16,6,.28)" : "rgba(40,16,6,.08)"));
        dctx.fillStyle = k; dctx.fillRect(0, 0, n, n);
      }
      const dop = dctx.createLinearGradient(0, 0, n, 0);  // the side turning toward us is brighter
      dop.addColorStop(0, "rgba(255,250,235,.45)"); dop.addColorStop(0.5, "rgba(255,250,235,0)"); dop.addColorStop(0.5, "rgba(10,4,2,0)"); dop.addColorStop(1, "rgba(10,4,2,.55)");
      dctx.fillStyle = dop; dctx.fillRect(0, 0, n, n);
    }
    function hole(t) {
      const c = size / 2, rh = R * 0.6, rIn = rh * 1.3, rOut = R * 1.95, roll = -0.14, flat = 0.27;
      const amb = ctx.createRadialGradient(c, c, rh, c, c, R * 1.9);
      amb.addColorStop(0, "rgba(242,190,110,.28)"); amb.addColorStop(0.4, "rgba(200,130,70,.08)"); amb.addColorStop(1, "rgba(200,130,70,0)");
      ctx.fillStyle = amb; ctx.fillRect(0, 0, size, size);
      paintDisk(t, rIn, rOut);
      const half = (front) => {
        ctx.save(); ctx.translate(c, c); ctx.rotate(roll); ctx.scale(1, flat);
        ctx.beginPath(); front ? ctx.rect(-size, 0, size * 2, size * 6) : ctx.rect(-size, -size * 6, size * 2, size * 6); ctx.clip();
        ctx.drawImage(disk, -disk.width / 2, -disk.height / 2); ctx.restore();
      };
      half(false);
      // light from the far side of the disk, bent over the top and under the shadow
      const lens = ctx.createRadialGradient(c, c, rh * 0.98, c, c, rh * 1.9);
      lens.addColorStop(0, "rgba(255,248,228,1)"); lens.addColorStop(0.09, "rgba(255,220,160,.9)"); lens.addColorStop(0.35, "rgba(236,160,80,.45)"); lens.addColorStop(1, "rgba(200,120,60,0)");
      ctx.save(); ctx.translate(c, c); ctx.rotate(roll); ctx.scale(1.18, 1); ctx.translate(-c, -c);
      ctx.fillStyle = lens; ctx.beginPath(); ctx.arc(c, c, rh * 1.9, 0, Math.PI * 2); ctx.arc(c, c, rh * 0.98, 0, Math.PI * 2, true); ctx.fill(); ctx.restore();
      // the shadow and its photon ring
      ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(c, c, rh, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.shadowColor = "rgba(255,210,140,.9)"; ctx.shadowBlur = 10 * dpr;
      ctx.strokeStyle = "rgba(255,244,216,.95)"; ctx.lineWidth = 1.4 * dpr; ctx.beginPath(); ctx.arc(c, c, rh * 1.03, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      half(true);
    }
    function draw(now) {
      if (!size && !resize()) return;
      const t = now / 1000;
      ctx.clearRect(0, 0, size, size);
      if (W.hole) { hole(t); drawn = true; return; }
      if (W.rings) rings(false);
      glow();
      paintBall(t);
      ctx.drawImage(ball, size / 2 - D / 2, size / 2 - D / 2);
      if (W.rings) rings(true);
      drawn = true;
    }
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible && (!drawn || still)) draw(performance.now()); }, { rootMargin: "120px" }).observe(el);
    new ResizeObserver(() => { size = 0; if (resize()) draw(performance.now()); }).observe(cv);
    return { tick: (now) => { if (visible && !still) draw(now); } };
  }

  const worlds = els.map(World).filter(Boolean);
  if (!still) {
    let last = 0;
    const step = (now) => { if (now - last < 33) return; last = now; worlds.forEach((w) => w.tick(now)); };  // ~30 fps is plenty for a slow spin
    if (CM.loop) CM.loop(step); else (function raf(n) { step(n); requestAnimationFrame(raf); })(0);
  }
})();
