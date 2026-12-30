(() => {
  const status = document.getElementById("management-status");
  const content = document.getElementById("management-content");

  window.GS_I18N.ready.then(async () => {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      });
      if (response.status === 401) {
        location.replace("login.html");
        return;
      }
      if (!response.ok) throw new Error(`Account check failed: ${response.status}`);
      const user = await response.json();
      if (user.role !== "admin" && user.role !== "super_admin") {
        location.replace("account.html");
        return;
      }
      status.hidden = true;
      content.hidden = false;
    } catch (error) {
      console.error("Could not verify member management access.", error);
      status.classList.add("error");
      status.textContent = window.GS_I18N.t("प्रशासन पहुँच जाँच गर्न सकिएन। कृपया पछि फेरि प्रयास गर्नुहोस्।");
    }
  });
})();
