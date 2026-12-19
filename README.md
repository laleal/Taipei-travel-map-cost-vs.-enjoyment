# Travel Map: Cost vs. Enjoyment

Which Taipei places are worth the money? An interactive map, list and chart of places,
where everyone can set their own rules for what counts as cheap and what counts as enjoyable,
add their own places, and save or share the result.

Plain HTML, CSS and JavaScript ([D3](https://d3js.org) + [Leaflet](https://leafletjs.com)): nothing to install or build.
It is a static site, so it can be hosted for free on GitHub Pages. There is no server and no account:
saved data stays in each visitor's browser unless they export it or share a link.

## What it does

- **Map symbols:** size = price (bigger is pricier), fill level = enjoyment (5/5 is a full circle), colour = category or verdict.
- **Verdicts:** every place gets one of four verdicts: *Great value* (cheap and enjoyable), *Worth the splurge* (pricey but enjoyable), *Only if nearby* (cheap but less enjoyable), *Skip it* (pricey and less enjoyable).
- **Verdict rules you can change:** "enjoyable means at least ★4" and "cheap means up to NT$…" with a separate slider for each category. Verdicts update everywhere as you drag.
- **Filters:** quick views (All, Free only, Great value, Most enjoyable), search, verdict, category and max price. The numbers next to each checkbox show how many places it would show.
- **List of places**, sortable by verdict, enjoyment, price or name.
- **Top N chart:** the chart header has a **Top N** box. Leave it empty for all matching places, or enter a number to show only the first N places in the current sort order. The chart image download uses this view.
- **Google links for every place:** Google Maps, Street View and Directions (by public transport). No API key needed.
- **Everything is linked:** click a place in the list, on the map or in the chart and it's highlighted in all three.
- **Colour by** category or verdict (switch above the map).
- **Add, edit and delete places in the page:** enter a place by hand (name, category, cost, enjoyment, note, optional Google Maps link). Set its location by typing latitude/longitude, clicking or dragging the pin on the small map, pasting a full Google Maps link, or searching an address. Edit or delete any place from the list, popup or chart.
- **Import from a file or spreadsheet:** upload CSV, JSON or TSV files, or paste rows copied from Excel/Google Sheets. A preview shows how many rows are valid and which rows will be skipped, then asks whether to **Replace** the current places or **Add** them.
- **Autosave in the browser:** places, rules, view and filters are kept in this browser's `localStorage`. A reminder on first use (and under **Help**) explains that data is per-browser and not uploaded, and recommends saving a copy before switching devices or clearing browser data.
- **Save & share:**
  - CSV download (UTF-8 with BOM so Excel opens Chinese text correctly) of **all** places or **only the currently visible** places — you choose each time.
  - Project file (JSON) containing places, rules, view, filters and category colours; importing it with **Replace** restores everything.
  - PNG image of the map (title, date, map and legend) or of the chart (title, legend, current Top N and a caption saying which sort/rule/date it shows).
  - Share link containing the whole map (compressed into the URL `#` fragment). Opening a share link shows a preview and never overwrites the map already saved in the visitor's browser on its own; the visitor can choose **Save to this browser** or **Discard shared map**.

## What's in the folder

| File | What it does | Suggested owner |
|---|---|---|
| `index.html` | Page layout: toolbar, filters, map, list, rules, chart and dialogs | anyone |
| `css/style.css` | Colours, spacing, fonts, dialogs, phone layout | anyone |
| `js/config.js` | **Settings**: starting rules, verdicts, map, Google options, storage keys, export settings, address search | anyone |
| `js/shared.js` | Helpers: symbols, prices, stars, dates, Google links, popup/list text | |
| `js/store.js` | Reads/writes saved data in this browser (`localStorage`) | |
| `js/map.js` | The Leaflet map, its symbols, popups and legend | map person |
| `js/list.js` | The list of places, sorting and edit buttons | list person |
| `js/chart.js` | The D3 chart: dots, names, rule line, legend, Top N | chart person |
| `js/filters.js` | The filter and rule controls | filters person |
| `js/editor.js` | Add/edit/delete place dialog, location picker, Google link parser, address search | |
| `js/import.js` | CSV/TSV/JSON parsing, preview, and Replace/Add apply | |
| `js/save.js` | CSV/project downloads, PNG images, share link, reset buttons | |
| `js/welcome.js` | First-use reminder and Help dialog | |
| `js/main.js` | Loads and checks the data, works out verdicts, redraws everything, wires the page | |

Giving each person their own file means fewer merge conflicts.

## The data (`travel-map/data/places.csv`)

The first line should contain these columns:
`name,category,lat,lon,cost_twd,enjoyment,note,maps_url`

| Column | Example | Notes |
|---|---|---|
| `name` | Raohe Night Market | required |
| `category` | Food | required; new categories get a colour and a "cheap" slider automatically |
| `lat`, `lon` | 25.0510, 121.5775 | required; right-click a place in Google Maps to copy them (latitude first) |
| `cost_twd` | 250 | required; number only, no "NT$"; 0 shows as "Free" |
| `enjoyment` | 5 | required; 1 to 5; halves like 4.5 are fine |
| `note` | Famous pepper buns at the entrance | *optional*: a short tip shown in the list and popup |
| `maps_url` | https://maps.app.goo.gl/… | *optional*: your own Google Maps link for that place |

Rows with a missing or invalid value are skipped, and a yellow message at the top of the page lists their line numbers.
If a value contains a comma, put it in double quotes.

### Importing files and pasted rows

Open **Import** and choose a file (or drag it onto the drop area), or paste rows from a spreadsheet and click **Preview pasted rows**.

- **CSV / TSV / pasted spreadsheet rows:** use the same columns as above. A header row is recommended but not required; without a header, columns are read in the standard order `name, category, lat, lon, cost_twd, enjoyment, note, maps_url`. Tab-separated rows copied from Excel or Google Sheets work too. The parser auto-detects comma, tab and semicolon separators.
- **JSON:** either an array of place objects (`[{ "name": "...", ... }, ...]`) or a project object with a `"places"` array. A project file can also include `rules`, `view`, `filters` and `categoryColors`; these are restored only when you choose **Replace**.
- **JSON project file shape:** `{ app, version, savedAt, places: [...], rules: { enjoyableMin, cheapLimits }, view: { colorBy, sortBy, chartTopN }, filters: { search, categories, maxPrice, verdicts }, categoryColors: { Category: "#rrggbb" } }`. Only `places` is required when hand-writing JSON; missing optional fields fall back to defaults.
- **Preview first:** nothing changes until you click **Replace current places** or **Add to current places**. Invalid rows are listed (with row names/numbers) and skipped. The warning stays visible after the import so you can check what was skipped.
- **Replace vs Add:** Replace swaps in the imported list and resets filters/rules/view (or restores them from a project file); category colours for categories that still exist are kept stable, and new categories get unused colours. Add appends the new places, keeps your current rules, filters, view and existing category colours, and checks the filters for any new categories so the new places are visible.
- Imported places receive fresh stable numeric IDs; `id` values in imported files are not trusted.

## Settings (`js/config.js`)

- `dataFile`: the demo data file loaded on first visit (`data/places.csv`).
- `enjoyableMin`, `cheapLimitDefault`, `cheapLimits`: where the rule sliders start.
- `verdicts`: rename the four verdicts or change their colours (keep the `key`s).
- `mapCenter`, `mapZoom`: starting map view.
- `tileUrl`, `tileAttribution`: map tiles and credit line (keep the OpenStreetMap credit visible).
- `googleSearchSuffix`: added to names when searching Google Maps (", Taipei").
- `googleEmbedKey` (optional): a Google **Maps Embed API** key shows a Street View picture inside each map popup.
  Without it, the popup shows a Street View *link*, which needs no key.
  If you add a key, restrict it to your GitHub Pages address in Google Cloud, because this file is public.
- **Saving and sharing:**
  - `storageKey` (`travel-map:v1`) and `welcomeKey` (`travel-map:welcome-seen`): `localStorage` keys. Change the version in `storageKey` if the saved format ever changes.
  - `maxShareUrlLength` (8000): show a "very long link" warning above this length.
  - `imagePixelRatio` (2): PNG sharpness; set to 1 for smaller files.
- **Address search (`geocode`):** `enabled`, `url`, `minIntervalMs`, `notice`.
  - Uses OpenStreetMap's [Nominatim](https://nominatim.org/) service: free, no key, but it is **rate-limited**, needs internet, and sends the typed search text to nominatim.openstreetmap.org from the visitor's browser. Only one search runs at a time and repeat clicks inside `minIntervalMs` show a "please wait" message.
  - To remove address search completely, set `geocode.enabled = false`. Its field and notices disappear; typing coordinates, clicking the small map, dragging the pin and pasting a full Google Maps link still work.
  - Short `maps.app.goo.gl/...` links cannot be resolved in the browser without a server/API key. The dialog explains this and suggests the small map, address search, or a full Google Maps URL instead. Full URLs containing `@lat,lon`, `!3d...!4d...`, or `q`/`ll`/`query`/`center=lat,lon` are parsed automatically.

## Saving, sharing and reminders

- **Autosave:** data edits, rules, view choices, filters and Top N are saved to `localStorage` in the visitor's browser. Nothing is sent to a server. Status text near the top shows whether the map is demo data, loaded from this browser, saved here, or a shared preview.
- **First-use reminder / Help:** the first time the page opens it shows a dialog explaining that work is saved only in this browser and is not shared automatically, with shortcuts to Add, Import and Save. Closing it remembers that it was seen; the **Help** button reopens it. If `geocode.enabled` is true, the dialog and form show the Nominatim notice.
- **Storage blocked or full:** if the browser refuses to save (private mode, full storage, disabled site data), the page keeps working in memory but shows a notice that changes will be lost when the page is closed or reloaded, with a shortcut to Save & share. When storage becomes writable again, the next edit saves normally.
- **Unreadable saved data:** if the saved text is damaged, the page removes it, shows a warning, and falls back to the demo map.
- **CSV export:** always asks **All current places** or **Only the places currently shown**; file names include the date (`taipei-travel-map-YYYY-MM-DD.csv`).
- **Project file:** downloads `taipei-travel-map-project-YYYY-MM-DD.json` with `places`, `rules`, `view`, `filters` and `categoryColors`. Import it to move a map to another browser/device; choosing **Replace** restores the rules, view, filters and colours too.
- **PNG images:** map image includes an export header (title + date), the map and legend; chart image includes the title, legend, the current Top N subset (if set) and a caption with the scope, sort, enjoyable rule and date. Images are drawn in the browser with `html-to-image`; the map needs the OSM tiles to load (internet). If the image library did not load, a message suggests using CSV or taking a screenshot instead.
- **Share link:** built from the current places, rules, view, filters and category colours, compressed with `lz-string` into `#data=...` after the page URL. Opening it shows **Shared map — not saved in this browser yet** with two choices:
  - **Save to this browser** stores the shared map locally and removes the `#data=` hash.
  - **Discard shared map** reloads without the hash and goes back to the map already saved in this browser (or the demo map if none).
  - While previewing a shared map, changing filters/rules/Top N does not overwrite the visitor's saved data. Adding, editing, deleting or importing a place saves the current shared map (with the change) and clears the hash; the visitor can also leave at any time with Discard. If the visitor has no saved map yet, Discard returns to the demo data.
  - Very long links trigger a warning that some chat apps may cut them off; the project file is the safer fallback. A damaged/cut-off link shows an error and falls back to the saved/demo map.
- **Reset:** **Load demo data** and **Start empty** in Save & share ask for confirmation first and replace what is saved in this browser.

## Dependencies and browser requirements

Everything is loaded from CDNs at runtime; there is no install or build step. Because the page loads libraries, map tiles and optional address search from the internet, it needs a connection for those parts.

| Library | Used for | If it fails to load |
|---|---|---|
| [Leaflet 1.9.4](https://leafletjs.com) | Map, tiles, popups, small location picker | Map is unavailable; list/chart still work |
| [D3 v7](https://d3js.org) | Chart, CSV parsing/formatting | Chart and demo CSV loading fail |
| [html-to-image 1.11.13](https://github.com/bubkoo/html-to-image) | Map and chart PNG images | CSV/project/share still work; image button shows a message |
| [lz-string 1.5.0](https://github.com/pieroxy/lz-string) | Compressing share links | Share link shows a warning; CSV/project still work |

Requires a modern browser with `<dialog>`, `localStorage`, `fetch` and ES2017+ JavaScript (current Chrome, Edge, Firefox, Safari).

## Run it on your computer

Don't open `index.html` by double-clicking it: browsers block the page from loading the CSV that way (and address/map features may be limited). Use one of these from the folder that contains `index.html` (`travel-map/`):

- **VS Code + Live Server:** open the project in VS Code, install the **Live Server** extension if needed, and click **Go Live** in the bottom status bar. The page reloads every time you save.
- **Python:** in a terminal, run `cd travel-map` (if you are in the project root), then `python -m http.server` (or `py -m http.server` on Windows), then go to http://localhost:8000. Press Ctrl + C to stop.

> Serving from the project root instead? Run `python -m http.server --directory travel-map` and open http://localhost:8000, or run `python -m http.server` at the root and open http://localhost:8000/travel-map/.

## Edit in the browser (nothing to install)

Open the repo on GitHub and press the **`.`** key. This opens **github.dev**, which is VS Code in the browser.
Edit files, then go to **Source Control** (left sidebar), write a message and click **Commit & Push**.
The GitHub Pages site updates about a minute later.

## Working together without conflicts

- **Sync (pull) before you start**, and commit + push when you finish.
- Small, frequent commits are better than one big one at the end.
- If two people must change the same file, tell each other first.

## Publish (GitHub Pages, free)

The site files (`index.html`, `css/`, `js/`, `data/`) live in the `travel-map/` folder of this project.

1. Make sure `travel-map/index.html` and its `css/`, `js/`, `data/` folders are at the publishing root you choose. For a project page at `https://<username>.github.io/<repo-name>/`, copy the **contents of `travel-map/`** to the repo root (or use a `docs/` folder and select it below).
2. In the repo: **Settings → Pages → Build and deployment → Source: "Deploy from a branch" → Branch: `main`, folder: `/ (root)`** (or `/docs`) **→ Save.**
3. After a minute the site is live at `https://<username>.github.io/<repo-name>/`. If you publish the whole repo unchanged with `travel-map/` nested inside, the app is at `https://<username>.github.io/<repo-name>/travel-map/`.

Share links use whatever address the page is opened at (`location.origin + location.pathname`), so they work from both local testing and GitHub Pages. On a free GitHub account, Pages needs the repo to be **public**.

## Map background

The map uses OpenStreetMap's free tiles: no API key needed, but the "© OpenStreetMap contributors" credit must stay visible.
To use a different map, change `tileUrl` in `js/config.js`.
The map is shown in grey so the coloured symbols stand out; delete the `.leaflet-tile-pane` rule in `css/style.css` for the normal colourful map.
