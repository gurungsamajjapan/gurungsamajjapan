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
