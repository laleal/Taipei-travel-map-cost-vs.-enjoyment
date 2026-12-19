// main.js: loads the data, keeps track of what is filtered and selected (`state`),
// works out each place's verdict, and redraws the map, list and chart whenever something changes.
// It also saves changes in this browser and handles imports, share links and resets.

const REQUIRED_COLUMNS = ["name", "category", "lat", "lon", "cost_twd", "enjoyment"];

let allPlaces = [];
let categories = [];
let maxPriceAll = 0;
let nextPlaceId = 0;
let categoryColors = {};
let categoryColor = () => "#888";
let savedExists = false;          // data in localStorage?
let sharedView = false;           // viewing a share link, not saved yet
let storageFailed = false;         // last save failed (private mode / full storage)

// Everything the page is currently showing. Controls change it, then call update().
const state = {
  // Filters
  search: "",
  categories: new Set(),
  maxPrice: 0,
  verdicts: new Set(),
  // Verdict rules
  enjoyableMin: CONFIG.enjoyableMin,
  cheapLimits: {},
  // View
  colorBy: "category",
  sortBy: "verdict",
  chartTopN: 0,
  selectedId: null,
  hoverId: null
};

// ---------- Verdicts ----------

function cheapLimitFor(category) {
  return clamp(state.cheapLimits[category] ?? CONFIG.cheapLimits[category] ?? CONFIG.cheapLimitDefault, 0, maxPriceAll);
}

function verdictOf(d) {
  const cheap = d.cost_twd === 0 || d.cost_twd <= cheapLimitFor(d.category);
  const enjoyable = d.enjoyment >= state.enjoyableMin;
  if (cheap) return enjoyable ? "great" : "nearby";
  return enjoyable ? "splurge" : "skip";
}

// The colour of a place, depending on the "Colour by" switch
function colorOf(d) {
  return state.colorBy === "verdict" ? verdictInfo(d.verdict).color : categoryColor(d.category);
}

// What the colours mean right now (for the legends)
function colorLegendItems() {
  if (state.colorBy === "verdict") {
    return CONFIG.verdicts.map(v => ({ label: v.label, color: v.color, matches: d => d.verdict === v.key }));
  }
  return categories.map(c => ({ label: c, color: categoryColor(c), matches: d => d.category === c }));
}

// ---------- Filters ----------

function defaultFilters() {
  return {
    search: "",
    categories: new Set(categories),
    maxPrice: maxPriceAll,
    verdicts: new Set(CONFIG.verdicts.map(v => v.key))
  };
}

function defaultCheapLimits() {
  return Object.fromEntries(categories.map(c => [c, clamp(CONFIG.cheapLimits[c] ?? CONFIG.cheapLimitDefault, 0, maxPriceAll)]));
}

function matchesSearch(d) {
  const query = state.search.trim().toLowerCase();
  if (!query) return true;
  return [d.name, d.category, d.note].some(text => text.toLowerCase().includes(query));
}

// Does a place pass the filters? `ignore` skips one filter, to count what each checkbox would show.
function passes(d, ignore = "") {
  return (ignore === "search" || matchesSearch(d)) &&
         (ignore === "category" || state.categories.has(d.category)) &&
         (ignore === "price" || d.cost_twd <= state.maxPrice) &&
         (ignore === "verdict" || state.verdicts.has(d.verdict));
}

function visiblePlaces() {
  return allPlaces.filter(d => passes(d));
}

// How many places each verdict and category checkbox would show
function checkboxCounts() {
  const counts = { verdict: {}, category: {} };
  for (const d of allPlaces) {
    if (passes(d, "verdict")) counts.verdict[d.verdict] = (counts.verdict[d.verdict] || 0) + 1;
    if (passes(d, "category")) counts.category[d.category] = (counts.category[d.category] || 0) + 1;
  }
  return counts;
}

// ---------- Redraw everything ----------

