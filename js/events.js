(async function () {
  const cfg = window.GS_CONFIG;
  const i18n = window.GS_I18N;
  const upEl = document.getElementById("upcoming");
  if (!upEl) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const t = value => i18n.t(value);
  let events;

  function card(e, past) {
    const locale = i18n.locale;
    const money = new Intl.NumberFormat(locale, { style: "currency", currency: cfg.currency, maximumFractionDigits: 0 });
    const d = new Date(`${e.date}T${e.time || "00:00"}`);
    const price = e.price == null ? "" : e.price > 0 ? money.format(e.price) : t("निःशुल्क");
    const yr = d.toLocaleDateString(locale, { year: "numeric" });
    const when = e.yearOnly ? yr : e.time ? `${d.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" })}, ${d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}` : d.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
    const meta = [when, t(e.location), price].filter(Boolean).map(esc).join(" &middot; ");
    const action = cfg.features.reservations && !past ? `<a class="btn btn-small" href="reserve.html?event=${encodeURIComponent(e.id)}">${esc(t("सिट आरक्षण"))}</a>` : "";
    const title = t(e.title);
    return `<article class="card event">
      ${e.yearOnly ? `<time class="date year" datetime="${d.getFullYear()}"><b>${yr}</b></time>` : `<time class="date" datetime="${esc(e.date)}"><b>${d.getDate()}</b>${d.toLocaleString(locale, { month: "short" })}</time>`}
      <div><h3>${esc(title)}</h3>
      <p class="meta">${meta}</p>
      ${e.description ? `<p>${esc(t(e.description))}</p>` : ""}${e.note ? `<p><strong>${esc(t(e.note))}</strong></p>` : ""}${e.organizer ? `<p class="meta">${esc(t(e.organizer))}</p>` : ""}${action}
      ${e.poster ? `<a class="poster" href="${esc(e.poster)}" target="_blank" rel="noopener"><img src="${esc(e.poster)}" alt="${esc(`${title} ${t("पोस्टर")}`)}" loading="lazy"></a>` : ""}</div></article>`;
  }

  try {
    events = (await GS_API.getEvents()).sort((a, b) => a.date.localeCompare(b.date));
    function render() {
      const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // local date, not UTC
      upEl.innerHTML = events.filter(e => e.date >= today).map(e => card(e, false)).join("") || `<p>${esc(t("अहिले कुनै आगामी कार्यक्रम छैन। कृपया पछि फेरि हेर्नुहोस्।"))}</p>`;
      const past = document.getElementById("past");
      if (past) past.innerHTML = events.filter(e => e.date < today).reverse().map(e => card(e, true)).join("");
    }
    render();
    i18n.ready.then(render);
    window.addEventListener("site-languagechange", render);
  } catch { upEl.innerHTML = "<p>कार्यक्रमहरू लोड हुन सकेनन्। फाइल सिधै खोलेको भए लोकल सर्भर चलाउनुहोस् (README हेर्नुहोस्)।</p>"; }
})();
