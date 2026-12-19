// editor.js: the add/edit place dialog, the small location map, address search and map-link parsing.

let editingId = null;
let pickMap = null;
let pickMarker = null;
let lastGeocodeAt = 0;

const placeDialog = document.getElementById("place-dialog");
const placeForm = document.getElementById("place-form");

function updateEnjoymentOutput() {
  const value = Number(document.getElementById("place-enjoyment").value);
  document.getElementById("place-enjoyment-value").innerHTML =
    `<span class="stars">${starsText(value)}</span> ${enjoymentText(value)}`;
}

function fillCategoryOptions() {
  const list = document.getElementById("category-options");
  list.replaceChildren();
  for (const category of categories) {
    const option = document.createElement("option");
    option.value = category;
    list.append(option);
  }
}

// ---------- The small map inside the dialog ----------

function ensurePickMap() {
  if (pickMap || typeof L === "undefined") return;
  pickMap = L.map("pick-map", { scrollWheelZoom: false, zoomControl: true }).setView(CONFIG.mapCenter, 13);
  L.tileLayer(CONFIG.tileUrl, { attribution: CONFIG.tileAttribution, maxZoom: 19 }).addTo(pickMap);
  pickMap.on("click", event => setPickLocation(event.latlng.lat, event.latlng.lng));
}

function setPickLocation(lat, lon, { moveMap = false } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
  document.getElementById("place-lat").value = String(Number(lat.toFixed(6)));
  document.getElementById("place-lon").value = String(Number(lon.toFixed(6)));
  if (!pickMap) return;

  if (!pickMarker) {
    pickMarker = L.marker([lat, lon], { draggable: true }).addTo(pickMap);
    pickMarker.on("dragend", () => {
      const point = pickMarker.getLatLng();
      setPickLocation(point.lat, point.lng);
    });
  } else {
    pickMarker.setLatLng([lat, lon]);
  }
  if (moveMap) pickMap.setView([lat, lon], Math.max(pickMap.getZoom(), 15));
}

function syncPickFromInputs() {
  const lat = Number(document.getElementById("place-lat").value);
  const lon = Number(document.getElementById("place-lon").value);
  if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
    setPickLocation(lat, lon, { moveMap: true });
  }
}

// ---------- Open the dialog for a new place (no id) or an existing one ----------

function openPlaceDialog(id = null) {
  editingId = id;
  const place = id == null ? null : allPlaces.find(d => d.id === id);

  document.getElementById("place-dialog-title").textContent = place ? "Edit place" : "Add a place";
  document.getElementById("place-save").textContent = place ? "Save changes" : "Add place";
  document.getElementById("place-delete").hidden = !place;
  document.getElementById("place-error").hidden = true;
  document.getElementById("place-search-message").textContent = "";
  const msg = "We'll pull the latitude and longitude from the link. Short maps.app.goo.gl links don't include them — use the map or search for those.";
  document.getElementById("place-link-message").textContent = msg;

  fillCategoryOptions();
  document.getElementById("place-name").value = place ? place.name : "";
  document.getElementById("place-category").value = place ? place.category : "";
  document.getElementById("place-cost").value = place ? place.cost_twd : "";
  document.getElementById("place-enjoyment").value = place ? place.enjoyment : 3;
  document.getElementById("place-note").value = place ? place.note : "";
  document.getElementById("place-maps-url").value = place ? place.maps_url : "";
  document.getElementById("place-lat").value = place ? place.lat : "";
  document.getElementById("place-lon").value = place ? place.lon : "";
  document.getElementById("place-search").value = "";
  document.getElementById("place-link").value = "";
  updateEnjoymentOutput();

  if (!placeDialog.open) placeDialog.showModal();
  ensurePickMap();
  if (!pickMap) return;

  // Wait for the dialog to lay out, then centre the small map
  window.setTimeout(() => {
    pickMap.invalidateSize();
    if (place) {
      setPickLocation(place.lat, place.lon, { moveMap: true });
    } else {
      if (pickMarker) {
        pickMarker.remove();
        pickMarker = null;
      }
      pickMap.setView(map.getCenter(), clamp(map.getZoom(), 13, 16)); // map.js
    }
  }, 80);
}

// ---------- Read and check the form ----------

function readPlaceForm() {
  const number = id => {
    const raw = document.getElementById(id).value.trim();
    return raw === "" ? NaN : Number(raw);
  };
  return {
    name: document.getElementById("place-name").value.trim(),
    category: document.getElementById("place-category").value.trim(),
    cost_twd: number("place-cost"),
    enjoyment: Number(document.getElementById("place-enjoyment").value),
    note: document.getElementById("place-note").value.trim(),
    maps_url: document.getElementById("place-maps-url").value.trim(),
    lat: number("place-lat"),
    lon: number("place-lon")
  };
}

