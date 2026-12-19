// import.js: reads CSV/TSV/JSON files or pasted spreadsheet rows, and runs the Import dialog.

let pendingImport = null;

// ---------- Making imported columns friendlier ----------

function normalizeKey(key) {
  return String(key).trim().toLowerCase().replace(/^\uFEFF/, "");
}

const COLUMN_ALIASES = {
  latitude: "lat",
  longitude: "lon",
  lng: "lon",
  cost: "cost_twd",
  price: "cost_twd",
  rating: "enjoyment",
  stars: "enjoyment",
  notes: "note",
  url: "maps_url"
};

function normalizeRow(row) {
  const out = {};
  for (const [key, value] of Object.entries(row)) {
    const clean = normalizeKey(key);
    out[COLUMN_ALIASES[clean] || clean] = value;
  }
  return out;
}

// ---------- Parsing the three import formats ----------

function parseJsonImport(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That JSON file could not be read. Check for a missing comma or bracket.");
  }

  let rows;
  let meta = {};
  if (Array.isArray(data)) {
    rows = data;
  } else if (data && Array.isArray(data.places)) {
    rows = data.places;
    meta = { rules: data.rules, view: data.view, filters: data.filters, categoryColors: data.categoryColors };
  } else if (data && typeof data === "object") {
    rows = [data];
  } else {
    throw new Error('The JSON should be a list of places, or an object with a "places" list.');
  }

  const { valid, skipped } = validateRows(rows); // main.js
  return { rows: valid, skipped, meta };
}

function parseDelimitedImport(text) {
  // Excel/Sheets copy uses tabs; some locales export CSV with semicolons
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes("\t") ? "\t"
    : firstLine.split(";").length > firstLine.split(",").length ? ";"
    : ",";
  const dsv = d3.dsvFormat(delimiter);

  let rows = dsv.parse(text, d3.autoType);
  const columns = (rows.columns || []).map(normalizeKey);
  let rowOffset = 1;

  if (!columns.includes("name")) {
    // No header row: assume the standard column order
    const header = ["name", "category", "lat", "lon", "cost_twd", "enjoyment", "note", "maps_url"];
    rows = dsv.parseRows(text).map(cells =>
      Object.fromEntries(header.map((column, i) => [column, cells[i]]))
    );
    rowOffset = 0;
  }

  const { valid, skipped } = validateRows(rows, { rowOffset }); // main.js
  return { rows: valid, skipped, meta: {} };
}

function parseImportText(text) {
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) throw new Error("There is nothing to import.");
  if (clean.startsWith("[") || clean.startsWith("{")) return parseJsonImport(clean);
  return parseDelimitedImport(clean);
}

// ---------- The Import dialog ----------

function openImportDialog() {
  pendingImport = null;
  document.getElementById("import-preview").hidden = true;
  document.getElementById("import-preview").innerHTML = "";
  document.getElementById("import-error").hidden = true;
  document.getElementById("import-paste").value = "";
  document.getElementById("import-file").value = "";
  document.getElementById("import-add").disabled = true;
  document.getElementById("import-replace").disabled = true;
  document.getElementById("import-dialog").showModal();
}

function showImportError(message) {
  pendingImport = null;
  const error = document.getElementById("import-error");
  error.hidden = false;
  error.textContent = message;
  document.getElementById("import-preview").hidden = true;
  document.getElementById("import-add").disabled = true;
  document.getElementById("import-replace").disabled = true;
}

function renderImportPreview(result) {
  pendingImport = result;
  document.getElementById("import-error").hidden = true;

  const preview = document.getElementById("import-preview");
  const skipped = result.skipped || [];
  const hasBundle = Boolean(result.meta?.rules || result.meta?.view || result.meta?.filters);
  preview.hidden = false;
  preview.innerHTML =
    `<p><strong>${result.rows.length}</strong> valid place(s)` +
      (skipped.length ? `, <strong class="bad">${skipped.length}</strong> skipped` : "") +
    `.</p>` +
    (hasBundle ? `<p class="hint">This file also includes rule settings and a view; they are applied if you replace the current places.</p>` : "") +
    (skipped.length
      ? `<details><summary>Show skipped rows</summary><ul>` +
        skipped.slice(0, 50).map(item => `<li>${escapeHtml(item)}</li>`).join("") +
        (skipped.length > 50 ? `<li>… and ${skipped.length - 50} more</li>` : "") +
        `</ul></details>`
      : "");

  const hasRows = result.rows.length > 0;
  document.getElementById("import-add").disabled = !hasRows;
  document.getElementById("import-replace").disabled = !hasRows;
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error("That file is too large (over 5 MB).");
    const text = await file.text();
    renderImportPreview(parseImportText(text));
  } catch (error) {
    showImportError(error.message);
  } finally {
    document.getElementById("import-file").value = "";
  }
}

function applyImport(replace) {
  if (!pendingImport) return;
  const { rows, meta, skipped = [] } = pendingImport;

  const result = setPlaces(rows, { // main.js
    replace,
    rules: replace ? meta.rules : null,
    view: replace ? meta.view : null,
    filters: replace ? meta.filters : null,
    colors: replace ? meta.categoryColors : null,
    preserveIds: false,
    save: true,
    fit: replace
  });

  if (!result.ok) {
    showImportError("None of those rows could be used. Check the values and try again.");
    return;
  }

  document.getElementById("import-dialog").close();
  pendingImport = null;
  if (skipped.length > 0) {
    showMessage("#warning", `Imported ${result.valid} place(s) and skipped ${skipped.length} row(s): ${formatSkipped(skipped)}`);
  } else {
    hideMessage("#warning");
  }
  toast(replace
    ? `Replaced the map with ${result.valid} place(s).`
    : `Added ${result.valid} place(s).`);
}

// ---------- Wiring ----------

document.getElementById("import-file").addEventListener("change", event => handleImportFile(event.target.files[0]));

const importDrop = document.getElementById("import-drop");
importDrop.addEventListener("dragover", event => {
  event.preventDefault();
  importDrop.classList.add("dragover");
});
importDrop.addEventListener("dragleave", () => importDrop.classList.remove("dragover"));
importDrop.addEventListener("drop", event => {
  event.preventDefault();
  importDrop.classList.remove("dragover");
  handleImportFile(event.dataTransfer.files[0]);
});

// Don't let a file dropped outside the drop zone navigate the page
const importDialog = document.getElementById("import-dialog");
importDialog.addEventListener("dragover", event => event.preventDefault());
importDialog.addEventListener("drop", event => event.preventDefault());

document.getElementById("import-parse").addEventListener("click", () => {
  try {
    renderImportPreview(parseImportText(document.getElementById("import-paste").value));
  } catch (error) {
    showImportError(error.message);
  }
});

document.getElementById("import-add").addEventListener("click", () => applyImport(false));
document.getElementById("import-replace").addEventListener("click", () => applyImport(true));
