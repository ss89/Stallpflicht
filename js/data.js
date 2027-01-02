// Datenladung (Same-Origin-Fetch, Design D6) + gemeinsame Helfer.
// Nutzt von Karte (2.x), Aktiv-Liste (2.4) und Geschichte (2.5).
(function (global) {
  "use strict";

  function loadRaw(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + " -> HTTP " + r.status);
      return r.json();
    });
  }

  var latestPromise = null; // gemeinsamer In-Flight-Fetch für loadLatest
  function storedGeneration() {
    try { return sessionStorage.getItem("stallpflicht:generated_at"); } catch (e) { return null; }
  }

  function rememberGeneration(gen) {
    if (!gen) return;
    try { sessionStorage.setItem("stallpflicht:generated_at", String(gen)); } catch (e) {}
  }

  // Cache-Busting über den Generierungs-Zeitstempel (Design D6): Innerhalb
  // einer Generation bleibt der cb-Parameter stabil (Browser/CDN können
  // cachen); eine neue Generation erzeugt eine neue URL und damit frische
  // Daten — ohne manuelles Cache-Leeren.
  function bust(url) {
    var cb = storedGeneration() || String(Date.now());
    return url + (url.indexOf("?") === -1 ? "?" : "&") + "cb=" + encodeURIComponent(cb);
  }

  function loadJSON(url) {
    return fetch(bust(url), { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " -> HTTP " + r.status);
      return r.json();
    });
  }

  function isoDate(d) {
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  // "in Kraft" = Zustand active UND Inkrafttretensdatum (falls gesetzt) nicht
  // in der Zukunft — server state "announced" und angekündigte Verfügungen
  // (client-Derivation aus effective_from, Design D5) zählen nicht zu den
  // aktiven Kreisen.
  function inForce(entry, today) {
    if (!entry || entry.state !== "active") return false;
    if (!entry.effective_from) return true;
    return entry.effective_from <= (today || isoDate(new Date()));
  }

  function activeEntries(data) {
    if (!data || !data.kreise) return [];
    return Object.keys(data.kreise).filter(function (ars) {
      return inForce(data.kreise[ars]);
    });
  }

  function countByBundesland(data) {
    var counts = {};
    activeEntries(data).forEach(function (ars) {
      var bl = data.kreise[ars].bundesland;
      counts[bl] = (counts[bl] || 0) + 1;
    });
    return counts;
  }

  function countLabel(n) {
    return n === 1 ? "1 betroffener Kreis" : n + " betroffene Kreise";
  }

  // "2026-11-05" -> "05.11.2026"
  function formatDate(iso) {
    if (!iso) return "";
    var p = String(iso).split("-");
    return p.length === 3 ? p[2] + "." + p[1] + "." + p[0] : String(iso);
  }

  // Zonen-Geometrie: berührt ein veröffentlichter Zonen-Kreis den Kreis?
  // Karte: teilweise betroffener Kreis mit Zone = grüne Basis + rote Scheibe;
  // ohne Zone = hellrot + ℹ️-Cue. Liste/Banner nutzen dasselbe Urteil.
  function pointInRing(lat, lng, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var yi = ring[i][0], xi = ring[i][1], yj = ring[j][0], xj = ring[j][1];
      if ((yi > lat) !== (yj > lat) &&
          lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function zoneTouches(feature, circles) {
    if (!feature || !feature.geometry || !circles || !circles.length) return false;
    var polys = feature.geometry.type === "MultiPolygon"
      ? feature.geometry.coordinates
      : [feature.geometry.coordinates];
    var outers = polys.map(function (poly) {
      return poly[0].map(function (c) { return [c[1], c[0]]; });
    });
    var KMLAT = 111.1949;
    for (var ci = 0; ci < circles.length; ci++) {
      var c = circles[ci];
      var rKm = c.radius_m / 1000;
      var dLat = rKm / KMLAT;
      var dLon = dLat / Math.max(Math.cos((c.lat * Math.PI) / 180), 0.01);
      for (var oi = 0; oi < outers.length; oi++) {
        var ring = outers[oi];
        if (pointInRing(c.lat, c.lon, ring)) return true;
        for (var vi = 0; vi < ring.length; vi++) {
          var dy = (ring[vi][0] - c.lat) * KMLAT;
          var dx = (ring[vi][1] - c.lon) * KMLAT * Math.cos((c.lat * Math.PI) / 180);
          if (Math.sqrt(dx * dx + dy * dy) <= rKm) return true;
        }
        for (var si = 0; si < 32; si++) {
          var a = (si / 32) * 2 * Math.PI;
          if (pointInRing(c.lat + dLat * Math.cos(a), c.lon + dLon * Math.sin(a), ring)) return true;
        }
      }
    }
    return false;
  }

  global.SiteData = {
    loadJSON: loadJSON,
    loadLatest: function () {
      // Memoized: Chrome (Status-Zeile) und Seiten-Module teilen sich einen
      // Fetch — ein cb-Wert, eine Anfrage pro Seitenlademount.
      if (!latestPromise) {
        latestPromise = loadJSON("data/latest.json").then(function (doc) {
          rememberGeneration(doc.generated_at);
          return doc;
        });
      }
      return latestPromise;
    },
    loadHistory: function (jahr) { return loadJSON("data/history/" + jahr + ".json"); },
    loadGeo: function (name) { return loadRaw("geo/" + name + ".geo.json"); },
    isoDate: isoDate,
    inForce: inForce,
    activeEntries: activeEntries,
    countByBundesland: countByBundesland,
    countLabel: countLabel,
    formatDate: formatDate,
    zoneTouches: zoneTouches
  };
})(window);