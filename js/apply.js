/* ===== Pop-ups, application forms and registration status =====
   The form, draft-saving, word-count, deadline and submission logic is carried over unchanged from the old site,
   so answers still reach the same Google Sheet. New here: clicking Apply zooms into that role's planet first. */
(() => {
  const CM = window.CM, G = CM.G, motion = CM.motion, lenis = CM.lenis, root = document.documentElement;

  // Apply: the role's planet swells to fill the screen, then the form opens over it
  function zoomThen(btn, open) {
    // dive into the role's world: a snapshot of its canvas grows until it fills the screen, then the form opens
    const cv = motion && btn.closest(".role") && btn.closest(".role").querySelector(".planet canvas");
    if (!cv || !cv.width) return open();
    let url; try { url = cv.toDataURL(); } catch (e) { return open(); }
    const r = cv.getBoundingClientRect(), z = document.createElement("div");
    z.className = "zoom-planet";
    Object.assign(z.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", backgroundImage: "url(" + url + ")", backgroundSize: "100% 100%" });
    document.body.appendChild(z);
    const scale = (Math.hypot(innerWidth, innerHeight) * 2.4) / r.width;
    G.timeline({ onComplete: () => z.remove() })
      .to(z, { scale, duration: 0.8, ease: "expo.in" })
      .add(open, 0.55)
      .to(z, { opacity: 0, duration: 0.5, ease: "power2.out" }, 0.75);
  }

  /* ---------- Registration status: opens → (regular → late) → closed ---------- */
  const fmt = (d) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "Asia/Taipei" });
  const fmtZh = (d) => d.toLocaleDateString("zh-TW", { month: "long", day: "numeric", timeZone: "Asia/Taipei" });
  function updateRoles() {
    const now = Date.now();
    document.querySelectorAll("[data-deadline]").forEach((role) => {
      const status = role.querySelector(".status"), btn = role.querySelector(".apply"),
            cd = role.querySelector(".countdown"), label = role.querySelector(".phase-label");
      const opens = role.dataset.opens ? new Date(role.dataset.opens) : null;
      const regular = role.dataset.regular ? new Date(role.dataset.regular) : null;
      const end = role.dataset.deadline ? new Date(role.dataset.deadline) : Infinity;   // empty = deadline to be announced
      if (btn && !btn.dataset.label) btn.dataset.label = btn.textContent;
      const setBtn = (enabled, text) => {
        if (!btn) return;
        btn.disabled = !enabled;
        if (enabled) btn.removeAttribute("aria-disabled"); else btn.setAttribute("aria-disabled", "true");
        btn.textContent = text || btn.dataset.label;
      };
      const setCountdown = (iso) => { if (cd && cd.dataset.countdown !== iso) { cd.dataset.countdown = iso; CM.renderCountdown(cd); } };
      const setLabel = (html) => { if (label) label.innerHTML = html; };
      status.classList.remove("closed");
      cd && (cd.hidden = false);

      if (role.lang && role.lang.indexOf("zh") === 0) {            // Chinese-language card
        if (opens && now < opens) {
          status.textContent = fmtZh(opens) + "開放報名"; setLabel("距離開放報名還有");
          setCountdown(role.dataset.opens); setBtn(false, fmtZh(opens) + "開放報名");
        } else if (now >= end) {
          status.textContent = "報名已截止"; status.classList.add("closed");
          setLabel(""); setCountdown(""); setBtn(false, "報名已截止");
        } else if (end === Infinity) {
          status.textContent = "報名開放中"; setLabel(""); setCountdown(""); setBtn(true);
        } else {
          status.textContent = (end - now < 7 * 864e5) ? "即將截止" : "報名開放中";
          setLabel("距離截止還有"); setCountdown(role.dataset.deadline); setBtn(true);
        }
        return;
      }

      if (opens && now < opens) {
        status.textContent = "Opens " + fmt(opens);
        setLabel("Registration opens in");
        setCountdown(role.dataset.opens);
        setBtn(false, "Opens " + fmt(opens));
      } else if (now >= end) {
        status.textContent = "Applications closed"; status.classList.add("closed");
        setLabel(""); setCountdown("");
        setBtn(false, "Applications closed");
      } else if (regular && now < regular) {
        status.textContent = (regular - now < 7 * 864e5) ? "Regular registration closing soon" : "Regular registration open";
        setLabel("Regular registration closes in");
        setCountdown(role.dataset.regular);
        setBtn(true);
      } else if (regular) {
        status.textContent = "Late registration open";
        setLabel("Late registration closes in");
        setCountdown(role.dataset.deadline);
        setBtn(true, "Register late as a delegate");
      } else if (end === Infinity) {
        status.textContent = "Applications open";
        setLabel("");
        setCountdown("");                                   // no closing date yet: hide the countdown
        setBtn(true);
      } else {
        status.textContent = (end - now < 7 * 864e5) ? "Closing soon" : "Applications open";
        setLabel("Applications close in");
        setCountdown(role.dataset.deadline);
        setBtn(true);
      }
    });
  }
  const paintRoles = () => document.querySelectorAll("[data-deadline]").forEach((role) => {
    const st = role.querySelector(".status"), btn = role.querySelector(".apply");
    const closed = st && st.classList.contains("closed"), waiting = !closed && btn && btn.disabled;
    role.classList.toggle("is-closed", closed); role.classList.toggle("is-waiting", waiting); role.classList.toggle("open", !closed && !waiting);
  });
  updateRoles(); paintRoles();
  setInterval(() => { updateRoles(); paintRoles(); }, 30000);

  /* ---------- Pop-ups (committee details + application forms) ---------- */
  const modal = document.querySelector(".modal");
  if (modal) {
    const panel = modal.querySelector(".modal-panel"), scroller = modal.querySelector(".modal-scroll"), body = modal.querySelector(".modal-body"), backdrop = modal.querySelector(".modal-backdrop");
    let lastOrigin = null, closing = false;

    const openModal = (fragment, origin) => {
      lastOrigin = origin;
      body.innerHTML = "";
      body.appendChild(fragment);
      const title = body.querySelector(".m-name"); if (title) title.id = "modal-title";
      body.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeModal));
      modal.hidden = false; root.classList.add("modal-open"); if (lenis) lenis.stop();
      scroller.scrollTop = 0; panel.focus();
      if (motion) {
        const r = origin.getBoundingClientRect(), pr = panel.getBoundingClientRect();
        G.timeline()
          .fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0)
          .fromTo(panel, { x: r.left + r.width / 2 - (pr.left + pr.width / 2), y: r.top + r.height / 2 - (pr.top + pr.height / 2), scale: Math.max(0.3, Math.min(1, r.width / pr.width)), opacity: 0 },
            { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.8, ease: "expo.out" }, 0)
          .from(body.querySelectorAll(":scope > *, .field, .consent"), { y: 24, opacity: 0, duration: 0.6, ease: "power3.out", stagger: 0.03 }, 0.25);
      }
    };
    const closeModal = () => {
      if (modal.hidden || closing) return;
      const done = () => { modal.hidden = true; closing = false; root.classList.remove("modal-open"); if (lenis) lenis.start(); if (lastOrigin) lastOrigin.focus({ preventScroll: true }); };
      if (!motion) return done();
      closing = true;
      G.timeline({ onComplete: done })
        .to(panel, { y: 40, scale: 0.94, opacity: 0, duration: 0.4, ease: "power3.in" }, 0)
        .to(backdrop, { opacity: 0, duration: 0.45, ease: "power2.in" }, 0.05);
    };
    modal.querySelectorAll(":scope > [data-close], .modal-close").forEach((el) => el.addEventListener("click", closeModal));
    document.addEventListener("keydown", (e) => {
      if (modal.hidden) return;
      if (e.key === "Escape") closeModal();
      if (e.key === "Tab") { // keep keyboard focus inside the pop-up
        const f = [...panel.querySelectorAll("a[href], button:not([disabled]), input:not([type=hidden]):not([tabindex='-1']), select, textarea")].filter((el) => el.offsetParent);
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });

    /* Committee cards: tap or click a card to open its details */
    document.querySelectorAll(".committee").forEach((card) => {
      const tpl = card.querySelector("template.committee-details");
      if (!tpl) return;
      const show = () => {
        const frag = tpl.content.cloneNode(true);
        frag.querySelectorAll("[data-guide]").forEach((g) => g.addEventListener("click", (e) => {
          if (g.getAttribute("href") === "#") { e.preventDefault(); g.textContent = "Background guide coming soon"; }
        }));
        openModal(frag, card);
      };
      card.addEventListener("click", show);
      card.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(); } });
    });

    /* Application forms */
    const store = {
      get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
      set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
      del(k) { try { localStorage.removeItem(k); } catch (e) {} },
    };
    document.querySelectorAll("[data-form]").forEach((btn) => btn.addEventListener("click", () => {
      if (btn.disabled) return;
      const role = btn.dataset.form, key = "cm-draft-" + role;
      const frag = document.getElementById("form-" + role).content.cloneNode(true);
      const form = frag.querySelector("form"), done = frag.querySelector(".form-done"), err = frag.querySelector(".form-error");
      const zh = form.dataset.lang === "zh";
      const T = zh ? {
        count: (n, a, b) => "已寫 " + n + " 字 · 建議 " + a + "–" + b + " 字",
        tooShort: (a) => "至少需要 " + a + " 字。", tooLong: (b) => "請控制在 " + b + " 字以內。",
        essay: (m) => "標示的回答" + m, tick: "請勾選確認欄後再送出。",
        email: "請輸入有效的電子郵件地址，例如 name@example.com。", fill: "請填寫標示的欄位後再送出。",
        offline: "報名系統尚未開放，請稍後再試。", sending: "送出中…", submit: "送出申請",
        failed: "申請未能送出。請檢查網路連線後再試一次，你填寫的內容都還在。",
      } : {
        count: (n, a, b) => n + (n === 1 ? " word" : " words") + " · aim for " + a + "–" + b,
        tooShort: (a) => "Write at least " + a + " words.", tooLong: (b) => "Keep it to " + b + " words or fewer.",
        essay: (m) => m.replace(".", "") + " for the highlighted answer.", tick: "Tick the confirmation box to submit.",
        email: "Enter a valid email address, like name@example.com.", fill: "Fill in the highlighted fields to submit.",
        offline: "Applications aren't connected yet. Please check back soon.", sending: "Submitting…", submit: "Submit application",
        failed: "Your application couldn't be sent. Check your connection and try again; your answers are still here.",
      };
      const nameEl = form.querySelector('[autocomplete="name"]'), emailEl = form.querySelector('input[type="email"]');

      // Restore and keep a draft on this device
      const draft = store.get(key);
      if (draft) Object.entries(draft).forEach(([n, v]) => { const el = form.elements[n]; if (el && el.type !== "hidden" && el.type !== "checkbox") el.value = v; });

      // "Other" grade: show a text box, and send what they type as the Grade value
      form.querySelectorAll("[data-other-for]").forEach((inp) => {
        const sel = form.querySelector("#" + inp.dataset.otherFor), opt = sel.querySelector("[data-other]");
        const wrap = inp.closest(".other-field");
        const sync = () => {
          const on = opt.selected;
          wrap.hidden = !on; inp.required = on;
          opt.value = on && inp.value.trim() ? inp.value.trim() : "Other";
        };
        if (!sel.value && inp.value.trim()) opt.selected = true;   // restoring a saved draft
        sel.addEventListener("change", () => { sync(); if (opt.selected) inp.focus(); });
        inp.addEventListener("input", sync);
        sync();
      });
      form.addEventListener("input", () => {
        const d = {}; [...form.elements].forEach((el) => { if (el.name && el.type !== "hidden" && el.type !== "checkbox" && el.name !== "website") d[el.name] = el.value; });
        store.set(key, d);
      });
      // Live word counts for essay questions
      const countWords = (v, chars) => chars ? v.replace(/\s/g, "").length : (v.trim().match(/\S+/g) || []).length;
      const essays = [...form.querySelectorAll("textarea[data-min-words]")];
      const paintCount = (ta) => {
        const n = countWords(ta.value, ta.dataset.count === "chars"), min = +ta.dataset.minWords, max = +ta.dataset.maxWords;
        const out = ta.parentElement.querySelector(".wc");
        out.textContent = T.count(n, min, max);
        out.classList.toggle("ok", n >= min && n <= max);
        out.classList.toggle("over", n > max);
        ta.setCustomValidity(n === 0 ? "" : (n < min ? T.tooShort(min) : n > max ? T.tooLong(max) : ""));
      };
      essays.forEach((ta) => { paintCount(ta); ta.addEventListener("input", () => paintCount(ta)); });
      form.addEventListener("input", (e) => { e.target.classList.remove("invalid"); if (e.target.type === "checkbox") e.target.parentElement.classList.remove("invalid"); });

      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        err.hidden = true;
        const bad = [...form.querySelectorAll("input, select, textarea")].filter((el) => !el.checkValidity());
        form.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
        if (bad.length) {
          bad.forEach((el) => (el.type === "checkbox" ? el.parentElement : el).classList.add("invalid"));
          const first = bad[0];
          err.textContent = first.type === "checkbox" ? T.tick
            : first.type === "email" && first.value ? T.email
            : first.dataset && first.dataset.minWords && first.value.trim() ? T.essay(first.validationMessage)
            : T.fill;
          err.hidden = false; first.focus();
          return;
        }
        const url = window.CM_FORM_ENDPOINT;
        if (!url) { err.textContent = T.offline; err.hidden = false; return; }
        const submit = form.querySelector("[type=submit]");
        submit.disabled = true; submit.textContent = T.sending;
        try {
          const res = await fetch(url, { method: "POST", body: new URLSearchParams(new FormData(form)) });
          const data = await res.json().catch(() => ({ ok: res.ok }));
          if (!data.ok) throw new Error(data.error || "Submission failed");
          store.del(key);
          done.querySelector("[data-name]").textContent = zh ? nameEl.value.trim() : nameEl.value.trim().split(" ")[0];
          done.querySelector("[data-email]").textContent = emailEl.value;
          form.hidden = true; done.hidden = false; scroller.scrollTop = 0;
          if (motion) {
            const path = done.querySelector(".check path"), circ = done.querySelector(".check circle");
            [path, circ].forEach((s) => { const l = s.getTotalLength(); s.style.strokeDasharray = l; s.style.strokeDashoffset = l; });
            G.timeline().to(circ, { strokeDashoffset: 0, duration: 0.7, ease: "power2.out" })
              .to(path, { strokeDashoffset: 0, duration: 0.45, ease: "power2.out" }, "-=0.2")
              .from(done.querySelectorAll("h2, p, .m-actions"), { y: 16, opacity: 0, stagger: 0.08, duration: 0.5, ease: "power3.out" }, "-=0.3");
          }
          done.querySelector("[data-close]").focus();
        } catch (ex) {
          err.textContent = T.failed;
          err.hidden = false;
          submit.disabled = false; submit.textContent = T.submit;
        }
      });
      zoomThen(btn, () => openModal(frag, btn));
    }));
  }
})();
