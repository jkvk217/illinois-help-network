/* Home page city picker and local links.
 *
 * The home page has the same "Choose your city" band as the food and resources
 * pages. Picking a city here does not open a new page: it remembers the city in
 * localStorage ("217cares.city") and points every home link (nav, cards and
 * need buttons) at that city's pages. The food, resources and city pages read
 * the same key, so the chosen city stays in place as you move through the site.
 *
 * On a first visit, with no city chosen yet, the home page asks to use the
 * reader's location. If allowed, it finds the city closest to them from
 * data/il-cities-geo.json, remembers that city and opens its page right away.
 * The same location choice is stored in "217cares.geo", the key the food page
 * and the micro-pantry map use, so the reader is not asked again later.
 */
(function () {
  "use strict";

  var KEY = "217cares.city";
  var IL_CITIES = [
    "Addison", "Algonquin", "Alton", "Arlington Heights", "Aurora", "Bartlett", "Batavia",
    "Belleville", "Belvidere", "Berwyn", "Bloomingdale", "Bloomington", "Blue Island",
    "Bolingbrook", "Buffalo Grove", "Burbank", "Calumet City", "Carbondale", "Carol Stream",
    "Carpentersville", "Champaign", "Chicago", "Chicago Heights", "Cicero", "Collinsville",
    "Crest Hill", "Crystal Lake", "Danville", "Darien", "Decatur", "DeKalb", "Des Plaines",
    "Dolton", "Downers Grove", "East Moline", "East Peoria", "Edwardsville", "Elgin",
    "Elk Grove Village", "Elmhurst", "Elmwood Park", "Evanston", "Frankfort", "Freeport",
    "Galesburg", "Geneva", "Glen Ellyn", "Glendale Heights", "Glenview", "Granite City",
    "Grayslake", "Gurnee", "Hanover Park", "Highland Park", "Hoffman Estates",
    "Homer Glen", "Huntley", "Joliet", "Kankakee", "Lake in the Hills", "Lansing",
    "Libertyville", "Lisle", "Lockport", "Lombard", "Loves Park", "Machesney Park",
    "Maywood", "McHenry", "Melrose Park", "Moline", "Montgomery", "Morton Grove",
    "Mount Prospect", "Mundelein", "Naperville", "New Lenox", "Niles", "Normal",
    "North Chicago", "Northbrook", "O'Fallon", "Oak Forest", "Oak Lawn", "Oak Park",
    "Orland Park", "Oswego", "Palatine", "Park Forest", "Park Ridge", "Pekin", "Peoria",
    "Plainfield", "Quincy", "Rock Island", "Rockford", "Rolling Meadows", "Romeoville",
    "Roselle", "Round Lake Beach", "Schaumburg", "Skokie", "South Elgin", "South Holland",
    "Springfield", "St. Charles", "Streamwood", "Tinley Park", "Urbana", "Vernon Hills",
    "Villa Park", "Waukegan", "West Chicago", "Westmont", "Wheaton", "Wheeling", "Wilmette",
    "Woodridge", "Woodstock", "Yorkville", "Zion"
  ];
  var SPRINGFIELD = "Springfield";
  var GEO_KEY = "217cares.geo";
  var GEO_URL = "/data/il-cities-geo.json";
  var lang = document.documentElement.lang === "es" ? "es" : "en";
  var es = lang === "es";
  var T = {
    en: {
      ask: "Use your location to open the page for the city closest to you?",
      allow: "Use my location",
      dismiss: "Not now",
      locating: "Finding the city closest to you\u2026",
      denied: "Location is off, so pick your city below.",
      error: "Couldn't read your location. Pick your city below.",
      unsupported: "This browser can't share a location. Pick your city below.",
      geoFail: "Couldn't load the city list. Check your connection and try again."
    },
    es: {
      ask: "\u00bfUsar tu ubicaci\u00f3n para abrir la p\u00e1gina de la ciudad m\u00e1s cercana a ti?",
      allow: "Usar mi ubicaci\u00f3n",
      dismiss: "Ahora no",
      locating: "Buscando la ciudad m\u00e1s cercana a ti\u2026",
      denied: "La ubicaci\u00f3n est\u00e1 desactivada, as\u00ed que elige tu ciudad abajo.",
      error: "No pudimos leer tu ubicaci\u00f3n. Elige tu ciudad abajo.",
      unsupported: "Este navegador no puede compartir la ubicaci\u00f3n. Elige tu ciudad abajo.",
      geoFail: "No se pudo cargar la lista de ciudades. Revisa tu conexi\u00f3n e int\u00e9ntalo de nuevo."
    }
  }[lang];

  function citySlug(name) {
    return String(name || "").toLowerCase()
      .replace(/['.]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function readStoredCity() {
    try {
      var value = localStorage.getItem(KEY);
      return value && IL_CITIES.indexOf(value) !== -1 ? value : "";
    } catch (e) {
      return "";
    }
  }

  function saveCity(name) {
    try {
      if (name) localStorage.setItem(KEY, name);
      else localStorage.removeItem(KEY);
    } catch (e) { /* storage can be blocked */ }
  }

  function readGeoPref() {
    try { return localStorage.getItem(GEO_KEY); } catch (e) { return null; }
  }

  function saveGeoPref(value) {
    try { localStorage.setItem(GEO_KEY, value); } catch (e) { /* storage can be blocked */ }
  }

  function distanceMiles(a, b) {
    var R = 3958.8, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad;
    var dLng = (b.lng - a.lng) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }

  function nearestCity(cities, lat, lng) {
    var best = null, bestMi = Infinity;
    (cities || []).forEach(function (c) {
      if (!c || typeof c.lat !== "number" || typeof c.lng !== "number") return;
      var mi = distanceMiles({ lat: lat, lng: lng }, c);
      if (mi < bestMi) { bestMi = mi; best = c; }
    });
    return best;
  }

  function pageForCity(city) {
    if (city.name === SPRINGFIELD) return es ? "/food?lang=es" : "/food";
    return (es ? "/es/pantries/" : "/pantries/") + (city.slug || citySlug(city.name));
  }

  /* Ask once for location, then open the page for the closest city. */
  function initGeoPrompt() {
    var bar = document.getElementById("home-geo");
    if (!bar) return;
    var text = document.getElementById("home-geo-text");
    var allow = document.getElementById("home-geo-allow");
    var dismiss = document.getElementById("home-geo-dismiss");
    if (!text || !allow || !dismiss) return;
    /* A chosen city is already in place: leave the navigation as it is. */
    if (readStoredCity()) return;
    var pref = readGeoPref();
    if (pref === "dismissed") return;

    function show(msg) { text.textContent = msg; }

    function stop(msg) {
      show(msg);
      allow.hidden = true;
      dismiss.hidden = true;
      bar.hidden = false;
    }

    function nearestFrom(lat, lng) {
      return fetch(GEO_URL, { cache: "no-store" }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (data) {
        return nearestCity((data && data.cities) || [], lat, lng);
      });
    }

    function locate(ok, fail) {
      var done = false;
      var watchdog = setTimeout(function () {
        if (done) return;
        done = true;
        fail({ code: 3 });
      }, 13000);
      navigator.geolocation.getCurrentPosition(function (pos) {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        ok(pos.coords.latitude, pos.coords.longitude);
      }, function (err) {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        fail(err || { code: 2 });
      }, { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 });
    }

    function openClosest(lat, lng, onFail) {
      nearestFrom(lat, lng).then(function (city) {
        if (!city) { onFail(); return; }
        saveGeoPref("granted");
        saveCity(city.name);
        window.location.href = pageForCity(city);
      }).catch(onFail);
    }

    /* Already allowed on this site: no offer strip, no browser prompt. */
    if (pref === "granted") {
      if (!navigator.geolocation) return;
      locate(function (lat, lng) {
        openClosest(lat, lng, function () { /* stay on the home page */ });
      }, function () { /* stay quiet */ });
      return;
    }

    function askLocation() {
      if (!navigator.geolocation) { stop(T.unsupported); return; }
      allow.disabled = true;
      dismiss.disabled = true;
      show(T.locating);
      locate(function (lat, lng) {
        openClosest(lat, lng, function () {
          allow.disabled = false;
          dismiss.disabled = false;
          show(T.geoFail);
        });
      }, function (err) {
        saveGeoPref("dismissed");
        stop(err && err.code === 1 ? T.denied : T.error);
      });
    }

    allow.textContent = T.allow;
    dismiss.textContent = T.dismiss;
    allow.addEventListener("click", askLocation);
    dismiss.addEventListener("click", function () {
      saveGeoPref("dismissed");
      bar.hidden = true;
    });
    show(T.ask);
    bar.hidden = false;
  }

  function init() {
    initGeoPrompt();
    var select = document.getElementById("city-select");
    if (!select) return;
    var status = document.querySelector("[data-city-status]");

    select.innerHTML = "";
    var first = document.createElement("option");
    first.value = "";
    first.textContent = es ? "Elige tu ciudad…" : "Select your city…";
    select.appendChild(first);
    IL_CITIES.forEach(function (name) {
      var opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    });
    select.value = readStoredCity();

    function currentCity() { return select.value || ""; }

    function linkFor(kind, cat) {
      var city = currentCity();
      var local = city && city !== SPRINGFIELD;
      var slug = local ? citySlug(city) : "";
      if (kind === "food") {
        if (local) return (es ? "/es/pantries/" : "/pantries/") + slug;
        return es ? "/food?lang=es" : "/food";
      }
      if (kind === "resources") {
        if (local) return "/resources/" + slug + (es ? "?lang=es" : "");
        return es ? "/resources?lang=es" : "/resources";
      }
      var base = local ? "/resources/" + slug : "/resources";
      var query = [];
      if (cat) query.push("cat=" + encodeURIComponent(cat));
      if (es) query.push("lang=es");
      return base + (query.length ? "?" + query.join("&") : "");
    }

    function update() {
      Array.prototype.forEach.call(document.querySelectorAll("[data-city-target]"), function (a) {
        a.setAttribute("href", linkFor(a.getAttribute("data-city-target"), a.getAttribute("data-cat") || ""));
      });
      var city = currentCity();
      if (status) {
        status.hidden = !city;
        status.textContent = city
          ? (es ? "Mostrando páginas locales para " + city + "." : "Showing local pages for " + city + ".")
          : "";
      }
    }

    select.addEventListener("change", function () {
      saveCity(select.value);
      update();
    });
    update();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
