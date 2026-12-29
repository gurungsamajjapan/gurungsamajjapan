// Click-to-enlarge viewer for the gallery, the event poster and the president's photo.
(function () {
  const SELECTOR = "#gallery-track img, .featured .avatar img, .event .poster img";
  const box = document.createElement("div");
  box.className = "lb"; box.hidden = true;
  box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "तस्बिर");
  box.innerHTML = `<button class="lb-close" aria-label="बन्द गर्नुहोस्">&#10005;</button>
    <button class="lb-nav lb-prev" aria-label="अघिल्लो">&#8249;</button>
    <figure><img alt=""><figcaption></figcaption></figure>
    <button class="lb-nav lb-next" aria-label="अर्को">&#8250;</button>`;
  document.body.appendChild(box);

  const img = box.querySelector("img"), cap = box.querySelector("figcaption");
  const prev = box.querySelector(".lb-prev"), next = box.querySelector(".lb-next"), closeBtn = box.querySelector(".lb-close");
  let list = [], idx = 0, opener = null;

  function show(i) {
    idx = (i + list.length) % list.length;
    const el = list[idx];
    img.src = el.currentSrc || el.src;
    img.alt = el.alt || "";
    updateCaption(el);
    const many = list.length > 1;
    prev.hidden = next.hidden = !many;
  }
  function updateCaption(el = list[idx]) {
    if (el) cap.textContent = el.alt || el.closest(".featured")?.querySelector(".who h3")?.textContent || "";
  }
  function open(el) {
    opener = el;
    const gallery = el.closest("#gallery-track");
    list = gallery ? [...gallery.querySelectorAll("img:not(.missing)")] : [el];
    box.hidden = false; document.body.style.overflow = "hidden";
    show(list.indexOf(el));
    closeBtn.focus();
  }
  function close() {
    box.hidden = true; document.body.style.overflow = ""; img.removeAttribute("src");
    if (opener) opener.focus?.();
  }

  document.addEventListener("click", e => {
    const t = e.target.closest(SELECTOR);
    if (t && !t.classList.contains("missing")) { e.preventDefault(); open(t); }
  });
  box.addEventListener("click", e => { if (e.target === box || e.target.closest(".lb-close")) close(); });
  prev.addEventListener("click", () => show(idx - 1));
  next.addEventListener("click", () => show(idx + 1));
  document.addEventListener("keydown", e => {
    if (box.hidden) return;
    if (e.key === "Escape") { e.stopImmediatePropagation(); close(); }
    else if (e.key === "ArrowLeft" && list.length > 1) show(idx - 1);
    else if (e.key === "ArrowRight" && list.length > 1) show(idx + 1);
  }, true);
  // make the targets keyboard-reachable once they exist
  new MutationObserver(() => document.querySelectorAll(SELECTOR).forEach(el => { el.tabIndex = 0; el.setAttribute("role", "button"); }))
    .observe(document.body, { childList: true, subtree: true });
  document.addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(SELECTOR)) { e.preventDefault(); open(e.target); }
  });
  window.addEventListener("site-languagechange", () => {
    if (!box.hidden) {
      const el = list[idx];
      img.alt = el?.alt || "";
      updateCaption(el);
    }
  });
})();
