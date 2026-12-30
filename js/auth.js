// Login + account pages. Calls the same-origin PHP API (/api/auth/*); the session lives in an HttpOnly cookie.
(function () {
  const post = (path, body) => fetch(path, {
    method: "POST", credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body || {})
  });
  const t = s => (window.GS_I18N ? GS_I18N.t(s) : s);

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    const status = document.getElementById("login-status");
    const fields = [loginForm.email, loginForm.password];
    const mark = bad => fields.forEach(f => { f.toggleAttribute("aria-invalid", bad); f.closest("label").classList.toggle("field-error", bad); });
    loginForm.addEventListener("input", () => { mark(false); status.classList.remove("error"); status.textContent = ""; });
    loginForm.addEventListener("submit", async e => {
      e.preventDefault();
      const button = loginForm.querySelector("button[type=submit]");
      if (!loginForm.email.value.trim() || !loginForm.password.value) {
        status.classList.add("error"); status.textContent = t("इमेल र पासवर्ड लेख्नुहोस्।"); mark(true); return;
      }
      button.disabled = true; status.classList.remove("error"); status.textContent = t("जाँच हुँदैछ…");
      try {
        const res = await post("/api/auth/login", { email: loginForm.email.value.trim(), password: loginForm.password.value });
        if (res.ok) { location.href = "account.html"; return; }
        status.classList.add("error");
        if (res.status === 401 || res.status === 400) { status.textContent = t("इमेल वा पासवर्ड मिलेन।"); mark(true); }
        else if (res.status === 429) status.textContent = t("धेरै प्रयास गरियो। केही बेरपछि फेरि प्रयास गर्नुहोस्।");
        else status.textContent = t("लगइन गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
      } catch { status.classList.add("error"); status.textContent = t("लगइन गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।"); }
      finally { button.disabled = false; }
    });
  }

  const account = document.getElementById("account");
  if (account) {
    const loading = document.getElementById("acct-loading");
    const set = (id, v) => { document.getElementById(id).textContent = v || "—"; };
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(async res => {
        if (res.status === 401) { location.href = "login.html"; return; }
        if (!res.ok) throw new Error("me");
        const u = await res.json();
        const roles = { member: "सदस्य", admin: "एडमिन", super_admin: "सुपर एडमिन" };
        set("acct-email", u.email); set("acct-role", t(roles[u.role] || u.role)); set("acct-number", u.membership_number);
        set("acct-status", u.membership_status === "active" ? t("सक्रिय") : u.membership_status === "pending" ? t("पुष्टि हुन बाँकी") : "");
        set("acct-renewed", u.renewed_at ? u.renewed_at.slice(0, 10) : ""); set("acct-expiry", u.expiry_at || (u.membership_status === "active" ? t("आजीवन / तोकिएको छैन") : ""));
        document.getElementById("acct-admin").hidden = u.role === "member";
        loading.hidden = true; account.hidden = false;
      })
      .catch(() => { loading.classList.add("error"); loading.textContent = t("खाता लोड गर्न सकिएन।"); });
    document.getElementById("logout").addEventListener("click", async () => {
      try { await post("/api/auth/logout"); } finally { location.href = "login.html"; }
    });
  }
})();
