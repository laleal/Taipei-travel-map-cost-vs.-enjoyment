// filters.js: the controls in the sidebar.
// Each control changes `state` (main.js) and calls update().
// syncControls() does the opposite: it makes every control show what's in `state`.

// One-click views. Each starts from "no filters" and then changes something.
// Labels are functions so they follow the language button.
const QUICK_VIEWS = [
  { key: "all", label: () => t("quick.all"), apply: () => {} },
  { key: "free", label: () => t("quick.free"), apply: f => { f.maxPrice = 0; } },
  { key: "great", label: () => verdictLabel(verdictInfo("great")), apply: f => { f.verdicts = new Set(["great"]); } },
  { key: "enjoyable", label: () => t("quick.enjoyable"), apply: f => { f.verdicts = new Set(["great", "splurge"]); } }
];

function buildFilters() {
  // Clear the parts that depend on the data, so this can run again after an import
  for (const id of ["#quick-views", "#verdict-filter", "#category-filter", "#cheap-limits"]) {
    d3.select(id).selectAll("*").remove();
  }

  // Quick views
  d3.select("#quick-views")
    .selectAll("button")
    .data(QUICK_VIEWS)
    .join("button")
    .attr("type", "button")
    .attr("class", "chip")
    .text(view => view.label())
    .on("click", (event, view) => {
      Object.assign(state, defaultFilters()); // main.js
      view.apply(state);
      update();
      saveSoon(); // main.js
    });

  // Search
  d3.select("#search").on("input", function () {
    state.search = this.value;
    update();
    saveSoon(); // main.js
  });

  // Verdict checkboxes
  const verdictRows = d3.select("#verdict-filter")
    .selectAll("label")
    .data(CONFIG.verdicts)
    .join("label")
    .attr("class", "check");
  verdictRows.append("input")
    .attr("type", "checkbox")
    .on("change", function (event, v) {
      toggleInSet(state.verdicts, v.key, this.checked);
      update();
      saveSoon(); // main.js
    });
  verdictRows.append("span").attr("class", "swatch").style("background", v => v.color);
  const verdictText = verdictRows.append("span").attr("class", "check-text");
  verdictText.append("span").text(v => verdictLabel(v));
  verdictText.append("small").text(v => verdictHint(v));
  verdictRows.append("span").attr("class", "n");

  // Category checkboxes
  const categoryRows = d3.select("#category-filter")
    .selectAll("label")
    .data(categories) // main.js
    .join("label")
    .attr("class", "check");
  categoryRows.append("input")
    .attr("type", "checkbox")
    .on("change", function (event, category) {
      toggleInSet(state.categories, category, this.checked);
      update();
      saveSoon(); // main.js
    });
  categoryRows.append("span").attr("class", "swatch").style("background", c => categoryColor(c));
  categoryRows.append("span").attr("class", "check-text").text(c => c);
  categoryRows.append("span").attr("class", "n");

  // Max price
  d3.select("#max-price")
    .attr("max", maxPriceAll) // main.js
    .on("input", function () {
      state.maxPrice = Number(this.value);
      update();
      saveSoon(); // main.js
    });

  // Verdict rules: what counts as enjoyable...
  d3.select("#enjoyable-min").on("input", function () {
    state.enjoyableMin = Number(this.value);
    update();
    saveSoon(); // main.js: remember the rule in this browser
  });

  // ...and what counts as cheap, one slider per category
  const cheapRows = d3.select("#cheap-limits")
    .selectAll("div")
    .data(categories)
    .join("div")
    .attr("class", "cheap-row");
  cheapRows.append("label")
    .attr("for", (c, i) => `cheap-${i}`)
    .html(c => `<span class="swatch" style="background:${categoryColor(c)}"></span>${escapeHtml(c)}`);
  cheapRows.append("output").attr("for", (c, i) => `cheap-${i}`);
  cheapRows.append("input")
    .attr("type", "range")
    .attr("id", (c, i) => `cheap-${i}`)
    .attr("min", 0)
    .attr("max", maxPriceAll)
    .attr("step", 10)
    .on("input", function (event, category) {
      state.cheapLimits[category] = Number(this.value);
      update();
      saveSoon(); // main.js
    });

  // Colour by category or verdict (the switch above the map)
  d3.selectAll("#color-by button").on("click", function () {
    state.colorBy = this.dataset.mode;
    update();
    saveSoon(); // main.js
  });

  // Sorting the list
  d3.select("#sort").on("change", function () {
    state.sortBy = this.value;
    update();
    saveSoon(); // main.js
  });

  // Chart: show only the top N places (blank = all)
  d3.select("#chart-top-n").on("input", function () {
    const n = Number(this.value);
    state.chartTopN = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    drawChart(allPlaces, visiblePlaces()); // chart.js, main.js
    saveSoon(); // main.js
  });

  // Reset buttons
  d3.select("#reset-filters").on("click", resetFilters);
  d3.select("#reset-rules").on("click", () => {
    state.enjoyableMin = CONFIG.enjoyableMin;
    state.cheapLimits = defaultCheapLimits(); // main.js
    update();
    saveSoon(); // main.js
  });
}

