// Betroffen-Liste + Alert-Banner (Task 2.4). Zählregel nach Design D5:
// angekündigte Verfügungen (effective_from in der Zukunft) zählen NICHT zu den
// betroffenen Kreisen — sie tragen ein Uhr-Badge, keinen Betroffen-Status.
// Banner-Grammatik: „Stallpflicht gilt in 1 Kreis" (Singular), sonst
// „… in X Kreisen" (Plural); Partial-Suffix mit/ohne Zonen-Genauigkeit.
// Die Orts-Rolle (Ausbruchsort vs. Maßnahmenbereich) ist eine v1-Heuristik auf
// der Scope-Notiz-Wortlaut; mit nationalen Datenquellen wird sie ein
// Datenfeld (erinnert, separates Change).
(function () {
  "use strict";

  var D = window.SiteData;

  // Bundesland-Kürzel (wie in den Daten) → Name; synchron zu den GEN-Namen
  // aus geo/bundeslaender.geo.json (VG250).
  var LKZ_NAMES = {
    bw: "Baden-Württemberg", by: "Bayern", be: "Berlin", bb: "Brandenburg",
    hb: "Bremen", hh: "Hamburg", he: "Hessen", mv: "Mecklenburg-Vorpommern",
    ni: "Niedersachsen", nw: "Nordrhein-Westfalen", rp: "Rheinland-Pfalz",
    sl: "Saarland", sn: "Sachsen", st: "Sachsen-Anhalt", sh: "Schleswig-Holstein",
    th: "Thüringen"
  };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function bannerText(n, partial, noGeo) {
    if (n <= 0) return "Aktuell ist kein Kreis betroffen";
    var base = n === 1 ? "Stallpflicht gilt in 1 Kreis" : "Stallpflicht gilt in " + n + " Kreisen";
    if (partial > 0) {
      base += " — " + partial + " davon teilweise";
      base += noGeo > 0
        ? " (" + noGeo + " davon ohne Zonen-Genauigkeit)"
        : " (nur innerhalb der Zonen)";
    }
    return base;
  }

  function locationRole(entry) {
    var note = entry.scope_note || "";
    // Die Zone „reicht in den Kreis hinein" => der Kreis ist Maßnahmenbereich;
    // ein Ausbruch wird im Kreis selbst beschrieben => Ausbruchsort.
    if (/reichen in den Kreis|reichen .* hinein/i.test(note)) return "Maßnahmenbereich";
    if (/Ausbruch/i.test(note)) return "Ausbruchsort";
    return "";
  }

  function excerpt(note, max) {
    max = max || 140;
    if (note.length <= max) return note;
    var cut = note.slice(0, max);
    var sp = cut.lastIndexOf(" ");
    return (sp > 40 ? cut.slice(0, sp) : cut) + "…";
  }

  function itemHTML(x) {
    var e = x.entry;
    var bl = LKZ_NAMES[e.bundesland] || e.bundesland;
    var role = locationRole(e);
    var h = "<li class='aktiv-item'>";
    h += "<a class='aktiv-name' href='index.html#kreis=" + esc(x.ars) + "'>🔶 " + esc(e.name) + "</a>";
    if (e.partial) h += " <span class='partial-chip'>" + (x.touched ? "teilweise" : "teilweise (Zone unbekannt)") + "</span>";
    h += "<p class='aktiv-meta'>" + esc(bl);
    if (e.av_number) h += " · AV Nr. " + esc(e.av_number);
    if (e.state_since) h += " · seit " + esc(D.formatDate(e.state_since));
    h += "</p>";
    if (role) {
      h += "<p class='aktiv-loc'>📍 " + esc(role);
      if (e.scope_note) h += " — " + esc(excerpt(e.scope_note));
      h += "</p>";
    }
    h += "</li>";
    return h;
  }

  function render() {
    var banner = document.getElementById("aktiv-banner");
    var list = document.getElementById("aktiv-list");
    Promise.all([D.loadLatest(), D.loadGeo("kreise")]).then(function (res) {
      var data = res[0];
      var byArs = {};
      res[1].features.forEach(function (f) { byArs[f.properties.ARS] = f; });
      var active = D.activeEntries(data)
        .map(function (ars) { return { ars: ars, entry: data.kreise[ars] }; })
        .sort(function (a, b) {
          var sa = a.entry.state_since || "";
          var sb = b.entry.state_since || "";
          if (sa !== sb) return sa < sb ? -1 : 1;
          return (a.entry.name || "").localeCompare(b.entry.name || "", "de");
        });
      active.forEach(function (x) {
        x.touched = !!(x.entry.partial && D.zoneTouches(byArs[x.ars], data.circles));
      });
      var n = active.length;
      var partialN = active.filter(function (x) { return x.entry.partial; }).length;
      var noGeoN = active.filter(function (x) { return x.entry.partial && !x.touched; }).length;
      banner.textContent = (n === 0 ? "✅ " : "🔶 ") + bannerText(n, partialN, noGeoN);
      banner.className = "alert-banner " + (n === 0 ? "calm" : "alarm");
      if (!n) {
        list.innerHTML =
          "<li class='empty'>Derzeit ist in keinem erfassten Kreis Stallpflicht aktiv.</li>";
        return;
      }
      list.innerHTML = active.map(itemHTML).join("");
    }).catch(function (err) {
      console.error("Aktive Liste: Daten konnten nicht geladen werden.", err);
      banner.textContent =
        "⚠️ Daten konnten nicht geladen werden — die Seite muss über HTTP " +
        "ausgeliefert werden (lokal z. B. http://127.0.0.1:8321; file:// " +
        "funktioniert nicht).";
      banner.className = "alert-banner alarm";
    });
  }

  // Für Verifikation (Banner-Grammatik 1 vs. 3, Orts-Rollen):
  window.AktivView = { bannerText: bannerText, locationRole: locationRole };

  render();
})();