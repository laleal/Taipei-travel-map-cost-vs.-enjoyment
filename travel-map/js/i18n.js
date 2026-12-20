// i18n.js: a small translation layer.
// Each language lives in js/locales/<code>.js and calls I18N.add().
// To add a language: copy a locale file, translate its messages, load it in index.html,
// and add its language code to mapLabelFields in config.js if it needs its own basemap labels.

const I18N = {
  fallback: "en",
  lang: "en",
  catalogs: {},

  add(code, catalog) {
    this.catalogs[code] = catalog;
  },

  // Saved choice first, then the browser's preferred languages.
  detect() {
    let saved = null;
    try { saved = localStorage.getItem(CONFIG.languageKey); } catch { /* storage blocked */ }
    if (saved) return saved;

    const tags = navigator.languages && navigator.languages.length
      ? navigator.languages
      : [navigator.language || "en"];
    const wantsTraditionalChinese = tags.some(tag =>
      /^zh(?:[-_](?:tw|hk|mo|hant))?/i.test(tag) && !/^zh[-_](?:cn|sg|hans)/i.test(tag));
    return wantsTraditionalChinese ? "zh-Hant" : "en";
  },

  // Called once when the page starts, after all locale files have loaded.
  init() {
    if (!this.catalogs[this.lang]) {
      try { localStorage.removeItem(CONFIG.languageKey); } catch { /* storage blocked */ }
      this.lang = this.detect();
      if (!this.catalogs[this.lang]) this.lang = this.fallback;
    }
    document.documentElement.lang = this.lang;
    return this.lang;
  },

  locale() {
    return (this.catalogs[this.lang] && this.catalogs[this.lang].locale) || this.lang;
  },

  languages() {
    return Object.entries(this.catalogs).map(([code, catalog]) => ({ code, name: catalog.name }));
  },

  lookup(key) {
    const messages = (this.catalogs[this.lang] && this.catalogs[this.lang].messages) || {};
    const fallback = (this.catalogs[this.fallback] && this.catalogs[this.fallback].messages) || {};
    return messages[key] !== undefined ? messages[key] : fallback[key];
  },

  // t("key", { name: "Raohe" }) fills {name} placeholders.
  // With a count, t("place", { count: 3 }) prefers "place_one" / "place_other" when they exist.
  t(key, vars, fallback) {
    let text = this.lookup(key);
    if (text === undefined && vars && "count" in vars) {
      const form = Number(vars.count) === 1 ? "one" : "other";
      text = this.lookup(`${key}_${form}`);
      if (text === undefined) text = this.lookup(`${key}_${form === "one" ? "other" : "one"}`);
    }
    if (text === undefined) text = fallback !== undefined ? fallback : key;
    return String(text).replace(/\{(\w+)\}/g, (match, name) =>
      vars && vars[name] != null ? String(vars[name]) : match);
  },

  setLanguage(code) {
    if (!this.catalogs[code]) return false;
    this.lang = code;
    try { localStorage.setItem(CONFIG.languageKey, code); } catch { /* storage blocked */ }
    document.documentElement.lang = code;
    return true;
  },

  // Fill in static text and attributes marked with data-i18n, data-i18n-html or data-i18n-attr.
  // data-i18n-attr looks like: placeholder:search.placeholder;aria-label:dialog.close
  applyStatic(root = document) {
    root.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = this.t(el.dataset.i18n); });
    root.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = this.t(el.dataset.i18nHtml); });
    root.querySelectorAll("[data-i18n-attr]").forEach(el => {
      for (const pair of el.dataset.i18nAttr.split(";")) {
        const [attr, key] = pair.split(":").map(part => part.trim());
        if (attr && key) el.setAttribute(attr, this.t(key));
      }
    });
  }
};

function t(key, vars, fallback) {
  return I18N.t(key, vars, fallback);
}

// Needed early by top-level code in other files, before init() runs.
I18N.lang = I18N.detect();