// Make every control show what's in `state`. `counts` are the numbers shown next to each checkbox.
function syncControls(counts) {
  const active = activeQuickView();
  d3.selectAll("#quick-views .chip").attr("aria-pressed", view => String(view.key === active));

  const search = document.getElementById("search");
  if (search.value !== state.search) search.value = state.search;

  d3.selectAll("#verdict-filter .check")
    .classed("empty", v => !counts.verdict[v.key])
    .call(rows => rows.select("input").property("checked", v => state.verdicts.has(v.key)))
    .call(rows => rows.select(".n").text(v => counts.verdict[v.key] || 0));

  d3.selectAll("#category-filter .check")
    .classed("empty", c => !counts.category[c])
    .call(rows => rows.select("input").property("checked", c => state.categories.has(c)))
    .call(rows => rows.select(".n").text(c => counts.category[c] || 0));

  d3.select("#max-price").property("value", state.maxPrice);
  d3.select("#max-price-value").text(formatCost(state.maxPrice));

  d3.select("#enjoyable-min").property("value", state.enjoyableMin);
  d3.select("#enjoyable-min-value")
    .html(`<span class="stars">${starsText(state.enjoyableMin)}</span>${enjoymentText(state.enjoyableMin)}`);

  // How many places get each verdict with the current rules (and filters)
  d3.select("#verdict-summary").html(CONFIG.verdicts
    .map(v => `<span class="badge" style="--c:${v.color}">${escapeHtml(t("rules.summaryItem", { verdict: verdictLabel(v), count: counts.verdict[v.key] || 0 }))}</span>`)
    .join(""));

  d3.selectAll("#cheap-limits .cheap-row").each(function (category) {
    const row = d3.select(this);
    row.select("input").property("value", cheapLimitFor(category));
    row.select("output").text(formatCost(cheapLimitFor(category)));
  });

  d3.selectAll("#color-by button").attr("aria-pressed", function () {
    return String(this.dataset.mode === state.colorBy);
  });

  d3.select("#sort").property("value", state.sortBy);
  d3.select("#chart-top-n").property("value", state.chartTopN > 0 ? state.chartTopN : "");
}

// Which quick view (if any) matches the current filters
function activeQuickView() {
  const match = QUICK_VIEWS.find(view => {
    const filters = defaultFilters();
    view.apply(filters);
    return filters.search === state.search &&
           filters.maxPrice === state.maxPrice &&
           sameSet(filters.categories, state.categories) &&
           sameSet(filters.verdicts, state.verdicts);
  });
  return match ? match.key : null;
}

function resetFilters() {
  Object.assign(state, defaultFilters());
  update();
  saveSoon(); // main.js
}

function toggleInSet(set, value, on) {
  if (on) set.add(value);
  else set.delete(value);
}

function sameSet(a, b) {
  return a.size === b.size && [...a].every(value => b.has(value));
}
