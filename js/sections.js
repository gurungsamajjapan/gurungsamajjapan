// Team and gallery sections, rendered from data/*.json via the API layer.
(async function () {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const person = (p, k = 0) => {
    const ini = p.name.split(/\s+/).map(w => Array.from(w)[0]).slice(0, 2).join("");
    const avatar = p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : `<span>${esc(ini)}</span>`;
    return `<div class="person" style="--i:${k}"><div class="avatar">${avatar}</div><strong>${esc(p.name)}</strong><span>${esc(p.role)}</span></div>`;
  };
  // first group (कार्यकारी समिति) gets the scroll-in animation
  const group = (g, i) => {
    const title = esc(g.title);
    const people = `<div class="people${i === 0 ? " anim" : ""}">${g.people.map((p, k) => person(p, k)).join("")}</div>`;
    return `<details class="team-group"><summary class="sub${i === 0 ? " anim-title" : ""}">${title}</summary>${people}</details>`;
  };

  function revealOnScroll(root) {
    const items = root.querySelectorAll(".anim-title, .anim .person");
    if (!("IntersectionObserver" in window)) { items.forEach(el => el.classList.add("in")); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.2 });
    items.forEach(el => io.observe(el));
  }

  const teamEl = document.getElementById("team-list");
  if (teamEl) try {
    const t = await GS_API.getTeam();
    const f = t.featured;
    const feat = f ? `<div class="featured"><div class="avatar big">${f.photo ? `<img src="${esc(f.photo)}" alt="${esc(f.name)}">` : ""}</div><div class="who"><span class="role">${esc(f.role)}</span><h3>${esc(f.name)}</h3><span class="meta">अध्यक्षको सन्देश</span></div>${f.message ? `<div class="msg">${f.message.split(/\n\n+/).map(x => `<p>${esc(x).replace(/\n/g, "<br>")}</p>`).join("")}</div>` : ""}</div>` : "";
    teamEl.innerHTML = (t.term ? `<p class="meta">${esc(t.term)}</p>` : "") + feat + t.groups.map((g, i) => group(g, i)).join("");
    revealOnScroll(teamEl);
  } catch { teamEl.textContent = "समिति विवरण लोड हुन सकेन।"; }

  const track = document.getElementById("gallery-track");
  if (track) try {
    const g = await GS_API.getGallery();
    track.innerHTML = g.map(i => `<img src="${esc(i.src)}" alt="${esc(i.alt)}" loading="lazy" onerror="this.classList.add('missing')">`).join("");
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