function update() {
  for (const d of allPlaces) d.verdict = verdictOf(d);

  const visible = visiblePlaces();
  if (state.selectedId !== null && !visible.some(d => d.id === state.selectedId)) {
    state.selectedId = null; // the selected place was filtered out
  }

  syncControls(checkboxCounts()); // filters.js
  d3.select("#count").text(`Showing ${visible.length} of ${allPlaces.length} places`);

  drawMap(visible);              // map.js
  drawMapLegend();               // map.js
  drawList(visible);             // list.js
  drawChart(allPlaces, visible); // chart.js
}

// ---------- Selecting and hovering (shared by map, list and chart) ----------

// `source` says where the click came from, so we don't, say, scroll the list you just clicked
function selectPlace(id, source) {
  if (id === state.selectedId) {
    if (id !== null && source !== "map") focusOnMap(id); // map.js
    return;
  }
  state.selectedId = id;
  update();
  if (id === null) return;
  if (source !== "map") focusOnMap(id); // map.js
  if (source !== "list") scrollListTo(id); // list.js
}

function setHover(id) {
  if (id === state.hoverId) return;
  if (state.hoverId !== null) showHover(state.hoverId, false);
  state.hoverId = id;
  if (id !== null) showHover(id, true);
}

function showHover(id, on) {
  highlightMarker(id, on);   // map.js
  highlightListItem(id, on); // list.js
  highlightChartDot(id, on); // chart.js
}

// ---------- Reading, checking and tidying place data ----------

const BUNDLE_VERSION = 1;
const CATEGORY_PALETTE = [
  "#2f6fed", "#0f9d8a", "#d97706", "#8b5cf6", "#db2777", "#059669",
  "#dc2626", "#0891b2", "#65a30d", "#7c3aed", "#b45309", "#e11d48"
];

function toNumber(value) {
  if (typeof value === "number") return value;
  if (value == null) return NaN;
  const text = String(value).trim().replace(/,/g, "").replace(/^(NT\$|TWD|\$)\s*/i, "");
  return text === "" ? NaN : Number(text);
}

function cleanText(value) {
  return value == null ? "" : String(value).trim();
}

function isColor(value) {
  return typeof value === "string" && /^#[0-9a-f]{3,8}$/i.test(value.trim());
}

// Check each row, keep the good ones, and say why the others were skipped.
function validateRows(rows, { rowOffset = 1 } = {}) {
  const valid = [];
  const skipped = [];
  if (!Array.isArray(rows)) return { valid, skipped };

  rows.forEach((raw, index) => {
    const rowNumber = index + 1 + rowOffset;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      skipped.push(`Row ${rowNumber}: not a place`);
      return;
    }
    const row = normalizeRow(raw); // import.js
    const blank = [row.name, row.category, row.lat, row.lon, row.cost_twd, row.enjoyment, row.note, row.maps_url]
      .every(value => value == null || String(value).trim() === "");
    if (blank) return;

    const name = cleanText(row.name);
    const category = cleanText(row.category);
    const lat = toNumber(row.lat);
    const lon = toNumber(row.lon);
    const cost = toNumber(row.cost_twd);
    const enjoyment = toNumber(row.enjoyment);
    const note = cleanText(row.note);
    const mapsUrl = cleanText(row.maps_url);

    const problems = [];
    if (!name) problems.push("missing name");
    if (!category) problems.push("missing category");
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) problems.push("latitude must be between -90 and 90");
    if (!Number.isFinite(lon) || Math.abs(lon) > 180) problems.push("longitude must be between -180 and 180");
    if (!Number.isFinite(cost) || cost < 0) problems.push("cost must be 0 or more");
    if (!Number.isFinite(enjoyment) || enjoyment < 1 || enjoyment > 5) problems.push("enjoyment must be 1 to 5");
    if (problems.length) {
      skipped.push(`Row ${rowNumber}${name ? ` (${name})` : ""}: ${problems.join("; ")}`);
      return;
    }

    const place = { name, category, lat, lon, cost_twd: cost, enjoyment, note, maps_url: /^https?:\/\//i.test(mapsUrl) ? mapsUrl : "" };
    const id = Number(row.id);
    if (Number.isInteger(id) && id > 0) place.id = id;
    valid.push(place);
  });
  return { valid, skipped };
}

