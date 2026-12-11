# Rhythmo

Flexible Sportplanung für einen Alltag, der sich ständig ändert: **Wochenziele statt fester Termine**, tägliche Gewohnheiten wie Rückenübungen und Erinnerungen per Push.

Läuft als Web-App (PWA) auf iPhone, iPad und Mac, auch offline. Kein Build-Schritt, keine Abhängigkeiten – wie Lichtplaner, Kochkompass, Chronika und Lingora.

## Funktionen

- **Wochenziele** (z. B. 60 Min. Radfahren in 2 Einheiten, 60 Min. Krafttraining) und **tägliche Gewohnheiten** (z. B. 10 Min. Rückenübungen) – alles frei änderbar, pausierbar, erweiterbar
- **Zeitweise anderes Pensum**: für ein paar Wochen (oder bis zum Beenden) nur bestimmte Sportarten mit eigenem Umfang, z. B. 1× pro Woche Schwimmen statt Rad und Kraft. Die übrigen Wochenziele ruhen, tägliche Gewohnheiten laufen weiter, danach gilt automatisch wieder das normale Pensum
- **Wochenvorschlag** (Sonntag oder auf Knopfdruck): verteilt die Einheiten auf freie Tage – mit Abstand zwischen Krafteinheiten, Wetter für Draußen-Aktivitäten (Open-Meteo), deinen bewährten Wochentagen und Puffer für Ausfälle
- **Feste Tage** je Wochentag: *Zeit*, *nur kurz* (bis 30 Min.) oder *geht nie* – für einzelne Wochen direkt in der Wochenansicht änderbar
- **Automatische Neuverteilung**: Verpasste Einheiten wandern auf den besten freien Tag, erledigte Ziele kürzen die restliche Planung, „Heute nicht“ verschiebt mit einem Tipp
- **Training mit Player**: Schritt für Schritt mit Timer, Pausen-Countdown, Seitenwechsel, Gewicht und Wiederholungen. Doppelte Progression: Schaffst du in allen Sätzen das obere Ende, schlägt Rhythmo mehr Gewicht vor
- **Startprogramm** Ganzkörper A/B für zu Hause (Kurzhanteln, Bänder, Matte), Übungsbibliothek mit Technikhinweisen; Fitnessstudio-Übungen erscheinen, sobald „Fitnessstudio“ aktiviert ist
- **Eigene Rückenübungen** eintragen (Vorlagen nur zum schnelleren Tippen) – mit Serienzähler und „Anker“ (Wenn-Dann-Plan)
- **Ringe, Verlauf, Serien** und eine Einordnung nach WHO-Empfehlung (150–300 Min. Ausdauer pro Woche)
- **Sync** über ein privates GitHub-Repo (jeder Eintrag einzeln zusammengeführt) und **Push-Erinnerungen** über einen eigenen Cloudflare Worker

## Sync einrichten

1. Privates Repo anlegen (z. B. `rhythmo-daten`, mit README).
2. GitHub → Settings → Developer settings → Fine-grained tokens → nur dieses Repo, **Contents: Read and write**.
3. In Rhythmo unter **Ich → Synchronisierung** Repo (`name/rhythmo-daten`) und Token eintragen.

## Erinnerungen (Push) einrichten

Web-Apps auf dem iPhone können Mitteilungen empfangen (ab iOS 16.4, nur wenn sie über **Teilen → Zum Home-Bildschirm** installiert sind), sich aber nicht selbst zu einer Uhrzeit wecken. Deshalb verschickt ein kleiner, kostenloser Cloudflare Worker die Erinnerungen, die die App nach jeder Änderung hochlädt.

1. Kostenlos bei [dash.cloudflare.com](https://dash.cloudflare.com) anmelden.
2. **Workers & Pages → Erstellen → Worker**, Name z. B. `rhythmo-push`, bereitstellen. **Code bearbeiten**, alles durch `worker/worker.js` ersetzen, bereitstellen.
3. **Speicher & Datenbanken → KV**: Namespace `rhythmo` anlegen. Im Worker unter **Einstellungen → Bindungen** als KV-Namespace mit dem Variablennamen `KV` verbinden.
4. **Einstellungen → Variablen und Geheimnisse**: Geheimnis `TOKEN` mit einem langen Zufallswert anlegen (Rhythmo kann einen erzeugen).
5. **Einstellungen → Trigger → Cron-Trigger**: `*/5 * * * *`.
6. In Rhythmo unter **Ich → Push-Mitteilungen** Worker-Adresse und Token eintragen, verbinden, auf dem iPhone **Mitteilungen erlauben** und eine Test-Mitteilung senden.

Die VAPID-Schlüssel erzeugt der Worker beim ersten Aufruf selbst. Optional kann ein Secret `CONTACT` (z. B. `mailto:…`) als Absenderkennung gesetzt werden. Der kostenlose Tarif reicht locker (ca. 600 KV-Lesezugriffe und unter 100 Schreibzugriffe pro Tag).

Erinnerungen: morgens Tagesvorschlag, abends was noch offen ist, am Planungstag der Wochenvorschlag – Zeiten und Planungstag unter **Ich** einstellbar.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `data.js` | Übungen, Vorlagen, Startprogramm, Tipps, Quellen |
| `engine.js` | Datenmodell, Wochenplanung, Neuverteilung, Wetter, Erinnerungsplan |
| `app.js` | Ansichten Heute, Woche, Training, Ich |
| `player.js` | Training durchführen (Timer, Sätze, Gewicht) |
| `sync.js` | GitHub-Sync |
| `push.js` | Push-Anmeldung und Upload des Erinnerungsplans |
| `worker/worker.js` | Cloudflare Worker: speichert Plan und Geräte, verschickt Web Push (RFC 8291/8292) |
| `sw.js` | Offline-Cache und Mitteilungen (Version bei Änderungen erhöhen) |

## Quellen

- WHO-Leitlinien 2020 zu Bewegung und Sitzverhalten: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7719906/
- Sitzpausen alle 30 Minuten (ACU 2021): https://acu.edu.au/about-acu/news/2021/september/move-for-three-minutes-every-half-hour-to-counteract-effects-of-sitting
- Minimaldosis Krafttraining (Sports Medicine 2024): https://pubmed.ncbi.nlm.nih.gov/38509414/
- Gewohnheitsbildung (Lally et al. 2010): https://doi.org/10.1002/ejsp.674
- Wenn-Dann-Pläne (Gollwitzer & Sheeran 2006): https://doi.org/10.1016/S0065-2601(06)38002-1
- Wetter: Open-Meteo.com (CC BY 4.0)

Rhythmo ersetzt keine ärztliche Beratung – die Rückenübungen richten sich nach deinem Orthopäden.
