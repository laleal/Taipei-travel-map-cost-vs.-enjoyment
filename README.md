# Travel Map: Cost vs. Enjoyment

Which Taipei places are worth the money? An interactive map, list and chart of places,
where everyone can set their own rules for what counts as cheap and what counts as enjoyable.

Plain HTML, CSS and JavaScript ([D3](https://d3js.org) + [Leaflet](https://leafletjs.com)): nothing to install or build.

## What it does

- **Map symbols:** size = price (bigger is pricier), fill level = enjoyment (5/5 is a full circle), colour = category or verdict.
- **Verdicts:** every place gets one of four verdicts: *Great value* (cheap and enjoyable), *Worth the splurge* (pricey but enjoyable), *Only if nearby* (cheap but less enjoyable), *Skip it* (pricey and less enjoyable).
- **Verdict rules you can change:** "enjoyable means at least ★4" and "cheap means up to NT$…" with a separate slider for each category. Verdicts update everywhere as you drag.
- **Filters:** quick views (All, Free only, Great value, Most enjoyable), search, verdict, category and max price. The numbers next to each checkbox show how many places it would show.
- **List of places**, sortable by verdict, enjoyment, price or name.
- **Google links for every place:** Google Maps, Street View and Directions (by public transport). No API key needed.
- **Everything is linked:** click a place in the list, on the map or in the chart and it's highlighted in all three.
- **Colour by** category or verdict (switch above the map).

## What's in the folder

| File | What it does | Suggested owner |
|---|---|---|
| `index.html` | Page layout: filters, map, list, rules and chart | anyone |
| `css/style.css` | Colours, spacing, fonts, phone layout | anyone |
| `js/config.js` | **Settings**: starting rules, verdict names and colours, map, Google options | anyone |
| `js/shared.js` | Helpers: symbols, prices, stars, Google links, popup text | |
| `js/map.js` | The Leaflet map, its symbols and legend | map person |
| `js/list.js` | The list of places and sorting | list person |
| `js/chart.js` | The D3 chart: dots, names, rule line, legend | chart person |
| `js/filters.js` | The filter and rule controls | filters person |
| `js/main.js` | Loads and checks the data, works out verdicts, redraws everything | |
| `data/places.csv` | The places (sample rows: replace with ours) | data person |

Giving each person their own file means fewer merge conflicts.

## The data (`data/places.csv`)

The first line must contain these columns: `name,category,lat,lon,cost_twd,enjoyment`

| Column | Example | Notes |
|---|---|---|
| `name` | Raohe Night Market | |
| `category` | Food | new categories get a colour and a "cheap" slider automatically |
| `lat`, `lon` | 25.0510, 121.5775 | right-click a place in Google Maps to copy them (latitude first) |
| `cost_twd` | 250 | number only, no "NT$"; 0 shows as "Free" |
| `enjoyment` | 5 | 1 to 5; halves like 4.5 are fine |
| `note` | Famous pepper buns at the entrance | *optional*: a short tip shown in the list and popup |
| `maps_url` | https://maps.app.goo.gl/… | *optional*: your own Google Maps link for that place |

Rows with a missing or invalid value are skipped, and a yellow message at the top of the page lists their line numbers.
If a value contains a comma, put it in double quotes.

After you put in your real data, delete the "Sample places with made-up ratings" line in `index.html`.

## Settings (`js/config.js`)

- `enjoyableMin`, `cheapLimitDefault`, `cheapLimits`: where the rule sliders start.
- `verdicts`: rename the four verdicts or change their colours (keep the `key`s).
- `googleSearchSuffix`: added to names when searching Google Maps (", Taipei").
- `googleEmbedKey` (optional): a Google **Maps Embed API** key shows a Street View picture inside each map popup.
  Without it, the popup shows a Street View *link*, which needs no key.
  If you add a key, restrict it to your GitHub Pages address in Google Cloud, because this file is public.

## Run it on your computer

Don't open `index.html` by double-clicking it: browsers block the page from loading the CSV that way. Use one of these:

- **VS Code + Live Server:** install the **Live Server** extension (VS Code suggests it when you open the folder) and click **Go Live** in the bottom status bar. The page reloads every time you save.
- **Python:** open a terminal in this folder, run `python -m http.server` (or `py -m http.server` on Windows), then go to http://localhost:8000. Press Ctrl + C to stop.

## Edit in the browser (nothing to install)

Open the repo on GitHub and press the **`.`** key. This opens **github.dev**, which is VS Code in the browser.
Edit files, then go to **Source Control** (left sidebar), write a message and click **Commit & Push**.
The GitHub Pages site updates about a minute later.

## Working together without conflicts

- **Sync (pull) before you start**, and commit + push when you finish.
- Small, frequent commits are better than one big one at the end.
- If two people must change the same file, tell each other first.

## Publish (GitHub Pages, free)

Repo **Settings → Pages → Build and deployment → Source: "Deploy from a branch" → Branch: `main`, folder: `/ (root)` → Save.**
After a minute the site is live at `https://<username>.github.io/<repo-name>/`.

On a free GitHub account, Pages needs the repo to be **public**.

## Map background

The map uses OpenStreetMap's free tiles: no API key needed, but the "© OpenStreetMap contributors" credit must stay visible.
To use a different map, change `tileUrl` in `js/config.js`.
The map is shown in grey so the coloured symbols stand out; delete the `.leaflet-tile-pane` rule in `css/style.css` for the normal colourful map.
