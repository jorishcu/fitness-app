# Fitness-App

Persönliche Web-App für Training, Schlaf, Schritte und Erholung. Läuft auf Handy und Computer, ohne Server und ohne Installation.

**Adresse:** https://jorishcu.github.io/fitness-app/ (mit Beispieldaten: https://jorishcu.github.io/fitness-app/?demo)

| Bereich | Was du dort findest |
| --- | --- |
| Heute | Kacheln aus klarem Glas, Größe und Reihenfolge frei wählbar |
| Plan | Selbst gebaute Woche, Termine aus dem Kalender, Belastung pro Woche, letzte Einheiten |
| Gym | Einheit wählen, Sätze mit Kilo und Wiederholungen eintragen, Fortschritt pro Übung |
| Schlaf | Letzte Nacht mit Phasen, 14 Nächte, Schlafzeiten |
| Verlauf | Jeder Messwert über Woche, Monat, 3 Monate oder Jahr |
| Mehr | Übersicht mit Unterseiten: Aussehen, Ziele, Fitbit, Abgleich, Kalender, Gym-Besuche, Daten |

## Wo die Daten liegen

Im Browser des jeweiligen Geräts. Wer den Abgleich einschaltet, speichert zusätzlich in einem eigenen privaten Repository (`fitness-daten`). Öffentliche Repositorys lehnt die App ab. Dieses Repository ist öffentlich und enthält **keine** Gesundheitsdaten. Lade hier nie eine Sicherung hoch.

## Aufbau

- `js/plan.js`: eigener Gym-Plan, eigene Woche und Hinweise zum Tag
- `js/gym.js`: Sätze, Rekorde und Fortschritt pro Übung
- `js/google.js`: Fitbit-Daten aus der Google Health API
- `js/cloud.js`: Abgleich zwischen Geräten, Kalender aus dem iPhone-Kurzbefehl
  - Gym-Besuche: Der Kurzbefehl schreibt „Gym“ (oder „Gym Ende“) als Commit-Kommentar ins private Daten-Repository. Die Uhrzeit kommt von GitHub, die App liest die letzten 14 Tage und fragt nach.
- `js/glass.js`: schwebende Glas-Leiste, Wischen zwischen den Bereichen, Tönung und Dichte des Glases
- `js/calendar.js`: Kalender-Dateien (.ics) und Kurzbefehl lesen, erkennen, was Sport ist
- `js/pulse.js`: Live-Puls per Bluetooth. Auf iPhone und iPad braucht Safari dafür die kostenlose Erweiterung [beacio](https://apps.apple.com/app/id6761301368)
- `js/data.js`: Speicher, Zusammenführen der Quellen, Erholungswert (`recovery`)
- `js/drag.js`: Kacheln halten, ziehen und Platz machen lassen
- `js/tiles.js`: welche Kacheln es gibt und ihre Startanordnung
- `js/charts.js`, `js/app.js`, `app.css`: Oberfläche

Kein Build-Schritt. Lokal starten mit `python3 -m http.server`, Tests mit `node --test`.
