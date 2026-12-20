// config.js: settings you can change without touching the rest of the code.

const CONFIG = {
  dataFile: "data/places.csv",

  // ---------- Language and theme ----------
  // Both are saved in each visitor's browser. Languages live in js/locales/<code>.js.
  languageKey: "travel-map:language",
  themeKey: "travel-map:theme",

  // ---------- Verdict rules ----------
  // These are only the starting values: everyone can change them with the sliders on the page.
  enjoyableMin: 4,        // "enjoyable" means at least this many stars (out of 5)
  cheapLimitDefault: 200, // "cheap" means this price or less (NT$), unless the category has its own limit...
  cheapLimits: {          // ...set here. Map symbols also use 200/400 as their soft halo / fade cues.
    Food: 300,
    Shopping: 300,
    Sightseeing: 300
  },

  // The four verdicts, best first. You can rename them or change their colours,
  // but keep the keys (great, splurge, nearby, skip): the code uses them.
  // The English text is a fallback; translations live in js/locales/en.js and zh-Hant.js.
  verdicts: [
    { key: "great",   label: "Great value",       hint: "Cheap and enjoyable",       color: "#2a9d5c" },
    { key: "splurge", label: "Worth the splurge", hint: "Pricey but enjoyable",      color: "#7b5cc4" },
    { key: "nearby",  label: "Only if nearby",    hint: "Cheap but less enjoyable",  color: "#e09b1b" },
    { key: "skip",    label: "Skip it",           hint: "Pricey and less enjoyable", color: "#d1453b" }
  ],

  // ---------- Category colours ----------
  // Used the first time a category appears (and for older saved maps that still carry an
  // automatically assigned colour). Categories not listed here get unused colours from the
  // palette in main.js. Project files and share links can still override these colours.
  defaultCategoryColors: {
    Culture: "#2f6fed",     // blue
    Food: "#e8590c",        // orange
    Museum: "#7048e8",      // purple
    Nature: "#2f9e44",      // green
    Shopping: "#db2777",    // pink
    Sightseeing: "#d4a106"  // golden yellow
  },

  // ---------- Map ----------
  // Main map: OpenFreeMap vector tiles are free, need no API key, and let labels follow the
  // language switch (no Chinese labels when English is selected). If MapLibre or WebGL is
  // unavailable, the OpenStreetMap raster tiles below are used instead.
  // Keep the credit lines visible whichever basemap is used.
  mapStyle: "https://tiles.openfreemap.org/styles/liberty",
  // Which place-name fields each language reads on the vector map. Add a line here when a new
  // language needs its own labels; "name" is the local name (Traditional Chinese in Taipei).
  mapLabelFields: {
    en: ["coalesce", ["get", "name_en"], ["get", "name:en"], ["get", "name:latin"], ["get", "name"]],
    "zh-Hant": ["coalesce", ["get", "name:zh-Hant"], ["get", "name_zh-Hant"], ["get", "name:zh"], ["get", "name"]]
  },
  mapAttribution: '&copy; <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> ' +
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  tileUrl: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  tileAttribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  mapCenter: [25.05, 121.54],
  mapZoom: 12,

  // ---------- Google Maps links ----------
  // Added after each place name when searching Google Maps, so it finds the Taipei one.
  googleSearchSuffix: ", Taipei",

  // Optional: a Google "Maps Embed API" key shows a Street View picture inside each map popup.
  // Leave it empty to show only the "Street View" link (no key needed).
  // If you add a key, restrict it to your website's address in Google Cloud, because this file is public.
  googleEmbedKey: "",

  // ---------- Saving and sharing ----------
  // Saved data lives in the visitor's browser under these localStorage keys.
  // Change the version (v1) if the saved format ever changes.
  storageKey: "travel-map:v1",
  welcomeKey: "travel-map:welcome-seen",
  // Share links longer than this get a warning (some chat apps cut long links off).
  maxShareUrlLength: 8000,
  // PNG export sharpness: 2 = retina (crisper, bigger file), 1 = smaller file.
  imagePixelRatio: 2,

  // ---------- Address search (optional) ----------
  // Uses OpenStreetMap's Nominatim service: free, no key, but rate-limited and online-only.
  // To remove address search completely, set enabled: false (the rest of the app is unaffected).
  // Its notice text lives in the locale files under "geocode.notice".
  geocode: {
    enabled: true,
    url: "https://nominatim.openstreetmap.org/search",
    minIntervalMs: 1000
  }
};
