// map.js: the Leaflet map.
// Each place is a symbol: size = price, fill level = enjoyment, colour = category or verdict,
// green halo = cheaper places, faded = expensive places.
// main.js calls createMarkers() once, then drawMap() and drawMapLegend() after every change.

// Leaflet's + / − buttons have built-in English labels; give them translated ones.
function makeZoomControl(targetMap) {
  const control = L.control.zoom({ zoomInTitle: t("map.zoomIn"), zoomOutTitle: t("map.zoomOut") });
  control.addTo(targetMap);
  return control;
}

function refreshZoomLabels(targetMap) {
  const box = targetMap.getContainer();
  for (const [selector, key] of [[".leaflet-control-zoom-in", "map.zoomIn"], [".leaflet-control-zoom-out", "map.zoomOut"]]) {
    const button = box.querySelector(selector);
    if (!button) continue;
    button.title = t(key);
    button.setAttribute("aria-label", t(key));
  }
}

const map = L.map("map", {
  scrollWheelZoom: false, // turned on once the map is clicked (see below)
  zoomSnap: 0.25,         // lets "Zoom to results" fit the places snugly
  zoomControl: false      // added below, with translated labels
}).setView(CONFIG.mapCenter, CONFIG.mapZoom);
makeZoomControl(map);

// ---------- Basemap: OpenFreeMap vector tiles, with OpenStreetMap raster tiles as a fallback ----------

function vectorLabelField() {
  return CONFIG.mapLabelFields[I18N.lang] || CONFIG.mapLabelFields.en || ["get", "name"];
}

// Switch every symbol layer's label field so labels follow the language button
function applyVectorLabels(glMap) {
  if (!glMap || typeof glMap.getStyle !== "function") return;
  let style;
  try { style = glMap.getStyle(); } catch { return; }
  if (!style || !Array.isArray(style.layers)) return;
  const field = vectorLabelField();
  for (const layer of style.layers) {
    if (layer.type !== "symbol" || !layer.layout || !layer.layout["text-field"]) continue;
    try { glMap.setLayoutProperty(layer.id, "text-field", field); } catch { /* layer not ready */ }
  }
}

// MapLibre labels its canvas "Map" in English; match the page language.
function applyCanvasLabel(glMap) {
  const canvas = typeof glMap.getCanvas === "function" ? glMap.getCanvas() : null;
  if (canvas) canvas.setAttribute("aria-label", t("map.aria"));
}

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch { return false; }
}

// Adds the best available basemap to any Leaflet map and returns a small controller.
function addBasemap(targetMap) {
  const state = { layer: null, ready: false, failed: false, timer: null };

  function useRaster(reason) {
    if (state.failed) return;
    state.failed = true;
    clearTimeout(state.timer);
    if (reason) console.warn("Falling back to OpenStreetMap raster tiles:", reason);
    if (state.layer) {
      try { targetMap.removeLayer(state.layer); } catch { /* already gone */ }
      state.layer = null;
    }
    L.tileLayer(CONFIG.tileUrl, { attribution: CONFIG.tileAttribution, maxZoom: 19 }).addTo(targetMap);
  }

  try {
    if (!CONFIG.mapStyle || !window.maplibregl || !L.maplibreGL || !supportsWebGL()) {
      throw new Error("MapLibre GL or WebGL is unavailable");
    }
    state.layer = L.maplibreGL({
      style: CONFIG.mapStyle,
      attributionControl: { customAttribution: CONFIG.mapAttribution },
      interactive: false,
      canvasContextAttributes: { preserveDrawingBuffer: true } // lets PNG export read the canvas
    }).addTo(targetMap);
    const gl = state.layer.getMaplibreMap();
    gl.on("load", () => {
      if (state.failed) return;
      clearTimeout(state.timer);
      state.ready = true;
      applyVectorLabels(gl);
      applyCanvasLabel(gl);
    });
    gl.on("error", event => {
      if (!state.ready) useRaster(event?.error?.message || "map style could not load");
    });
    state.timer = setTimeout(() => {
      if (!state.ready) useRaster("map style timed out");
    }, 9000);
  } catch (error) {
    useRaster(error?.message || String(error));
  }

  return {
    setLanguage() {
      refreshZoomLabels(targetMap);
      if (!state.layer) return;
      const gl = state.layer.getMaplibreMap();
      applyVectorLabels(gl);
      applyCanvasLabel(gl);
    }
  };
}

const basemap = addBasemap(map);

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

  // Show the rest, redrawing a symbol only when its colour, selection or theme changed
  for (const d of places) {
    const marker = markers.get(d.id);
    const selected = d.id === state.selectedId;
    const color = colorOf(d); // main.js
    const look = `${color}|${selected}|${Theme.current}`;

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
  const halo = d.cost_twd <= haloPriceLimit();
  const size = 2 * (radius + (halo ? 7 : (selected ? 5 : 2)));
  return L.divIcon({
    className: "place-marker",
    html: symbolSvg(d.enjoyment, color, radius, selected, d.cost_twd),
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(radius + (halo ? 3 : 0))],
    tooltipAnchor: [0, -(radius + (halo ? 5 : 0))]
  });
}

// Redraw any open popup, for example after the language or verdicts change
function refreshOpenPopups() {
  for (const marker of markers.values()) {
    if (marker.isPopupOpen()) marker.getPopup().update();
  }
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

// Legend under the map: what size, fill, colour and price cues mean
function drawMapLegend() {
  const grey = Theme.current === "dark" ? "#aebccb" : "#6b7280";
  const middle = roundedPrice(maxPriceAll / 2); // main.js
  const prices = [...new Set([0, middle, maxPriceAll])].filter(p => p <= maxPriceAll);
  const sizes = prices
    .map(p => `<span class="key">${symbolSvg(5, grey, radiusForPrice(p), false, p)}${formatCost(p)}</span>`)
    .join("");
  const fills = [1, 3, 5]
    .map(e => `<span class="key">${symbolSvg(e, grey, 9)}${e}/5</span>`)
    .join("");
  const colours = colorLegendItems() // main.js
    .map(item => `<span class="key"><span class="swatch" style="background:${item.color}"></span>${escapeHtml(item.label)}</span>`)
    .join("");
  const haloPrice = haloPriceLimit();
  const fadePrice = fadePriceLimit();
  const cues =
    `<div class="legend-group">` +
      `<span class="key">${symbolSvg(5, "#16a34a", 9, false, 0)}${escapeHtml(t("map.legend.halo", { price: formatCost(haloPrice) }))}</span>` +
      (maxPriceAll > 0
        ? `<span class="key">${symbolSvg(5, grey, 10, false, fadePrice + 1)}${escapeHtml(t("map.legend.faded", { price: formatCost(fadePrice) }))}</span>`
        : "") +
    `</div>`;
  const colourKey = state.colorBy === "verdict" ? "map.legend.colourVerdict" : "map.legend.colourCategory";

  document.getElementById("map-legend").innerHTML =
    `<div class="legend-group"><span class="legend-title">${escapeHtml(t("map.legend.size"))}</span>${sizes}</div>` +
    `<div class="legend-group"><span class="legend-title">${escapeHtml(t("map.legend.fill"))}</span>${fills}</div>` +
    `<div class="legend-group"><span class="legend-title">${escapeHtml(t(colourKey))}</span>${colours}</div>` +
    cues;
}
