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
let status = { key: "status.none", vars: null }; // what the status line says (re-rendered when the language changes)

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
    return CONFIG.verdicts.map(v => ({ label: verdictLabel(v), color: v.color, matches: d => d.verdict === v.key }));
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
  d3.select("#count").text(t("count.showing", { shown: visible.length, total: allPlaces.length }));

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
// Fallback colours for categories that have no entry in CONFIG.defaultCategoryColors.
const CATEGORY_PALETTE = [
  "#2f6fed", "#0f9d8a", "#d97706", "#8b5cf6", "#db2777", "#059669",
  "#dc2626", "#0891b2", "#65a30d", "#7c3aed", "#b45309", "#e11d48"
];
// Colours this app assigned automatically before the palette change. Saved maps that still
// use one of them move to the new default for their category; custom colours stay untouched.
const OLD_AUTO_COLORS = new Set(CATEGORY_PALETTE);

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

// Skipped rows are kept as small objects, so their message can be shown in the current language.
function skippedRowText(item) {
  if (typeof item === "string") return item;
  if (item.messageKey) return t(item.messageKey);
  if (item.notPlace) return t("validate.notPlace", { row: item.row });
  const where = item.name
    ? t("validate.rowWithName", { row: item.row, name: item.name })
    : t("validate.row", { row: item.row });
  const problems = item.problems.map(problem => t(problem.key, problem.vars)).join(t("common.listSep"));
  return t("validate.skippedRow", { row: where, problems });
}

