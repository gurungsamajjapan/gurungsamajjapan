// Shared header and footer.
(function () {
  const cfg = window.GS_CONFIG;
  const links = [["about","हाम्रो बारेमा"],["programs","कार्यक्रम"],["events","कार्यक्रमहरू"],["team","समिति"],["gallery","तस्बिर"],["contact","सम्पर्क"]];
  const nav = links.map(([id, l]) => `<li><a href="index.html#${id}">${l}</a></li>`).join("");
  const icons = {
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="url(#igGrad)" stroke-width="2.2"/><circle cx="12" cy="12" r="4" fill="none" stroke="url(#igGrad)" stroke-width="2.2"/><circle cx="17.2" cy="6.8" r="1.3" fill="#d62976"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M2 8a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4zM10 9v6l5-3z"/></svg>'
  };
  const names = { facebook: "फेसबुक", instagram: "इन्स्टाग्राम", youtube: "युट्युब" };
  const socials = Object.keys(icons).map(k => {
    const url = cfg.social[k] || "#", off = url === "#";
    return `<a class="social ${k}${off ? " off" : ""}" href="${url}" aria-label="${names[k]}" title="${names[k]}"${off ? ' aria-disabled="true" tabindex="-1"' : ' target="_blank" rel="noopener noreferrer"'}>${icons[k]}</a>`;
  }).join("");
  const login = cfg.features.memberLogin ? `<li><a href="login.html">लगइन</a></li>` : "";

  document.getElementById("site-header").innerHTML = `
    <a class="skip" href="#main">मुख्य सामग्रीमा जानुहोस्</a>
    <div class="container bar">
      <a class="brand" href="index.html" aria-label="${cfg.siteName}"><img src="assets/logo.jpg" alt="" width="44" height="44"></a>
      <div class="bar-actions"><a class="btn btn-small join" href="index.html#membership">सदस्य बन्नुहोस्</a><button class="nav-toggle" aria-expanded="false" aria-controls="nav" aria-label="मेनु"><span class="burger-line"></span><span class="burger-line"></span></button></div>
      <nav id="nav" aria-label="मुख्य">
        <ul>${nav}${login}</ul>
        <div class="nav-foot"><a href="mailto:${cfg.email}">${cfg.email}</a></div>
      </nav>
    </div>`;

  // one shared gradient for the Instagram icon (kept rendered, so it works even when the hero icons are hidden)
  document.body.insertAdjacentHTML("afterbegin", '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><linearGradient id="igGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".3" stop-color="#fa7e1e"/><stop offset=".55" stop-color="#d62976"/><stop offset=".8" stop-color="#962fbf"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs></svg>');
  document.getElementById("site-footer").innerHTML = `
    <div class="container foot">
      <div><strong>${cfg.siteName}</strong><p>हाम्रो सम्पदाको संरक्षण र जापानमा बस्ने समुदायलाई सहयोग।</p></div>
      <div><strong>कानुनी</strong><p><a href="privacy.html">गोपनीयता</a> &middot; <a href="terms.html">सर्तहरू</a> &middot; <a href="refund.html">फिर्ता नीति</a></p></div>
      <div><strong>हामीलाई फलो गर्नुहोस्</strong><div class="socials">${socials}</div></div>
    </div>
    <div class="container legal">&copy; ${new Date().getFullYear()} ${cfg.siteName}. सर्वाधिकार सुरक्षित।</div>`;

  const toggle = document.querySelector(".nav-toggle"), navEl = document.getElementById("nav");
  let openY = 0;
  const setOpen = open => { if (open) openY = window.scrollY; navEl.classList.toggle("open", open); toggle.setAttribute("aria-expanded", open); toggle.classList.toggle("burger-active", open); };
  toggle.addEventListener("click", () => setOpen(!navEl.classList.contains("open")));
  navEl.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("click", e => { if (!e.target.closest("#site-header")) setOpen(false); });
  // close the menu once the page has scrolled a little from where it was when opened
  window.addEventListener("scroll", () => {
    if (navEl.classList.contains("open") && Math.abs(window.scrollY - openY) > 20) setOpen(false);
  }, { passive: true });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { setOpen(false); toggle.focus(); } });
})();
