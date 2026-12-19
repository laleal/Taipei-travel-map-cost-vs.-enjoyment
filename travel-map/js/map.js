// map.js: the Leaflet map.
// Each place is a symbol: size = price, fill level = enjoyment, colour = category or verdict.
// main.js calls createMarkers() once, then drawMap() and drawMapLegend() after every change.

const map = L.map("map", {
  scrollWheelZoom: false, // turned on once the map is clicked (see below)
  zoomSnap: 0.25          // lets "Zoom to results" fit the places snugly
}).setView(CONFIG.mapCenter, CONFIG.mapZoom);

L.tileLayer(CONFIG.tileUrl, { attribution: CONFIG.tileAttribution, maxZoom: 19 }).addTo(map);

// Scrolling down the page shouldn't zoom the map by accident:
// the scroll wheel only zooms after you click the map, and stops again when you click elsewhere.
map.on("focus", () => map.scrollWheelZoom.enable());
map.on("blur", () => map.scrollWheelZoom.disable());

const markerLayer = L.layerGroup().addTo(map);
const markers = new Map(); // place id → its marker
let placesOnMap = [];

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// One marker per place, made once. drawMap() decides which are shown.
function createMarkers(places) {
  for (const d of places) {
    const marker = L.marker([d.lat, d.lon], { riseOnHover: true, keyboard: true })
      .bindTooltip(escapeHtml(d.name), { direction: "top", className: "place-tip" })
      .bindPopup(() => describePlace(d, { streetView: true, edit: true }), { maxWidth: 300, minWidth: 230 })
      .on("popupopen", () => {
        if (state.selectedId !== d.id) selectPlace(d.id, "map"); // main.js
      })
      .on("popupclose", () => {
        if (state.selectedId === d.id) selectPlace(null, "map");
      })
      .on("mouseover", () => setHover(d.id)) // main.js
      .on("mouseout", () => setHover(null));
    markers.set(d.id, marker);
  }
}

// The data changed (add, edit, delete, import, load): make fresh markers for every place
function replaceMarkers(places) {
  markerLayer.clearLayers();
  markers.clear();
  createMarkers(places);
}

// "Edit" inside a map popup opens the edit dialog instead of clicking the map
map.getContainer().addEventListener("click", event => {
  const button = event.target.closest("[data-edit]");
  if (!button) return;
  L.DomEvent.stopPropagation(event);
  openPlaceDialog(Number(button.dataset.edit)); // editor.js
});

function drawMap(places) {
  placesOnMap = places;
  const shown = new Set(places.map(d => d.id));

  // Hide the places that are filtered out
  for (const [id, marker] of markers) {
    if (!shown.has(id) && markerLayer.hasLayer(marker)) markerLayer.removeLayer(marker);
  }

  // Show the rest, redrawing a symbol only when its colour, selection or verdict changed
  for (const d of places) {
    const marker = markers.get(d.id);
    const selected = d.id === state.selectedId;
    const color = colorOf(d); // main.js
    const look = `${color}|${selected}`;

    if (marker.look !== look) {
      marker.setIcon(placeIcon(d, color, selected));
      // Small symbols sit on top of big ones; the selected one on top of everything
      marker.setZIndexOffset(selected ? 10000 : Math.round((25 - radiusForPrice(d.cost_twd)) * 100));
      marker.look = look;
    }
    if (!markerLayer.hasLayer(marker)) markerLayer.addLayer(marker);

    // An open popup shows the new verdict straight away
    if (marker.isPopupOpen() && marker.shownVerdict !== d.verdict) marker.getPopup().update();
    marker.shownVerdict = d.verdict;
  }
}

function placeIcon(d, color, selected) {
  const radius = radiusForPrice(d.cost_twd);
  const size = 2 * (radius + (selected ? 5 : 2));
  return L.divIcon({
    className: "place-marker",
    html: symbolSvg(d.enjoyment, color, radius, selected),
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -radius],
    tooltipAnchor: [0, -radius]
  });
}

// Fly to a place and open its popup (used when you click it in the list or the chart)
function focusOnMap(id) {
  const marker = markers.get(id);
  if (!marker || !markerLayer.hasLayer(marker)) return;

  const target = marker.getLatLng();
  const zoom = Math.max(map.getZoom(), 15);
  if (map.getZoom() >= zoom && map.getBounds().pad(-0.15).contains(target)) {
    marker.openPopup();
    return;
  }
  map.once("moveend", () => {
    if (state.selectedId === id) marker.openPopup(); // unless something else was picked meanwhile
  });
  map.flyTo(target, zoom, { animate: !reduceMotion, duration: 0.7 });
}

function highlightMarker(id, on) {
  const element = markers.get(id)?.getElement();
  if (element) element.classList.toggle("is-hover", on);
}

// Zoom the map so all the given places fit
function fitMapToPlaces(places) {
  if (places.length === 0) return;
  map.fitBounds(places.map(d => [d.lat, d.lon]), { padding: [50, 50], maxZoom: 15 });
}

document.getElementById("fit-map").addEventListener("click", () => fitMapToPlaces(placesOnMap));

// Legend under the map: what size, fill and colour mean
function drawMapLegend() {
  const grey = "#6b7280";
  const middle = Math.round(maxPriceAll / 2 / 10) * 10; // main.js
  const sizes = [0, middle, maxPriceAll]
    .map(p => `<span class="key">${symbolSvg(5, grey, radiusForPrice(p))}${formatCost(p)}</span>`)
    .join("");
  const fills = [1, 3, 5]
    .map(e => `<span class="key">${symbolSvg(e, grey, 9)}${e}/5</span>`)
    .join("");
  const colours = colorLegendItems() // main.js
    .map(item => `<span class="key"><span class="swatch" style="background:${item.color}"></span>${escapeHtml(item.label)}</span>`)
    .join("");

  document.getElementById("map-legend").innerHTML =
    `<div class="legend-group"><span class="legend-title">Size = price</span>${sizes}</div>` +
    `<div class="legend-group"><span class="legend-title">Fill = enjoyment</span>${fills}</div>` +
    `<div class="legend-group"><span class="legend-title">Colour = ${state.colorBy}</span>${colours}</div>`;
}
