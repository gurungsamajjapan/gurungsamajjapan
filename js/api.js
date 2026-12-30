// Data-access layer. Pages only call these functions, so swapping the static
// JSON files for a real backend later means editing this file only.
(function () {
  const cfg = window.GS_CONFIG;

  async function getJSON(url) {
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    return res.json();
  }

  const api = {
    // Static: data/events.json. Dynamic: GET {apiBase}/events
    getEvents() {
      return getJSON(cfg.apiBase ? `${cfg.apiBase}/events` : "data/events.json");
    },

    getPlans() { return getJSON(cfg.apiBase ? `${cfg.apiBase}/plans` : "data/plans.json"); },
    getTeam() { return getJSON(cfg.apiBase ? `${cfg.apiBase}/team` : "data/team.json"); },
    getGallery() { return getJSON(cfg.apiBase ? `${cfg.apiBase}/gallery` : "data/gallery.json"); },

    async verifyMember(membershipNumber, email) {
      if (!cfg.membershipApiBase) throw new Error("verification_not_configured");
      const base = cfg.membershipApiBase.replace(/\/+$/, "");
      const res = await fetch(`${base}/api/membership/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        cache: "no-store",
        body: JSON.stringify({ membershipNumber, email })
      });
      if (res.status === 429) throw new Error("verification_rate_limited");
      if (!res.ok) throw new Error("verification_unavailable");
      const result = await res.json();
      if (!result || typeof result.verified !== "boolean") {
        throw new Error("verification_unavailable");
      }
      return result.verified;
    },

    // Issues the next unique 12-digit membership number (pending until admin confirms payment).
    async registerMember(email) {
      if (!cfg.membershipApiBase) throw new Error("verification_not_configured");
      const base = cfg.membershipApiBase.replace(/\/+$/, "");
      const res = await fetch(`${base}/api/membership/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        cache: "no-store",
        body: JSON.stringify({ email })
      });
      if (res.status === 429) throw new Error("verification_rate_limited");
      if (!res.ok) throw new Error("verification_unavailable");
      const result = await res.json();
      if (!/^[0-9]{12}$/.test(result?.membershipNumber || "")) throw new Error("verification_unavailable");
      return result.membershipNumber;
    },

    // Final membership submit (details + receipt image) -> stored on the server.
    async submitApplication(formData) {
      if (!cfg.membershipApiBase) throw new Error("verification_not_configured");
      const base = cfg.membershipApiBase.replace(/\/+$/, "");
      const res = await fetch(`${base}/api/membership/apply`, { method: "POST", cache: "no-store", body: formData });
      if (res.status === 429) throw new Error("verification_rate_limited");
      if (res.status === 413 || res.status === 400 || res.status === 409) {
        const body = await res.json().catch(() => ({}));
        const known = ["receipt_too_large", "receipt_invalid", "password_invalid", "account_exists"];
        throw new Error(known.includes(body.error) ? body.error : "verification_unavailable");
      }
      if (!res.ok) throw new Error("verification_unavailable");
      const result = await res.json();
      if (!result || result.ok !== true) throw new Error("verification_unavailable");
      return result;
    },

    // Contact / membership forms.
    // Dynamic: POST {apiBase}/<kind>. Else formEndpoint. Else mailto.
    async submitForm(kind, data) {
      const url = cfg.apiBase ? `${cfg.apiBase}/${kind}` : cfg.formEndpoint;
      if (url) {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error("Submission failed");
        return { ok: true };
      }
      const body = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join("\n");
      const subject = `${window.GS_I18N.t("वेबसाइट")}: ${window.GS_I18N.t(kind === "membership" ? "सदस्यता" : "सम्पर्क")}`;
      location.href = `mailto:${cfg.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return { ok: true, mailto: true };
    },

    // ---- Placeholders for the future ----
    reserve(/* eventId, attendee, quantity */) {
      throw new Error("Reservations are not enabled yet (POST {apiBase}/reservations).");
    },
    createCheckout(/* items */) {
      throw new Error("Payments are not enabled yet (POST {apiBase}/checkout, e.g. Stripe Checkout).");
    }
  };

  window.GS_API = api;
})();
