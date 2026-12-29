(() => {
  const textSources = new WeakMap();
  const attributeSources = new WeakMap();
  let strings = {};
  let language = localStorage.getItem("gurung-samaj-language") === "en" ? "en" : "ne";

  function translate(value, selectedLanguage = language) {
    return strings[value]?.[selectedLanguage] ?? value;
  }

  function isIgnored(node) {
    return node.parentElement?.closest("[data-i18n-ignore],script,style") !== null;
  }

  function applyText(node) {
    if (isIgnored(node)) return;
    if (!textSources.has(node)) textSources.set(node, node.nodeValue);
    const original = textSources.get(node);
    const trimmed = original.trim();
    if (!trimmed) return;
    const translated = translate(trimmed);
    const leading = original.match(/^\s*/)[0];
    const trailing = original.match(/\s*$/)[0];
    const value = `${leading}${translated}${trailing}`;
    if (node.nodeValue !== value) node.nodeValue = value;
  }

  function applyAttribute(element, attribute) {
    if (element.closest("[data-i18n-ignore]") || !element.hasAttribute(attribute)) return;
    let sources = attributeSources.get(element);
    if (!sources) {
      sources = new Map();
      attributeSources.set(element, sources);
    }
    if (!sources.has(attribute)) sources.set(attribute, element.getAttribute(attribute));
    const original = sources.get(attribute);
    const translated = translate(original);
    if (element.getAttribute(attribute) !== translated) element.setAttribute(attribute, translated);
  }

  function applyAttributes(element) {
    ["aria-label", "alt", "content", "placeholder", "title"].forEach(attribute => applyAttribute(element, attribute));
  }

  function applyTree(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      applyText(root);
      return;
    }

    if (root.nodeType === Node.ELEMENT_NODE) {
      applyAttributes(root);
      root.querySelectorAll("*").forEach(applyAttributes);
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return isIgnored(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) applyText(walker.currentNode);
  }

  function updateLanguageButton() {
    const button = document.getElementById("language-toggle");
    if (!button) return;
    button.textContent = language === "ne" ? "English" : "नेपाली";
    button.setAttribute("aria-label", language === "ne" ? "Switch language to English" : "नेपालीमा बदल्नुहोस्");
  }

  function applyLanguage() {
    document.documentElement.lang = language;
    applyTree(document.documentElement);
    updateLanguageButton();
    window.dispatchEvent(new CustomEvent("site-languagechange", { detail: { language } }));
  }

  const ready = fetch("data/translate.json", { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error(`Failed to load translations: ${response.status}`);
      return response.json();
    })
    .then(data => {
      if (!data.strings || typeof data.strings !== "object") {
        throw new Error("Translation file has an invalid format.");
      }
      strings = data.strings;
      const observer = new MutationObserver(records => {
        for (const record of records) {
          if (record.type === "characterData") applyText(record.target);
          for (const node of record.addedNodes) applyTree(node);
        }
      });
      observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });
      applyLanguage();
    })
    .catch(error => {
      console.error("Language switching is unavailable.", error);
      throw error;
    });

  window.GS_I18N = {
    ready,
    t: translate,
    setLanguage(nextLanguage) {
      if (nextLanguage !== "ne" && nextLanguage !== "en") {
        throw new RangeError(`Unsupported language: ${nextLanguage}`);
      }
      return ready.then(() => {
        if (language === nextLanguage) return;
        language = nextLanguage;
        localStorage.setItem("gurung-samaj-language", language);
        applyLanguage();
      });
    },
    toggle() {
      return this.setLanguage(language === "ne" ? "en" : "ne");
    },
    get language() {
      return language;
    },
    get locale() {
      return language === "en" ? "en-US" : "ne-NP";
    }
  };
})();
