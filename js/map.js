// Zweistufige Karte (Design D3): nationale Ansicht mit Bundesland-Umrissen als
// Navigationszielen, Badges mit betroffener Kreis-Zahl und Zonen-Kreisen.
// Drill-down in ein Bundesland rendert Kreis-Flächen nach Status (Design D4:
// hellrot aktiv / hellgrün inaktiv / weiß unbekannt, einheitlicher Stroke,
// nicht-weißer Canvas). Angekündigte Verfügungen (noch nicht in Kraft, Design
// D5) bekommen ein Uhr-Badge. Deep-Links #bundesland=<lkz> / #kreis=<ars>
// mit Back/Forward-Navigation. Auf nationaler Ebene werden keine Kreis-
// Polygone geladen (kreise.geo.json erst beim ersten Drill-down).
(function () {
  "use strict";

  var D = window.SiteData;
  var NATIONAL_CENTER = [51.15, 10.3];
  var NATIONAL_ZOOM = 6;

  var map = L.map("map", {
    center: NATIONAL_CENTER,
    zoom: NATIONAL_ZOOM,
    minZoom: 5,
    maxZoom: 12
  });
  window.STALLPFL_MAP = map; // Handle für Debug/Tests (Tasks 2.x)

  var blData = null;
  var latest = null;
  var kreiseData = null;
  var kreiseLoading = null;
  var kreiseLayer = null;
  var clockLayer = null;
  var badges = null;
  var zones = null;
  var strokeLayer = null;
  var infoLayer = null;

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // Tooltips innerhalb der Karte halten (Nutzeranforderung 21.12.2026):
  // Lange Texte brechen um (CSS: .leaflet-tooltip max-width), und die
  // Position wird nach jedem Leaflet-Positionspass gegen die Kartengrenzen
  // geklemmt. Stateless pro Frame (kein Offset-Drift bei Sticky-Tooltips).
  // Nutzt das private _updatePosition-Hook von Leaflet 1.9.4 (Vendor ist
  // gepinnt); fehlt die Methode, bleibt das Verhalten unveraendert.
  (function () {
    var proto = window.L && L.Tooltip && L.Tooltip.prototype;
    if (!proto || typeof proto._updatePosition !== "function") return;
    var orig = proto._updatePosition;
    proto._updatePosition = function () {
      orig.apply(this, arguments);
      var cont = this._container;
      if (!cont || !this._map || !cont.offsetParent) return;
      var mc = this._map.getContainer().getBoundingClientRect();
      var b = cont.getBoundingClientRect();
      var ms = this._map.getSize();
      var left = b.left - mc.left;
      var top = b.top - mc.top;
      var dx = 0;
      var dy = 0;
      if (left < 4) dx = 4 - left;
      else if (left + b.width > ms.x - 4) dx = ms.x - 4 - (left + b.width);
      if (top < 4) dy = 4 - top;
      else if (top + b.height > ms.y - 4) dy = ms.y - 4 - (top + b.height);
      if (dx || dy) {
        var p = L.DomUtil.getPosition(cont);
        L.DomUtil.setPosition(cont, L.point(p.x + dx, p.y + dy));
      }
    };
  })();

  function today() {
    return D.isoDate(new Date());
  }

  function entryFor(ars) {
    return latest && latest.kreise ? latest.kreise[ars] : undefined;
  }

  function bundeslandName(lkz) {
    if (!blData) return "";
    var target = String(lkz).toLowerCase();
    for (var i = 0; i < blData.features.length; i++) {
      if (blData.features[i].properties.LKZ.toLowerCase() === target) {
        return blData.features[i].properties.GEN;
      }
    }
    return "";
  }

  function openSheetFor(feature) {
    if (!window.KreisSheet) return;
    window.KreisSheet.open({
      ars: feature.properties.ARS,
      name: feature.properties.GEN,
      bundeslandName: bundeslandName(feature.properties.LKZ),
      entry: entryFor(feature.properties.ARS),
      feature: feature,
      circles: latest && latest.circles
    });
  }

  // Angekündigt = server state "announced" ODER state "active" mit
  // effective_from in der Zukunft (Fallback, Design D5) — zählt nicht zu den
  // aktiven Kreisen (Zählregel 2.4).
  function announced(entry) {
    if (!entry) return false;
    if (entry.state === "announced") return true;
    return !!(
      entry.state === "active" &&
      entry.effective_from &&
      entry.effective_from > today()
    );
  }

  function stateLabel(entry, feature) {
    if (!entry) return "kein Datenstand";
    if (entry.state === "inactive") return "Stallpflicht aufgehoben";
    if (entry.state === "unknown") return "kein Datenstand";
    if (announced(entry)) {
      return "angekündigt — in Kraft ab " + D.formatDate(entry.effective_from);
    }
    if (entry.partial) {
      return D.zoneTouches(feature, latest && latest.circles)
        ? "teilweise betroffen: Stallpflicht nur innerhalb der Zone"
        : "teilweise betroffen — Zonen-Fläche unbekannt";
    }
    return "Stallpflicht verhängt";
  }

  function ensureKreise() {
    if (kreiseData) return Promise.resolve(kreiseData);
    if (!kreiseLoading) {
      kreiseLoading = D.loadGeo("kreise").then(function (g) {
        kreiseData = g;
        return g;
      });
    }
    return kreiseLoading;
  }

  function bundeslandFeature(lkz) {
    if (!blData) return null;
    var target = String(lkz).toLowerCase();
    for (var i = 0; i < blData.features.length; i++) {
      if (blData.features[i].properties.LKZ.toLowerCase() === target) {
        return blData.features[i];
      }
    }
    return null;
  }

  // --- Ansicht + Deep-Links ----------------------------------------------

  function parseHash() {
    var h = location.hash.replace(/^#/, "");
    var m;
    if ((m = h.match(/^bundesland=([a-z]{2})$/))) return { type: "bl", lkz: m[1] };
    if ((m = h.match(/^kreis=(\d{5})$/))) return { type: "kreis", ars: m[1] };
    return null;
  }

  function setSel(lkz) {
    var sel = document.getElementById("bundesland-select");
    if (sel) sel.value = lkz ? String(lkz).toLowerCase() : "";
  }

  function hideDrill() {
    if (kreiseLayer) {
      map.removeLayer(kreiseLayer);
      kreiseLayer = null;
    }
    if (clockLayer) {
      map.removeLayer(clockLayer);
      clockLayer = null;
    }
    if (strokeLayer) {
      map.removeLayer(strokeLayer);
      strokeLayer = null;
    }
    if (infoLayer) {
      map.removeLayer(infoLayer);
      infoLayer = null;
    }
  }

  function resetNational(push) {
    hideDrill();
    map.setView(NATIONAL_CENTER, NATIONAL_ZOOM);
    setSel("");
    if (push !== false) {
      history.pushState({ view: "national" }, "", location.pathname + location.search);
    }
  }

  function kreisStyle(feature) {
    var entry = entryFor(feature.properties.ARS);
    var fill = cssVar("--status-unknown");
    // Design D5: angekündigte Verfügungen (noch nicht in Kraft) erhalten eine
    // neutrale Fläche + Uhr-Badge — Rot erst, wenn die Verfügung in Kraft ist.
    if (entry && !announced(entry)) {
      if (entry.state === "active") {
        if (!entry.partial) fill = cssVar("--status-active");
        else
          fill = D.zoneTouches(feature, latest && latest.circles)
            ? cssVar("--status-inactive") // Zone gezeichnet: Basis grün, rote Scheibe zeigt den Schnitt
            : cssVar("--status-active");  // ohne Zonen-Fläche: hellrot + ℹ️-Cue
      } else if (entry.state === "inactive") fill = cssVar("--status-inactive");
    }
    return {
      fillColor: fill,
      fillOpacity: 0.9,
      stroke: false
    };
  }

  function renderClockBadges(lkz) {
    if (!kreiseData) return;
    clockLayer = L.layerGroup().addTo(map);
    kreiseData.features.forEach(function (f) {
      if (f.properties.LKZ.toLowerCase() !== lkz) return;
      var entry = entryFor(f.properties.ARS);
      if (!announced(entry)) return;
      var marker = L.marker(L.geoJSON(f).getBounds().getCenter(), {
        icon: L.divIcon({
          className: "clock-wrap",
          html: '<span class="clock" aria-hidden="true">🕒</span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        }),
        alt: f.properties.GEN,
        keyboard: false
      });
      marker.bindTooltip(
        f.properties.GEN + ": in Kraft ab " + D.formatDate(entry.effective_from),
        { direction: "top" }
      );
      marker.addTo(clockLayer);
    });
  }

  // ℹ️-Cue für teilweise Betroffenheit ohne veröffentlichte Zonen-Fläche:
  // unterscheidet echte Voll-Betroffenheit (hellrot, kein Cue) von fehlenden
  // Detail-Informationen (hellrot + Cue).
  function renderInfoBadges(lkz) {
    if (!kreiseData) return;
    infoLayer = L.layerGroup().addTo(map);
    kreiseData.features.forEach(function (f) {
      if (f.properties.LKZ.toLowerCase() !== lkz) return;
      var entry = entryFor(f.properties.ARS);
      if (!entry || entry.state !== "active" || !entry.partial || announced(entry)) return;
      if (D.zoneTouches(f, latest && latest.circles)) return;
      var marker = L.marker(L.geoJSON(f).getBounds().getCenter(), {
        icon: L.divIcon({
          className: "clock-wrap",
          html: '<span class="info-cue" aria-hidden="true">ℹ️</span>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        }),
        alt: f.properties.GEN,
        keyboard: false
      });
      marker.bindTooltip(
        f.properties.GEN + ": teilweise betroffen — Zonen-Fläche unbekannt",
        { direction: "top" }
      );
      marker.addTo(infoLayer);
    });
  }

  function showKreiseFor(lkz) {
    return ensureKreise().then(function (g) {
      hideDrill();
      var feats = {
        type: "FeatureCollection",
        features: g.features.filter(function (f) {
          return f.properties.LKZ.toLowerCase() === lkz;
        })
      };
      kreiseLayer = L.geoJSON(feats, {
        style: kreisStyle,
        onEachFeature: function (feature, layer) {
          var entry = entryFor(feature.properties.ARS);
          layer.bindTooltip(
            feature.properties.GEN + " — " + stateLabel(entry, feature),
            { sticky: true }
          );
          layer.on("click", function () { openSheetFor(feature); });
        }
      }).addTo(map);
      // Zonen-Kreise bleiben über den Kreis-Flächen sichtbar (Design D4);
      // Marker liegen im markerPane immer über den Pfaden und müssen nicht
      // umgereiht werden (L.Marker hat kein bringToFront).
      if (zones) zones.eachLayer(function (l) {
        if (l instanceof L.Path) l.bringToFront();
      });
      // Kreis-Ränder als reine Strich-Ebene ganz oben: sichtbar über der
      // deckenden Zonen-Scheibe und über den Flächen alike.
      strokeLayer = L.geoJSON(feats, {
        style: { fill: false, color: cssVar("--map-stroke"), weight: 0.7, opacity: 0.8 },
        interactive: false
      }).addTo(map);
      renderClockBadges(lkz);
      renderInfoBadges(lkz);
    });
  }

  function selectBundesland(lkz, opts) {
    lkz = String(lkz).toLowerCase();
    var f = bundeslandFeature(lkz);
    if (!f) return;
    setSel(lkz);
    showKreiseFor(lkz);
    map.fitBounds(L.geoJSON(f).getBounds(), { padding: [24, 24] });
    if (!opts || opts.push !== false) {
      history.pushState({ view: "bl", lkz: lkz }, "", "#bundesland=" + lkz);
    }
  }

  function openKreis(ars, opts) {
    ensureKreise().then(function (g) {
      var f = null;
      for (var i = 0; i < g.features.length; i++) {
        if (g.features[i].properties.ARS === ars) {
          f = g.features[i];
          break;
        }
      }
      if (!f) return;
      var lkz = f.properties.LKZ.toLowerCase();
      setSel(lkz);
      showKreiseFor(lkz);
      map.fitBounds(L.geoJSON(f).getBounds(), { padding: [40, 40], maxZoom: 10 });
      openSheetFor(f);
      if (!opts || opts.push !== false) {
        history.pushState({ view: "kreis", ars: ars }, "", "#kreis=" + ars);
      }
    });
  }

  // --- Suche/Sprung zu einem Kreis (Task 2.7) ------------------------------
  // Die Kreis-Namen kommen lazy aus kreise.geo.json (erst beim Fokus auf das
  // Suchfeld geladen — wie der Drill-down, Design D3). Die Datelist liefert
  // Vorschläge; change (Enter/Blur/Auswahl) springt per openKreis in den
  // Kreis — inklusive Deep-Link #kreis=<ars>.

  var searchInput = null;
  var datalist = null;
  var datalistBuilt = false;

  function kreisTypeLabel(feature) {
    var bez = String(feature.properties.BEZ || "");
    return bez === "Kreisfreie Stadt" || bez === "Stadtkreis" ? "Stadt" : "Landkreis";
  }

  function buildDatalist() {
    if (datalistBuilt || !datalist || !kreiseData) return;
    datalistBuilt = true;
    var fs = kreiseData.features;
    var i;
    // Mehrfach vorkommende Namen (z. B. „München": Stadt und Landkreis
    // desselben Namens) bekommen einen Typ-Zusatz, damit beide über die
    // Suche erreichbar bleiben.
    var counts = {};
    for (i = 0; i < fs.length; i++) {
      var k = String(fs[i].properties.GEN || "").toLowerCase();
      if (k) counts[k] = (counts[k] || 0) + 1;
    }
    var frag = document.createDocumentFragment();
    for (i = 0; i < fs.length; i++) {
      var name = String(fs[i].properties.GEN || "");
      if (!name) continue;
      var opt = document.createElement("option");
      opt.value =
        counts[name.toLowerCase()] > 1
          ? name + " (" + kreisTypeLabel(fs[i]) + ")"
          : name;
      frag.appendChild(opt);
    }
    datalist.appendChild(frag);
  }

  function jumpToName() {
    var q = String((searchInput && searchInput.value) || "").trim().toLowerCase();
    if (!q || !kreiseData) return;
    var fs = kreiseData.features;
    var ars = null;
    var i;
    // 1) Exakte Treffer — nackter Name oder mit Typ-Zusatz
    //    („München" / „München (Stadt)").
    for (i = 0; i < fs.length && !ars; i++) {
      var name = String(fs[i].properties.GEN || "");
      if (!name) continue;
      var full = name.toLowerCase() + " (" + kreisTypeLabel(fs[i]).toLowerCase() + ")";
      if (name.toLowerCase() === q || full === q) ars = fs[i].properties.ARS;
    }
    // 2) Präfix-Treffer für unvollständige Eingaben.
    if (!ars) {
      for (i = 0; i < fs.length; i++) {
        var n2 = String(fs[i].properties.GEN || "").toLowerCase();
        if (n2.indexOf(q) === 0) {
          ars = fs[i].properties.ARS;
          break;
        }
      }
    }
    if (ars) openKreis(ars);
  }

  function initSearch() {
    searchInput = document.getElementById("kreis-search");
    datalist = document.getElementById("kreis-list");
    if (!searchInput || !datalist) return;
    searchInput.addEventListener("focus", function () {
      ensureKreise().then(buildDatalist).catch(function () {});
    });
    searchInput.addEventListener("change", jumpToName);
  }

  function applyViewFromHash() {
    var v = parseHash();
    if (!v) {
      resetNational(false);
      return;
    }
    if (v.type === "bl") selectBundesland(v.lkz, { push: false });
    else openKreis(v.ars, { push: false });
  }

  // --- Nationale Ansicht --------------------------------------------------

  function bundeslandStyle() {
    return {
      color: cssVar("--map-stroke"),
      weight: 1,
      opacity: 0.9,
      fillColor: cssVar("--surface"),
      fillOpacity: 0.6
    };
  }

  function fillDropdown() {
    var sel = document.getElementById("bundesland-select");
    if (!sel || !blData) return;
    blData.features
      .map(function (f) {
        return { lkz: f.properties.LKZ.toLowerCase(), name: f.properties.GEN };
      })
      .sort(function (a, b) { return a.name.localeCompare(b.name, "de"); })
      .forEach(function (n) {
        var opt = document.createElement("option");
        opt.value = n.lkz;
        opt.textContent = n.name;
        sel.appendChild(opt);
      });
    sel.addEventListener("change", function () {
      if (sel.value) selectBundesland(sel.value);
      else resetNational();
    });
  }

  function renderBadges() {
    var counts = D.countByBundesland(latest);
    blData.features.forEach(function (f) {
      var lkz = f.properties.LKZ.toLowerCase();
      var n = counts[lkz] || 0;
      if (n <= 0) return;
      var name = f.properties.GEN;
      var marker = L.marker(L.geoJSON(f).getBounds().getCenter(), {
        icon: L.divIcon({
          className: "badge-wrap",
          html: '<span class="badge">' + n + "</span>",
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        }),
        alt: name,
        keyboard: false
      });
      marker.bindTooltip(name + ": " + D.countLabel(n), { direction: "top" });
      marker.on("click", function () { selectBundesland(lkz); });
      marker.addTo(badges);
    });
  }

  function renderZones() {
    var centers = {};
    // Größere Zonen zuerst: die kleinere Schutzzone liegt oben drauf.
    var circles = (latest.circles || []).slice().sort(function (a, b) {
      return b.radius_m - a.radius_m;
    });
    circles.forEach(function (c) {
      var cssName = c.kind === "schutzone" ? "--zone-schutz" : "--zone-ueberwachung";
      // In-Kraft-Zonen: deckende rote Fläche = betroffene Zone — geografisch,
      // unabhängig vom Kreis-Grundzustand und auch über Geometrie-Lücken;
      // keine Kreis-Basis scheint durch. Kind-Farbe bleibt die Ring-Schrift.
      var inForce = c.status === "active";
      L.circle([c.lat, c.lon], {
        radius: c.radius_m,
        color: cssVar(cssName),
        weight: 2,
        opacity: 0.9,
        fillColor: inForce ? cssVar("--status-active") : cssVar(cssName),
        fillOpacity: inForce ? 1 : 0.15
      })
        .bindTooltip(c.label, { sticky: true })
        .addTo(zones);

      var key = c.lat + "," + c.lon;
      if (!centers[key]) {
        centers[key] = true;
        L.marker([c.lat, c.lon], {
          icon: L.divIcon({
            className: "outbreak-wrap",
            html: '<span class="outbreak"></span>',
            iconSize: [16, 16],
            iconAnchor: [8, 8]
          }),
          alt: "Ausbruchsbetrieb",
          keyboard: false
        })
          .bindTooltip("Ausbruchsbetrieb", { direction: "top" })
          .addTo(zones);
      }
    });
  }

  function boot() {
    Promise.all([D.loadLatest(), D.loadGeo("bundeslaender")]).then(function (res) {
      latest = res[0];
      blData = res[1];
      L.geoJSON(blData, {
        style: bundeslandStyle,
        onEachFeature: function (feature, layer) {
          layer.on("click", function () {
            selectBundesland(feature.properties.LKZ);
          });
        }
      }).addTo(map);
      badges = L.layerGroup().addTo(map);
      zones = L.layerGroup().addTo(map);
      fillDropdown();
      renderBadges();
      renderZones();
      applyViewFromHash(); // Deep-Link beim Laden auswerten
    }).catch(function (err) {
      console.error("Karte: Daten konnten nicht geladen werden.", err);
      // Sichtbarer Hinweis statt stiller grauer Karte — z. B. bei Aufruf
      // per file:// (Fetch ist dort blockiert) oder Server-Ausfall.
      var el = document.getElementById("map");
      if (el) {
        el.innerHTML =
          "<p class='load-error'>Karte: Daten konnten nicht geladen werden. " +
          "Die Seite muss über HTTP ausgeliefert werden (lokal z. B. " +
          "http://127.0.0.1:8321). Ein Aufruf per file:// (Doppelklick auf " +
          "die Datei) funktioniert nicht.</p>";
      }
    });

    window.addEventListener("popstate", applyViewFromHash);
    window.addEventListener("hashchange", applyViewFromHash);
    initSearch();
  }

  boot();
})();