# Geodaten-Attribution — BKG VG250

Dauerhafte Aufzeichnung zu Task 1.1 des Changes `add-stallpflicht-map-site`
(Design D1: Vendor-Geodaten, lokal, nicht committet — siehe `.gitignore`).

## Dateien

| Datei | Layer | Inhalt | Features | Größe |
|---|---|---|---|---|
| `kreise.geo.json` | VG250 Ebene 0101, `VG250_KRS` | Landkreise (`Landkreis`, `Kreis`), kreisfreie Städte, Stadtkreise | 401 | 871.631 B (851 KiB) |
| `bundeslaender.geo.json` | VG250 Ebene 0101, `VG250_LAN` | Bundesländer (Landflächen, GF=4) | 16 | 300.040 B (293 KiB) |

## Quelle

- Produkt: BKG „Verwaltungsgebiete 1:250 000 (VG250)", Ebenen 0101
- Download: <https://daten.gdz.bkg.bund.de/produkte/vg/vg250_ebenen_0101/aktuell/vg250_01-01.utm32s.shape.ebenen.zip>
- Produktseite: Geodatenzentrum des BKG (<https://gdz.bkg.bund.de>)
- Stand: **01.01.2026** (`aktualitaet.txt`), Shapefile-Datum 24.06.2026
- Abruf: 21.12.2026

## Lizenz

**Datenlizenz Deutschland – Namensnennung – Version 2.0 (dl-de/by-2-0)** —
geldleistungsfrei, für kommerzielle und nicht-kommerzielle Nutzung.

- Lizenztext: <https://www.govdata.de/dl-de/by-2-0>
- BKG-Nutzungsbedingungen VG250: <https://sgx.geodatenzentrum.de/web_public/gdz/lizenz/deu/nutzungsbedingungen_vg250.pdf>

## Quellenvermerk (spflichtig, deutlich sichtbar auf der Website)

Wortlaut gemäß Nutzungsbedingungen §2:

> © [BKG](https://www.bkg.bund.de) (2026) [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0),
> Datenquellen: <https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_vg_nuts.pdf>

Web-Vorgaben: „BKG" verlinkt auf <https://www.bkg.bund.de>, „dl-de/by-2-0" auf
<https://www.govdata.de/dl-de/by-2-0>. Jahr des letzten Datenbezugs = **2026**.

Umsetzung: globaler Footer + Rechtsseiten (Task 3.1); Pflicht auf jeder Seite,
die die Karte zeigt.

## Veränderungshinweis (pflichtvg. Änderungsangabe nach dl-de/by-2-0)

Die Geometrien wurden für die Webdarstellung bearbeitet:

- Reprojection EPSG:25832 (UTM32N) → EPSG:4326 (WGS84)
- Generalisierung/ Vereinfachung: mapshaper 0.8.25 — Kreise ~8 % der Punkte,
  Bundesländer ~10 % der Punkte beibehalten
- Rundung der Koordinaten auf 4 Nachkommastellen (~11 m)
- Merkmalsfilter Geofaktor `GF==4` (nur Landflächen): 33 Wasser-/Fragment-Datensätze
  (Kreisebene) bzw. 18 Fragment-Datensätze (Länderebene) ausgeschlossen
- Attribut-Reduktion: erhalten bleiben `GEN`, `ARS`, `LKZ` (Kreise zusätzlich `BEZ`)

## Verarbeitung (reproduzierbar)

```bash
# Kreise
mapshaper VG250_KRS.shp -proj wgs84 \
  -filter 'GF==4' -filter-fields GEN,ARS,LKZ,BEZ \
  -simplify 8% -o format=geojson kreise.geo.json
# dann Rundung der Koordinaten auf 1e-4 Grad (node) → 871.631 Bytes

# Bundesländer
mapshaper VG250_LAN.shp -proj wgs84 \
  -filter 'GF==4' -filter-fields GEN,ARS,LKZ \
  -simplify 10% -o format=geojson bundeslaender.geo.json
# dann Rundung auf 1e-4 Grad (node) → 300.040 Bytes
```

## Feldbedeutung (GeoJSON-Properties)

| Feld | Bedeutung | Beispiel |
|---|---|---|
| `GEN` | Name | `Pinneberg`, `Schleswig-Holstein` |
| `ARS` | Amtlicher Regionalschlüssel — Schlüssel (Kreise: 5-stellig, Länder: 2-stellig) | `01056` / `01` |
| `LKZ` | Bundesland-Key (Kfz-Kennzeichen) | `SH` |
| `BEZ` | Typ (nur Kreise): `Kreis` / `Landkreis` / `Kreisfreie Stadt` / `Stadtkreis` | `Kreis` |

Hinweise:

- Der Datensatz enthält **401 Kreise** (294 Landkreise/`Kreis`-Typen,
  98 kreisfreie Städte, 9 Stadtkreise — Zählung aus VG250 Stand 01.01.2026);
  `ARS` ist eindeutig (keine Dubletten nach GF=4-Filter).
- **Helgoland** gehört laut VG250 zu Kreis Pinneberg (`ARS 01056`, MultiPolygon
  mit 4 Telpolygone).
- Die Website schlüsselt Kreise über `ARS` auf; der kurze Bundesland-Code im
  Datenmodell (`bundesland`) wird aus `LKZ` in Kleinschreibung abgeleitet.