function validatePlace(data) {
  if (!data.name) return "Please enter a name.";
  if (!data.category) return "Please enter a category.";
  if (!Number.isFinite(data.cost_twd) || data.cost_twd < 0) return "Please enter a cost of 0 or more (use 0 for free).";
  if (!Number.isFinite(data.enjoyment) || data.enjoyment < 1 || data.enjoyment > 5) return "Enjoyment must be between 1 and 5.";
  if (!Number.isFinite(data.lat) || Math.abs(data.lat) > 90) return "Please set a latitude between -90 and 90 (click the small map to pick one).";
  if (!Number.isFinite(data.lon) || Math.abs(data.lon) > 180) return "Please set a longitude between -180 and 180 (click the small map to pick one).";
  if (data.maps_url && !/^https:\/\//i.test(data.maps_url)) return "The Google Maps link should start with https://.";
  return "";
}

// ---------- Paste a Google Maps link ----------

// Pull latitude/longitude out of the common Google Maps link formats (and plain "lat, lon")
function parseLatLon(text) {
  const patterns = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|center)=(?:loc:)?(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]);
    const lon = Number(match[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon };
  }
  return null;
}

function useMapsLink() {
  const value = document.getElementById("place-link").value.trim();
  const message = document.getElementById("place-link-message");
  const coords = parseLatLon(value);
  if (!coords) {
    message.textContent = "Couldn't find coordinates in that link. Try clicking the map instead.";
    return;
  }
  setPickLocation(coords.lat, coords.lon, { moveMap: true });
  const mapsUrl = document.getElementById("place-maps-url");
  if (!mapsUrl.value.trim() && /^https:\/\//i.test(value)) mapsUrl.value = value;
  message.textContent = "Location set from the link.";
}

// ---------- Address search (optional; set CONFIG.geocode.enabled = false to remove) ----------

async function searchAddress() {
  if (!CONFIG.geocode?.enabled) return;
  const query = document.getElementById("place-search").value.trim();
  const message = document.getElementById("place-search-message");
  if (!query) {
    message.textContent = "Type an address or place name first.";
    return;
  }

  const wait = (CONFIG.geocode.minIntervalMs || 1000) - (Date.now() - lastGeocodeAt);
  if (wait > 0) {
    message.textContent = `Please wait ${Math.ceil(wait / 1000)} second(s) before searching again.`;
    return;
  }

  lastGeocodeAt = Date.now();
  const button = document.getElementById("place-search-button");
  button.disabled = true;
  message.textContent = "Searching…";
  try {
    const url = `${CONFIG.geocode.url}?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Search failed (${response.status}).`);
    const results = await response.json();
    if (!results.length) throw new Error("No match found. Try a more specific address.");
    const lat = Number(results[0].lat);
    const lon = Number(results[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("The search result had no coordinates.");
    setPickLocation(lat, lon, { moveMap: true });
    message.textContent = `Found: ${results[0].display_name}`;
  } catch (error) {
    message.textContent = `${error.message} You can still enter coordinates or click the map.`;
  } finally {
    button.disabled = false;
  }
}

// ---------- Wiring ----------

document.getElementById("place-enjoyment").addEventListener("input", updateEnjoymentOutput);
document.getElementById("place-lat").addEventListener("change", syncPickFromInputs);
document.getElementById("place-lon").addEventListener("change", syncPickFromInputs);

document.getElementById("place-link-button").addEventListener("click", useMapsLink);
document.getElementById("place-link").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    useMapsLink();
  }
});

if (CONFIG.geocode?.enabled) {
  document.getElementById("geocode-notice").textContent = CONFIG.geocode.notice || "";
  document.getElementById("place-search-button").addEventListener("click", searchAddress);
  document.getElementById("place-search").addEventListener("keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchAddress();
    }
  });
} else {
  document.getElementById("geocode-field").hidden = true;
}

placeForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = readPlaceForm();
  const error = validatePlace(data);
  if (error) {
    const box = document.getElementById("place-error");
    box.hidden = false;
    box.textContent = error;
    return;
  }
  if (editingId == null) addPlace(data);   // main.js
  else updatePlace(editingId, data);       // main.js
  placeDialog.close();
});

document.getElementById("place-delete").addEventListener("click", () => {
  if (editingId == null) return;
  const id = editingId;
  placeDialog.close();
  deletePlace(id); // main.js (asks for confirmation)
});
