# Stallpflicht — Geflügelpest-Monitor

Website und offene Daten des deutschen Stallpflicht-Monitors (Geflügelpest / HPAI).
Die Seite zeigt den Status aller 401 Landkreise — live überwacht oder ausgegraut
(`gray_reason`) — mit Kartenansicht, aktiv-Liste und Geschichte. Die Daten werden
täglich automatisch neu erzeugt; der Monitor-Quellcode ist **nicht** Teil dieses
öffentlichen Repos.

## Daten

- **`data/latest.json`** — Current-Status-Dokument.
  - `kreise`: nach ARS-Schlüssel. Je Kreis: `name`, `bundesland`, `state`
    (`active | inactive | announced | unknown`), `av_number`, `state_since`,
    `effective_from`, `scope_note`, `partial` (Teilaufhebung), `source_url`,
    `pdf_url`, `source_portal_url`; ausgegraute Kreise zusätzlich `gray_reason`.
  - `circles`: Schutzzonen-Overlays (Zentrum, Radius in Metern, Zonenart, Status,
    Label, Quellenlink).
  - `generated_at` (ISO-Zeitstempel) und `last_run_status` (`ok | error`).
- **`data/history/<jahr>.json`** — pro Jahr ein Dokument: `jahr` plus `events`
  mit `date`, `kreis_ars`, `kreis_name`, `av_number`, `effect`, `title`,
  `source_url`, `pdf_url`. Die Site lädt ein Jahr bei Bedarf nach.

## Aktualisierung

Ein Publishing erfolgt **täglich** nach dem Lauf des Monitor-Workflows
(05:30 Europe/Berlin) — unabhängig davon, ob sich der Status geändert hat.
`generated_at` ist der Lebendigkeitsbeweis: ein stiller Tag schobt den
Zeitstempel trotzdem weiter. Schlägt ein Lauf fehl, steht `last_run_status` auf
`error`; der zuletzt erfolgreich verarbeitete Stand bleibt erhalten und wird
nicht als `ok` ausgespielt.

## Konsum

- Rohdatei: `https://raw.githubusercontent.com/ss89/Stallpflicht/main/data/latest.json`
- GitHub API: `https://api.github.com/repos/ss89/Stallpflicht/contents/data/latest.json`

**Rate-Limit-Hinweis:** Unautorisierte Konsumenten der GitHub API unterliegen den
GitHub-Rate-Limits (60 Anfragen/Stunde pro IP). Für wiederholten Abruf die Datei
lokal cachen oder über die raw-URL laden — die API nicht pollen.

## Geo-Daten und Vendor

Kreis- und Bundeslandgrenzen: BKG VG250 via OpenGeoShare — Details in
`geo/ATTRIBUTION.md`. Leaflet ist unter `vendor/leaflet/` mitgebündelt (Lizenz
dort); die Seite lädt keine externen Tiles oder CDN-Assets.

## Status-Logik (Kurzfassung)

- `active`: aves-Verhängung gilt (ggf. mit Teilaufhebung, `partial: true`).
- `announced`: verlautbarte, noch nicht in Kraft tretende Verhängung
  (`effective_from` in der Zukunft) — zählt nicht als in Kraft.
- `inactive`: keine aktuelle Verhängung bekannt.
- `unknown`: keine verlässliche Quelle — der Kreis ist ausgegraut, `gray_reason`
  erklärt warum.