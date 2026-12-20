# Travel Map: Cost vs. Enjoyment

Which Taipei places are actually worth the money? This page turns a list of places into an
interactive **map, list and chart**: every place gets a verdict based on *your* rules for
"cheap" and "enjoyable", and you can add your own places, import a spreadsheet, save the map
in your browser, download pictures, or share the whole map as a link.

It is a static site made of plain HTML, CSS and JavaScript — nothing to install, no server,
no account — so it can be hosted for free on GitHub Pages. Each visitor's map is saved only
in their own browser unless they export it or share a link.

---

## Start here (no coding needed)

You can put this app online for free with **GitHub Pages**.

1. **Put the app on GitHub.** Create a repository (or fork this one). The page files are in
   the `travel-map/` folder: `index.html`, `css/`, `js/` and `data/`. Keep that folder in the
   repository as it is, or copy its *contents* to the publishing folder of your choice.
2. **Turn on Pages.** In the repository open **Settings → Pages → Build and deployment**,
   choose **Source: Deploy from a branch**, pick branch **`main`** and folder **`/ (root)`**
   (or `/docs` if you copied the contents there), then click **Save**.
3. **Open your site.** After about a minute it is live. If you published the repository
   unchanged, the address is
   `https://<username>.github.io/<repo-name>/travel-map/`
   (replace `<username>` and `<repo-name>`). A free GitHub account needs the repository to
   be **public** for Pages to work.

**Tip:** press the **`.`** key on the repository page to open it in the browser editor
(github.dev). Edit a file, open **Source Control** on the left, write a short message and
click **Commit & Push** — the site updates about a minute later.

**Good to know:**

- Visitors do not need GitHub. Just send them the link.
- Share links use whatever address the page is opened at, so they work both on GitHub Pages
  and while testing on your computer.
