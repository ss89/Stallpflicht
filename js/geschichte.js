// Jahres-Geschichte (Task 2.5): Jahr-Auswahl lädt data/history/<jahr>.json
// bei Bedarf (Design D2: client-gerendert, deep-linkbar via #jahr=<jahr>).
// Die verfügbaren Jahre werden per Probe-Fetch entdeckt (aktuelles Jahr
// rückwärts, Stopp nach zwei aufeinanderfolgenden 404).
(function () {
  "use strict";

  var D = window.SiteData;

  var EFFECT = {
    active: { label: "Stallpflicht verhängt", cue: "🔶" },
    partial: { label: "Teilaufhebung", cue: "🔶" },
    lifted: { label: "Stallpflicht aufgehoben", cue: "✅" },
    unchanged: { label: "Änderung (ohne Zustandswechsel)", cue: "ℹ️" }
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function discoverYears() {
    var now = new Date().getFullYear();
    var years = [];
    var misses = 0;
    function tryYear(y) {
      if (y < now - 9 || misses >= 2) return Promise.resolve(years);
      return D.loadJSON("data/history/" + y + ".json")
        .then(function () {
          years.push(y);
          misses = 0;
          return tryYear(y - 1);
        })
        .catch(function () {
          misses++;
          return tryYear(y - 1);
        });
    }
    return tryYear(now);
  }

  function currentYearFromHash() {
    var m = location.hash.replace(/^#/, "").match(/^jahr=(\d{4})$/);
    return m ? parseInt(m[1], 10) : null;
  }

  function render(year) {
    var list = document.getElementById("hist-list");
    list.innerHTML = "<li class='empty'>Lade Ereignisse für " + year + "…</li>";
    D.loadHistory(year).then(function (doc) {
      var evts = (doc.events || []).slice().sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
      });
      if (!evts.length) {
        list.innerHTML = "<li class='empty'>Keine erfassten Ereignisse für " + year + ".</li>";
        return;
      }
      list.innerHTML = evts.map(function (e) {
        var eff = EFFECT[e.effect] || { label: e.effect || "unbekannt", cue: "•" };
        var h = "<li class='hist-item'>";
        h +=
          "<p class='hist-when'><span class='hist-date'>" + esc(D.formatDate(e.date)) +
          "</span> " + eff.cue + " " + esc(eff.label) + "</p>";
        h +=
          "<p class='aktiv-meta'><a class='aktiv-name' href='index.html#kreis=" +
          esc(e.kreis_ars) + "'>" + esc(e.kreis_name) + "</a>";
        if (e.av_number) h += " · AV Nr. " + esc(e.av_number);
        h += "</p>";
        if (e.title) h += "<p class='hist-title'>" + esc(e.title) + "</p>";
        var links = [];
        if (e.source_url) links.push(["Bekanntmachung ↗", e.source_url]);
        if (e.pdf_url) links.push(["PDF ↗", e.pdf_url]);
        if (links.length) {
          h += "<p class='hist-links'>";
          links.forEach(function (l) {
            h +=
              "<a href='" + esc(l[1]) + "' target='_blank' rel='noopener'>" +
              esc(l[0]) + "</a> ";
          });
          h += "</p>";
        }
        h += "</li>";
        return h;
      }).join("");
    }).catch(function (err) {
      console.error("Geschichte: Daten konnten nicht geladen werden.", err);
      list.innerHTML =
        "<li class='empty'>⚠️ Daten für " + year + " konnten nicht geladen " +
        "werden — die Seite muss über HTTP ausgeliefert werden (file:// " +
        "funktioniert nicht).</li>";
    });
  }

  function boot() {
    var sel = document.getElementById("jahr-select");
    discoverYears().then(function (years) {
      years.sort(function (a, b) { return b - a; });
      years.forEach(function (y) {
        var opt = document.createElement("option");
        opt.value = String(y);
        opt.textContent = String(y);
        sel.appendChild(opt);
      });
      var y = currentYearFromHash();
      if (!y || years.indexOf(y) === -1) y = years.length ? years[0] : new Date().getFullYear();
      sel.value = String(y);
      render(y);
      sel.addEventListener("change", function () {
        var y = parseInt(sel.value, 10);
        location.hash = "jahr=" + sel.value;
        // Direkt rendern: der hashchange-Handler überspringt eigene
        // Hash-Events (sel.value ist bereits neu), sonst bleibt die Liste
        // stehen.
        render(y);
      });
      window.addEventListener("hashchange", function () {
        var y2 = currentYearFromHash();
        if (y2 && String(y2) !== sel.value) {
          sel.value = String(y2);
          render(y2);
        }
      });
    }).catch(function (err) {
      console.error("Geschichte: Jahre konnten nicht ermittelt werden.", err);
      var main = document.querySelector("main");
      if (main) {
        var p = document.createElement("p");
        p.className = "load-error";
        p.textContent =
          "Die Jahresdaten konnten nicht geladen werden — die Seite muss " +
          "über HTTP ausgeliefert werden (lokal z. B. http://127.0.0.1:8321; " +
          "file:// funktioniert nicht).";
        main.appendChild(p);
      }
    });
  }

  // Für Verifikation (Jahr-Erkennung, Deep-Link-Parsing):
  window.GeschichteView = { currentYearFromHash: currentYearFromHash, EFFECT: EFFECT };

  boot();
})();