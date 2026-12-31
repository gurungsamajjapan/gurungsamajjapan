// Shared header and footer.
(function () {
  const cfg = window.GS_CONFIG;
  const links = [["about","हाम्रो बारेमा"],["programs","कार्यक्रम"],["events","आगामी कार्यक्रमहरू"],["team","समिति"],["gallery","तस्बिर"],["contact","सम्पर्क"]];
  const nav = links.map(([id, l]) => `<li><a href="index.html#${id}">${l}</a></li>`).join("");
  const convention = '<li class="nav-convention"><button type="button" disabled>अधिवेशन</button></li>';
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
  const login = cfg.features.memberLogin ? `<li class="nav-login"><a href="login.html">लगइन</a></li>` : "";
  const selectedLanguage = window.GS_I18N.language;
  const musicControl = (document.getElementById("team-list") || document.body.classList.contains("auth-page")) ? `
    <div class="music-control">
      <audio id="site-music" src="song.wav" preload="none"></audio>
      <button type="button" data-music-toggle aria-label="Play" title="Play" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 9v6h4l5 4V5L7 9H3z"></path>
          <path data-icon-wave d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" hidden></path>
          <path data-icon-mute-line d="M4 4 20 20"></path>
        </svg>
      </button>
      <span class="music-status" role="status" aria-live="polite"></span>
    </div>` : "";
  document.documentElement.classList.toggle("has-music-player", Boolean(musicControl));

  document.getElementById("site-header").innerHTML = `
    <a class="skip" href="#main">मुख्य सामग्रीमा जानुहोस्</a>
    <div class="container bar${musicControl ? " with-music" : ""}">
      <a class="brand" href="index.html" aria-label="${cfg.siteName}"><img src="assets/logo.jpg" alt="" width="44" height="44"></a>
      ${musicControl}
    <div class="bar-actions"><div class="language-picker"><button class="language-trigger" id="language-trigger" type="button" aria-label="Language" aria-haspopup="menu" aria-expanded="false" aria-controls="language-menu">${selectedLanguage === "ne" ? "नेपाली" : "English"}</button><div class="language-menu" id="language-menu" role="menu" aria-label="Language options" hidden><button type="button" role="menuitemradio" aria-checked="${selectedLanguage === "ne"}" data-language="ne">नेपाली</button><button type="button" role="menuitemradio" aria-checked="${selectedLanguage === "en"}" data-language="en">English</button></div></div><a class="btn btn-small join" href="index.html#membership">सदस्यता</a><button class="nav-toggle" aria-expanded="false" aria-controls="nav" aria-label="मेनु"><span class="burger-line"></span><span class="burger-line"></span></button></div>
      <nav id="nav" aria-label="मुख्य">
        <ul>${nav}${convention}${login}</ul>
        <div class="nav-foot"><a href="mailto:${cfg.email}">${cfg.email}</a></div>
      </nav>
    </div>`;
  // Signed in? Show a small welcome + log out inside the menu instead of a separate page.
  if (cfg.features.memberLogin) {
    fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(r => r.ok ? r.json() : null)
      .then(u => {
        if (!u) return;
        const newMemberBtn = document.querySelector('#member-choice button[data-mode="new"]');
        if (newMemberBtn) {
          newMemberBtn.disabled = true;
          newMemberBtn.setAttribute("aria-disabled", "true");
        }
        const li = document.querySelector("#nav .nav-login");
        if (!li) return;
        if (u.role === "admin" || u.role === "super_admin") {
          document.querySelector('#nav a[href="index.html#contact"]')?.closest("li")?.remove();
          const item = document.createElement("li");
          const link = document.createElement("a");
          link.href = "member-management.html";
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = window.GS_I18N.t("सदस्य व्यवस्थापन");
          item.append(link);
          li.parentNode.insertBefore(item, li);
        }
        li.classList.add("nav-user");
        li.innerHTML = '<span class="nav-welcome"></span><a href="#" class="nav-logout"></a>';
        li.querySelector(".nav-welcome").textContent = (u.first_name ? "Welcome " + u.first_name : "Welcome");
        const out = li.querySelector(".nav-logout");
        out.textContent = window.GS_I18N.t("लगआउट");
        out.addEventListener("click", async ev => {
          ev.preventDefault();
          try { await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: "{}" }); }
          finally { location.reload(); }
        });
      })
      .catch(() => {});
  }
  const music = document.getElementById("site-music");
  if (music) {
    const musicButton = document.querySelector("[data-music-toggle]");
    const musicStatus = document.querySelector(".music-status");
    const updateMusicControls = () => {
      const playing = !music.paused && !music.ended;
      const label = window.GS_I18N.t(playing ? "Pause" : "Play");
      musicButton.setAttribute("aria-label", label);
      musicButton.setAttribute("title", label);
      musicButton.setAttribute("aria-pressed", String(playing));
      musicButton.querySelector("[data-icon-wave]").toggleAttribute("hidden", !playing);
      musicButton.querySelector("[data-icon-mute-line]").toggleAttribute("hidden", playing);
    };
    musicButton.addEventListener("click", async () => {
      musicStatus.textContent = "";
      if (!music.paused && !music.ended) {
        music.pause();
        return;
      }
      try {
        await music.play();
      } catch (error) {
        musicStatus.textContent = "Could not play song.";
        console.error("Could not start the landing-page song.", error);
      }
    });
    music.addEventListener("play", updateMusicControls);
    music.addEventListener("pause", updateMusicControls);
    music.addEventListener("ended", updateMusicControls);
    window.addEventListener("site-languagechange", updateMusicControls);
    updateMusicControls();
  }
  const languagePicker = document.querySelector(".language-picker");
  const languageTrigger = document.getElementById("language-trigger");
  const languageMenu = document.getElementById("language-menu");
  const languageOptions = [...languageMenu.querySelectorAll("[data-language]")];
  const setLanguageMenuOpen = open => {
    languageMenu.hidden = !open;
    languageTrigger.setAttribute("aria-expanded", String(open));
  };
  const updateLanguageMenu = language => {
    languageTrigger.textContent = language === "ne" ? "नेपाली" : "English";
    languageOptions.forEach(option => option.setAttribute("aria-checked", String(option.dataset.language === language)));
  };
  const openLanguageMenu = () => {
    setLanguageMenuOpen(true);
    languageOptions.find(option => option.dataset.language === window.GS_I18N.language)?.focus();
  };
  languageTrigger.addEventListener("click", () => {
    if (languageMenu.hidden) openLanguageMenu();
    else setLanguageMenuOpen(false);
  });
  languageTrigger.addEventListener("keydown", event => {
    if (event.key === "ArrowDown") {
    event.preventDefault();
    openLanguageMenu();
    }
  });
  languageMenu.addEventListener("click", event => {
    const option = event.target.closest("[data-language]");
    if (!option) return;
    window.GS_I18N.setLanguage(option.dataset.language).then(() => {
    updateLanguageMenu(window.GS_I18N.language);
    setLanguageMenuOpen(false);
    languageTrigger.focus();
    });
  });
  languageMenu.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const index = languageOptions.indexOf(event.target.closest("[data-language]"));
    const offset = event.key === "ArrowDown" ? 1 : -1;
    languageOptions[(index + offset + languageOptions.length) % languageOptions.length].focus();
  });
  window.addEventListener("site-languagechange", event => {
    updateLanguageMenu(event.detail.language);
  });

  // one shared gradient for the Instagram icon (kept rendered, so it works even when the hero icons are hidden)
  document.body.insertAdjacentHTML("afterbegin", '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><linearGradient id="igGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#feda75"/><stop offset=".3" stop-color="#fa7e1e"/><stop offset=".55" stop-color="#d62976"/><stop offset=".8" stop-color="#962fbf"/><stop offset="1" stop-color="#4f5bd5"/></linearGradient></defs></svg>');
  document.getElementById("site-footer").innerHTML = `
    <div class="container foot">
      <div><strong>${cfg.siteName}</strong><p>हाम्रो सम्पदाको संरक्षण र जापानमा बस्ने समुदायलाई सहयोग।</p></div>
      <div><strong>कानुनी</strong><p><a href="privacypolicy/gurungsamajprivacy.pdf" target="_blank" rel="noopener noreferrer">विधान</a> &middot; <a href="terms.html">सदस्यता सर्तहरू</a></p></div>
      <div><strong>हामीलाई फलो गर्नुहोस्</strong><div class="socials">${socials}</div></div>
    </div>
    <div class="container legal"><span>&copy; ${new Date().getFullYear()} </span><span>${cfg.siteName}</span><span>. </span><span>सर्वाधिकार सुरक्षित।</span></div>`;

  const toggle = document.querySelector(".nav-toggle"), navEl = document.getElementById("nav");
  let openY = 0;
  const setOpen = open => { if (open) openY = window.scrollY; navEl.classList.toggle("open", open); toggle.setAttribute("aria-expanded", open); toggle.classList.toggle("burger-active", open); };
  toggle.addEventListener("click", () => setOpen(!navEl.classList.contains("open")));
  navEl.addEventListener("click", e => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("click", e => {
    if (!languagePicker.contains(e.target)) setLanguageMenuOpen(false);
    if (!e.target.closest("#site-header")) setOpen(false);
  });
  // close the menu once the page has scrolled a little from where it was when opened
  window.addEventListener("scroll", () => {
    if (navEl.classList.contains("open") && Math.abs(window.scrollY - openY) > 20) setOpen(false);
  }, { passive: true });
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!languageMenu.hidden) {
      setLanguageMenuOpen(false);
      languageTrigger.focus();
      return;
    }
    setOpen(false);
    toggle.focus();
  });
})();
