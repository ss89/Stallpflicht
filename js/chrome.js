// Gemeinsames Seiten-Chrome: Topbar, Hauptnavigation, Footer.
// Alle externen Links stammen aus window.SITE_CONFIG (Design D7) —
// eine Bot-Umbenennung oder ein Repo-Setup ändert nur config.js.
// Der Footer trägt den Pflicht-Quellenvermerk (BKG dl-de/by-2-0) samt
// Veränderungshinweis — siehe geo/ATTRIBUTION.md.
(function () {
  "use strict";

  // Favicon (Emoji-SVG als Data-URI): verhindert den Browser-404 auf
  // /favicon.ico — ohne Extra-Datei, auf jedem Server gleich.
  var favicon = document.createElement("link");
  favicon.rel = "icon";
  favicon.href =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%90%94%3C/text%3E%3C/svg%3E";
  document.head.appendChild(favicon);

  var cfg = window.SITE_CONFIG || {};

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var PAGES = [
    ["index.html", "Karte"],
    ["aktiv.html", "Liste betroffener Kreise"],
    ["geschichte.html", "Geschichte"],
    ["faq.html", "FAQ"],
    ["about.html", "Über"]
  ];
  var current = location.pathname.split("/").pop() || "index.html";

  var TG_ICON =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
    '<path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>' +
    "</svg>";

  var GH_ICON =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">' +
    '<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>' +
    "</svg>";

  var topbar = document.getElementById("topbar");
  if (topbar) {
    var actions = "";
    if (cfg.botUrl) {
      actions +=
        '<a class="iconlink" href="' + esc(cfg.botUrl) + '" target="_blank" rel="noopener" ' +
        'aria-label="Telegram-Bot" title="Telegram-Bot">' + TG_ICON + "</a>";
    }
    if (cfg.repoUrl) {
      actions +=
        '<a class="iconlink" href="' + esc(cfg.repoUrl) + '" target="_blank" rel="noopener" ' +
        'aria-label="Daten-Repository" title="Daten-Repository">' + GH_ICON + "</a>";
    }
    // Theme-Toggle + Hauptnavigation in der Topbar (eine Leiste).
    var themeBtnHtml =
      '<button type="button" class="iconlink theme-toggle" id="theme-toggle" ' +
      'aria-label="Design: automatisch (System) — klicken zum Wechseln" ' +
      'title="Design: automatisch">🌓</button>';
    topbar.innerHTML =
      '<a class="brand" href="index.html">' + esc(cfg.siteName || "Stallpflicht Deutschland") + "</a>" +
      '<nav class="mainnav" aria-label="Hauptnavigation">' +
      PAGES.map(function (p) {
        var cur = p[0] === current ? ' aria-current="page"' : "";
        return '<a href="' + p[0] + '"' + cur + ">" + p[1] + "</a>";
      }).join("") +
      "</nav>" +
      '<span class="topbar-actions">' + themeBtnHtml + actions + "</span>";
  }

  // Mobile: Nav-Links nur zeigen, solange sie in die Leiste passen; der Rest
  // wandert in ein Hamburger-Menü (Anforderung 21.12.2026).
  var navEl = topbar ? topbar.querySelector(".mainnav") : null;
  if (navEl) {
    var allLinks = Array.prototype.slice.call(navEl.querySelectorAll("a"));
    var navToggle = document.createElement("button");
    navToggle.type = "button";
    navToggle.className = "iconlink nav-toggle";
    navToggle.textContent = "☰";
    navToggle.setAttribute("aria-label", "Navigation");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.hidden = true;
    var navDrop = document.createElement("div");
    navDrop.className = "nav-drop";
    topbar.appendChild(navDrop);
    topbar.insertBefore(navToggle, topbar.querySelector(".topbar-actions"));
    function navClose() {
      navDrop.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    }
    function fitNav() {
      allLinks.forEach(function (a) { navEl.appendChild(a); });
      navDrop.innerHTML = "";
      navToggle.hidden = true;
      navClose();
      var widths = allLinks.map(function (a) { return a.offsetWidth; });
      function fitCount(avail) {
        var cum = 0, k = 0;
        while (k < allLinks.length && cum + widths[k] <= avail) { cum += widths[k]; k++; }
        return k;
      }
      var k = fitCount(navEl.clientWidth);
      if (k === allLinks.length) return;
      navToggle.hidden = false;
      k = fitCount(navEl.clientWidth);
      if (k === 0) k = 1;
      for (var i = k; i < allLinks.length; i++) navDrop.appendChild(allLinks[i]);
    }
    navToggle.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = !navDrop.classList.contains("open");
      navDrop.classList.toggle("open", open);
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    navDrop.addEventListener("click", function (e) {
      if (e.target.tagName === "A") navClose();
    });
    document.addEventListener("click", function (e) {
      if (navDrop.classList.contains("open") && !navDrop.contains(e.target)) navClose();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") navClose();
    });
    var fitTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(fitTimer);
      fitTimer = setTimeout(fitNav, 120);
    });
    fitNav();
  }

  // Theme-Toggle: auto (System) → hell → dunkel → auto, persistiert über
  // localStorage. Das Inline-Skript im <head> setzt data-theme bereits vor
  // dem ersten Paint (kein Flash).
  var THEME_KEY = "stallpflicht-theme";
  var THEME_ORDER = ["auto", "light", "dark"];
  var THEME_META = {
    auto: { icon: "🌓", label: "automatisch (System)" },
    light: { icon: "☀️", label: "hell" },
    dark: { icon: "🌙", label: "dunkel" }
  };
  function storedTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      return THEME_ORDER.indexOf(t) >= 0 ? t : "auto";
    } catch (e) {
      return "auto";
    }
  }
  function applyTheme(t) {
    var root = document.documentElement;
    if (t === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", t);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.textContent = THEME_META[t].icon;
      btn.title = "Design: " + THEME_META[t].label + " — klicken zum Wechseln";
      btn.setAttribute("aria-label", btn.title);
    }
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch (e) { /* z. B. Private Mode: Theme bleibt session-lokal */ }
  }
  var themeBtnEl = document.getElementById("theme-toggle");
  if (themeBtnEl) {
    applyTheme(storedTheme());
    themeBtnEl.addEventListener("click", function () {
      var next = THEME_ORDER[(THEME_ORDER.indexOf(storedTheme()) + 1) % THEME_ORDER.length];
      applyTheme(next);
    });
  }

  // Kontakt-Elemente aus der Site-Konfiguration fuellen (Design D7): alle
  // Elemente mit data-cfg-contact tragen die Korrektur-Adresse (Text +
  // mailto-Href) — eine Adresse in genau einer Datei.
  if (cfg.contactEmail) {
    var contactEls = document.querySelectorAll("[data-cfg-contact]");
    for (var ci = 0; ci < contactEls.length; ci++) {
      var cel = contactEls[ci];
      if (cel.tagName === "A") cel.href = "mailto:" + cfg.contactEmail;
      cel.textContent = cfg.contactEmail;
    }
  }

  var footer = document.getElementById("sitefooter");
  if (footer) {
    var contact = cfg.contactEmail
      ? '<a href="mailto:' + esc(cfg.contactEmail) + '">Korrektur melden</a>'
      : "";
    footer.innerHTML =
      '<div class="footer-inner">' +
      '<nav class="footer-links" aria-label="Rechtliches und Kontakt">' +
      '<a href="impressum.html">Impressum</a>' +
      '<a href="datenschutz.html">Datenschutz</a>' +
      contact +
      "</nav>" +
      // Pflicht-Quellenvermerk + Veränderungshinweis (dl-de/by-2-0 / BKG-Bedingungen §2):
      // Wortlaut bleibt unverändert; Präfix „Kartendaten:" + Unabhängigkeits-Hinweis
      // soll klarstellen, dass es sich um einen Daten-Vermerk handelt,
      // nicht um eine Zugehörigkeit zum BKG.
      '<p class="attribution">Kartendaten: © <a href="https://www.bkg.bund.de" rel="noopener">BKG</a> (2026) ' +
      '<a href="https://www.govdata.de/dl-de/by-2-0" rel="noopener">dl-de/by-2-0</a>, ' +
      'Datenquellen: <a href="https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf" rel="noopener">BKG VG250</a>. ' +
      "Geometrien wurden für die Webdarstellung vereinfacht (Reprojection, Generalisierung, Rundung). " +
      "Unabhängiges Projekt — keine Verbindung zum BKG.</p>" +
      "</div>";
  }

  // --- Status-Zeile („Stand") + Fehler-Banner (Task 2.6) -------------------
  // Der Laufzeit-Cache-Key (cb) kommt von SiteData (Design D6); gestartet
  // auf jeder Seite, die data.js lädt — gedehnt bis DOMContentLoaded, egal
  // in welcher Reihenfolge die Skripte im Body stehen.

  function formatStand(iso) {
    var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return iso ? String(iso) : "unbekannt";
    return m[3] + "." + m[2] + "." + m[1] + ", " + m[4] + ":" + m[5] + " Uhr";
  }

  function renderStatusline(text) {
    var line = document.createElement("p");
    line.id = "statusline";
    line.className = "statusline";
    line.textContent = text;
    var nav = document.getElementById("mainnav");
    if (nav && nav.parentNode) nav.parentNode.insertBefore(line, nav.nextSibling);
    else document.body.appendChild(line);
  }

  function initStatus() {
    var D = window.SiteData;
    if (!D) return;
    D.loadLatest().then(function (data) {
      renderStatusline("Stand: " + formatStand(data.generated_at));
      // Run-Health „error": Datenverarbeitung fehlgeschlagen — die
      // angezeigten Daten können veraltet sein (Spec: Error warning banner).
      if (data.last_run_status === "error") {
        var banner = document.createElement("div");
        banner.id = "error-banner";
        banner.className = "error-banner";
        banner.setAttribute("role", "alert");
        banner.textContent =
          "⚠️ Achtung: Die letzte Datenverarbeitung ist fehlgeschlagen — die " +
          "angezeigten Daten können veraltet sein (Stand: " +
          formatStand(data.generated_at) + ").";
        document.body.insertBefore(banner, document.body.firstChild);
      }
    }).catch(function () {
      renderStatusline("Stand: unbekannt");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initStatus);
  } else {
    initStatus();
  }
})();