function formatSkipped(skipped) {
  const items = skipped || [];
  const shown = items.slice(0, 4).join("; ");
  return items.length > 4 ? `${shown}; and ${items.length - 4} more` : shown;
}

// Each place gets a stable numeric id, so editing or deleting a place never hits the wrong one
function assignIds(rows, preserveIds = false) {
  const used = new Set();
  return rows.map(row => {
    let id = preserveIds ? Number(row.id) : NaN;
    if (!(Number.isInteger(id) && id > 0 && !used.has(id))) id = ++nextPlaceId;
    used.add(id);
    nextPlaceId = Math.max(nextPlaceId, id);
    return { ...row, id };
  });
}

// Categories keep their colour when new categories are added
function nextCategoryColor(assigned) {
  const used = new Set(Object.values(assigned));
  return CATEGORY_PALETTE.find(color => !used.has(color)) ||
    d3.hsl((Object.keys(assigned).length * 137.508) % 360, 0.58, 0.46).formatHex();
}

function syncCategoryColors({ reset = false, preferred = null } = {}) {
  const wanted = {};
  if (!reset) {
    for (const [category, color] of Object.entries(categoryColors)) {
      if (isColor(color)) wanted[category] = color;
    }
  }
  if (preferred && typeof preferred === "object") {
    for (const [category, color] of Object.entries(preferred)) {
      if (isColor(color)) wanted[category] = color.trim();
    }
  }

  // Keep the colours of existing categories first, then give new categories unused colours
  const next = {};
  for (const category of categories) {
    const candidate = wanted[category];
    if (candidate && !Object.values(next).includes(candidate)) next[category] = candidate;
  }
  for (const category of categories) {
    if (!next[category]) next[category] = nextCategoryColor(next);
  }
  categoryColors = next;
  categoryColor = category => categoryColors[category] || "#888";
}

// ---------- Rules, view and filters saved in a bundle ----------

function applyRulesMeta(meta) {
  if (!meta || typeof meta !== "object") return;
  const min = toNumber(meta.enjoyableMin);
  if (Number.isFinite(min)) state.enjoyableMin = clamp(min, 1, 5);
  if (meta.cheapLimits && typeof meta.cheapLimits === "object") {
    for (const category of categories) {
      const limit = toNumber(meta.cheapLimits[category]);
      if (Number.isFinite(limit)) state.cheapLimits[category] = clamp(limit, 0, maxPriceAll);
    }
  }
}

function applyViewMeta(meta) {
  if (!meta || typeof meta !== "object") return;
  if (meta.colorBy === "category" || meta.colorBy === "verdict") state.colorBy = meta.colorBy;
  if (typeof meta.sortBy === "string" && SORTS[meta.sortBy]) state.sortBy = meta.sortBy; // list.js
  const top = toNumber(meta.chartTopN);
  state.chartTopN = Number.isFinite(top) && top > 0 ? Math.floor(top) : 0;
}

function applyFiltersMeta(meta) {
  if (!meta || typeof meta !== "object") {
    Object.assign(state, defaultFilters());
    return;
  }
  state.search = typeof meta.search === "string" ? meta.search : "";
  const max = toNumber(meta.maxPrice);
  state.maxPrice = Number.isFinite(max) ? clamp(max, 0, maxPriceAll) : maxPriceAll;
  state.categories = Array.isArray(meta.categories)
    ? new Set(meta.categories.filter(category => categories.includes(category)))
    : new Set(categories);
  state.verdicts = Array.isArray(meta.verdicts)
    ? new Set(meta.verdicts.filter(key => CONFIG.verdicts.some(v => v.key === key)))
    : new Set(CONFIG.verdicts.map(v => v.key));
}

