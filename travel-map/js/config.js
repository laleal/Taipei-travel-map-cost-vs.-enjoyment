// config.js: settings you can change without touching the rest of the code.

const CONFIG = {
  dataFile: "data/places.csv",

  // ---------- Verdict rules ----------
  // These are only the starting values: everyone can change them with the sliders on the page.
  enjoyableMin: 4,        // "enjoyable" means at least this many stars (out of 5)
  cheapLimitDefault: 200, // "cheap" means this price or less (NT$)...
  cheapLimits: {          // ...unless the category has its own limit here
    Food: 300,
    Shopping: 300,
    Sightseeing: 300
  },

  // The four verdicts, best first. You can rename them or change their colours,
  // but keep the keys (great, splurge, nearby, skip): the code uses them.
  verdicts: [
    { key: "great",   label: "Great value",       hint: "Cheap and enjoyable",       color: "#2a9d5c" },
    { key: "splurge", label: "Worth the splurge", hint: "Pricey but enjoyable",      color: "#7b5cc4" },
    { key: "nearby",  label: "Only if nearby",    hint: "Cheap but less enjoyable",  color: "#e09b1b" },
    { key: "skip",    label: "Skip it",           hint: "Pricey and less enjoyable", color: "#d1453b" }
  ],

  // ---------- Map ----------
  // OpenStreetMap's tiles are free and need no API key, as long as the credit line stays visible.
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
  geocode: {
    enabled: true,
    url: "https://nominatim.openstreetmap.org/search",
    minIntervalMs: 1000,
    notice: "Address search uses OpenStreetMap's Nominatim service. It is rate-limited and needs internet."
  }
};
