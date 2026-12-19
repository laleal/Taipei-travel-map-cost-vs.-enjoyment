// store.js: keeps the visitor's places, rules and view in their own browser (localStorage).
// There is no server: data stays on the device unless the visitor exports or shares it.

const Store = {
  available: true,
  corrupt: false, // saved text existed but was not readable data

  load() {
    this.corrupt = false;
    let text;
    try {
      text = localStorage.getItem(CONFIG.storageKey);
    } catch (error) {
      console.warn("Could not read saved data", error);
      this.available = false; // storage is blocked
      return null;
    }
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (error) {
      console.warn("Could not read saved data", error);
      this.corrupt = true;
      try { localStorage.removeItem(CONFIG.storageKey); } catch { /* storage is blocked */ }
      return null;
    }
  },

  save(bundle) {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify(bundle));
      this.available = true;
      return true;
    } catch (error) {
      console.warn("Could not save data", error);
      this.available = false;
      return false;
    }
  },

  clear() {
    try { localStorage.removeItem(CONFIG.storageKey); } catch { /* storage is blocked */ }
  },

  welcomeSeen() {
    try { return localStorage.getItem(CONFIG.welcomeKey) === "1"; }
    catch { return false; }
  },

  markWelcomeSeen() {
    try { localStorage.setItem(CONFIG.welcomeKey, "1"); } catch { /* storage is blocked */ }
  }
};