// ---------- One place to change the data: add, edit, delete, import, reset, share ----------

// `mode`: "replace" (new data set), "add" (append) or "edit" (change in place).
// Returns { selected } so callers can tell whether the chosen place is visible.
function commitPlaces(nextPlaces, {
  mode = "replace",
  rules = null, view = null, filters = null, colors = null, resetColors = false,
  save = true, fit = false, selectId = null
} = {}) {
  const previousCategories = new Set(categories);
  const previousMaxPrice = maxPriceAll;

  allPlaces = nextPlaces;
  categories = [...new Set(allPlaces.map(d => d.category))].sort((a, b) => a.localeCompare(b));
  maxPriceAll = d3.max(allPlaces, d => d.cost_twd) || 0;
  setPriceRange(maxPriceAll); // shared.js
  syncCategoryColors({ reset: resetColors || colors != null, preferred: colors });

  // Verdict rules start from the config values only when a bundle supplies them;
  // otherwise the visitor's own rules stay (with defaults for any new categories).
  if (rules != null) {
    state.enjoyableMin = clamp(CONFIG.enjoyableMin, 1, 5);
    state.cheapLimits = defaultCheapLimits();
    applyRulesMeta(rules);
  } else {
    const limits = {};
    for (const category of categories) {
      const old = toNumber(state.cheapLimits[category]);
      const fallback = CONFIG.cheapLimits[category] ?? CONFIG.cheapLimitDefault;
      limits[category] = clamp(Number.isFinite(old) ? old : fallback, 0, maxPriceAll);
    }
    state.cheapLimits = limits;
  }

  if (view != null) {
    state.colorBy = "category";
    state.sortBy = "verdict";
    state.chartTopN = 0;
    applyViewMeta(view);
  }

  if (filters != null) {
    applyFiltersMeta(filters);
  } else if (mode === "replace") {
    Object.assign(state, defaultFilters());
  } else {
    // Adding, editing or deleting: keep the visitor's filters, but make room for what changed
    state.categories = new Set([...state.categories].filter(category => categories.includes(category)));
    for (const category of categories) {
      if (!previousCategories.has(category)) state.categories.add(category);
    }
    state.maxPrice = state.maxPrice >= previousMaxPrice
      ? maxPriceAll
      : clamp(state.maxPrice, 0, maxPriceAll);
  }

  state.hoverId = null;
  state.selectedId = selectId != null && allPlaces.some(d => d.id === selectId) ? selectId : null;

  replaceMarkers(allPlaces); // map.js
  buildFilters();            // filters.js
  update();                  // main.js (drops a selected place that the filters hide)

  const selected = state.selectedId !== null && state.selectedId === selectId;
  if (fit) fitMapToPlaces(visiblePlaces()); // map.js
  if (selected) {
    focusOnMap(selectId); // map.js
    scrollListTo(selectId); // list.js
  }

  if (save) saveNow();
  return { selected };
}

// Append new places to the current ones (import "Add") or replace them all
function setPlaces(rows, { replace = true, preserveIds = false, allowEmpty = false, ...options } = {}) {
  const incoming = Array.isArray(rows) ? rows : [];
  if (incoming.length === 0 && !allowEmpty) return { ok: false, valid: 0, skipped: [], selected: false };

  const tagged = assignIds(incoming.map(row => ({ ...row })), preserveIds);
  const nextPlaces = replace ? tagged : [...allPlaces, ...tagged];
  const result = commitPlaces(nextPlaces, { ...options, mode: replace ? "replace" : "add" });
  return { ok: incoming.length > 0 || allowEmpty, valid: incoming.length, skipped: [], ...result };
}

