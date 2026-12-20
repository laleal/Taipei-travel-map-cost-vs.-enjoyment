// save.js: downloads (CSV, project JSON, PNG images) and share links.

function openSaveDialog() {
  document.getElementById("save-dialog").showModal();
  refreshShareLink();
  const empty = allPlaces.length === 0;
  document.getElementById("download-map-image").disabled = empty;
  document.getElementById("download-chart-image").disabled = empty;
}

// Called when the language changes while the dialog is open
function refreshSaveDialog() {
  if (document.getElementById("save-dialog").open) refreshShareLink();
}

// ---------- CSV and project files ----------

function downloadCsv() {
  const scope = document.querySelector('input[name="csv-scope"]:checked')?.value || "all";
  const places = scope === "visible" ? visiblePlaces() : allPlaces;
  const rows = places.map(d => ({
    name: d.name,
    category: d.category,
    lat: d.lat,
    lon: d.lon,
    cost_twd: d.cost_twd,
    enjoyment: d.enjoyment,
    note: d.note,
    maps_url: d.maps_url
  }));
  const header = "name,category,lat,lon,cost_twd,enjoyment,note,maps_url";
  // The BOM lets Excel open Chinese characters correctly
  const csv = "\uFEFF" + (rows.length ? d3.csvFormat(rows) : header);
  downloadText(csv, `taipei-travel-map-${todayStamp()}.csv`, "text/csv;charset=utf-8");
  toast(t("toast.csvDownloaded", { count: places.length }));
}

function downloadProject() {
  downloadText(
    JSON.stringify(buildBundle(), null, 2), // main.js
    `taipei-travel-map-project-${todayStamp()}.json`,
    "application/json"
  );
  toast(t("toast.projectDownloaded"));
}

function downloadText(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  clickDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function clickDownload(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

// ---------- PNG images (html-to-image) ----------

async function capturePng(node, filename) {
  if (typeof htmlToImage === "undefined") {
    toast(t("toast.imageLibMissing"));
    return;
  }
  try {
    const dataUrl = await htmlToImage.toPng(node, {
      pixelRatio: CONFIG.imagePixelRatio,
      backgroundColor: Theme.background(), // image follows the current light / dark theme
      skipFonts: true,
      // html-to-image copies the target's margins too, which shifts and clips the image
      style: { margin: "0" }
    });
    clickDownload(dataUrl, filename);
    toast(t("toast.imageDownloaded"));
  } catch (error) {
    console.error(error);
    toast(t("toast.imageFailed"));
  }
}

async function downloadMapImage() {
  const area = document.querySelector(".map-area");
  document.getElementById("map-export-date").textContent = formatDate();
  map.closePopup(); // map.js

  area.classList.add("is-exporting");
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  map.invalidateSize(); // the export header changes the map's height
  await new Promise(resolve => setTimeout(resolve, 350)); // let tiles settle

  try {
    await capturePng(area, `taipei-travel-map-${todayStamp()}.png`);
  } finally {
    area.classList.remove("is-exporting");
    map.invalidateSize();
  }
}

function sortLabel() {
  return document.querySelector("#sort option:checked")?.textContent?.trim() || t("save.currentSort");
}

async function downloadChartImage() {
  const visible = visiblePlaces();
  if (visible.length === 0) {
    toast(t("toast.noPlacesForChart"));
    return;
  }

  const area = document.querySelector(".chart-area");
  const shown = state.chartTopN > 0 ? Math.min(state.chartTopN, visible.length) : visible.length;
  const scope = state.chartTopN > 0
    ? t("chart.scopeTop", { shown, total: visible.length })
    : t("chart.scopeAll", { count: visible.length, total: visible.length });
  document.getElementById("chart-export-caption").textContent = t("chart.caption", {
    scope,
    sort: sortLabel(),
    enjoyable: enjoymentText(state.enjoyableMin),
    date: formatDate()
  });

  area.classList.add("is-exporting");
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  try {
    const suffix = state.chartTopN > 0 ? `-top-${shown}` : "";
    await capturePng(area, `taipei-travel-map-chart${suffix}-${todayStamp()}.png`);
  } finally {
    area.classList.remove("is-exporting");
  }
}

// ---------- Share link (data compressed into the URL hash) ----------

function refreshShareLink() {
  const input = document.getElementById("share-url");
  const warning = document.getElementById("share-warning");

  if (typeof LZString === "undefined") {
    input.value = "";
    warning.hidden = false;
    warning.textContent = t("share.libMissing");
    return;
  }

  const bundle = buildBundle(); // main.js
  const encoded = LZString.compressToEncodedURIComponent(JSON.stringify(bundle));
  const url = `${location.origin}${location.pathname}#data=${encoded}`;
  input.value = url;

  const tooLong = url.length > CONFIG.maxShareUrlLength;
  warning.hidden = !tooLong;
  warning.textContent = tooLong
    ? t("share.tooLong", { length: url.length.toLocaleString(I18N.locale()) })
    : "";
}

async function copyShareLink() {
  const input = document.getElementById("share-url");
  refreshShareLink();
  if (!input.value) return;

  try {
    await navigator.clipboard.writeText(input.value);
    toast(t("toast.shareCopied"));
  } catch {
    input.select();
    document.execCommand("copy");
    toast(t("toast.shareCopied"));
  }
}

// ---------- Wiring ----------

document.getElementById("download-csv").addEventListener("click", downloadCsv);
document.getElementById("download-project").addEventListener("click", downloadProject);
document.getElementById("copy-share-link").addEventListener("click", copyShareLink);

document.getElementById("load-demo").addEventListener("click", async () => {
  if (await resetToDemo()) document.getElementById("save-dialog").close(); // main.js
});
document.getElementById("start-empty").addEventListener("click", () => {
  if (startEmpty()) document.getElementById("save-dialog").close(); // main.js
});

// Show "Preparing…" on the button while an image is being drawn
async function withBusy(button, key, task) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = t(key);
  try {
    await task();
  } finally {
    button.textContent = original;
    button.disabled = allPlaces.length === 0;
  }
}

document.getElementById("download-map-image").addEventListener("click", function () {
  withBusy(this, "save.preparing", downloadMapImage);
});
document.getElementById("download-chart-image").addEventListener("click", function () {
  withBusy(this, "save.preparing", downloadChartImage);
});
