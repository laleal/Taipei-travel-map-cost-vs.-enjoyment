// main.js: loads the data, keeps track of what is filtered and selected (`state`),
// works out each place's verdict, and redraws the map, list and chart whenever something changes.

const REQUIRED_COLUMNS = ["name", "category", "lat", "lon", "cost_twd", "enjoyment"];

let allPlaces = [];
let categories = [];
let maxPriceAll = 0;
let categoryColor = () => "#888";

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
  selectedId: null,
  hoverId: null
};

// ---------- Verdicts ----------

function cheapLimitFor(category) {
  return state.cheapLimits[category] ?? CONFIG.cheapLimits[category] ?? CONFIG.cheapLimitDefault;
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
  return Object.fromEntries(categories.map(c => [c, CONFIG.cheapLimits[c] ?? CONFIG.cheapLimitDefault]));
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
    if (id !== null && source !== "map") focusOnMap(id);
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

// ---------- Load the data, check it, then start ----------

d3.csv(CONFIG.dataFile, d3.autoType) // autoType turns "350" into the number 350
  .then(start, loadFailed)
  .catch(error => {
    console.error(error);
    showMessage("#error", `Something went wrong while drawing the page: ${error.message}`);
  });

function start(rows) {
  const missing = REQUIRED_COLUMNS.filter(column => !rows.columns.includes(column));
  if (missing.length > 0) {
    showMessage("#error",
      `${CONFIG.dataFile} is missing the column(s): ${missing.join(", ")}. ` +
      `Its first line should start with: ${REQUIRED_COLUMNS.join(",")}`);
    return;
  }

  const { valid, skipped } = checkRows(rows);
  if (valid.length === 0) {
    showMessage("#error", `No usable rows in ${CONFIG.dataFile}. Check the values against the README.`);
    return;
  }
  if (skipped.length > 0) {
    const list = skipped.slice(0, 10).join(", ") + (skipped.length > 10 ? ", …" : "");
    showMessage("#warning",
      `Skipped ${skipped.length} row(s) in ${CONFIG.dataFile} with missing or invalid values: ${list}`);
  }

  allPlaces = valid.map((d, i) => ({ ...d, id: i }));
  categories = Array.from(new Set(allPlaces.map(d => d.category))).sort();

  const palette = categories.length <= 10
    ? d3.schemeTableau10
    : d3.quantize(d3.interpolateSinebow, categories.length + 1); // more colours if needed
  const categoryScale = d3.scaleOrdinal(categories, palette);
  categoryColor = category => categoryScale(category);

  maxPriceAll = Math.ceil(d3.max(allPlaces, d => d.cost_twd) / 10) * 10;
  setPriceRange(maxPriceAll); // shared.js

  Object.assign(state, defaultFilters());
  state.cheapLimits = defaultCheapLimits();

  createMarkers(allPlaces);  // map.js
  buildFilters();            // filters.js
  update();
  fitMapToPlaces(allPlaces); // map.js
  redrawChartOnResize();
}

function loadFailed(error) {
  console.error(error);
  const tip = location.protocol === "file:"
    ? "Browsers block this when you open index.html by double-clicking it. " +
      "Use VS Code's Live Server (the Go Live button), python -m http.server, or the GitHub Pages site instead."
    : "Check that the file exists in the data folder.";
  showMessage("#error", `Couldn't load ${CONFIG.dataFile}. ${tip}`);
}

// Keep only rows with everything the map and chart need; note the others
function checkRows(rows) {
  const valid = [];
  const skipped = [];

  rows.forEach((d, i) => {
    const ok =
      d.name != null && d.category != null &&
      Number.isFinite(d.lat) && Math.abs(d.lat) <= 90 &&
      Number.isFinite(d.lon) && Math.abs(d.lon) <= 180 &&
      Number.isFinite(d.cost_twd) && d.cost_twd >= 0 &&
      Number.isFinite(d.enjoyment) && d.enjoyment >= 1 && d.enjoyment <= 5;

    if (ok) {
      valid.push({
        name: String(d.name),
        category: String(d.category),
        lat: d.lat,
        lon: d.lon,
        cost_twd: d.cost_twd,
        enjoyment: d.enjoyment,
        note: d.note == null ? "" : String(d.note),            // optional column
        maps_url: d.maps_url == null ? "" : String(d.maps_url) // optional column
      });
    } else {
      // +2: one for the header line, one because spreadsheets count from 1
      skipped.push(`line ${i + 2}${d.name != null ? ` (${d.name})` : ""}`);
    }
  });

  return { valid, skipped };
}

function showMessage(selector, text) {
  d3.select(selector).attr("hidden", null).text(text);
}

// Redraw the chart when its width changes (window resized, phone rotated)
function redrawChartOnResize() {
  let lastWidth = chartElement.clientWidth; // chart.js
  const resizeObserver = new ResizeObserver(() => {
    const width = chartElement.clientWidth;
    if (width !== lastWidth) {
      lastWidth = width;
      drawChart(allPlaces, visiblePlaces());
    }
  });
  resizeObserver.observe(chartElement);
}