// Load a saved bundle, project file or share-link data. Never saves by itself.
function applyBundle(bundle, { fit = true } = {}) {
  if (!bundle || typeof bundle !== "object" || !Array.isArray(bundle.places)) {
    return { ok: false, valid: 0, skipped: ["This file has no \"places\" list."], selected: false };
  }
  const { valid, skipped } = validateRows(bundle.places, { rowOffset: 0 });
  if (bundle.places.length > 0 && valid.length === 0) {
    return { ok: false, valid: 0, skipped, selected: false };
  }

  const result = setPlaces(valid, {
    replace: true, allowEmpty: true, preserveIds: true,
    rules: bundle.rules && typeof bundle.rules === "object" ? bundle.rules : {},
    view: bundle.view && typeof bundle.view === "object" ? bundle.view : {},
    filters: bundle.filters && typeof bundle.filters === "object" ? bundle.filters : null,
    colors: bundle.categoryColors && typeof bundle.categoryColors === "object" ? bundle.categoryColors : null,
    resetColors: true,
    save: false,
    fit
  });
  return { ...result, skipped };
}

// Everything needed to restore this map later: places, rules, view, filters and category colours
function buildBundle() {
  return {
    app: "taipei-travel-map",
    version: BUNDLE_VERSION,
    savedAt: new Date().toISOString(),
    places: allPlaces.map(d => ({
      id: d.id, name: d.name, category: d.category, lat: d.lat, lon: d.lon,
      cost_twd: d.cost_twd, enjoyment: d.enjoyment, note: d.note || "", maps_url: d.maps_url || ""
    })),
    rules: { enjoyableMin: state.enjoyableMin, cheapLimits: { ...state.cheapLimits } },
    view: { colorBy: state.colorBy, sortBy: state.sortBy, chartTopN: state.chartTopN },
    filters: {
      search: state.search,
      categories: [...state.categories],
      maxPrice: state.maxPrice,
      verdicts: [...state.verdicts]
    },
    categoryColors: { ...categoryColors }
  };
}

// ---------- Messages, toast, saved status and the notice bar ----------

function showMessage(selector, text) {
  const box = document.querySelector(selector);
  box.textContent = text;
  box.hidden = false;
}

function hideMessage(selector) {
  const box = document.querySelector(selector);
  box.textContent = "";
  box.hidden = true;
}

