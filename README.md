# Irland Roadtrip Map

Eine interaktive, datenbasierte Reiseplanungs-Karte für eine 12–14-tägige Irland-Autorundreise.

## Was zeigt diese Karte?
Die Karte visualisiert eine empfohlene Route mit vier Basisorten (Killarney, Dingle, Doolin/Lahinch, Clifden/Letterfrack). Sie zeigt:
- **Basisorte** für Übernachtungen
- **Wanderungen** (Küste, Berge, gemischt)
- **Glutenfreie Optionen** und regionale GF-Hinweise
- **Highlights** (Nationalparks, Panoramastraßen)
- **Transferstrecken** zwischen den Orten

## Datenqualität & Transparenz
Diese Anwendung wurde strikt nach dem Prinzip der Datenwahrheit entwickelt. Nichts ist erfunden.

### Verlässlichkeitsstatus (Ampelsystem)
Jeder Eintrag in der Karte ist mit einem Verlässlichkeitsstatus versehen:
- 🟢 **Bestätigt (confirmed)**: Offiziell dokumentierte Orte (z.B. Nationalparks, Cliffs of Moher).
- 🟡 **Allgemeiner Hinweis (general)**: Plausibel und allgemein bekannt, aber nicht einzelbetrieblich verifiziert (z.B. allgemeine GF-Versorgung in Killarney).
- 🔴 **Zu prüfen (to_verify)**: Unsicher, vor Reise unbedingt selbst verifizieren (z.B. GF-Versorgung in ländlichen Gebieten wie Connemara).

### Koordinaten
Wenn keine exakten Startpunkt-Koordinaten für Wanderungen oder genaue Adressen für GF-Orte sicher verifiziert werden konnten, wurden Ortszentren oder Regionsmarker verwendet. Diese sind in der Oberfläche deutlich mit dem Badge **„ungefähre Lage“** gekennzeichnet.

### Planungsvorschläge
- **Empfohlene Nächte:** Die Nächteangaben bei den Basisorten sind reine Planungsvorschläge (z.B. 3–4 Nächte in Killarney).
- **Transferzeiten:** Distanz- und Fahrzeitangaben sind Näherungswerte.

## Technische Umsetzung
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6)
- **Kartenbibliothek:** Leaflet.js
- **Kartenbasis:** OpenStreetMap
- **Datenhaltung:** `data.json` (Keine hartcodierten Daten im HTML/JS)
- **Lauffähigkeit:** Lokal im Browser lauffähig (benötigt lokalen Webserver wegen CORS-Richtlinien für JSON-Fetch).

## Lokale Ausführung
Um die Karte lokal zu testen, starte einen einfachen Webserver im Projektverzeichnis, z.B. mit Python:

```bash
python3 -m http.server 8000
```
Öffne dann im Browser: `http://localhost:8000/ireland-roadtrip-map.html`

## Eigene Daten ergänzen
Alle Inhalte werden aus der Datei `data.json` geladen. Um neue Orte hinzuzufügen, öffne die `data.json` und füge ein neues Objekt in das entsprechende Array (`bases`, `hikes`, `gluten_free_places`, `highlights`, `transfers`) ein.

Beispiel für einen neuen GF-Ort:
```json
{
  "id": "gf_neu",
  "name": "Neues Restaurant",
  "category": "gluten_free",
  "region": "Killarney",
  "county": "County Kerry",
  "type": "Restaurant",
  "place_type": "restaurant",
  "latitude": 52.0599,
  "longitude": -9.5044,
  "approximate_location": false,
  "description": "Ein neu entdecktes Restaurant mit GF-Optionen.",
  "gluten_free_status": "confirmed_options",
  "reliability_status": "confirmed",
  "source_note": "Selbst vor Ort geprüft am TT.MM.JJJJ."
}
```
Die Karte und alle Filter aktualisieren sich beim nächsten Neuladen automatisch.