- The page loads its libraries and map tiles from the internet (see
  [Dependencies](#dependencies-and-browser-requirements)), so visitors need a connection.
- The first time someone opens the page, it asks how they want to begin: **load demo
  places** or **start with an empty map**. Their choice and later edits are saved in *their*
  browser only.
- Nothing is uploaded to a server. To move a map between browsers or phones, use
  **Save & share → Download project** or a share link.

---

## What it can do

### Find places that are worth it

- **Map symbols** at a glance: **size = price** (bigger costs more, with a sensible size
  cap), **fill level = enjoyment** (5/5 is a full circle) and **colour = category or
  verdict**. Category colours are chosen to be easy to tell apart: Food orange,
  Sightseeing golden yellow, Nature green, Museum purple, Culture blue and Shopping pink.
  A soft **green halo** marks cheaper places and very expensive places are
  **faded**; the legend under the map shows the current price cut-offs.
- **Four verdicts** for every place: *Great value* (cheap and enjoyable), *Worth the
  splurge* (pricey but enjoyable), *Only if nearby* (cheap but less enjoyable) and *Skip
  it* (pricey and less enjoyable).
- **Rules you can change:** "enjoyable means at least ★4" and "cheap means up to NT$…" with
  a separate slider for each category. Map, list, chart, legends and popups update as you
  drag.
- **Filters:** quick views (All, Free only, Great value, Most enjoyable), search, verdict,
  category and maximum price. Counts next to each checkbox show how many places it would
  show. A small hint under the search box reminds everyone that search and filters apply to
  the map, the list and the chart at the same time.
- **List of places**, sortable by verdict, enjoyment, price or name.
- **Cost vs. enjoyment chart** with the same symbols as the map, a dashed "enjoyable" line
  and small markers where each category's "cheap" limit sits. The **Top N** box shows only
  the first N places in the current sort order; downloaded chart images use the same view.
- **Everything is linked:** hover or click a place in the list, on the map or in the chart
  and it is highlighted in all three.
- **Google links for every place:** Google Maps, Street View and Directions (by public
  transport). No API key needed.

### Make the map yours

- **Add, edit and delete places right in the page.** Enter the name, category, cost,
  enjoyment and an optional note. Set the location by typing latitude/longitude, clicking
  or dragging the pin on the small map, pasting a full Google Maps link, or searching an
  address.
- **Import from a file or spreadsheet:** upload CSV, TSV or JSON, or paste rows copied from
  Excel or Google Sheets. A preview shows what will be used and which rows will be skipped,
  then you choose **Replace** or **Add**. (Details in
  [Importing files and pasted rows](#importing-files-and-pasted-rows).)
- **Choose how to begin:** on a first visit the page asks whether to **load the demo
  places** (19 ready-made Taipei spots) or **start with an empty map**. The choice is saved
  like any other edit, so returning visitors go straight to their map.
- **Reset or clear data** (in **Save & share**): **Load demo data** puts the demo places
  back; **Clear all data** removes every place and rule after asking for confirmation.
  Language and light/dark choices are kept. Download a project file or CSV first if you
  want to keep a copy.

### Keep it and share it

- **Autosave in this browser:** places, rules, view, filters and Top N are kept in this
  browser's `localStorage`. A status line at the top says whether you are looking at demo
  data, data loaded from this browser, or a shared preview. **Help** explains that data is
  per-browser and not uploaded, and suggests saving a copy before switching devices or
  clearing browser data.
- **Save & share:**
  - **Spreadsheet (CSV):** all places or only the places currently shown, with a UTF-8 BOM
    so Excel opens Chinese text correctly.
  - **Project file (JSON):** places, rules, view, filters and category colours in one file.
    Importing it and choosing **Replace** restores everything.
  - **Images (PNG):** the map (title, date, map and legend) or the chart (title, legend and
    a caption with the Top N scope, sort order, rule and date). Images match the current
    light or dark theme and the current language.
  - **Share link:** the whole map compressed into the address (`#data=…`). Anyone with the
    link can open it — no account needed.
- **Safe share-link preview:** opening a share link never replaces the map already saved in
  the visitor's browser. A notice offers **Save to this browser** or **Discard shared map**.
  A damaged or unusable link falls back to the saved map (or the start choice) with a
  message. Very long links trigger a warning because some chat apps cut them off.

### Language and appearance

- **Language switch (English / 繁體中文):** on a first visit the page follows the browser:
  Traditional Chinese (`zh-TW`, `zh-HK`, `zh-MO`, `zh-Hant`…) or English for everything
  else. A picker in the toolbar switches at any time; the choice is remembered in this
  browser. Titles, buttons, hints, dialogs, status messages, warnings, legends, the chart,
  popups, tooltips and exported image captions all follow the language. Demo place names,
  notes and categories are data from the CSV and stay as written there.
- **English map labels on the vector map:** place labels on the main map and the small
  location map follow the language too (see [Map background](#map-background-and-credits)).
- **Dark mode:** the page follows the device's light/dark setting on a first visit. The
  button in the toolbar switches modes and remembers the choice. The chart, map, popups,
  tooltips, dialogs, controls and PNG exports all adapt.

---

## For developers and maintainers

### What's in the folder

| File | What it does | Suggested owner |
|---|---|---|
| `index.html` | Page layout and dialogs; loads the libraries and scripts in order | anyone |
| `css/style.css` | Colours, spacing, fonts, dialogs, phone layout, light/dark variables | anyone |
| `js/config.js` | **Settings**: language/theme keys, map, verdicts, category colours, rules, Google options, storage, exports, address search | anyone |
| `js/i18n.js` | Tiny translation layer: `I18N.add`, `detect`, `init`, `t`, `applyStatic` | |
| `js/locales/en.js`, `js/locales/zh-Hant.js` | Message catalogues (one file per language) | translators |
| `js/theme.js` | Light/dark mode: follows the system until the visitor chooses | |
| `js/shared.js` | Helpers: symbols, prices, stars, dates, Google links, popup/list text | |
| `js/store.js` | Reads/writes saved data in this browser (`localStorage`) | |
| `js/map.js` | Leaflet map, OpenFreeMap/OSM basemap, symbols, popups and legend | map person |
| `js/list.js` | List of places, sorting and edit buttons | list person |
| `js/chart.js` | D3 chart: dots, names, rule line, legend, Top N | chart person |
| `js/filters.js` | Filter and rule controls | filters person |
| `js/editor.js` | Add/edit/delete dialog, location picker, Google link parser, address search | |
| `js/import.js` | CSV/TSV/JSON parsing, preview and Replace/Add apply | |
| `js/save.js` | CSV/project downloads, PNG images, share link and reset buttons | |
| `js/welcome.js` | Help dialog and its shortcuts | |
| `js/main.js` | Loads and checks data, computes verdicts, redraws everything, start-up flow and wiring | |

Giving each person their own file means fewer merge conflicts. Scripts are plain classic
`<script>` tags loaded at the end of `index.html`; they share globals, so load order matters
(see the comment above the script list in `index.html`).

### The data (`travel-map/data/places.csv`)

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

Rows with a missing or invalid value are skipped, and a yellow warning at the top of the
page lists their row numbers and problems. If a value contains a comma, put it in double
quotes. The demo file has 19 places with costs from NT$0 to NT$600.

### Importing files and pasted rows

Open **Import** and choose a file (or drag it onto the drop area), or paste rows from a
spreadsheet and click **Preview pasted rows**.

- **CSV / TSV / pasted spreadsheet rows:** same columns as above. A header row is recommended
  but not required; without a header, columns are read in the standard order
  `name, category, lat, lon, cost_twd, enjoyment, note, maps_url`. Tab-separated rows from
  Excel or Google Sheets work too. Comma, tab and semicolon separators are auto-detected.
- **JSON:** either an array of place objects (`[{ "name": "...", ... }, ...]`) or a project
  object with a `"places"` array. A project file can also include `rules`, `view`, `filters`
  and `categoryColors`; these are restored only when you choose **Replace**.
- **JSON project shape:** `{ app, version, savedAt, places: [...], rules: { enjoyableMin, cheapLimits }, view: { colorBy, sortBy, chartTopN }, filters: { search, categories, maxPrice, verdicts }, categoryColors: { Category: "#rrggbb" } }`.
  Only `places` is required when hand-writing JSON; missing optional fields fall back to
  defaults.
- **Preview first:** nothing changes until you click **Replace current places** or **Add to
  current places**. Skipped rows are listed in a collapsible section; the warning stays
  visible after the import so you can check what was skipped.
- **Replace vs Add:** Replace swaps in the imported list and resets filters/rules/view (or
  restores them from a project file); category colours for categories that still exist stay
  stable and new categories get unused colours. Add appends the new places, keeps your
  rules, filters, view and existing colours, and checks the filters for any new categories
  so the new places are visible. Category colours that were picked automatically before the
  palette change are moved to the new defaults; custom colours are kept.
- Imported places receive fresh numeric IDs; `id` values in imported files are not trusted.
- If the import dialog is open while the language changes, its preview and error messages
  are re-rendered in the new language.

### Settings (`js/config.js`)

- `dataFile`: the demo data file (`data/places.csv`).
- `languageKey`, `themeKey`: `localStorage` keys remembering the language (`travel-map:language`) and theme (`travel-map:theme`).
- `enjoyableMin`, `cheapLimitDefault`, `cheapLimits`: starting values for the rule sliders.
  `cheapLimitDefault` (200) and its double (400) are also the upper bounds for the map's
  halo and fade cues.
- `verdicts`: change the verdict labels, hints or colours (keep the `key`s: `great`,
  `splurge`, `nearby`, `skip`). The visible labels and hints come from the locale files
  (`verdict.<key>.label` / `.hint`), with these values as fallback.
- `defaultCategoryColors`: colours used the first time each category appears — Food orange
  (`#e8590c`), Sightseeing golden yellow (`#d4a106`), Nature green (`#2f9e44`), Museum purple
  (`#7048e8`), Culture blue (`#2f6fed`) and Shopping pink (`#db2777`). Categories not listed
  get the next unused colour from `CATEGORY_PALETTE` in `main.js`. Saved maps and share
  links still override these, except that colours auto-assigned from the old palette are
  migrated to the new defaults once; custom colours are untouched.
- **Map:** `mapStyle` (OpenFreeMap style URL), `mapLabelFields` (per-language label
  expression for vector tiles), `mapAttribution` (credit line for vector tiles), `tileUrl`
  and `tileAttribution` (OpenStreetMap raster fallback; keep the credit visible),
  `mapCenter`, `mapZoom`.
- **Google links:** `googleSearchSuffix` (added to names when searching Google Maps,
  ", Taipei") and optional `googleEmbedKey`. A Google **Maps Embed API** key shows a Street
  View picture inside each map popup; without it the popup shows a Street View *link*,
  which needs no key. If you add a key, restrict it to your site's address in Google Cloud,
  because this file is public.
- **Saving and sharing:** `storageKey` (`travel-map:v1` — bump the version if the saved
  format ever changes), `welcomeKey` (`travel-map:welcome-seen`), `maxShareUrlLength`
  (8000), `imagePixelRatio` (2; set 1 for smaller images).
- **Address search (`geocode`):** `enabled`, `url`, `minIntervalMs`. It uses OpenStreetMap's
  [Nominatim](https://nominatim.org/) service: free, no key, but rate-limited, online-only,
  and it sends the typed search text to nominatim.openstreetmap.org from the visitor's
  browser. Only one search runs at a time; repeat clicks inside `minIntervalMs` show a
  "please wait" message. Set `enabled: false` to remove address search completely — its
  field and notices disappear, while coordinates, the small map, the pin and pasted full
  Google Maps links still work. The notice text lives in the locale files under
  `geocode.notice`. Short `maps.app.goo.gl/...` links cannot be resolved in the browser
  without a server or API key; the dialog explains this. Full URLs containing `@lat,lon`,
  `!3d...!4d...`, or `q`/`ll`/`query`/`center=lat,lon` are parsed automatically.

### Saving, sharing and reminders

- **Autosave:** data edits, rules, view choices, filters and Top N are saved to
  `localStorage`. Nothing is sent to a server. The status line shows what is loaded
  (`status.*` keys in the locale files) plus the place count.
- **First run / start choice:** when there is no share link and no usable saved data, a
  non-dismissible dialog (`#start-dialog`) asks **Load demo places** or **Start with an
  empty map**. Escape and backdrop clicks are ignored (a `close` guard reopens it if the
  browser still closes it). Choosing demo loads and saves the demo data; choosing empty
  saves an empty map. Both mark the welcome reminder as seen. Returning visitors with saved
  data (including a saved empty map) load it directly.
- **Help dialog:** the **Help** button opens a reminder that data stays in this browser,
  with shortcuts to Add, Import and Save. It also shows automatically for returning
  visitors whose saved data was loaded before the reminder had been seen (or who arrived
  through a share link for the first time).
- **Storage blocked or full:** if the browser refuses to save (private mode, full storage,
  disabled site data), the page keeps working in memory but shows a notice with a shortcut
  to Save & share. When storage becomes writable again, the next edit saves normally.
- **Unreadable saved data:** if the saved text is corrupt or contains no valid places, it is
  removed, a warning is shown, and the start choice opens (language and theme preferences
  are kept). A failed demo load never overwrites saved data.
- **Exports:** CSV names include the date (`taipei-travel-map-YYYY-MM-DD.csv`); project
  files are `taipei-travel-map-project-YYYY-MM-DD.json`; images are
  `taipei-travel-map-YYYY-MM-DD.png` and `taipei-travel-map-chart[-top-N]-YYYY-MM-DD.png`.
  PNGs are drawn with `html-to-image` at `imagePixelRatio`; the map image needs the map
  tiles to load (internet). Both images use the current theme's background (`#ffffff`
  light, `#101418` dark) and the current language.
- **Share link:** built from the current places, rules, view, filters and category colours,
  compressed with `lz-string` into `#data=...`. Opening it shows **Shared map — not saved
  in this browser yet**:
  - **Save to this browser** stores the shared map locally and removes the hash.
  - **Discard shared map** reloads without the hash and returns to the saved map.
  - While previewing, filters/rules/Top N do not overwrite saved data. Adding, editing,
    deleting or importing a place saves the current shared map (with the change) and clears
    the hash. With no saved map, Discard returns to the start choice.
  - Long links warn that chat apps may cut them off; the project file is the safer fallback.
    A damaged or unusable link shows a warning and falls back to the saved map (or the start
    choice).
- **Reset or clear data:** **Load demo data** and **Clear all data** ask for confirmation
  first. Reset to demo replaces the saved map with the demo places. Clear all data saves an
  empty map, hides warnings and keeps language and theme preferences.

### Language and translations

- Each language is a file in `js/locales/<code>.js` that calls
  `I18N.add("<code>", { name, locale, messages })`. `name` is what the picker shows,
  `locale` is passed to `toLocaleString` for dates and numbers, and `messages` maps keys
  like `"chart.title"` to text.
- `t("key", { name: "Raohe" })` fills `{name}` placeholders. With a `count` variable,
  `t("place", { count: 3 })` prefers `place_one` / `place_other` when those keys exist
  (used for English plurals). A missing key falls back to English, then to the key itself.
- Static markup uses `data-i18n="key"` (text), `data-i18n-html="key"` (HTML) or
  `data-i18n-attr="placeholder:key;aria-label:key"`. `I18N.applyStatic()` fills them in,
  and `I18N.setLanguage(code)` remembers the choice.
- Dynamic text is drawn through `t()` and redrawn by `refreshLanguage()` in `main.js`, which
  also refreshes open dialogs, notices, messages, the chart, the map legend and the open
  popup. Toasts, confirmations and messages are produced in the current language.
- **To add a language:** copy `js/locales/en.js` to `js/locales/<code>.js`, translate the
  messages and set `name`/`locale`; add its `<script>` after the other locale files in
  `index.html`; if the map labels need a specific language field, add a line for the code
  to `mapLabelFields` in `js/config.js` (the fallback is the local `name` field). Nothing
  else needs to change. Locale files are plain script files (not JSON) so they load
  without an extra network request or web server.

### Theme

`Theme` in `js/theme.js` sets `data-theme="light|dark"` on `<html>` and CSS variables in
`css/style.css` do the rest. Until the visitor picks a mode with `#theme-toggle`, the page
follows `prefers-color-scheme` (including later system changes). `Theme.onChange(fn)` lets
files that draw with inline colours (the chart, map symbols) redraw, and `Theme.background()`
gives the PNG export background. `Theme.strongInk()` / chart colours adapt the dots' label
outlines. `Theme.updateButton()` refreshes the button label and `aria-label` after a language
change.

### Map background and credits

- **Vector basemap (preferred):** [OpenFreeMap](https://openfreemap.org/) via MapLibre GL JS
  and `maplibre-gl-leaflet`, wrapped in `addBasemap()` in `js/map.js` (used by the main map
  and the small location picker). After the style loads, every symbol layer's `text-field`
  is rewritten with the current language's expression from `mapLabelFields`, so English mode
  shows English labels where the tiles have them (features without an English name fall back
  to their local name). Changing the language re-applies the expression.
- **Raster fallback:** if `CONFIG.mapStyle` is empty, MapLibre or WebGL is unavailable, the
  style errors before becoming ready, or it takes longer than 9 seconds, the same function
  adds OpenStreetMap raster tiles instead (`tileUrl`, `tileAttribution`). The list, chart and
  rest of the page are unaffected. `maplibre-gl-leaflet` disables MapLibre's own attribution
  control and adds `CONFIG.mapAttribution` to Leaflet's attribution box, so the credit stays
  visible in both modes. Keep the OpenFreeMap and OpenStreetMap credits.
- The `maplibre-gl-leaflet` layer is created with `preserveDrawingBuffer: true` so the map
  PNG export can read the WebGL canvas.
- **Grey map styling:** `.leaflet-tile-pane { filter: var(--map-filter); }` greys out the
  basemap (and inverts it in dark mode) so the coloured symbols stand out. Delete that rule
  for the normal colourful map, or tweak `--map-filter`.
- **Symbol cues:** fill level = enjoyment, colour = category or verdict, size =
  `sqrt(cost)` mapped to a radius of 7–17 px. The green halo applies to places costing up to
  `haloPriceLimit()` = the smaller of `cheapLimitDefault` (200) and half the most expensive
  place (rounded); the fade applies above `fadePriceLimit()` = the smaller of
  `2 × cheapLimitDefault` (400) and 80 % of the most expensive place. With only cheap places
  these reduce automatically (e.g. max NT$300 → halo up to NT$150, fade over NT$240). The
  map, list, popup, tooltip and legend all use the same `symbolSvg()` and thresholds.
- **Other map bits:** Leaflet's zoom buttons are localised with `map.zoomIn` / `map.zoomOut`;
  MapLibre's canvas gets `map.aria`; Leaflet's zoom control is added by hand in `map.js` and
  `editor.js` to allow translated titles.

### Dependencies and browser requirements

Everything is loaded from CDNs at runtime; there is no install or build step.

| Library | Used for | If it fails to load |
|---|---|---|
| [Leaflet 1.9.4](https://leafletjs.com) | Map, tiles, popups, small location picker | Map is unavailable; list/chart still work |
| [MapLibre GL JS 5](https://maplibre.org/) + [maplibre-gl-leaflet 0.1.4](https://github.com/maplibre/maplibre-gl-leaflet) | OpenFreeMap vector basemap with language-aware labels | Falls back to OpenStreetMap raster tiles (needs WebGL to be useful, 9 s timeout) |
| [D3 v7](https://d3js.org) | Chart, CSV parsing/formatting, scales | Chart and demo CSV loading fail |
| [html-to-image 1.11.13](https://github.com/bubkoo/html-to-image) | Map and chart PNG images | CSV/project/share still work; image buttons show a message |
| [lz-string 1.5.0](https://github.com/pieroxy/lz-string) | Compressing and reading share links | Share link shows a warning; CSV/project still work |

Map data © OpenStreetMap contributors; vector tiles and style © OpenFreeMap. Address search
uses OpenStreetMap Nominatim. Requires a modern browser with `<dialog>`, `localStorage`,
`fetch`, ES2017+ JavaScript and (for the vector basemap) WebGL — current Chrome, Edge,
Firefox and Safari.

### Run it on your computer

Don't open `index.html` by double-clicking it: browsers block the page from loading the
demo CSV that way (the page shows an error explaining this; everything else still works).
Serve the folder instead. From the project root:

- **Python:** `python -m http.server --directory travel-map` (or `py -m http.server --directory travel-map` on Windows), then open http://localhost:8000. Press Ctrl + C to stop.
- **VS Code + Live Server:** open the project in VS Code, install the **Live Server**
  extension if needed, and click **Go Live** in the bottom status bar. The page reloads
  whenever you save.

### Working together without conflicts

- **Sync (pull) before you start**, and commit + push when you finish.
- Small, frequent commits are better than one big commit at the end.
- If two people must change the same file, tell each other first.

### Publish (GitHub Pages, free)

The site files (`index.html`, `css/`, `js/`, `data/`) live in the `travel-map/` folder of
this project.

1. Make sure `travel-map/index.html` and its `css/`, `js/` and `data/` folders are at the
   publishing root you choose. For a project page at
   `https://<username>.github.io/<repo-name>/`, copy the **contents of `travel-map/`** to the
   repository root (or use a `docs/` folder and select it below).
2. In the repository: **Settings → Pages → Build and deployment → Source: "Deploy from a
   branch" → Branch: `main`, folder: `/ (root)`** (or `/docs`) **→ Save.**
3. After a minute the site is live at `https://<username>.github.io/<repo-name>/`. If you
   publish the repository unchanged with `travel-map/` nested inside, the app is at
   `https://<username>.github.io/<repo-name>/travel-map/`.

Share links use whatever address the page is opened at (`location.origin +
location.pathname`), so they work from both local testing and GitHub Pages. On a free
GitHub account, Pages needs the repository to be **public**.

### Manual checks after changes

1. Open the page with site data cleared: the start dialog appears in the browser's language
   (or the remembered one) and follows the system light/dark setting; Escape and backdrop
   clicks do not dismiss it. Both choices work and survive a reload.
2. Switch language and theme with a place selected; check toolbar, status, filters, rules,
   list, chart, map legend, popups, help/place/import/save dialogs, warnings and toasts.
   Reload to confirm both choices persist.
3. Download map and chart PNGs in both themes; confirm background, captions and map tiles
   are present.
4. Check symbol halo/fade in map, list, popup and legend; check the legend price cut-offs
   change with the data. Check the category colours are easy to tell apart in the map,
   list, chart and legend (Food orange, Sightseeing yellow, Nature green, Museum purple).
5. Submit the Add place dialog with missing fields: the error should appear beside the
   Cancel/Add place buttons without scrolling (and on its own line at phone width), and
   should switch language with the rest of the dialog.
6. Import valid, partly invalid and malformed data; check preview, skipped-row details and
   Replace/Add.
7. Open a share link (fresh load) with and without saved data; check notice, Save and
   Discard; try a damaged link.
8. Block the CDN for MapLibre (or disable WebGL) and confirm the raster map and its
   attribution still load. Resize to phone width (~390 px) and check for sideways scrolling.