// Check each row, keep the good ones, and say why the others were skipped.
function validateRows(rows, { rowOffset = 1 } = {}) {
  const valid = [];
  const skipped = [];
  if (!Array.isArray(rows)) return { valid, skipped };

  rows.forEach((raw, index) => {
    const rowNumber = index + 1 + rowOffset;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      skipped.push({ row: rowNumber, notPlace: true });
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
    if (!name) problems.push({ key: "validate.missingName" });
    if (!category) problems.push({ key: "validate.missingCategory" });
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) problems.push({ key: "validate.latRange" });
    if (!Number.isFinite(lon) || Math.abs(lon) > 180) problems.push({ key: "validate.lonRange" });
    if (!Number.isFinite(cost) || cost < 0) problems.push({ key: "validate.costRange" });
    if (!Number.isFinite(enjoyment) || enjoyment < 1 || enjoyment > 5) problems.push({ key: "validate.enjoymentRange" });
    if (problems.length) {
      skipped.push({ row: rowNumber, name, problems });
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
  const shown = items.slice(0, 4).map(skippedRowText);
  if (items.length > 4) shown.push(t("validate.more", { count: items.length - 4 }));
  return shown.join(t("common.listSep"));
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
function nextCategoryColor(category, assigned) {
  const used = new Set(Object.values(assigned));
  const preferred = CONFIG.defaultCategoryColors && CONFIG.defaultCategoryColors[category];
  if (preferred && !used.has(preferred)) return preferred;
  return CATEGORY_PALETTE.find(color => !used.has(color)) ||
    d3.hsl((Object.keys(assigned).length * 137.508) % 360, 0.58, 0.46).formatHex();
}

// Older saved maps stored the colours the app picked automatically. Move those to the new
// defaults once, so returning visitors see the same palette as new visitors.
function migrateCategoryColor(category, color) {
  const preferred = CONFIG.defaultCategoryColors && CONFIG.defaultCategoryColors[category];
  if (!preferred || typeof color !== "string") return color;
  return OLD_AUTO_COLORS.has(color.trim().toLowerCase()) ? preferred : color;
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
    const candidate = wanted[category] && migrateCategoryColor(category, wanted[category]);
    if (candidate && !Object.values(next).includes(candidate)) next[category] = candidate;
  }
  for (const category of categories) {
    if (!next[category]) next[category] = nextCategoryColor(category, next);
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
    return { ok: false, valid: 0, skipped: [{ messageKey: "validate.noPlacesList" }], selected: false };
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

// `text` can be a function: it is called again when the visitor changes language.
const messageResolvers = {};

function showMessage(selector, text) {
  const box = document.querySelector(selector);
  const resolve = () => (typeof text === "function" ? text() : text);
  messageResolvers[selector] = resolve;
  box.textContent = resolve();
  box.hidden = false;
}

function hideMessage(selector) {
  const box = document.querySelector(selector);
  delete messageResolvers[selector];
  box.textContent = "";
  box.hidden = true;
}

function refreshMessages() {
  for (const [selector, resolve] of Object.entries(messageResolvers)) {
    const box = document.querySelector(selector);
    box.textContent = resolve();
    box.hidden = false;
  }
}

let toastTimer;
function toast(message) {
  const box = document.getElementById("toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("show"), 3400);
}

function updateStatus(key, vars = null) {
  status = { key, vars };
  renderStatus();
}

function renderStatus() {
  const parts = [t(status.key, status.vars)];
  if (status.key !== "status.none") parts.push(t("common.placeCount", { count: allPlaces.length }));
  document.getElementById("data-status").textContent = parts.join(" · ");
}

function renderNotice() {
  const notice = document.getElementById("notice");

  if (sharedView) {
    notice.hidden = false;
    notice.innerHTML =
      `<span><strong>${escapeHtml(t("notice.sharedTitle"))}</strong> ` +
        `${escapeHtml(t(savedExists ? "notice.sharedBodySaved" : "notice.sharedBodyNoSaved"))}</span>` +
      `<span class="notice-actions">` +
        `<button type="button" class="primary" data-notice="save-shared">${escapeHtml(t("notice.saveShared"))}</button>` +
        `<button type="button" data-notice="discard-shared">${escapeHtml(t("notice.discardShared"))}</button>` +
      `</span>`;
    return;
  }

  if (storageFailed || !Store.available) {
    notice.hidden = false;
    notice.innerHTML =
      `<span><strong>${escapeHtml(t("notice.storageTitle"))}</strong> ${escapeHtml(t("notice.storageBody"))}</span>` +
      `<span class="notice-actions"><button type="button" data-notice="open-save">${escapeHtml(t("notice.openSave"))}</button></span>`;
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
  updateStatus(ok ? "status.saved" : "status.notSaved");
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
  toast(t(hidden ? "toast.addedHidden" : "toast.added", { name: place.name }));
}

function updatePlace(id, data) {
  if (!allPlaces.some(d => d.id === id)) return;
  const nextPlaces = allPlaces.map(d => (d.id === id ? { ...d, ...data, id } : d));
  commitPlaces(nextPlaces, { mode: "edit", save: true, fit: false, selectId: id });
  const hidden = !visiblePlaces().some(d => d.id === id);
  toast(t(hidden ? "toast.savedHidden" : "toast.saved", { name: data.name }));
}

function deletePlace(id) {
  const place = allPlaces.find(d => d.id === id);
  if (!place) return;
  if (!window.confirm(t("confirm.deletePlace", { name: place.name }))) return;
  commitPlaces(allPlaces.filter(d => d.id !== id), { mode: "edit", save: true, fit: false, selectId: null });
  toast(t("toast.deleted", { name: place.name }));
}

// ---------- Demo data, empty start and resets ----------

async function loadDemo({ save = false, fit = true } = {}) {
  hideMessage("#error");
  hideMessage("#warning");

  let rows;
  try {
    rows = await d3.csv(CONFIG.dataFile, d3.autoType);
  } catch (error) {
    console.error(error);
    // save: false, so a failed demo load never overwrites what is saved in this browser
    setPlaces([], { replace: true, allowEmpty: true, rules: {}, view: {}, resetColors: true, save: false, fit: false });
    updateStatus("status.none");
    showMessage("#error", () => t("error.loadDemo", { file: CONFIG.dataFile }));
    return false;
  }

  const { valid, skipped } = validateRows(rows);
  if (valid.length === 0) {
    setPlaces([], { replace: true, allowEmpty: true, rules: {}, view: {}, resetColors: true, save: false, fit: false });
    updateStatus("status.none");
    showMessage("#error", () => t("error.noValidDemo", { file: CONFIG.dataFile }));
    if (skipped.length) showMessage("#warning", () => t("warning.skippedRows", { count: skipped.length, details: formatSkipped(skipped) }));
    return false;
  }

  if (skipped.length) showMessage("#warning", () => t("warning.skippedRows", { count: skipped.length, details: formatSkipped(skipped) }));
  setPlaces(valid, { replace: true, rules: {}, view: {}, filters: null, resetColors: true, save, fit });
  return true;
}

async function resetToDemo() {
  if (!window.confirm(t("confirm.resetDemo"))) return false;
  const loaded = await loadDemo({ save: true, fit: true });
  if (loaded) {
    updateStatus("status.demo");
    toast(t("toast.demoLoaded"));
  }
  return loaded;
}

// confirm: false is used by the first-run choice, which is already an explicit decision.
function startEmpty({ confirm = true } = {}) {
  if (confirm && !window.confirm(t("confirm.startEmpty"))) return false;
  hideMessage("#error");
  hideMessage("#warning");
  setPlaces([], { replace: true, allowEmpty: true, rules: {}, view: {}, filters: null, resetColors: true, save: true, fit: false });
  toast(t("toast.emptyMap"));
  return true;
}

// ---------- Share links in the URL hash (#data=...) ----------

function readShareHash() {
  const match = location.hash.match(/(?:^#|&)data=([^&]+)/);
  if (!match) return null;
  if (typeof LZString === "undefined") {
    return { error: "error.shareLib" };
  }
  try {
    const json = LZString.decompressFromEncodedURIComponent(match[1]);
    if (!json) throw new Error("empty link data");
    const bundle = JSON.parse(json);
    if (!bundle || typeof bundle !== "object" || !Array.isArray(bundle.places)) throw new Error("missing places");
    return { bundle };
  } catch (error) {
    console.warn("Could not read share link", error);
    return { error: "error.shareDamaged" };
  }
}

function clearShareHash() {
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch { /* ignore */ }
}

function skippedWarning(key, skipped) {
  return skipped?.length ? () => t(key, { details: formatSkipped(skipped) }) : null;
}

function showWarning(warning) {
  if (warning) showMessage("#warning", warning);
}

// ---------- Language and theme controls ----------

function setupLanguageControls() {
  const select = document.getElementById("language-select");
  select.replaceChildren(...I18N.languages().map(({ code, name }) => new Option(name, code)));
  select.value = I18N.lang;
  select.addEventListener("change", () => {
    if (!I18N.setLanguage(select.value)) {
      select.value = I18N.lang;
      return;
    }
    refreshLanguage();
  });
  document.getElementById("theme-toggle").addEventListener("click", () => Theme.toggle());
}

// Redraw everything that has text or colours, after the language or theme changes.
function refreshLanguage() {
  I18N.applyStatic();
  document.getElementById("language-select").value = I18N.lang;
  refreshPlaceDialogLabels(); // editor.js
  refreshGeocodeNotices();    // editor.js
  refreshImportDialog();      // import.js
  refreshSaveDialog();        // save.js
  refreshMessages();
  renderNotice();
  renderStatus();
  buildFilters();             // filters.js (labels are made in the current language)
  update();
  refreshOpenPopups();        // map.js (an open popup shows the new language)
  basemap.setLanguage();      // map.js (vector map labels)
  if (pickBasemap) pickBasemap.setLanguage(); // editor.js
  Theme.updateButton();
}

// ---------- Start-up ----------

let startChoiceMade = false; // true once the first-run visitor picks demo or empty

function openStartDialog() {
  startChoiceMade = false;
  const dialog = document.getElementById("start-dialog");
  if (!dialog.open) dialog.showModal();
}

async function init() {
  I18N.init();
  Theme.init();
  setupLanguageControls();
  refreshLanguage();

  let startupWarning = null; // a function returning the warning text, or null

  // 1. A share link in the address wins for now, but never replaces the saved map by itself
  const shared = readShareHash();
  if (shared) {
    const result = shared.bundle ? applyBundle(shared.bundle, { fit: true }) : { ok: false };
    if (result.ok) {
      savedExists = Boolean(Store.load());
      sharedView = true;
      updateStatus("status.shared");
      renderNotice();
      showWarning(skippedWarning("warning.sharedSkipped", result.skipped));
      if (!Store.welcomeSeen()) openWelcome(); // welcome.js
      return;
    }

    clearShareHash();
    startupWarning = () => t(shared.error || "warning.shareUnusable");
  }

  // 2. Places saved in this browser
  const saved = Store.load();
  if (saved) {
    const result = applyBundle(saved, { fit: true });
    if (result.ok) {
      savedExists = true;
      updateStatus("status.loaded");
      renderNotice();
      showWarning(startupWarning || skippedWarning("warning.savedSkipped", result.skipped));
      if (!Store.welcomeSeen()) openWelcome();
      return;
    }
    Store.clear();
    startupWarning = startupWarning || (() => t("warning.savedUnreadable"));
  } else if (Store.corrupt) {
    startupWarning = startupWarning || (() => t("warning.savedUnreadable"));
  }

  // 3. No usable saved data (first visit, cleared, or unreadable): let the visitor choose.
  // The choice is remembered on the next visit because it is saved in this browser.
  updateStatus("status.none");
  renderNotice();
  showWarning(startupWarning);
  openStartDialog();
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

  // Clicking the dark backdrop around a dialog closes it (except the first-run choice)
  document.querySelectorAll("dialog.dialog").forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target === dialog && dialog.id !== "start-dialog") dialog.close();
    });
  });

  // The first-run choice has no close button and must not be dismissed by Escape or a backdrop click.
  // A page that has not been clicked yet may let Escape close a dialog anyway, so if that happens
  // before a choice is made, open it again.
  const startDialog = document.getElementById("start-dialog");
  startDialog.addEventListener("cancel", event => event.preventDefault());
  startDialog.addEventListener("close", () => {
    if (!startChoiceMade) startDialog.showModal();
  });

  document.getElementById("first-demo").addEventListener("click", async event => {
    const button = event.currentTarget;
    if (button.disabled) return;
    button.disabled = true;
    Store.markWelcomeSeen();
    const loaded = await loadDemo({ save: true, fit: true });
    button.disabled = false;
    startChoiceMade = true;
    if (startDialog.open) startDialog.close();
    if (loaded) {
      updateStatus("status.demo");
      toast(t("toast.demoLoaded"));
    }
  });

  document.getElementById("first-empty").addEventListener("click", () => {
    Store.markWelcomeSeen();
    startChoiceMade = true;
    if (startDialog.open) startDialog.close();
    startEmpty({ confirm: false });
  });

  document.getElementById("notice").addEventListener("click", event => {
    const action = event.target.closest("[data-notice]")?.dataset.notice;
    if (action === "save-shared") {
      if (saveNow()) toast(t("toast.sharedSaved"));
      else toast(t("toast.sharedSaveFailed"));
    } else if (action === "discard-shared") {
      discardShared();
    } else if (action === "open-save") {
      openSaveDialog(); // save.js
    }
  });
}

// Files that draw with inline colours (chart, map symbols) redraw when light/dark changes.
Theme.onChange(() => update());

window.addEventListener("resize", debounce(() => drawChart(allPlaces, visiblePlaces()), 150));

wireDialogs();
init();
