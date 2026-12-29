// Contact form + multi-step membership flow (details -> plan -> payment).
const formatMoney = amount => new Intl.NumberFormat(GS_I18N.locale, { style: "currency", currency: GS_CONFIG.currency, maximumFractionDigits: 0 }).format(amount);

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
  const planSel = form.plan, status = document.getElementById("member-status");
  const receiptButton = document.getElementById("receipt-select");
  const receiptInput = document.getElementById("receipt-image");
  const submitButton = form.querySelector('button[type="submit"]');
  const receiptPreview = document.getElementById("receipt-preview");
  const receiptImage = document.getElementById("receipt-preview-image");
  const receiptFileName = document.getElementById("receipt-file-name");
  const receiptStatus = document.getElementById("receipt-status");
  let i = 0, plans = [], mode = "new";
  let receiptUrl = "";

  const clearReceiptPreview = () => {
    submitButton.disabled = true;
    receiptPreview.hidden = true;
    receiptImage.removeAttribute("src");
    receiptFileName.textContent = "";
    if (receiptUrl) URL.revokeObjectURL(receiptUrl);
    receiptUrl = "";
  };

  receiptButton.addEventListener("click", () => receiptInput.click());
  receiptInput.addEventListener("change", () => {
    const file = receiptInput.files[0];
    if (!file) return;
    clearReceiptPreview();
    if (!file.type.startsWith("image/")) {
      receiptInput.value = "";
      receiptStatus.textContent = GS_I18N.t("तस्बिर फाइल मात्र छान्नुहोस्।");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      receiptInput.value = "";
      receiptStatus.textContent = GS_I18N.t("फाइल १० MB भन्दा ठूलो हुनु हुँदैन।");
      return;
    }
    receiptUrl = URL.createObjectURL(file);
    receiptImage.src = receiptUrl;
    receiptFileName.textContent = file.name;
    receiptPreview.hidden = false;
    receiptStatus.textContent = GS_I18N.t("फोटो पूर्वावलोकन हुँदैछ…");
  });
  receiptImage.addEventListener("load", () => {
    submitButton.disabled = false;
    receiptStatus.textContent = "";
  });
  receiptImage.addEventListener("error", () => {
    clearReceiptPreview();
    receiptInput.value = "";
    receiptStatus.textContent = GS_I18N.t("फोटो पूर्वावलोकन गर्न सकिएन। अर्को छवि छान्नुहोस्।");
  });

  const show = n => { i = n; steps.forEach((s, k) => s.hidden = k !== n); dots.forEach((d, k) => d.classList.toggle("on", k <= n)); };
  const updateSummary = () => {
    const p = plans.find(x => x.id === planSel.value);
    document.getElementById("summary").textContent = p ? `${GS_I18N.t(p.name)} – ${formatMoney(p.price)}` : "";
  };
  const renderPlans = () => {
    const selected = planSel.value;
    planSel.innerHTML = plans.map(x => `<option value="${x.id}">${GS_I18N.t(x.name)} – ${formatMoney(x.price)}</option>`).join("");
    if (plans.some(x => x.id === selected)) planSel.value = selected;
    updateSummary();
  };

  GS_API.getPlans().then(p => { plans = p; renderPlans(); });
  window.addEventListener("site-languagechange", renderPlans);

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
    if (dir > 0 && i === 1) updateSummary();
    show(Math.max(0, Math.min(steps.length - 1, i + dir)));
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (form.website.value) return;
    if (!receiptInput.files.length || submitButton.disabled) {
      receiptStatus.textContent = GS_I18N.t("आवेदन बुझाउनुअघि रसिदको फोटो छान्नुहोस्।");
      return;
    }
    const data = Object.fromEntries(new FormData(form)); delete data.website; data.mode = mode;
    status.textContent = "बुझाइँदैछ…";
    try {
      if (GS_CONFIG.features.payments) { await GS_API.createCheckout([{ plan: data.plan }]); return; } // redirects to hosted checkout
      const r = await GS_API.submitForm("membership", data);
      status.textContent = r.mailto ? "तपाईंको इमेल एप खुल्दैछ…" : "आवेदन प्राप्त भयो! हामी इमेलमार्फत भुक्तानी विवरण पठाउनेछौँ।";
    } catch (err) { status.textContent = "केही गडबड भयो। कृपया हामीलाई सिधै इमेल गर्नुहोस्।"; }
  });
})();
