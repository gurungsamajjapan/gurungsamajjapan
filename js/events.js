(async function () {
  const cfg = window.GS_CONFIG;
  const upEl = document.getElementById("upcoming");
  if (!upEl) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = new Intl.NumberFormat(cfg.locale, { style: "currency", currency: cfg.currency, maximumFractionDigits: 0 });

  function card(e, past) {
    const d = new Date(`${e.date}T${e.time || "00:00"}`);
    const price = e.price == null ? "" : e.price > 0 ? money.format(e.price) : "निःशुल्क";
    const yr = d.toLocaleDateString(cfg.locale, { year: "numeric" });
    const when = e.yearOnly ? yr : e.time ? `${d.toLocaleDateString(cfg.locale, { year: "numeric", month: "long", day: "numeric" })}, ${d.toLocaleTimeString(cfg.locale, { hour: "2-digit", minute: "2-digit" })}` : d.toLocaleDateString(cfg.locale, { year: "numeric", month: "long", day: "numeric" });
    const meta = [when, e.location, price].filter(Boolean).map(esc).join(" &middot; ");
    const action = cfg.features.reservations && !past ? `<a class="btn btn-small" href="reserve.html?event=${encodeURIComponent(e.id)}">सिट आरक्षण</a>` : "";
    return `<article class="card event">
      ${e.yearOnly ? `<time class="date year" datetime="${d.getFullYear()}"><b>${yr}</b></time>` : `<time class="date" datetime="${esc(e.date)}"><b>${d.getDate()}</b>${d.toLocaleString(cfg.locale, { month: "short" })}</time>`}
      <div><h3>${esc(e.title)}</h3>
      <p class="meta">${meta}</p>
      ${e.description ? `<p>${esc(e.description)}</p>` : ""}${e.note ? `<p><strong>${esc(e.note)}</strong></p>` : ""}${e.organizer ? `<p class="meta">${esc(e.organizer)}</p>` : ""}${action}
      ${e.poster ? `<a class="poster" href="${esc(e.poster)}" target="_blank" rel="noopener"><img src="${esc(e.poster)}" alt="${esc(e.title)} पोस्टर" loading="lazy"></a>` : ""}</div></article>`;
  }

  try {
    const events = (await GS_API.getEvents()).sort((a, b) => a.date.localeCompare(b.date));
    const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; // local date, not UTC
    upEl.innerHTML = events.filter(e => e.date >= today).map(e => card(e, false)).join("") || "<p>अहिले कुनै आगामी कार्यक्रम छैन। कृपया पछि फेरि हेर्नुहोस्।</p>";
    const past = document.getElementById("past");
    if (past) past.innerHTML = events.filter(e => e.date < today).reverse().map(e => card(e, true)).join("");
  } catch { upEl.innerHTML = "<p>कार्यक्रमहरू लोड हुन सकेनन्। फाइल सिधै खोलेको भए लोकल सर्भर चलाउनुहोस् (README हेर्नुहोस्)।</p>"; }
})();
