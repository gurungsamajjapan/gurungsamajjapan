// Login + account pages. Calls the same-origin PHP API (/api/auth/*); the session lives in an HttpOnly cookie.
(function () {
  const post = (path, body) => fetch(path, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body || {})
  });
  const t = s => (window.GS_I18N ? GS_I18N.t(s) : s);

  const loginForm = document.getElementById("login-form");
  const forgotForm = document.getElementById("forgot-form");
  const resetForm = document.getElementById("reset-form");
  if (loginForm) {
    const showAuthView = view => {
      loginForm.hidden = view !== "login";
      if (forgotForm) forgotForm.hidden = view !== "forgot";
      if (resetForm) resetForm.hidden = view !== "reset";
    };
    const clearResetParam = () => {
      const url = new URL(location.href);
      if (url.searchParams.has("reset")) {
        url.searchParams.delete("reset");
        history.replaceState(null, "", url.pathname + url.search + url.hash);
      }
    };

    const status = document.getElementById("login-status");
    const fields = [loginForm.email, loginForm.password];
    const mark = bad => fields.forEach(f => { f.toggleAttribute("aria-invalid", bad); f.closest("label").classList.toggle("field-error", bad); });
    loginForm.addEventListener("input", () => { mark(false); status.classList.remove("error", "success"); status.textContent = ""; });
    loginForm.addEventListener("submit", async e => {
      e.preventDefault();
      const button = loginForm.querySelector("button[type=submit]");
      if (!loginForm.email.value.trim() || !loginForm.password.value) {
        status.classList.remove("success"); status.classList.add("error"); status.textContent = t("इमेल र पासवर्ड लेख्नुहोस्।"); mark(true); return;
      }
      button.disabled = true; status.classList.remove("error", "success"); status.textContent = t("जाँच हुँदैछ…");
      try {
        const res = await post("/api/auth/login", { email: loginForm.email.value.trim(), password: loginForm.password.value });
        if (res.ok) { location.href = "index.html"; return; }
        status.classList.add("error");
        if (res.status === 401 || res.status === 400) { status.textContent = t("इमेल वा पासवर्ड मिलेन।"); mark(true); }
        else if (res.status === 429) status.textContent = t("धेरै प्रयास गरियो। केही बेरपछि फेरि प्रयास गर्नुहोस्।");
        else status.textContent = t("लगइन गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
      } catch { status.classList.add("error"); status.textContent = t("लगइन गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।"); }
      finally { button.disabled = false; }
    });

    const showForgotBtn = document.getElementById("show-forgot");
    if (showForgotBtn && forgotForm) {
      const forgotStatus = document.getElementById("forgot-status");
      showForgotBtn.addEventListener("click", () => {
        forgotStatus.classList.remove("error", "success");
        forgotStatus.textContent = "";
        forgotForm.email.value = loginForm.email.value.trim();
        showAuthView("forgot");
        forgotForm.email.focus();
      });
      forgotForm.addEventListener("input", () => {
        forgotStatus.classList.remove("error", "success");
        forgotStatus.textContent = "";
        forgotForm.email.removeAttribute("aria-invalid");
        forgotForm.email.closest("label").classList.remove("field-error");
      });
      forgotForm.addEventListener("submit", async e => {
        e.preventDefault();
        const email = forgotForm.email.value.trim();
        const button = forgotForm.querySelector("button[type=submit]");
        if (!email || !forgotForm.email.checkValidity()) {
          forgotStatus.classList.remove("success");
          forgotStatus.classList.add("error");
          forgotStatus.textContent = t("मान्य इमेल ठेगाना लेख्नुहोस्।");
          forgotForm.email.setAttribute("aria-invalid", "true");
          forgotForm.email.closest("label").classList.add("field-error");
          return;
        }
        button.disabled = true;
        forgotStatus.classList.remove("error", "success");
        forgotStatus.textContent = t("पठाइँदैछ…");
        try {
          const res = await post("/api/auth/forgot-password", { email });
          if (res.ok) {
            forgotStatus.classList.add("success");
            forgotStatus.textContent = t("यदि यो इमेल दर्ता छ भने, रिसेट लिङ्क पठाइएको छ। कृपया इमेल जाँच गर्नुहोस्।");
          } else if (res.status === 429) {
            forgotStatus.classList.add("error");
            forgotStatus.textContent = t("धेरै प्रयास गरियो। केही बेरपछि फेरि प्रयास गर्नुहोस्।");
          } else {
            forgotStatus.classList.add("error");
            forgotStatus.textContent = t("रिसेट लिङ्क पठाउन सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
          }
        } catch {
          forgotStatus.classList.add("error");
          forgotStatus.textContent = t("रिसेट लिङ्क पठाउन सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
        } finally {
          button.disabled = false;
        }
      });
    }

    document.querySelectorAll("[data-auth-back]").forEach(btn => {
      btn.addEventListener("click", () => {
        clearResetParam();
        showAuthView("login");
        loginForm.email.focus();
      });
    });

    const resetToken = new URLSearchParams(location.search).get("reset") || "";
    if (resetToken && resetForm) {
      const resetStatus = document.getElementById("reset-status");
      const resetButton = resetForm.querySelector("button[type=submit]");
      showAuthView("reset");
      if (!/^[a-f0-9]{64}$/.test(resetToken)) {
        resetStatus.classList.add("error");
        resetStatus.textContent = t("रिसेट लिङ्क अमान्य वा म्याद सकिएको छ। कृपया नयाँ लिङ्क माग्नुहोस्।");
        resetButton.disabled = true;
      }
      resetForm.addEventListener("input", () => {
        resetStatus.classList.remove("error", "success");
        resetStatus.textContent = "";
      });
      resetForm.addEventListener("submit", async e => {
        e.preventDefault();
        const password = resetForm.password.value;
        const password2 = resetForm.password2.value;
        if (password.length < 8 || password.length > 72) {
          resetStatus.classList.remove("success");
          resetStatus.classList.add("error");
          resetStatus.textContent = t("पासवर्ड ८ देखि ७२ अक्षरको हुनुपर्छ।");
          return;
        }
        if (password !== password2) {
          resetStatus.classList.remove("success");
          resetStatus.classList.add("error");
          resetStatus.textContent = t("पासवर्ड मिलेन।");
          return;
        }
        resetButton.disabled = true;
        resetStatus.classList.remove("error", "success");
        resetStatus.textContent = t("जाँच हुँदैछ…");
        try {
          const res = await post("/api/auth/reset-password", { token: resetToken, password });
          if (res.ok) {
            clearResetParam();
            resetForm.reset();
            showAuthView("login");
            status.classList.remove("error");
            status.classList.add("success");
            status.textContent = t("पासवर्ड सफलतापूर्वक परिवर्तन भयो। अब नयाँ पासवर्डले लगइन गर्नुहोस्।");
            loginForm.password.value = "";
            loginForm.email.focus();
            return;
          }
          resetStatus.classList.add("error");
          if (res.status === 429) {
            resetStatus.textContent = t("धेरै प्रयास गरियो। केही बेरपछि फेरि प्रयास गर्नुहोस्।");
          } else if (res.status === 400) {
            resetStatus.textContent = t("रिसेट लिङ्क अमान्य वा म्याद सकिएको छ। कृपया नयाँ लिङ्क माग्नुहोस्।");
          } else {
            resetStatus.textContent = t("पासवर्ड परिवर्तन गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
          }
        } catch {
          resetStatus.classList.add("error");
          resetStatus.textContent = t("पासवर्ड परिवर्तन गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
        } finally {
          resetButton.disabled = false;
        }
      });
    }
  }

  const account = document.getElementById("account");
  if (account) {
    const loading = document.getElementById("acct-loading");
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(async res => {
        if (res.status === 401) { location.href = "login.html"; return; }
        if (!res.ok) throw new Error("me");
        const u = await res.json();
        document.getElementById("welcome").textContent = u.first_name ? `Welcome ${u.first_name}` : "Welcome";
        loading.hidden = true; account.hidden = false;
      })
      .catch(() => { loading.classList.add("error"); loading.textContent = t("खाता लोड गर्न सकिएन।"); });
    document.getElementById("logout").addEventListener("click", async () => {
      try { await post("/api/auth/logout"); } finally { location.href = "login.html"; }
    });
  }
})();
