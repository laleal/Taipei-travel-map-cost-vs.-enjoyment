// theme.js: light / dark mode. The choice is remembered in this browser.
// On a first visit the page follows the device's light/dark setting.

const Theme = {
  current: "light",
  listeners: [],

  init() {
    const saved = this.saved();
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    this.current = saved || (prefersDark ? "dark" : "light");
    this.apply();

    // Until the visitor picks a mode, follow the device when it changes.
    if (window.matchMedia) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const follow = event => {
        if (this.saved()) return;
        this.current = event.matches ? "dark" : "light";
        this.apply();
      };
      if (media.addEventListener) media.addEventListener("change", follow);
      else if (media.addListener) media.addListener(follow);
    }
  },

  saved() {
    try {
      const value = localStorage.getItem(CONFIG.themeKey);
      return value === "dark" || value === "light" ? value : null;
    } catch { return null; }
  },

  toggle() {
    this.current = this.current === "dark" ? "light" : "dark";
    try { localStorage.setItem(CONFIG.themeKey, this.current); } catch { /* storage blocked */ }
    this.apply();
  },

  apply() {
    document.documentElement.dataset.theme = this.current;
    this.updateButton();
    for (const listener of this.listeners) listener(this.current);
  },

  // Files that draw with inline colours (chart, symbols, PNG background) ask here.
  onChange(listener) {
    this.listeners.push(listener);
  },

  background() {
    return this.current === "dark" ? "#101418" : "#ffffff";
  },

  strongInk() {
    return this.current === "dark" ? "#ffffff" : "#111111";
  },

  // The button shows what pressing it will switch to.
  updateButton() {
    const button = document.getElementById("theme-toggle");
    if (!button) return;
    const dark = this.current === "dark";
    const text = dark ? t("theme.switchLight") : t("theme.switchDark");
    button.querySelector(".theme-icon").textContent = dark ? "☀️" : "🌙";
    button.querySelector(".theme-label").textContent = dark ? t("theme.toLight") : t("theme.toDark");
    button.setAttribute("aria-label", text);
    button.title = text;
    button.setAttribute("aria-pressed", String(dark));
  }
};
