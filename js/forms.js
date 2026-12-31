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
  const memberChoice = document.getElementById("member-choice");
  const renewalForm = document.getElementById("renew-verification");
  const renewalStatus = document.getElementById("renew-status");
  const renewalButton = renewalForm.querySelector('button[type="submit"]');
  const renewalCancel = document.getElementById("renew-cancel");
  const renewalNumber = document.getElementById("renew-member-number");
  const renewalEmail = document.getElementById("renew-member-email");
  const detailFields = [...steps[0].querySelectorAll("input,select")];
  const planSel = form.plan, status = document.getElementById("member-status");
  const receiptButton = document.getElementById("receipt-select");
  const receiptRemoveButton = document.getElementById("receipt-remove");
  const receiptInput = document.getElementById("receipt-image");
  const submitButton = form.querySelector('button[type="submit"]');
  const receiptPreview = document.getElementById("receipt-preview");
  const receiptImage = document.getElementById("receipt-preview-image");
  const receiptFileName = document.getElementById("receipt-file-name");
  const receiptStatus = document.getElementById("receipt-status");
  const paymentNotice = form.querySelector(".payment-notice");
  const dialog = document.getElementById("member-dialog");
  const paymentDetails = document.getElementById("payment-details");
  let i = 0, plans = [], mode = "new";
  let receiptUrl = "";
  let paymentAnim = null;

  if (paymentDetails) {
    const summary = paymentDetails.querySelector("summary");
    const panel = paymentDetails.querySelector(".payment-details-panel");
    const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clearPaymentAnim = () => {
      if (paymentAnim) { paymentAnim.cancel(); paymentAnim = null; }
      panel.style.height = "";
      panel.style.opacity = "";
      panel.style.overflow = "";
    };
    let closing = false;
    summary.addEventListener("click", ev => {
      if (reduced()) return;
      ev.preventDefault();
      const willClose = paymentDetails.open && !closing;
      const startHeight = paymentDetails.open ? panel.getBoundingClientRect().height : 0;
      clearPaymentAnim();
      if (willClose) {
        closing = true;
        paymentDetails.classList.add("is-closing");
        panel.style.overflow = "hidden";
        paymentAnim = panel.animate(
          [{ height: `${startHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }],
          { duration: 240, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
        );
        paymentAnim.onfinish = () => {
          paymentDetails.open = false;
          paymentDetails.classList.remove("is-closing");
          closing = false;
          clearPaymentAnim();
        };
      } else {
        closing = false;
        paymentDetails.open = true;
        paymentDetails.classList.remove("is-closing");
        const endHeight = panel.scrollHeight;
        panel.style.overflow = "hidden";
        paymentAnim = panel.animate(
          [{ height: `${startHeight}px`, opacity: startHeight > 0 ? 1 : 0 }, { height: `${endHeight}px`, opacity: 1 }],
          { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
        paymentAnim.onfinish = clearPaymentAnim;
      }
    });
  }

  const clearReceiptPreview = () => {
    submitButton.disabled = true;
    if (paymentNotice) paymentNotice.hidden = false;
    receiptStatus.classList.remove("success");
    receiptPreview.hidden = true;
    receiptImage.removeAttribute("src");
    receiptFileName.textContent = "";
    if (receiptUrl) URL.revokeObjectURL(receiptUrl);
    receiptUrl = "";
  };

  receiptButton.addEventListener("click", () => receiptInput.click());
  if (receiptRemoveButton) {
    receiptRemoveButton.addEventListener("click", () => {
      receiptInput.value = "";
      clearReceiptPreview();
      receiptStatus.textContent = "";
      receiptButton.focus();
    });
  }
  receiptInput.addEventListener("change", () => {
    const file = receiptInput.files[0];
    if (!file) return;
    clearReceiptPreview();
    if (!file.type.startsWith("image/")) {
      receiptInput.value = "";
      receiptStatus.textContent = GS_I18N.t("तस्बिर फाइल मात्र छान्नुहोस्।");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      receiptInput.value = "";
      receiptStatus.textContent = GS_I18N.t("फाइल ८ MB भन्दा ठूलो हुनु हुँदैन।");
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
    if (paymentNotice) paymentNotice.hidden = true;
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

  const resetRenewal = () => {
    renewalNumber.value = "";
    renewalNumber.disabled = true;
    renewalEmail.value = "";
    renewalEmail.disabled = true;
    detailFields.forEach(field => { field.disabled = false; });
  };
  const renewalFields = [renewalForm.elements.membershipNumber, renewalForm.elements.email];
  const setRenewalStatus = (message, isError = false, markFields = false) => {
    renewalStatus.classList.toggle("error", isError);
    renewalStatus.textContent = message ? GS_I18N.t(message) : "";
    // red border + red icon on the input fields themselves, message right below them
    renewalFields.forEach(field => {
      const invalid = isError && markFields;
      field.toggleAttribute("aria-invalid", invalid);
      if (invalid) field.setAttribute("aria-invalid", "true");
      field.closest("label").classList.toggle("field-error", invalid);
    });
  };
  // typing again clears the error
  renewalForm.addEventListener("input", () => { if (renewalStatus.classList.contains("error")) setRenewalStatus(""); });

  document.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
    if (button.disabled) return;
    mode = button.dataset.mode;
    form.hidden = true;
    if (!dialog.open) { dialog.showModal(); document.documentElement.classList.add("modal-open"); }
    dialog.scrollTop = 0;
    if (mode === "renew") {
      renewalForm.reset();
      setRenewalStatus("");
      renewalForm.hidden = false;
      return;
    }
    renewalForm.hidden = true;
    resetRenewal();
    form.hidden = false;
    form.querySelector("#member-title").textContent = "नयाँ सदस्यता";
    show(0);
  }));

  renewalCancel.addEventListener("click", () => {
    renewalForm.reset();
    resetRenewal();
    setRenewalStatus("");
    renewalForm.hidden = true;
    closeDialog();
  });

  renewalForm.addEventListener("submit", async event => {
    event.preventDefault();
    const membershipNumber = renewalForm.elements.membershipNumber.value.trim();
    const email = renewalForm.elements.email.value.trim();
    renewalButton.disabled = true;
    renewalCancel.disabled = true;
    setRenewalStatus("जाँच हुँदैछ…");
    try {
      const verified = await GS_API.verifyMember(membershipNumber, email);
      if (!verified) {
        setRenewalStatus("सदस्यता नम्बर भेटिएन। नम्बर र इमेल जाँच गर्नुहोस्।", true, true);
        return;
      }
      renewalNumber.value = membershipNumber;
      renewalNumber.disabled = false;
      renewalEmail.value = email;
      renewalEmail.disabled = false;
      detailFields.forEach(field => { field.disabled = true; });
      setRenewalStatus("");
      renewalForm.hidden = true;
      form.hidden = false;
      form.querySelector("#member-title").textContent = "सदस्यता नवीकरण";
      show(1);
    } catch (error) {
      const message = error.message === "verification_not_configured"
        ? "सदस्यता जाँच उपलब्ध छैन। कृपया व्यवस्थापकलाई सम्पर्क गर्नुहोस्।"
        : error.message === "verification_rate_limited"
          ? "धेरै प्रयास गरियो। केही बेरपछि फेरि प्रयास गर्नुहोस्।"
          : "सदस्यता जाँच गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।";
      setRenewalStatus(message, true);
    } finally {
      renewalButton.disabled = false;
      renewalCancel.disabled = false;
    }
  });

  const dirty = () => !form.hidden && !status.classList.contains("success") &&
    [...form.querySelectorAll("input:not([type=hidden]):not([type=file]),select")].some(f => f.value && f.name !== "plan");
  const requestClose = () => {
    if (dirty() && !confirm(GS_I18N.t("बाहिर निस्कने? भरिएको विवरण हट्नेछ।"))) return;
    closeDialog();
  };
  form.addEventListener("input", e => { if (e.target.name === "password" || e.target.name === "password2") form.password2.setCustomValidity(""); });
  document.getElementById("member-close").addEventListener("click", requestClose);
  dialog.addEventListener("cancel", e => { e.preventDefault(); requestClose(); });
  dialog.addEventListener("click", e => { if (e.target === dialog) requestClose(); });
  const cleanup = () => {
    document.documentElement.classList.remove("modal-open");
    form.reset(); renewalForm.reset(); resetRenewal(); setRenewalStatus("");
    form.querySelectorAll('[data-nav="back"]').forEach(b => { b.disabled = false; });
    if (receiptRemoveButton) receiptRemoveButton.disabled = false;
    clearReceiptPreview(); receiptStatus.textContent = ""; status.textContent = ""; status.classList.remove("success", "error");
    if (paymentDetails) {
      if (paymentAnim) { paymentAnim.cancel(); paymentAnim = null; }
      paymentDetails.open = false;
      paymentDetails.classList.remove("is-closing");
    }
    form.hidden = true; renewalForm.hidden = true; memberChoice.hidden = false;
  };
  const closeDialog = () => { dialog.close(); cleanup(); };
  dialog.addEventListener("close", cleanup);
  form.addEventListener("click", async e => {
    const t = e.target.closest("[data-nav]"); if (!t) return;
    const dir = t.dataset.nav === "next" ? 1 : -1;
    if (dir < 0 && mode === "renew" && i === 1) {
      form.hidden = true;
      renewalNumber.value = "";
      renewalNumber.disabled = true;
      renewalEmail.value = "";
      renewalEmail.disabled = true;
      detailFields.forEach(field => { field.disabled = false; });
      renewalForm.hidden = false;
      setRenewalStatus("");
      return;
    }
    if (dir > 0 && i === 0 && mode === "new") {
      form.password2.setCustomValidity(form.password.value === form.password2.value ? "" : GS_I18N.t("पासवर्ड मिलेन।"));
    }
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
    status.classList.remove("success", "error"); status.textContent = "बुझाइँदैछ…";
    submitButton.disabled = true;
    let issuedNumber = "";
    try {
      if (GS_CONFIG.membershipApiBase) {
        // details + receipt image go to the server; new members get the next unique 12-digit number
        const fd = new FormData(form); fd.delete("website"); fd.delete("password2"); fd.set("mode", mode);
        fd.append("receipt", receiptInput.files[0]);
        issuedNumber = (await GS_API.submitApplication(fd)).membershipNumber || "";
      } else {
        const data = Object.fromEntries(new FormData(form)); delete data.website; data.mode = mode;
        delete data.password; delete data.password2; // never send a password by email
        if (GS_CONFIG.features.payments) { await GS_API.createCheckout([{ plan: data.plan }]); return; } // redirects to hosted checkout
        await GS_API.submitForm("membership", data);
      }
      steps[steps.length - 1].querySelectorAll('[data-nav="back"]').forEach(b => { b.disabled = true; });
      if (receiptRemoveButton) receiptRemoveButton.disabled = true;
      status.classList.add("success");
      status.textContent = "Application Submitted Successfully..!! " +
        (issuedNumber ? `Your Membership Number: ${issuedNumber}. ` : "") +
        "Please wait until admin confirms your payment. (It might take 24-48 hours)";
      status.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } catch (err) {
      submitButton.disabled = false;
      status.classList.add("error");
      status.textContent = err.message === "verification_rate_limited"
        ? "धेरै प्रयास गरियो। केही बेरपछि फेरि प्रयास गर्नुहोस्।"
        : err.message === "receipt_too_large" ? "रसिदको फोटो ठूलो छ (८ MB सम्म)। सानो फोटो छान्नुहोस्।"
        : err.message === "receipt_invalid" ? "रसिद JPG, PNG वा WebP फोटो हुनुपर्छ।"
        : err.message === "password_invalid" ? "पासवर्ड ८ देखि ७२ अक्षरको हुनुपर्छ।"
        : err.message === "account_exists" ? "यो इमेलमा खाता छ। अस्वीकृत आवेदन पुनः बुझाउन सोही इमेल र पासवर्ड प्रयोग गर्नुहोस्।"
        : "केही गडबड भयो। कृपया हामीलाई सिधै इमेल गर्नुहोस्।";
    }
  });
})();
