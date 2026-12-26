// Kreis-Detailblatt (Task 2.3): Status, AV-Nummer + Datum, Scope-Notiz,
// Inkrafttretensdatum (falls relevant) und Quellen-Links. Demo-Einträge zeigen
// einen Demo-Hinweis statt Links. Öffnet per Klick auf einen Kreis (im
// Drill-down) und bei #kreis=<ars>-Deep-Links.
(function () {
  "use strict";

  var D = window.SiteData;
  var dlg = null;
  var bound = false;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function announced(entry) {
    if (!entry) return false;
    // Server state "announced" (add-stall-status-lifecycle) zählt vorrangig;
    // Fallback: aktive client-Derivation aus effective_from (Design D5).
    if (entry.state === "announced") return true;
    return !!(
      entry.state === "active" &&
      entry.effective_from &&
      entry.effective_from > D.isoDate(new Date())
    );
  }

  function stateHTML(entry, feature, circles) {
    if (entry && entry.gray_reason) {
      return (
        "<p class='sheet-state unknown'>Nicht überwacht</p>" +
        "<p>" + esc(entry.gray_reason) + "</p>"
      );
    }
    if (!entry || entry.state === "unknown") {
      return (
        "<p class='sheet-state unknown'>Kein Datenstand</p>" +
        "<p>Für diesen Kreis liegen derzeit keine gescannten Daten vor.</p>"
      );
    }
    if (announced(entry)) {
      return (
        "<p class='sheet-state announced'>🕒 Stallpflicht angekündigt — in Kraft ab " +
        esc(D.formatDate(entry.effective_from)) +
        "</p>"
      );
    }
    if (entry.state === "active") {
      if (entry.partial) {
        return (
          "<p class='sheet-state active'>🔶 Teilweise betroffen</p>" +
          "<p>" + (D.zoneTouches(feature, circles)
            ? "Die Stallpflicht gilt nur für die Flächen des Kreises innerhalb der Zone rund um den Ausbruchsbetrieb — nicht für den gesamten Kreis. Auf der Karte ist genau dieser Schnitt rot markiert."
            : "Die Stallpflicht gilt nur innerhalb der Zone rund um den Ausbruchsbetrieb — die genaue Zonen-Fläche ist nicht veröffentlicht (ℹ️ auf der Karte), der Kreis erscheint deshalb hellrot.") + "</p>"
        );
      }
      return "<p class='sheet-state active'>🔶 Stallpflicht verhängt</p>";
    }
    return "<p class='sheet-state inactive'>✅ Stallpflicht aufgehoben</p>";
  }

  function buildHTML(p) {
    var entry = p.entry;
    var h = "";
    if (p.bundeslandName) {
      h += "<p class='sheet-sub'>" + esc(p.bundeslandName) + "</p>";
    }
    h += stateHTML(entry, p.feature, p.circles);
    if (!entry) return h;
    if (entry.av_number) {
      var av = "AV Nr. " + esc(entry.av_number);
      if (entry.state === "active" && !announced(entry) && entry.state_since) {
        av += " — in Kraft seit " + esc(D.formatDate(entry.state_since));
      }
      h += "<p>" + av + "</p>";
    }
    if (
      entry.effective_from &&
      !announced(entry) &&
      entry.effective_from !== entry.state_since
    ) {
      h +=
        "<p>In Kraft ab: " + esc(D.formatDate(entry.effective_from)) + "</p>";
    }
    if (entry.scope_note) h += "<p>" + esc(entry.scope_note) + "</p>";
    var links = [];
    if (entry.source_url) links.push(["Bekanntmachung", entry.source_url]);
    if (entry.pdf_url) links.push(["PDF (Allgemeinverfügung)", entry.pdf_url]);
    if (entry.source_portal_url) links.push(["Veröffentlichungsportal", entry.source_portal_url]);
    if (links.length) {
      h += "<ul class='sheet-links'>";
      links.forEach(function (l) {
        h +=
          "<li><a href='" + esc(l[1]) + "' target='_blank' rel='noopener'>" +
          esc(l[0]) + " ↗</a></li>";
      });
      h += "</ul>";
    }
    h +=
      "<p class='sheet-share'><button type='button' class='share-btn' id='sheet-share'>" +
      "🔗 Link zu diesem Kreis teilen</button></p>";
    return h;
  }

  // Teilen-Action (Task 2.8): erzeugt den Kreis-Deep-Link — über
  // navigator.share (mobil) oder als Clipboard-Fallback mit Feedback.
  function shareKreis(ars, name) {
    var url = location.origin + location.pathname + "#kreis=" + encodeURIComponent(ars);
    if (navigator.share) {
      navigator
        .share({ title: "Stallpflicht Deutschland — " + (name || "Kreis"), url: url })
        .catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        function () {
          toast("Link kopiert ✓");
        },
        function () {}
      );
    }
  }

  function toast(msg) {
    var btn = dlg ? dlg.querySelector("#sheet-share") : null;
    if (!btn) return;
    var old = btn.textContent;
    btn.textContent = msg;
    setTimeout(function () {
      btn.textContent = old;
    }, 1600);
  }

  function close() {
    if (dlg && dlg.open) dlg.close();
  }

  function open(p) {
    if (!dlg) dlg = document.getElementById("kreis-sheet");
    if (!dlg) return;
    dlg.innerHTML =
      "<div class='sheet-head'><h2 id='sheet-title'>" + esc(p.name) + "</h2>" +
      "<button type='button' class='sheet-close' aria-label='Schließen'>×</button></div>" +
      buildHTML(p);
    dlg.querySelector(".sheet-close").addEventListener("click", close);
    var shareBtn = dlg.querySelector("#sheet-share");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        shareKreis(p.ars, p.name);
      });
    }
    if (!bound) {
      bound = true;
      dlg.addEventListener("click", function (e) {
        if (e.target === dlg) close(); // Klick auf den Backdrop
      });
    }
    if (!dlg.open) dlg.showModal();
  }

  window.KreisSheet = { open: open, close: close };
})();