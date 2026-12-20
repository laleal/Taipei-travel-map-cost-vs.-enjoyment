// import.js: reads CSV/TSV/JSON files or pasted spreadsheet rows, and runs the Import dialog.

let pendingImport = null;
let importError = null; // function returning the error text, so it can follow a language change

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
    throw importProblem("import.errorJson");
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
    throw importProblem("import.errorJsonShape");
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

// An error whose message can be translated again when the language changes
function importProblem(key) {
  const error = new Error(t(key));
  error.key = key;
  return error;
}

function parseImportText(text) {
  const clean = text.replace(/^\uFEFF/, "").trim();
  if (!clean) throw importProblem("import.errorEmpty");
  if (clean.startsWith("[") || clean.startsWith("{")) return parseJsonImport(clean);
  return parseDelimitedImport(clean);
}

// ---------- The Import dialog ----------

function openImportDialog() {
  pendingImport = null;
  importError = null;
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
  importError = () => (typeof message === "function" ? message() : message);
  const error = document.getElementById("import-error");
  error.hidden = false;
  error.textContent = importError();
  document.getElementById("import-preview").hidden = true;
  document.getElementById("import-add").disabled = true;
  document.getElementById("import-replace").disabled = true;
}

function renderImportPreview(result) {
  pendingImport = result;
  importError = null;
  document.getElementById("import-error").hidden = true;

  const preview = document.getElementById("import-preview");
  const skipped = result.skipped || [];
  const hasBundle = Boolean(result.meta?.rules || result.meta?.view || result.meta?.filters);
  const count = result.rows.length;
  preview.hidden = false;
  preview.innerHTML =
    `<p><strong>${count}</strong> ${escapeHtml(t("import.validLabel", { count }))}` +
      (skipped.length
        ? `${escapeHtml(t("common.comma"))}<strong class="bad">${skipped.length}</strong> ${escapeHtml(t("import.skippedLabel", { count: skipped.length }))}`
        : "") +
    `${escapeHtml(t("common.period"))}</p>` +
    (hasBundle ? `<p class="hint">${escapeHtml(t("import.bundleHint"))}</p>` : "") +
    (skipped.length
      ? `<details><summary>${escapeHtml(t("import.showSkipped"))}</summary><ul>` +
        skipped.slice(0, 50).map(item => `<li>${escapeHtml(skippedRowText(item))}</li>`).join("") +
        (skipped.length > 50 ? `<li>${escapeHtml(t("import.moreRows", { count: skipped.length - 50 }))}</li>` : "") +
        `</ul></details>`
      : "");

  const hasRows = count > 0;
  document.getElementById("import-add").disabled = !hasRows;
  document.getElementById("import-replace").disabled = !hasRows;
}

// Called when the language changes while the dialog is open
function refreshImportDialog() {
  if (!document.getElementById("import-dialog").open) return;
  if (pendingImport) renderImportPreview(pendingImport);
  else if (importError) document.getElementById("import-error").textContent = importError();
}

// Show a problem thrown while reading an import, translated again if the language changes
function showImportFailure(error) {
  showImportError(error && error.key ? () => t(error.key) : String((error && error.message) || error));
}

async function handleImportFile(file) {
  if (!file) return;
  try {
    if (file.size > 5 * 1024 * 1024) throw importProblem("import.errorTooLarge");
    const text = await file.text();
    renderImportPreview(parseImportText(text));
  } catch (error) {
    showImportFailure(error);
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
    showImportError(() => t("import.errorNoRows"));
    return;
  }

  document.getElementById("import-dialog").close();
  pendingImport = null;
  importError = null;
  if (skipped.length > 0) {
    showMessage("#warning", () => t("warning.importedSkipped", {
      places: result.valid, rows: skipped.length, details: formatSkipped(skipped)
    }));
  } else {
    hideMessage("#warning");
  }
  toast(t(replace ? "toast.replaced" : "toast.importedAdded", { count: result.valid }));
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
    showImportFailure(error);
  }
});

document.getElementById("import-add").addEventListener("click", () => applyImport(false));
document.getElementById("import-replace").addEventListener("click", () => applyImport(true));
