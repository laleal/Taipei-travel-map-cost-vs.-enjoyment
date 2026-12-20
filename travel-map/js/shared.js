// shared.js: small helpers used by several files (map, list, chart and filters).

// ---------- Text ----------

// Text from the CSV is escaped, so a name like "Tea & <Cake>" can't break the page
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]
  );
}

// Dates in messages and downloaded file names
function formatDate(date = new Date()) {
  return date.toLocaleDateString(I18N.locale(), { year: "numeric", month: "short", day: "numeric" });
}

function todayStamp(date = new Date()) {
  const pad = n => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

function formatCost(cost) {
  return cost === 0 ? t("common.free") : `NT$${d3.format(",")(cost)}`;
}

// "4/5", or "4.5/5" for half points
function enjoymentText(enjoyment) {
  return `${d3.format(".2~f")(enjoyment)}/5`;
}

// "★★★★☆" for 4 out of 5
function starsText(enjoyment) {
  const full = Math.round(enjoyment);
  return "★".repeat(full) + "☆".repeat(5 - full);
}

// ---------- Verdicts ----------

function verdictInfo(key) {
  return CONFIG.verdicts.find(v => v.key === key);
}

// The text in config.js is the fallback; translations live in js/locales/*.js
function verdictLabel(v) {
  return t(`verdict.${v.key}.label`, null, v.label);
}

function verdictHint(v) {
  return t(`verdict.${v.key}.hint`, null, v.hint);
}

function verdictBadge(key) {
  const v = verdictInfo(key);
  return `<span class="badge" style="--c:${v.color}" title="${escapeHtml(verdictHint(v))}">${escapeHtml(verdictLabel(v))}</span>`;
}

// ---------- The place symbol ----------
// Size = price (bigger is pricier, up to a modest maximum)
// Green halo = cheaper places; faded = expensive places (limits follow cheapLimitDefault)
// Fill = enjoyment, like a glass: 5/5 is full, 2/5 is filled up to 40%.

let radiusForPrice = d3.scaleSqrt().domain([0, 1]).range([7, 17]).clamp(true);

function setPriceRange(maxPrice) {
  radiusForPrice = d3.scaleSqrt().domain([0, Math.max(maxPrice, 1)]).range([7, 17]).clamp(true);
}

function roundedPrice(value) {
  return value >= 10 ? Math.round(value / 10) * 10 : Math.round(value);
}

// Demo data (max NT$600): halo up to NT$200, faded over NT$400.
// Small data sets scale these limits down so the cues stay useful.
function haloPriceLimit() {
  return maxPriceAll > 0
    ? Math.min(CONFIG.cheapLimitDefault, roundedPrice(maxPriceAll * 0.5))
    : CONFIG.cheapLimitDefault;
}

function fadePriceLimit() {
  return maxPriceAll > 0
    ? Math.min(CONFIG.cheapLimitDefault * 2, roundedPrice(maxPriceAll * 0.8))
    : CONFIG.cheapLimitDefault * 2;
}

// Used on the map, in the list and in the legends. Pass the place's cost to get the halo / fade cues.
function symbolSvg(enjoyment, color, radius, selected = false, cost = null) {
  const round = value => Math.round(value * 100) / 100;
  const halo = cost != null && cost <= haloPriceLimit();
  const faded = cost != null && cost > fadePriceLimit();
  const pad = halo ? 7 : (selected ? 5 : 2);
  const size = round(2 * (radius + pad));
  const c = size / 2;
  const level = Math.max(0, Math.min(1, enjoyment / 5));
  const dark = Theme.current === "dark";
  const surface = dark ? "#1b222a" : "#ffffff";
  const strong = Theme.strongInk();

  let fill = "";
  if (level >= 0.999) {
    fill = `<circle cx="${c}" cy="${c}" r="${round(radius)}" fill="${color}"/>`;
  } else if (level > 0) {
    // The "liquid" is the part of the circle below a horizontal line
    const surfaceY = c + radius - 2 * radius * level;
    const halfWidth = Math.sqrt(Math.max(0, radius ** 2 - (surfaceY - c) ** 2));
    const largeArc = level > 0.5 ? 1 : 0;
    fill = `<path d="M${round(c - halfWidth)} ${round(surfaceY)} ` +
           `A${round(radius)} ${round(radius)} 0 ${largeArc} 0 ${round(c + halfWidth)} ${round(surfaceY)} Z" fill="${color}"/>`;
  }

  // A soft green glow behind cheap places
  const glow = halo
    ? `<circle cx="${c}" cy="${c}" r="${round(radius + 5)}" fill="#22c55e" fill-opacity="0.11"/>` +
      `<circle cx="${c}" cy="${c}" r="${round(radius + 3)}" fill="#22c55e" fill-opacity="0.14"/>` +
      `<circle cx="${c}" cy="${c}" r="${round(radius + 1.8)}" fill="none" stroke="#16a34a" stroke-opacity="0.45" stroke-width="1.8"/>`
    : "";

  const ring = selected
    ? `<circle cx="${c}" cy="${c}" r="${round(radius + 3.5)}" fill="none" stroke="${strong}" stroke-width="2"/>`
    : "";

  return `<svg class="symbol" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">` +
    `<g opacity="${faded ? (selected ? 0.62 : 0.42) : 1}">` +
      glow +
      `<circle cx="${c}" cy="${c}" r="${round(radius)}" fill="${surface}" fill-opacity="0.94"/>` +
      fill +
      `<circle cx="${c}" cy="${c}" r="${round(radius)}" fill="none" stroke="${color}" stroke-width="2"/>` +
    `</g>` +
    ring +
    `</svg>`;
}

// ---------- Google Maps links (no API key needed) ----------

function googleMapsUrl(d) {
  // A maps_url column in the CSV wins, if you added one
  if (d.maps_url && /^https:\/\//i.test(d.maps_url)) return d.maps_url;
  return "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(d.name + CONFIG.googleSearchSuffix);
}

function streetViewUrl(d) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${d.lat}%2C${d.lon}`;
}

function directionsUrl(d) {
  return `https://www.google.com/maps/dir/?api=1&destination=${d.lat}%2C${d.lon}&travelmode=transit`;
}

function linksHtml(d, { edit = false } = {}) {
  const link = (url, key) => `<a href="${escapeHtml(url)}" target="_blank" rel="noopener">${escapeHtml(t(key))} ↗</a>`;
  return `<div class="place-links">` +
    link(googleMapsUrl(d), "links.google") +
    link(streetViewUrl(d), "links.streetView") +
    link(directionsUrl(d), "links.directions") +
    (edit ? `<button type="button" class="link-button" data-edit="${d.id}">${escapeHtml(t("common.edit"))}</button>` : "") +
    `</div>`;
}

// Optional Street View picture: only when a Google embed key is set in config.js
function streetViewEmbedHtml(d) {
  if (!CONFIG.googleEmbedKey) return "";
  const src = "https://www.google.com/maps/embed/v1/streetview" +
    `?key=${encodeURIComponent(CONFIG.googleEmbedKey)}&location=${d.lat},${d.lon}&fov=80`;
  return `<iframe class="sv-embed" src="${escapeHtml(src)}" loading="lazy" allowfullscreen ` +
    `referrerpolicy="strict-origin-when-cross-origin" title="${escapeHtml(t("popup.streetViewTitle", { name: d.name }))}"></iframe>`;
}

// ---------- A place's details: map popups (with links) and chart tooltips (without) ----------

function describePlace(d, { links = true, streetView = false, edit = false } = {}) {
  return `<div class="place-card">` +
    `<div class="pc-head">${symbolSvg(d.enjoyment, colorOf(d), 12, false, d.cost_twd)}` + // colorOf() is in main.js
      `<div><strong>${escapeHtml(d.name)}</strong><div class="pc-sub">${escapeHtml(d.category)}</div></div>` +
    `</div>` +
    `<div class="pc-stats">` +
      `<span>${formatCost(d.cost_twd)}</span>` +
      `<span class="stars" aria-hidden="true">${starsText(d.enjoyment)}</span>` +
      `<span>${enjoymentText(d.enjoyment)}</span>` +
      verdictBadge(d.verdict) +
    `</div>` +
    (d.note ? `<p class="pc-note">${escapeHtml(d.note)}</p>` : "") +
    (streetView ? streetViewEmbedHtml(d) : "") +
    (links ? linksHtml(d, { edit }) : "") +
    `</div>`;
}
