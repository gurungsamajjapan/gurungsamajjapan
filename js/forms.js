// Contact form + multi-step membership flow (details -> plan -> payment).
const money = new Intl.NumberFormat(GS_CONFIG.locale, { style: "currency", currency: GS_CONFIG.currency, maximumFractionDigits: 0 });

document.querySelectorAll("form[data-kind='contact']").forEach(form => {
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website.value) return; // honeypot
    const status = form.querySelector(".status"), data = Object.fromEntries(new FormData(form));
    delete data.website; status.textContent = "पठाइँदैछ…";
    try { const r = await GS_API.submitForm("contact", data); status.textContent = r.mailto ? "तपाईंको इमेल एप खुल्दैछ…" : "धन्यवाद! हामी चाँडै सम्पर्क गर्नेछौँ।"; if (!r.mailto) form.reset(); }
    catch { status.textContent = "केही गडबड भयो। कृपया हामीलाई सिधै इमेल गर्नुहोस्।"; }
  });
});

(function membership() {
  const form = document.getElementById("member-form");
  if (!form) return;
  const steps = [...form.querySelectorAll(".step")], dots = [...document.querySelectorAll(".stepper li")];
  const planSel = form.plan, status = form.querySelector(".status");
  let i = 0, plans = [], mode = "new";

  const show = n => { i = n; steps.forEach((s, k) => s.hidden = k !== n); dots.forEach((d, k) => d.classList.toggle("on", k <= n)); };

  GS_API.getPlans().then(p => { plans = p; planSel.innerHTML = p.map(x => `<option value="${x.id}">${x.name} – ${money.format(x.price)}</option>`).join(""); });

  document.querySelectorAll("[data-mode]").forEach(b => b.addEventListener("click", () => {
    mode = b.dataset.mode;
    document.getElementById("member-choice").hidden = true; form.hidden = false;
    form.querySelector("#member-title").textContent = mode === "renew" ? "सदस्यता नवीकरण" : "नयाँ सदस्यता";
    show(mode === "renew" ? 1 : 0);
  }));

  form.addEventListener("click", e => {
    const t = e.target.closest("[data-nav]"); if (!t) return;
    const dir = t.dataset.nav === "next" ? 1 : -1;
    if (dir > 0) {
      const bad = [...steps[i].querySelectorAll("input,select")].find(f => !f.checkValidity());
      if (bad) { bad.reportValidity(); return; }
    }
    if (dir > 0 && i === 1) {
      const p = plans.find(x => x.id === planSel.value);
      document.getElementById("summary").textContent = p ? `${p.name} – ${money.format(p.price)}` : "";
    }
    show(Math.max(0, Math.min(steps.length - 1, i + dir)));
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website.value) return;
    const data = Object.fromEntries(new FormData(form)); delete data.website; data.mode = mode;
    status.textContent = "बुझाइँदैछ…";
    try {
      if (GS_CONFIG.features.payments) { await GS_API.createCheckout([{ plan: data.plan }]); return; } // redirects to hosted checkout
      const r = await GS_API.submitForm("membership", data);
      status.textContent = r.mailto ? "तपाईंको इमेल एप खुल्दैछ…" : "आवेदन प्राप्त भयो! हामी इमेलमार्फत भुक्तानी विवरण पठाउनेछौँ।";
    } catch (err) { status.textContent = "केही गडबड भयो। कृपया हामीलाई सिधै इमेल गर्नुहोस्।"; }
  });
})();
