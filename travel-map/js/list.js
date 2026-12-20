// list.js: the list of places beside the map.
// Click a place to find it on the map; hover to highlight it on the map and chart.

const SORTS = {
  verdict:   (a, b) => verdictRank(a) - verdictRank(b) || b.enjoyment - a.enjoyment || a.cost_twd - b.cost_twd,
  enjoyment: (a, b) => b.enjoyment - a.enjoyment || a.cost_twd - b.cost_twd,
  cheapest:  (a, b) => a.cost_twd - b.cost_twd || b.enjoyment - a.enjoyment,
  priciest:  (a, b) => b.cost_twd - a.cost_twd || b.enjoyment - a.enjoyment,
  name:      (a, b) => a.name.localeCompare(b.name)
};

function verdictRank(d) {
  return CONFIG.verdicts.findIndex(v => v.key === d.verdict);
}

const listElement = document.getElementById("place-list");

// Used by the list and by the chart's Top N view
function sortedPlaces(places) {
  return [...places].sort(SORTS[state.sortBy] || SORTS.verdict);
}

// On phones the list shows this many places, with a "Show all" button (see style.css)
const PHONE_LIST_LIMIT = 8;
let listExpanded = false;

function drawList(places) {
  if (allPlaces.length === 0) { // main.js
    listElement.innerHTML =
      `<li class="empty">${escapeHtml(t("list.emptyNoPlaces"))}<br>` +
      `<button type="button" class="link-button" data-action="add">${escapeHtml(t("common.addPlace"))}</button> ` +
      `${escapeHtml(t("list.or"))} ` +
      `<button type="button" class="link-button" data-action="import">${escapeHtml(t("list.importFile"))}</button></li>`;
    return;
  }
  if (places.length === 0) {
    listElement.innerHTML =
      `<li class="empty">${escapeHtml(t("list.emptyNoMatch"))}<br>` +
      `<button type="button" class="link-button" data-action="reset">${escapeHtml(t("filters.resetFilters"))}</button></li>`;
    return;
  }

  const sorted = sortedPlaces(places);

  listElement.classList.toggle("collapsed", !listExpanded);
  const moreButton = sorted.length > PHONE_LIST_LIMIT
    ? `<li class="more"><button type="button" data-action="${listExpanded ? "less" : "more"}">` +
      `${escapeHtml(listExpanded ? t("list.showFewer") : t("list.showAll", { count: sorted.length }))}</button></li>`
    : "";

  listElement.innerHTML = sorted.map(d => {
    const selected = d.id === state.selectedId;
    return `<li class="place${selected ? " is-selected" : ""}" data-id="${d.id}" tabindex="0"` +
      `${selected ? ' aria-current="true"' : ""}>` +
      `<div class="place-symbol">${symbolSvg(d.enjoyment, colorOf(d), radiusForPrice(d.cost_twd) * 0.8, false, d.cost_twd)}</div>` +
      `<div>` +
        `<div class="place-top"><span class="place-name">${escapeHtml(d.name)}</span>` +
          `<span class="place-price">${formatCost(d.cost_twd)}</span></div>` +
        `<div class="place-meta">${escapeHtml(d.category)}` +
          `<span class="stars" title="${enjoymentText(d.enjoyment)}">${starsText(d.enjoyment)}</span>` +
          verdictBadge(d.verdict) + `</div>` +
        (d.note ? `<p class="place-note">${escapeHtml(d.note)}</p>` : "") +
        linksHtml(d, { edit: true }) +
      `</div>` +
    `</li>`;
  }).join("") + moreButton;
}

// Clicks, keys and hovering are handled once for the whole list
listElement.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  if (editButton) {
    openPlaceDialog(Number(editButton.dataset.edit)); // editor.js
    return;
  }
  if (event.target.closest("a")) return; // links open Google Maps; don't select

  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "reset") {
    resetFilters(); // filters.js
    return;
  }
  if (action === "add") {
    openPlaceDialog(); // editor.js
    return;
  }
  if (action === "import") {
    openImportDialog(); // import.js
    return;
  }
  if (action === "more" || action === "less") {
    listExpanded = action === "more";
    drawList(visiblePlaces()); // main.js
    return;
  }

  const item = event.target.closest(".place");
  if (item) selectPlace(Number(item.dataset.id), "list"); // main.js
});

listElement.addEventListener("keydown", event => {
  const item = event.target.closest(".place");
  if (item && event.target === item && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    selectPlace(Number(item.dataset.id), "list");
  }
});

listElement.addEventListener("mouseover", event => {
  const item = event.target.closest(".place");
  setHover(item ? Number(item.dataset.id) : null); // main.js
});
listElement.addEventListener("mouseleave", () => setHover(null));

function highlightListItem(id, on) {
  const item = listElement.querySelector(`.place[data-id="${id}"]`);
  if (item) item.classList.toggle("is-hover", on);
}

// Scroll the list (not the page) so the selected place is visible
function scrollListTo(id) {
  const item = listElement.querySelector(`.place[data-id="${id}"]`);
  if (!item || listElement.scrollHeight <= listElement.clientHeight) return;

  const listBox = listElement.getBoundingClientRect();
  const itemBox = item.getBoundingClientRect();
  if (itemBox.top < listBox.top || itemBox.bottom > listBox.bottom) {
    listElement.scrollTo({
      top: listElement.scrollTop + itemBox.top - listBox.top - 8,
      behavior: reduceMotion ? "auto" : "smooth" // reduceMotion is in map.js
    });
  }
}