let toastTimer;
function toast(message) {
  const box = document.getElementById("toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("show"), 3400);
}

function updateStatus(label) {
  const count = `${allPlaces.length} place${allPlaces.length === 1 ? "" : "s"}`;
  document.getElementById("data-status").textContent = `${label} · ${count}`;
}

function renderNotice() {
  const notice = document.getElementById("notice");

  if (sharedView) {
    notice.hidden = false;
    notice.innerHTML =
      `<span><strong>Shared map — not saved in this browser yet.</strong> ` +
        (savedExists ? "The map already saved here has not been changed. " : "") +
        `Save it here to keep edits, or discard it and go back to ${savedExists ? "your saved map" : "the demo map"}.</span>` +
      `<span class="notice-actions">` +
        `<button type="button" class="primary" data-notice="save-shared">Save to this browser</button>` +
        `<button type="button" data-notice="discard-shared">Discard shared map</button>` +
      `</span>`;
    return;
  }

  if (storageFailed || !Store.available) {
    notice.hidden = false;
    notice.innerHTML =
      `<span><strong>This browser is not letting the page save.</strong> Changes will be lost when you close or reload this page. ` +
        `Use Save &amp; share to download a copy.</span>` +
      `<span class="notice-actions"><button type="button" data-notice="open-save">Save &amp; share</button></span>`;
    return;
  }

  notice.hidden = true;
  notice.innerHTML = "";
}

// Save straight away to this browser. Any data edit calls this, so it also leaves shared-view mode.
function saveNow() {
  if (sharedView) clearShareHash(); // so reloading won't reopen the old link over the saved copy
  sharedView = false;
  const ok = Store.save(buildBundle());
  storageFailed = !ok;
  if (ok) savedExists = true;
  updateStatus(ok ? "Saved in this browser" : "Not saved — browser storage unavailable");
  renderNotice();
  return ok;
}

// Filter and rule sliders change often, so wait a moment before saving them.
// A shared map being previewed is not saved until "Save to this browser" or a data edit.
const saveSoon = debounce(() => {
  if (sharedView) return;
  saveNow();
}, 350);

function discardShared() {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch { /* ignore */ }
  location.reload();
}

// ---------- Add, edit and delete a single place ----------

function addPlace(data) {
  const id = ++nextPlaceId;
  const place = { ...data, id };
  setPlaces([place], { replace: false, preserveIds: true, save: true, fit: false, selectId: id });
  const hidden = !visiblePlaces().some(d => d.id === id);
  toast(hidden ? `Added "${place.name}". It's hidden by your current filters.` : `Added "${place.name}".`);
}

function updatePlace(id, data) {
  if (!allPlaces.some(d => d.id === id)) return;
  const nextPlaces = allPlaces.map(d => (d.id === id ? { ...d, ...data, id } : d));
  commitPlaces(nextPlaces, { mode: "edit", save: true, fit: false, selectId: id });
  const hidden = !visiblePlaces().some(d => d.id === id);
  toast(hidden ? `Saved "${data.name}". It's hidden by your current filters.` : `Saved changes to "${data.name}".`);
}

function deletePlace(id) {
  const place = allPlaces.find(d => d.id === id);
  if (!place) return;
  if (!window.confirm(`Delete "${place.name}" from your map?`)) return;
  commitPlaces(allPlaces.filter(d => d.id !== id), { mode: "edit", save: true, fit: false, selectId: null });
  toast(`Deleted "${place.name}".`);
}

// ---------- Demo data and resets ----------

async function loadDemo({ save = false, fit = true } = {}) {
  hideMessage("#error");
  hideMessage("#warning");

  let rows;
  try {
    rows = await d3.csv(CONFIG.dataFile, d3.autoType);
  } catch (error) {
    console.error(error);
    setPlaces([], { replace: true, allowEmpty: true, rules: {}, view: {}, resetColors: true, save, fit: false });
    showMessage("#error", `Could not load ${CONFIG.dataFile}. If you opened index.html by double-clicking it, start a local server instead (see README), or use Import to add places.`);
    return false;
  }

  const { valid, skipped } = validateRows(rows);
  if (valid.length === 0) {
    setPlaces([], { replace: true, allowEmpty: true, rules: {}, view: {}, resetColors: true, save, fit: false });
    showMessage("#error", `No valid places were found in ${CONFIG.dataFile}. Check the data format in the README.`);
    if (skipped.length) showMessage("#warning", `Skipped rows: ${formatSkipped(skipped)}`);
    return false;
  }

  if (skipped.length) showMessage("#warning", `${skipped.length} row(s) in the data file were skipped: ${formatSkipped(skipped)}`);
  setPlaces(valid, { replace: true, rules: {}, view: {}, filters: null, resetColors: true, save, fit });
  return true;
}

async function resetToDemo() {
  if (!window.confirm("Replace the places and rules saved in this browser with the demo data? Download a copy first if you want to keep your current data.")) {
    return false;
  }
  const loaded = await loadDemo({ save: true, fit: true });
  if (loaded) toast("Demo data loaded.");
  return loaded;
}

function startEmpty() {
  if (!window.confirm("Clear all places and rules saved in this browser? Download a copy first if you want to keep them.")) {
    return false;
  }
  hideMessage("#error");
  hideMessage("#warning");
  setPlaces([], { replace: true, allowEmpty: true, rules: {}, view: {}, filters: null, resetColors: true, save: true, fit: false });
  toast("Started with an empty map. Add a place or import a file.");
  return true;
}

// ---------- Share links in the URL hash (#data=...) ----------

function readShareHash() {
  const match = location.hash.match(/(?:^#|&)data=([^&]+)/);
  if (!match) return null;
  if (typeof LZString === "undefined") {
    return { error: "The share-link library didn't load, so this link can't be opened. Check your internet connection and reload, or ask for the project file instead." };
  }
  try {
    const json = LZString.decompressFromEncodedURIComponent(match[1]);
    if (!json) throw new Error("empty link data");
    const bundle = JSON.parse(json);
    if (!bundle || typeof bundle !== "object" || !Array.isArray(bundle.places)) throw new Error("missing places");
    return { bundle };
  } catch (error) {
    console.warn("Could not read share link", error);
    return { error: "This share link is damaged or incomplete (some apps cut long links off). Ask for the project file or a fresh link instead." };
  }
}

function clearShareHash() {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch { /* ignore */ }
}

function skippedWarning(prefix, skipped) {
  return skipped?.length ? `${prefix}: ${formatSkipped(skipped)}` : "";
}

// ---------- Start-up ----------

async function init() {
  let startupWarning = "";

  // 1. A share link in the address wins for now, but never replaces the saved map by itself
  const shared = readShareHash();
  if (shared) {
    const result = shared.bundle ? applyBundle(shared.bundle, { fit: true }) : { ok: false };
    if (result.ok) {
      savedExists = Boolean(Store.load());
      sharedView = true;
      updateStatus("Shared map — not saved here");
      renderNotice();
      const warning = skippedWarning("Some places in this share link were skipped", result.skipped);
      if (warning) showMessage("#warning", warning);
      if (!Store.welcomeSeen()) openWelcome(); // welcome.js
      return;
    }

    clearShareHash();
    startupWarning = shared.error || "This share link has no usable places. Showing the map saved in this browser (or the demo map) instead.";
  }

  // 2. Places saved in this browser
  const saved = Store.load();
  if (saved) {
    const result = applyBundle(saved, { fit: true });
    if (result.ok) {
      savedExists = true;
      updateStatus("Loaded from this browser");
      renderNotice();
      const warning = startupWarning || skippedWarning("Some saved places could not be read and were skipped", result.skipped);
      if (warning) showMessage("#warning", warning);
      if (!Store.welcomeSeen()) openWelcome();
      return;
    }
    Store.clear();
    startupWarning = startupWarning || "The saved data in this browser could not be read, so the demo map is shown instead.";
  } else if (Store.corrupt) {
    startupWarning = startupWarning || "The saved data in this browser could not be read, so the demo map is shown instead.";
  }

  // 3. First visit (or reset): the demo data from data/places.csv
  const loaded = await loadDemo({ save: false, fit: true });
  updateStatus(loaded ? "Demo data loaded" : "No places loaded");
  renderNotice();
  if (startupWarning && loaded) showMessage("#warning", startupWarning);
  if (!Store.welcomeSeen()) openWelcome();
}

// ---------- Wiring and start ----------

function wireDialogs() {
  document.addEventListener("click", event => {
    const closer = event.target.closest("[data-close-dialog]");
    if (closer) {
      closer.closest("dialog")?.close();
      return;
    }

    const button = event.target.closest("#add-place, #import-data, #save-share, #help");
    if (!button) return;
    if (button.id === "add-place") openPlaceDialog();       // editor.js
    else if (button.id === "import-data") openImportDialog(); // import.js
    else if (button.id === "save-share") openSaveDialog();   // save.js
    else if (button.id === "help") openWelcome();            // welcome.js
  });

  // Clicking the dark backdrop around a dialog closes it
  document.querySelectorAll("dialog.dialog").forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
  });

  document.getElementById("notice").addEventListener("click", event => {
    const action = event.target.closest("[data-notice]")?.dataset.notice;
    if (action === "save-shared") {
      if (saveNow()) toast("Saved this shared map to this browser.");
      else toast("Could not save: this browser blocked storage. Use Save & share to download a copy instead.");
    } else if (action === "discard-shared") {
      discardShared();
    } else if (action === "open-save") {
      openSaveDialog(); // save.js
    }
  });
}

window.addEventListener("resize", debounce(() => drawChart(allPlaces, visiblePlaces()), 150));

wireDialogs();
init();
