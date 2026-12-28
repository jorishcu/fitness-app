# Fitness-App

Persönliche Web-App für Training, Schlaf, Schritte und Erholung. Läuft auf Handy und Computer, ohne Server und ohne Installation.

**Adresse:** https://jorishcu.github.io/fitness-app/ (mit Beispieldaten: https://jorishcu.github.io/fitness-app/?demo)

| Bereich | Was du dort findest |
| --- | --- |
| Heute | Kacheln aus klarem Glas, Größe und Reihenfolge frei wählbar |
| Training | Wochenplan, Einheiten mit Übungen und Gewichten, Kraftwerte, Minuten pro Woche |
| Schlaf | Letzte Nacht mit Phasen, 14 Nächte, Schlafzeiten |
| Verlauf | Jeder Messwert über Woche, Monat, 3 Monate oder Jahr |
| Mehr | Fitbit und Apple Health verbinden, Ziele, Saison, Sicherung |

## Wo die Daten liegen

Im Browser des jeweiligen Geräts. Wer den Abgleich einschaltet, speichert zusätzlich in einem eigenen privaten Repository (`fitness-daten`). Öffentliche Repositorys lehnt die App ab. Dieses Repository ist öffentlich und enthält **keine** Gesundheitsdaten. Lade hier nie eine Sicherung oder einen Apple-Health-Export hoch.

## Aufbau

- `js/plan.js`: Trainingslogik aus dem ersten Dashboard
- `js/google.js`: Fitbit-Daten aus der Google Health API
- `js/apple.js`: liest den Export aus Apple Health
- `js/cloud.js`: Abgleich zwischen Geräten, Werte aus dem iPhone-Kurzbefehl
- `js/glass.js`: schwebende Glas-Leiste, Wischen zwischen den Bereichen, Tönung und Dichte des Glases
- `js/pulse.js`: Live-Puls per Bluetooth. Auf iPhone und iPad braucht Safari dafür die kostenlose Erweiterung [beacio](https://apps.apple.com/app/id6761301368)
- `js/data.js`: Speicher, Zusammenführen der Quellen, Erholungsregel
- `js/drag.js`: Kacheln halten, ziehen und Platz machen lassen
- `js/tiles.js`: welche Kacheln es gibt und ihre Startanordnung
- `js/charts.js`, `js/app.js`, `app.css`: Oberfläche

Kein Build-Schritt. Lokal starten mit `python3 -m http.server`, Tests mit `node --test`.
