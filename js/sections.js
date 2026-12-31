// Team and gallery sections, rendered from data/*.json via the API layer.
(async function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const person = (p, k = 0) => {
    const ini = p.name.split(/\s+/).map(w => Array.from(w)[0]).slice(0, 2).join("");
    const avatar = p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<span>${esc(ini)}</span>`;
    return `<div class="person" style="--i:${k}"><div class="avatar">${avatar}</div><strong>${esc(p.name)}</strong><span>${esc(p.role)}</span></div>`;
  };
  const prefersReducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const group = (g, i) => {
    const title = esc(g.title);
    const people = `<div class="people">${g.people.map((p, k) => person(p, k)).join("")}</div>`;
    return `<details class="team-group"><summary class="sub${i === 0 ? " anim-title" : ""}">${title}</summary><div class="team-panel">${people}</div></details>`;
  };

  function animateTeamGroups(root) {
    root.querySelectorAll("details.team-group").forEach(details => {
      const summary = details.querySelector("summary");
      const panel = details.querySelector(".team-panel");
      if (!summary || !panel) return;
      let anim = null;
      let state = details.open ? "open" : "closed";

      const setCardStagger = () => {
        panel.querySelectorAll(".person").forEach((el, idx) => {
          el.style.setProperty("--i", Math.min(idx, 12));
        });
      };
      setCardStagger();

      const clearAnim = () => {
        if (anim) { anim.cancel(); anim = null; }
        panel.style.height = "";
        panel.style.opacity = "";
        panel.style.overflow = "";
      };

      summary.addEventListener("click", ev => {
        if (prefersReducedMotion()) return;
        ev.preventDefault();
        const isClosing = state === "open" || state === "opening";
        const startHeight = details.open ? panel.getBoundingClientRect().height : 0;
        clearAnim();

        if (isClosing) {
          state = "closing";
          details.classList.remove("is-open");
          details.classList.add("is-closing");
          panel.style.overflow = "hidden";
          anim = panel.animate(
            [
              { height: `${startHeight}px`, opacity: 1 },
              { height: "0px", opacity: 0 }
            ],
            { duration: 280, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
          );
          anim.onfinish = () => {
            details.open = false;
            details.classList.remove("is-closing");
            state = "closed";
            clearAnim();
          };
          anim.oncancel = () => { anim = null; };
        } else {
          state = "opening";
          details.open = true;
          details.classList.remove("is-open", "is-closing");
          // Restart card entrance animation cleanly on every open.
          void panel.offsetWidth;
          details.classList.add("is-open");
          const endHeight = panel.scrollHeight;
          panel.style.overflow = "hidden";
          anim = panel.animate(
            [
              { height: `${startHeight}px`, opacity: startHeight > 0 ? 1 : 0 },
              { height: `${endHeight}px`, opacity: 1 }
            ],
            { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
          );
          anim.onfinish = () => {
            state = "open";
            clearAnim();
          };
          anim.oncancel = () => { anim = null; };
        }
      });
    });
  }

  function revealOnScroll(root) {
    const items = root.querySelectorAll(".anim-title, .reveal-on-scroll");
    if (!items.length) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      items.forEach(el => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("in");
        io.unobserve(e.target);
      }
    }), { threshold: 0.15 });
    items.forEach(el => io.observe(el));
  }

  const teamEl = document.getElementById("team-list");
  if (teamEl) try {
    const t = await GS_API.getTeam();
    const f = t.featured;
    const feat = f ? `<div class="featured"><div class="avatar big">${f.photo ? `<img src="${esc(f.photo)}" alt="${esc(f.name)}">` : ""}</div><div class="who"><span class="role">${esc(f.role)}</span><h3>${esc(f.name)}</h3><span class="meta">अध्यक्षको सन्देश</span></div>${f.message ? `<div class="msg">${f.message.split(/\n\n+/).map(x => `<p>${esc(x).replace(/\n/g, "<br>")}</p>`).join("")}</div>` : ""}</div>` : "";
    teamEl.innerHTML = (t.term ? `<p class="meta">${esc(t.term)}</p>` : "") + feat + t.groups.map((g, i) => group(g, i)).join("");
    animateTeamGroups(teamEl);
    revealOnScroll(teamEl);
  } catch { teamEl.textContent = "समिति विवरण लोड हुन सकेन।"; }

  const gallerySection = document.getElementById("gallery");
  const track = document.getElementById("gallery-track");
  if (track) try {
    const g = await GS_API.getGallery();
    track.innerHTML = g.map((i, k) => `<img src="${esc(i.src)}" alt="${esc(i.alt)}" style="--g:${Math.min(k, 8)}" loading="lazy" onerror="this.classList.add('missing')">`).join("");
    if (gallerySection) {
      gallerySection.classList.add("gallery-animate", "reveal-on-scroll");
      revealOnScroll(gallerySection.parentElement || document);
    }
    const pagination = document.getElementById("gallery-pagination");
    const images = [...track.querySelectorAll("img")];
    if (pagination) {
      const dotCount = Math.min(images.length, 10);
      const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
      const scrollPositionForDot = i => dotCount <= 1 ? 0 : maxScroll() * i / (dotCount - 1);
      pagination.innerHTML = Array.from({ length: dotCount }, (_, i) =>
        `<button type="button" aria-label="ग्यालरी स्थिति ${i + 1}"${i === 0 ? ' aria-current="true"' : ""}></button>`
      ).join("");
      const dots = [...pagination.querySelectorAll("button")];
      const setActiveDot = () => {
        const activeDot = maxScroll() === 0 ? 0 : Math.round(track.scrollLeft / maxScroll() * (dots.length - 1));
        dots.forEach((dot, i) => {
          if (i === activeDot) dot.setAttribute("aria-current", "true");
          else dot.removeAttribute("aria-current");
        });
      };
      let scrollFrame = 0;
      track.addEventListener("scroll", () => {
        if (!scrollFrame) scrollFrame = requestAnimationFrame(() => {
          setActiveDot();
          scrollFrame = 0;
        });
      }, { passive: true });
      window.addEventListener("resize", setActiveDot);
      dots.forEach((dot, i) => dot.addEventListener("click", () =>
        track.scrollTo({ left: scrollPositionForDot(i), behavior: "smooth" })));
      setActiveDot();
    }
  } catch { track.textContent = "तस्बिरहरू लोड हुन सकेनन्।"; }
})();
