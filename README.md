# Fitness-App

Persönliche Web-App für Training, Schlaf, Schritte und Erholung. Läuft auf Handy und Computer, ohne Server und ohne Installation.

**Adresse:** https://jorishcu.github.io/fitness-app/ (mit Beispieldaten: https://jorishcu.github.io/fitness-app/?demo)

| Bereich | Was du dort findest |
| --- | --- |
| Heute | Vorschlag für heute, Belastung und Erholung der Woche, aktuelle Werte |
| Training | Wochenplan, Einheiten mit Übungen und Gewichten, Kraftwerte, Minuten pro Woche |
| Schlaf | Letzte Nacht mit Phasen, 14 Nächte, Schlafzeiten |
| Verlauf | Jeder Messwert über Woche, Monat, 3 Monate oder Jahr |
| Mehr | Fitbit und Apple Health verbinden, Ziele, Saison, Sicherung |

## Wo die Daten liegen

Nur im Browser des jeweiligen Geräts. Dieses Repository ist öffentlich und enthält **keine** Gesundheitsdaten. Lade hier nie eine Sicherung oder einen Apple-Health-Export hoch.

## Aufbau

- `js/plan.js`: Trainingslogik aus dem ersten Dashboard
- `js/google.js`: Fitbit-Daten aus der Google Health API
- `js/apple.js`: liest den Export aus Apple Health
- `js/data.js`: Speicher, Zusammenführen der Quellen, Erholungsregel
- `js/charts.js`, `js/app.js`, `app.css`: Oberfläche

Kein Build-Schritt. Lokal starten mit `python3 -m http.server`, Tests mit `node --test`.
