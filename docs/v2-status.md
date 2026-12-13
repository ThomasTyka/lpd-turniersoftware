# Status v2 – Pflichtenheft-Punkte

Stand 06.12.2026 (Clips und Rekorde umgesetzt, Abnahme offen; Paket 6 gepusht; Betriebsteil als Nächstes; Stufe 2 offen) · Wird nach jedem Arbeitsschritt aktualisiert (CLAUDE.md, Regel 5).

**Status:** `offen` · `in Arbeit` · `erledigt` · `abweichend` (+ Begründung) · `Regel` (gilt dauerhaft, kein Bauauftrag)
**Bestand v1:** was der Code auf Tag `v1.0` dazu schon mitbringt (Details: `docs/v2-ist-stand.md`).

**Stufe:** Punkte, die nur oder teilweise zu Stufe 2 (Board-Monitore) gehören, sind in der Bemerkung mit „Stufe 2“ markiert (siehe Pflichtenheft, Abschnitt „Stufen“).

## Stufen

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| S-01 | Regel | Stufe 1 ohne Board-Monitore, alle Anzeigen am Board auf dem Tablet. |
| S-02 | Regel | Stufe 2 mit 2 × 27" hochkant pro Board; Board-Monitor-Punkte vorher neu abstimmen. |
| S-03 | Regel | Nichts verbauen; Board-Monitor-Ansicht der v1 bleibt erhalten (E-04). |
| S-04 | offen | „Board-Monitore ja/nein“ (P1-21) in Stufe 1 fest auf nein. |

## 0. Grundregeln

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| G-01 | Regel | – |
| G-02 | in Arbeit | Branches `v1` und `v2` auf GitHub (Commit `9a6be3e`). Tag `v1.0` steht noch aus (legt Thomas auf GitHub an); Schutz für `v1` richtet Thomas ein. |
| G-03 | Regel | Abstimmung durch Thomas |
| G-04 | in Arbeit | Kein CDN, Lottie lokal; seit Schritt 1 (E-33) Barlow Condensed und Barlow lokal unter `frontend/public/fonts/`. Videos fehlen noch (P1-13). |
| G-05 | offen | Erfüllt bis auf Tablet-Warteschlange (E-17). |
| G-06 | offen | Jeder Wurf sofort in SQLite; Daten im Docker-Volume statt festem Ordner (E-10). |
| G-07 | Regel | Reiter vorhanden: Dashboard, Event, Boards, Spieler, Teams, Leinwand, Geräte, Turniere, Branding. |
| G-08 | offen | Texte deutsch; K.O.-Rundennamen bisher deutsch. |
| G-09 | erledigt | X01 und Teams bleiben im Code, in der Oberfläche hinter dem Schalter „X01 und Teams anzeigen“ (E-01, umgesetzt mit Paket 1b, abgenommen 05.12.2026). |

## 1. Design-System

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| D-01 | in Arbeit | Grundlage umgesetzt (`frontend/src/design/tokens.css`): dunkel, Chrom, Gold, LPD-Streifen; Turnierleitung im neuen Look. Die Ansichten folgen in ihren Schritten. |
| D-02 | in Arbeit | Barlow Condensed lokal, Neigung als Variable `--lpd-skew` (8°); Anwendung in den neuen Ansichten. |
| D-03 | offen | Aktiver Spieler heute grüner Balken/helle Hinterlegung. |
| D-04 | offen | Kundenlogo heute direkt auf Kundenfarbe. |
| D-05 | in Arbeit | Hauptbuttons gold mit dunkler Schrift (Turnierleitung umgestellt, Tablet folgt in Schritt 2). |
| D-06 | abweichend | Entfällt laut E-32 (keine Kundenfarben). |
| D-07 | offen | Kein Sound vorhanden. |

## Paket 1 – Fundament

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P1-01 | erledigt | `docs/v2-ist-stand.md` erstellt 15.11.2026; von Thomas am 01.12.2026 als erledigt bestätigt. |
| P1-02 | erledigt (Neustart-Probe offen) | 06.12.: Daten liegen im festen Ordner `C:\LPD\daten-v2` (Docker-Projekt `lpd-v2`, `restart: unless-stopped`); Umzug aus dem alten Volume mit `scripts\daten-umziehen.ps1` (Anleitung `docs/anleitung-betrieb.md`). Testumgebung 8081 umgezogen nach `C:\LPD\daten-v2-test`, Lasttest 20 Boards parallel ohne Fehler, Datenbank-Prüfung ok. Autostart dokumentiert (Docker Desktop mit Windows, `restart: unless-stopped`, Helfer per Aufgabenplanung, automatische Anmeldung). Offen: Neustart-Probe am Laptop. |
| P1-03 | erledigt (Probe am Event-Netz offen) | 06.12.: Port 8080 überall (keine 5289 mehr in der Doku); `docs/anleitung-betrieb.md`: feste IP 192.168.0.10 (Router-Reservierung oder manuell), Netz „Privat“, Firewall-Regel Port 8080, Checkliste Event-Laptop. Offen: Aufruf `http://192.168.0.10:8080` am echten Event-Netz. |
| P1-04 | erledigt | 06.12. (E-52): Aktivieren bei schon aktivem Event nur mit Rückfrage (Eventliste und Event-Ansicht; Server lehnt ohne Bestätigung mit 409 ab), bisher aktives Event kommt ins Archiv. Eventliste in Aktives Event / In Vorbereitung / Archiv. Test `BetriebTests`. |
| P1-05 | erledigt | 06.12. (E-12 Nachtrag): Knopf „In Event-Ordner exportieren“ in der Event-Ansicht schreibt `JJJJ-MM-TT_Name.lpdevent` direkt in den gewählten Ordner, Stand wird angezeigt. Datei: Manifest + Teil-Datenbank + Logo/Welcome-Video. Test `BetriebTests`. |
| P1-06 | erledigt | 06.12.: Eventliste „Im Event-Ordner“ mit Stand der Datei und Vergleich zum Laptop; „Laden“/„Aktualisieren“, Überschreiben nach Rückfrage (Warnung bei gespielten Spielen), Status und Tablet-Kopplung bleiben. Im Browser geprüft (Chrome-Testordner statt Ordnerdialog); am echten Laptop mit Drive noch zu prüfen. |
| P1-07 | erledigt (E-51 Nachtrag) | 06.12.: „Ergebnisse in Event-Ordner speichern“ schreibt `…_Ergebnis.lpdevent` mit allen Spielständen (Vorrunde, K.O., Aufnahmen) in den Event-Ordner; Drive lädt hoch, sobald online. Im Büro „Laden“ → komplettes Event, Kunden-PDF dort. Test `BetriebTests`; im Browser mit „Test K.O.“: Speichern, Laden mit Rückfrage („dazu alle Spielstände (30 Spiele)“), Turnierbaum und Rekorde danach identisch. |
| P1-08 | erledigt (Probe mit echtem Stick offen) | 06.12. (E-54): Sicherung nach Änderungen (≤ 30 s, 10 Stände) in `<Datenordner>ackup`, Backup-Helfer `scriptsackup-stick.ps1` kopiert auf `L:\LPD-Backup\<Rechner>`; Backup-Stand in der Seitenleiste, „Backup laden“ in der Eventliste. Tests `BetriebTests`; Ausfallprobe auf 8081 mit Ordner statt Stick: Event mit Spiel gesichert, gelöscht, vom „Event-Laptop“ zurückgeladen – Spiel mit allen Aufnahmen wieder da. Offen: Probe mit echtem Stick `L:` und zweitem Laptop (E-44). |
| P1-09 | erledigt | Mit E-18 umgesetzt: Neuverbinden ohne Zeitlimit für alle Geräte (`frontend/src/realtime.ts`), Boardnummer bleibt. abgenommen 01.12.2026 (Handtest T1, Autotest Büro-PC, WLAN-Test 5 min mit echtem Tablet). |
| P1-10 | erledigt | Mit E-17 umgesetzt: Warteschlange mit Wurf-Kennung, offline korrekt weiterrücken, Hinweis „Offline – N Würfe warten“, abgelehnte Würfe mit „Erneut senden / Verwerfen“. abgenommen 01.12.2026 (Handtest T1, Autotest Büro-PC, WLAN-Test 5 min mit echtem Tablet). |
| P1-11 | erledigt | 06.12. (E-53): Wartebildschirm „Gleich geht's los …“ (kein Event aktiv) bzw. „Gleich fliegen die Pfeile …“ (Laptop nicht erreichbar) für `?tablet=current`, `?boardmonitor=current` und neu `?leinwand=current`; Abfrage alle 5 s ohne Zeitlimit, Umschalten/Deaktivieren wirkt spätestens nach 5 s. Im Browser geprüft (Event deaktiviert, Container gestoppt, wieder gestartet). |
| P1-12 | abweichend | Entfällt laut E-32 (keine Kundenfarben; Logo wird bei jedem Neuverbinden neu geladen). |
| P1-13 | in Arbeit | Logos, Lottie und seit Schritt 1 Barlow lokal; Videos fehlen (Schritt 3), Vorladen auf den Sticks: Stufe 2. |
| P1-14 | erledigt (Büro-Probe mit echter v1 offen) | 06.12.: v2 als eigenes Docker-Projekt `lpd-v2` mit Daten in `C:\LPD\daten-v2` (P1-02), v1 behält Ordner und Volume. Umschalten stoppt die andere Version (stop, nicht down). Geprüft mit zwei Testinstanzen auf 8081: immer nur eine läuft, Daten der anderen unverändert. |
| P1-15 | abweichend (E-55) | 06.12.: `scripts\lpd-umschalten.ps1` + `scripts\desktop-symbole-anlegen.ps1` mit Icons; Umschalten im Test 5–6 s. v2 zeigt groß „v2“; v1 bleibt unverändert und zeigt kein „v1“ (E-55). Offen: Doppelklick-Probe am Büro-Testaufbau mit echter v1 durch Thomas. |
| P1-16 | offen | Neu 28.11.: erst Büro-Testaufbau, Event-Laptop erst nach dem 03.12.2026. Werkzeuge stehen (P1-14/15, Anleitung Betrieb); Einrichtung am Büro-Testaufbau steht aus. |
| P1-17 | erledigt (abweichend, E-56) | 06.12.: Updates über Update-Dateien `LPD-v2.X.Y.lpdupdate` im Drive-Ordner „Updates“ statt GitHub-Tags. `scripts\update-datei-erstellen.ps1` (Büro, nur nach Freigabe), Update-Helfer `scripts\update-watcher.ps1` neu (Suchen/Installieren, Prüfsumme, `docker load`, Neustart, Rückfall-Version bleibt), Version fest im Programm (`/api/version`), Seitenleiste „Installiert / Verfügbar“. Test auf 8081 mit Test-Laptop-Ordner: Erstinstallation v2.0.0, Suche findet v2.1.0, Installation in < 10 s, Daten bleiben, abgeschnittene Datei wird abgelehnt. Erste echte Freigabe (v2.0.0) steht aus. |
| P1-18 | entfällt (E-56) | 06.12.: Event-Laptops greifen nicht mehr auf GitHub zu; Updates kommen über den Event-Drive (P1-17). |

## Paket 1b – Event vorbereiten & Import

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P1-20 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Notiz fürs Team beim Anlegen und Bearbeiten (Feld `Event.Note`), erscheint als gelbe Box im Dashboard. Name, Kunde, Datum, Ort, Logo wie bisher; Kundenfarbe entfällt (E-32). |
| P1-21 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Turnier entsteht beim Anlegen mit Startwerten (Highscore, 5 Runden, beste 3, 16 Finalplätze, Haltezeit 60 s, Sound aus). Reiter „Turnier“ → Status & Einstellungen: Runden/beste X wie bisher, neu Finalplätze (gesperrt ab Finalstart), Haltezeit, Sound, Board-Monitore „nein (Stufe 1)“, Leinwand-Startwerte Ausgabe TV/Beamer, Tempo, Schrittweite (Startwerte TV, 8 s, 5 Zeilen). Gespeichert ab jetzt; Finalplätze/Haltezeit/Sound/Leinwand werden in Paket 4–6 angewendet. X01 hinter Schalter (E-01). Migration `Paket1bEinstellungen` setzt die Startwerte auch für bestehende Turniere. |
| P1-22 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Dialog „Spieler importieren“: CSV (Komma/Semikolon/Tab, UTF-8 oder Windows-Kodierung) oder Excel .xlsx (Bibliothek read-excel-file, MIT, lokal mitgebaut); Überschrift erkannt; Spalten frei zuordnen (Vorname, Nachname oder „Name in einer Spalte“, Spitzname, Team); Vorschau; Zusammenfassung „Datei: X Zeilen → Y importiert, Z übersprungen“ mit Zeile und Grund (doppelt in der Datei, schon im Event, kein Name, Vor- oder Nachname fehlt). Team-Spalte gespeichert (Team-Modell, ausgeblendet). Gesamtzahl Spieler im Kopf der Turnierleitung. Entfernt (E-34): alter CSV-Import mit festen Spalten; CSV-Export bleibt. Alte .xls nicht unterstützt. |
| P1-23 | erledigt | Geprüft 05.12.2026: Boards aus geplanter Anzahl, im Reiter Boards einzeln anlegen und löschen; Kopplung pro Event (Paket 1c). Board-Namen bleiben (E-04). Kein Umbau nötig, abgenommen 05.12.2026. |

## Paket 1c – Aufbau vor Ort & Geräte

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P1-30 | offen | **Stufe 2.** „Warte auf Zuweisung“ mit 4-stelligem Code + Zuweisung vorhanden; Drehung nur per `?rotate=`. Vor Stufe 2 neu beschreiben (2 Sticks pro Board, links/rechts). |
| P1-31 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Tablet fragt „WELCHES BOARD?“ (Boardnummer, `frontend/src/tablet/BoardPickerScreen.tsx`, Endpunkt `POST /devices/claim`). Board gibt es nicht → Hinweis mit gültigen Nummern; belegt (Tablet dort online) → „Board 3 ist belegt. Bitte zuerst das Tablet an Board 3 ausschalten.“, Tablet wartet und verbindet sich von selbst (E-39). „Board wechseln“ nur im Bildschirm „Neues Spiel“. PIN entfallen (E-05). Entfernt (E-34): Tablet-PIN, Tablet-Bildschirm „Warte auf Zuweisung“, Bereich „Tablet pairen“ mit QR-Code, `?board=`, Zuweisen von Tablets durch die Turnierleitung (E-36). |
| P1-32 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Reiter „Geräte“: Tabelle pro Board (Tablet online/offline seit, Verbindung gut/schwach mit ms, Abbrüche gesamt und in 30 min, letzter Abbruch) und Protokoll der Abbrüche (alle Boards oder ein Board). Antwortzeit misst das Tablet alle 10 s; Abbrüche dauerhaft in Tabelle `DeviceConnectionLogs` (Migration `Paket1cGeraete`). Kein Abbruch: Unterbrechung unter 5 s, „Board wechseln“/abgelöst, Herunterfahren des Servers. Board-Monitore (Stufe 2) wie bisher darunter. |
| P1-33 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Altes Tablet aus → neues Tablet tippt die Boardnummer → laufendes Spiel erscheint (Stand vom Server). Altes Tablet zeigt beim Wiedereinschalten „Board 3 ist jetzt mit einem anderen Tablet verbunden.“ und fragt die Boardnummer neu; offline gespeicherte Würfe dort als rote Leiste (E-21). |
| P1-34 | erledigt | **Abgenommen 02.12.2026 (Thomas, Test mit einem Tablet).** Neu 02.12. (Entscheidung Thomas): App-Datei `frontend/public/manifest.json` (Vollbild, hochkant, Start `?tablet=current`), Symbol 192/512 px; selbstgebauter blob-Manifest aus v1 in `DevicePairing.tsx` entfernt (E-34). Seite als Deutsch gekennzeichnet, kein „Seite übersetzen?“. Statusleiste: Tablet-Ansicht schaltet bei jedem Tipp wieder ins Vollbild (`frontend/src/tablet/fullscreen.ts`). Test 02.12.: App installiert (Installieren-Symbol in der Adresszeile), Adresszeile und nach Tipp auch Statusleiste weg, Systemleisten nur beim Wischen; nach Tablet-Neustart Spielstand und Vollbild wieder da. Chrome-Vollbild-Meldung vorerst hingenommen, Ansicht bleibt fest hochkant (Thomas). Server-Neustart: Tablet verbindet sich von selbst neu, Stand und Vollbild bleiben. Einrichtung der übrigen Tablets (Chrome-Flag, App installieren, optional App anheften) steht noch aus. |
| P1-35 | erledigt (Probe am Tablet offen; Standard erst nach Bewährung, E-58) | 06.12. (E-57): App „LPD Turnier“ in `android/` – WebView nur mit `/?tablet=current`, Vollbild immersive sticky ohne Hinweis, hochkant, Bildschirm an, Startbildschirm-App (Autostart), Symbol LPD-Flights, Ladebildschirm „Verbinde …“ mit Neuversuch alle 3 s, verstecktes Menü (5× Logo: Event-/Test-Adresse, Android-Einstellungen), Zurück-Taste aus. Tablet-Ansicht erkennt die App (kein Chrome-Vollbild-Trick). Gebaut mit `scripts\android-app-bauen.ps1`. Offen: Einrichtung und Probe am Lenovo-Tablet. |
| P1-36 | erledigt (Probe am Tablet offen) | 06.12. (E-57): Laptop liefert `/app/lpd-turnier.apk` + `/app/app.json` (kommt mit der Update-Datei); App prüft beim Start die Version und fragt „Update installieren?“, installiert über den Android-Paketinstaller (ein Tipp). Offen: Update-Probe am Tablet. |
| P1-37 | offen | Neu 06.12.: Installer „LPD installieren“ im Event-Drive – Laptops per Link übers Internet einrichten (Doppelklick, „Ja“, Neustart). Vorgemerkt, Bau nach Thomas’ Tests. |
| P1-38 | offen (nicht entschieden) | Neu 06.12.: QR-Einrichtung als Firmengerät braucht Werksreset und macht das Tablet zum reinen Board-Gerät – für Thomas zu kurz gedacht; Tendenz Mischform (App als Startbildschirm + Weg zu ausgewählten Apps). Erst besprechen. |
| P1-39 | offen | Neu 06.12. (E-58): Sticks bleiben bei Fully Kiosk; Einrichtung per Muster-Einstellung vom Laptop, Remote Admin (Fully Plus). Vorgemerkt. |

## Paket 2 – Spielbetrieb Tablet + Board-Monitor

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P2-01 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Eine Tablet-Ansicht für alle Events, Bühne 800 × 1280 (`frontend/src/tablet/`). |
| P2-02 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Kundenlogo links auf heller Fläche, LPD-Logo rechts; ab 8 Spielern kompakte Kopfzeile. |
| P2-03 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). KORRIGIEREN · Punkte · EINTRAGEN, Ziffernfeld 7 8 9 ⌫ / 4 5 6 C / 1 2 3 0; „Rest“, Schnellwahl und „Letzten Wurf löschen“ entfernt. **Geändert 02.12. (Entscheidung Thomas):** Ziffernfeld 300 px (Tasten ca. 93 px), Ziffern 48 px; oberer Bereich 831 px; Eingabezeile bleibt 92 px. Korrektur-Seite unverändert (330 px). |
| P2-04 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). ~~6 Spieler Zeile 77 / Name 43 px, 10 Spieler Zeile 56 / Name 31 px~~ → **geändert 02.12. (Entscheidung Thomas):** 6 Spieler Zeile 91 / Name 50 px, 10 Spieler Zeile 65 / Name 36 px, kein Scrollen. Rand der Punkte-Box zählt jetzt in ihre Höhe, damit bei 10 Spielern unten nichts abgeschnitten wird. |
| P2-05 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Pokal-Overlay entfernt; Ziffernfeld blockiert nie (auch nicht beim Hochzählen). |
| P2-06 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Wurfreihenfolge 2 × 5 mit ✕, Suche ab 2 Buchstaben, Belegte ausgegraut („spielt an Board X“), Modus/Runden am Tablet entfernt. Suchfeld „Name suchen …“ (Teams nicht in v2, Regel 8). |
| P2-07 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). „Gleiche Spieler · neu gemischt“ füllt nur die Wurfreihenfolge, gestartet wird mit SPIEL STARTEN. |
| P2-08 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). „+Wurf“ und Hochzählen 0,8 s, dann nächster Spieler. Clip ab 100 kommt mit P2-20 (Videodateien fehlen noch). **Korrigiert 02.12.:** Hochzählen nur nach eigenem Wurf (alter → neuer Stand des Werfers); beim Spielerwechsel blenden Name und Punkte in 0,3 s ein, ohne Zählen; nach einer Korrektur keine Zählanimation. Dazu kräftigere Farben am Tablet (aktiver Spieler voll gold, EINTRAGEN leer dunkel mit Goldrand, Punkte-Box mit 4-px-Goldrand und Leuchten). |
| P2-09 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Verlauf aller Würfe, neueste oben, „letzter“/„geändert“. |
| P2-10 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Eingabe 0 bis 180. |
| P2-11 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Abbruch nur durch 1,5 s Druck aufs LPD-Logo + Abfrage; Spiel wird gelöscht. |
| P2-12 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Siegerehrung baut sich von unten auf, Sieger gold. Bei K.O.-Gleichstand Wahl des Siegers. |
| P2-13 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Nur NOCHMAL KORRIGIEREN / SPIEL BEENDEN. K.O.-Spiele wie bisher (Thomas 02.12.). |
| P2-14 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Rangliste zählt erst ab „Spiel beenden“ (`ClosedAt`); danach Korrektur nur in der Turnierleitung. Automatisch beenden: E-06. |
| P2-15 | erledigt | Umgesetzt 02.12.2026, abgenommen 02.12.2026 (Thomas). Kein Zeitlimit; geprüft. |
| P2-16 | offen | Am Board-Monitor: Stufe 2. Kommt mit den Clips. |
| P2-17 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Clip im oberen Bereich des Tablets (Streifen + 831 px), Ziffernfeld bleibt bedienbar; auch über der Siegerehrung beim Siegwurf. Korrekturen lösen nichts aus. |
| P2-20 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Am Tablet: 100–179 Highscore-Clip, 180 eigener Clip, `<video muted playsInline>`, Ende über `ended` + Sicherung 4 s, beim Start vorgeladen, bei Fehler ohne Clip weiter, laufender Clip nie abgebrochen (weitere warten). Leinwand zeigt keinen Clip (bisherige Vollbild-180 entfernt). Board-Monitor (Konfetti → Clip): Stufe 2. |
| P2-21 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Einblendungen: drei LPD-Flights (nur 100+, aus dem LPD-Logo; der 180-Clip bringt sie mit), Punkte groß gold bzw. „MAXIMUM!“ + Name erst nach dem Einschlag (1,2 s), Eventname 2-zeilig Chrom klein, Kundenlogo klein (aufbereitet, E-50), Überblendung 0,3 s zurück. Clip bündig oben, unten beschnitten (keine Ränder). Längen wie geliefert 2,0 s / 3,0 s (E-30 nicht angeglichen). |
| P2-22 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Rekorde: neuer höchster Wurf ab 90 (nur übertroffen), neues höchstes Ergebnis (Vorrunde, erst nach Boards × 2 Spielen), jede 180; Korrekturen und Shootouts lösen keine aus. Anzeige 3 Phasen (Überschrift → Name · Punkte → Lobwort) je 1,2 s, 3 Wiederholungen: Tablet in der Laufzeile (wartet auf Technik/Durchsage und auf den Clip), Leinwand im Titel. Startseite: Kacheln „Höchster Wurf“, „Höchstes Ergebnis“, „180er“. |
| P2-40 | offen | Neu 06.12.: Freies Spielen (Highscore und X01) in der Tablet-App – fest eingeplant, Umfang wird noch besprochen. |
| P2-30 | offen | **Stufe 2.** Großer aktiver Spieler + Liste in Wurfreihenfolge (andere Optik). Vor Stufe 2 für 2 × 27" neu beschreiben. |
| P2-31 | offen | **Stufe 2.** Ruhebild Logo + QR; Haltezeit ab „Spiel beenden“ (E-07). |

## Paket 3 – Turnierleitung während des Events

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P3-01 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Rangliste lädt nach jedem Spielende und alle 5 s neu, Leinwand nach Spielende und alle 15 s; Startseite (Kopfzeile, Meldungen, Durchsage) alle 10 s. Langzeittest 1 h steht aus. |
| P3-02 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Startseite: Kopfzeile (Spieler, Boards, Spiele laufen/beendet, Laufzeit ab erstem Spiel, Backup „—“ bis P1-08), Meldungen mit „Erledigt“, Board-Übersicht, Live-Rangliste mit Finallinie (Finalplätze) und 5 Nachrückern, Durchsage, Leinwand-Steuerung (langsamer/schneller, Pause, TV/Beamer – wirkt seit Paket 4, dazu „Leinwand zeigt“ und Schrittweite), Kurzlinks, gold „Vorrunde beenden → K.O.-Runde“ (setzt „Finale gestartet“, öffnet Reiter Turnier). Rekorde in der Rangliste kommen mit P2-22. |
| P3-03 | erledigt | Keine Handy-Benachrichtigungen – geprüft 05.12.2026. |
| P3-04 | erledigt | Korrektur beendeter Spiele nur in der Turnierleitung (seit P2-14) – geprüft 05.12.2026. |
| P3-10 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Laufzeile oben am Tablet, nur solange eine Meldung läuft. Rangfolge: Technik-Meldung (rot, „Turnierleitung bitte zu Board N“ ab 30 s Trennung, auf allen Tablets, bis wieder da oder „Erledigt“) vor Durchsage (gold); Rekorde seit 06.12.2026 (P2-22) an dritter Stelle. Board-Monitore: Stufe 2. |
| P3-11 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Fest 120 px/s (gemessen: 1232 px in 10,27 s), unabhängig von der Textlänge. |
| P3-12 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Durchsage-Feld: Freitext, Vorlagen „Ende der Vorrunde um … Uhr“ und „… in … Minuten“ (Countdown), „3× durchlaufen“ oder „stehen lassen bis Beenden“, gold „Durchsage senden“, „Beenden“. Live an alle Tablets, auch nach Neuverbinden. |
| P3-13 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Bildschirmschoner: nach 3 min ohne Bedienung, sofort per Knopf „Sperren“ (unten rechts) oder Strg+Alt+L; Entsperren nur mit PIN 4719; bleibt nach Neuladen gesperrt; Anmeldung bleibt (E-41). Zeigt LPD-Logo und Uhrzeit (Eventname nicht, da auf allen Seiten der Turnierleitung). |

## Paket 4 – Leinwand und Welcome

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P4-01 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Leinwand als Bühne 1920 × 1080, wird auf jedes Fenster skaliert (43"-TV quer); Beamer über Ausgabe (P4-40). |
| P4-02 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Einspaltig: Platz · Name · Summe der gewerteten Spiele · bis 10 Spiele absteigend, gewertete gold hinterlegt · klein „X Spiele“. Kräftige Trennlinien, Spaltenköpfe mit Goldlinie, Titel „RANGLISTE VORRUNDE“, LPD-Logo links, Kundenlogo rechts auf weißer Fläche. Keine festen Top 3, keine Dauereffekte. Goldene Finallinie unter dem letzten Finalplatz (E-45). Bleibt nach „Vorrunde beenden“ sichtbar. |
| P4-03 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Schrittweises Weiterrücken um die Schrittweite (Standard 5 Zeilen) mit weichem Scrollen; Tempo 2–15 s, Schrittweite, Pause aus der Leinwand-Steuerung, wirken sofort. Am Ende einen Schritt stehen, dann Überblendung zurück zu Platz 1. Tastatur am Leinwand-PC entfällt (E-45). |
| P4-04 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Spotlight: wer durch ein beendetes Spiel neu in die Finalplätze kommt, wird angesprungen und kurz gold hervorgehoben (ca. 6 s). Platzwechsel gleiten. Rekord-Einblendung kommt mit P2-22; bis dahin bleibt die 180-Einblendung. |
| P4-05 | abweichend | Entfällt laut Entscheidung 28.11.2026, durch P4-41 abgedeckt. |
| P4-40 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Ausgabe TV (dunkel) / Beamer (hell, kräftigere Kontraste, größere Schrift, 10 statt 13 Zeilen, LPD-Logo dunkel) – umschaltbar auf der Startseite und im Reiter Leinwand, wirkt ohne Neuladen auf Welcome und Rangliste. Turnierbaum/Spiele/Siegersheet folgen mit Paket 5/6. |
| P4-41 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). Nur einspaltig. |
| P4-42 | erledigt | Umgesetzt 05.12.2026, abgenommen 05.12.2026 (Thomas). TV 13 Zeilen, Beamer 10 Zeilen; Schrift wächst mit der Zeilenhöhe; Schrittweite höchstens eine Bildschirmseite. |
| P4-30 | abweichend | Geändert 06.12.2026 (Thomas, E-46): Die Software erzeugt kein Welcome-Video; Thomas erstellt es selbst (ChatGPT) und lädt es pro Event hoch (Reiter „Logo & Welcome“, MP4 1920 × 1080, bis 500 MB). Hochkant-Fassung für Board-Monitore: Stufe 2. Umgesetzt 06.12.2026, Abnahme durch Thomas offen. |
| P4-31 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. „Leinwand zeigt → Welcome“ spielt das hochgeladene Welcome-Video ohne Ton in Endlosschleife (offline vom Laptop); ohne Video die einfache Ersatzanzeige (Willkommen / Dein Weg ins Finale). |

## Paket 5 – K.O.-Runden / Finale

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P5-01 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Reiter Turnier → „K.O.-Runden“: Finalspieler (Vorgabe aus Finalplätzen), Spiele in Runde 1, Weiter pro Spiel (Zahl), Runden pro Spiel, Best of 1/3/5 (nur 1 gegen 1), Haken „Spiel um Platz 3“ (nur wenn Semi-Final und Final 1 gegen 1). Vorschau aller Runden vor dem Erzeugen. Ein einheitliches K.O.-Spiel ersetzt K.O.-Paarungen und Gruppen aus v1 (E-47). |
| P5-02 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Spieler pro Spiel gleichmäßig (bei Rest ein Spieler mehr), Durchgänge so wenige wie nötig und gleichmäßig (8 an 5 = 4 + 4; 10 an 4 = 4 + 3 + 3), im Baum (Turnierleitung „Durchgang N“, Leinwand „D2“) angezeigt. |
| P5-03 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Setzliste aus der Vorrunden-Rangliste: Gruppen der Reihe nach (1/5/9/13 …), 1 gegen 1 von außen nach innen, platziert wie bisher (E-08). Prüfbeispiele als Tests. |
| P5-04 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Kompletter Baum bis zum Finale mit festen Wegen; nach Gruppen mit „2 weiter“ über Kreuz (E-47). Offene Plätze zeigen ihre Herkunft („Sieger Spiel 3“, „2. Spiel 1“). ⇄ am Spieler: „Tauschen mit …“ (zweiten Spieler derselben Runde antippen) und „Ersetzen …“ (Nachrücker ab Platz N+1 mit Suche, nächster als „Vorschlag“ vorausgewählt, freie Wahl). Vermerk „getauscht“/„ersetzt“. Jede Runde über „Ändern“ (Spiele, weiter, Best of, Runden, Name) – baut diese und folgende Runden neu, solange nichts freigegeben ist. |
| P5-05 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Board und Durchgang je Spiel (Vorschlag mittig; Final am mittleren Board, Platz 3 davor am selben Board). Änderbar bis zum Start. |
| P5-06 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Englisch nach Spielerzahl: Round of N · Quarter-Final · Semi-Final · Final · 3rd Place; je Runde von Hand umbenennbar. Turnierleitung, Tablet, Leinwand. PDF folgt mit P6. |
| P5-07 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Ergebnisse werden sofort in die nächste Runde eingetragen. Tablets zeigen „Nächste Runde wird vorbereitet …“, bis Thomas „<Runde> freigeben“ bzw. je Durchgang freigibt (erst nach „Vorrunde beenden“). Änderung nach Freigabe bis zum Start möglich, Tablet zeigt „GEÄNDERT“; laufende Spiele gesperrt. |
| P5-08 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Freigegebenes Spiel am Board voreingestellt (Runde · Spiel, Wurfreihenfolge, bei Best of Satz und Satzstand), Mitarbeiter drückt nur „Spiel starten“. Bei Best of wechselt der Anwurf je Satz. |
| P5-09 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Gleichstand an der entscheidenden Grenze (weiter/raus, Sieg, Satz) → Shootout: Tablet zeigt „SHOOTOUT“, je Spieler eine Aufnahme, nicht Beteiligte ausgegraut; erneuter Gleichstand → nächstes Shootout. Gilt auch für Gruppen (E-09). Gleichstand unter Weitergekommenen ohne Shootout, dann besserer Vorrunden-Platz (E-47). Gleichstand von Hand entfällt. |
| P5-10 | offen | **Stufe 2.** Board-Monitor im K.O. kommt mit der neuen Boardanlage. |
| P5-11 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. „Leinwand zeigt“: Welcome · Rangliste · Turnierbaum · Spiele (Siegersheet folgt mit Paket 6). Nie automatischer Wechsel, sanfte Überblendung. Haken „Leinwand“ je Spiel im Baum. Alte Seite `?bracket=` entfernt. |
| P5-12 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Kacheln 1 / 2 / 3 / 2×2 / 3×2 / 4×2, live bei jeder Aufnahme, Spieler am Zug gold, „Runde 2/5“, „Satz 2 · 1 : 0“, „SHOOTOUT“. Wurf ab 100: „+140“ leuchtet kurz gold auf, 180 als „180!“ größer; kein Vollbild-Clip. |
| P5-13 | erledigt | Umgesetzt 05.12.2026, Abnahme durch Thomas offen. Spielende sortiert nach Endstand mit 🏆 hinter Weitergekommenen/Gewinner (Tablet, Turnierleitung, Leinwand); beendete Spiele bleiben mit Endstand stehen, bis umgeschaltet wird. Platz 3 und Final nacheinander (Standard) oder parallel (beide angehakt → geteilte Kacheln). |

## Paket 6 – Siegerehrung und Abschluss

| ID | Status | Bestand v1 / Bemerkung |
|---|---|---|
| P6-01 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Leinwand: 5. Ansicht „Siegersheet“ (von Hand über „Leinwand zeigt“). Video ohne Text + Einblendung von Kundenlogo, LPD-Logo, Eventname 2-zeilig Chrom, „DIE SIEGER“ gold und Namen auf den Podesten, synchron zur Videozeit. Board-Monitore: Stufe 2 (P6-04). (E-48) |
| P6-02 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Ablauf aus dem Render-Skript v3 (Bokeh, Podeste 3 → 2 → 1 mit Nachfedern, Spots, Lichtblitz, Pokal, Funkenfontänen, Goldregen); Namen steigen nach dem Podest ein, Glanz läuft alle 4 s über die Namen. Nach 10 s bleibt das letzte Bild stehen. |
| P6-03 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Ohne Spiel um Platz 3 stehen beide Semi-Final-Verlierer untereinander auf Podest 3 (auch im PDF). |
| P6-04 | offen | **Stufe 2.** |
| P6-05 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. `frontend/public/media/LPD-Siegersheet-Leinwand-ohne-Text-v3.mp4` (1920 × 1080, 10 s, 4,9 MB), gerendert mit `docs/assets/Siegersheet-render_v3-ohne-Text.py` (ORI=L). Hochkant-Fassung kommt mit Stufe 2. |
| P6-10 | abweichend | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Knopf „Kunden-PDF“ (Startseite, Reiter K.O.-Runden, Turnier beendet) öffnet den Bericht mit Druckdialog; „Als PDF speichern“ übernimmt den Dateinamen `<Eventname>_Ihr-Abend.pdf`. Formulierungen aus dem Muster. Ablage im Drive-Ordner kommt mit P1-07 (E-48). |
| P6-11 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Titelseite dunkel: Kundenlogo auf heller Fläche, LPD-Logo hell, „Was für ein Abend!“ gold, Claim „Emotions for all“ (Bild), Eventname groß, Kunde · Datum · Ort, Treppchen, Zeile „X Teilnehmer · Y Spiele · Z× 180 · Danke für einen großartigen Abend!“. |
| P6-12 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Innenseiten hell mit Kopfzeile (Kundenlogo · Eventname + „Was für ein Abend!“ · LPD-Logo dunkel) und Fußzeile (LPD-Streifen, drei Farbpunkte, „Let’s Play Darts“, „Emotions for all“ rot kursiv, letsplaydarts.de, Seitenzahl im goldenen Kästchen). |
| P6-13 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. „Der Weg zum Pokal“ (Gruppenkarten mit Punkten, 1-gegen-1-Karten mit Satzstand und Einzelsätzen, Gewinner oben mit 🏆, Final hervorgehoben, Ablauf-Satz aus den K.O.-Einstellungen) · „Die großen Momente“ (6 Kacheln, höchstes Ergebnis, höchster Wurf, alle 180er mit Board und Uhrzeit) · „Alle Heldinnen und Helden“ (gelbe Finalplätze, rote Finallinie mit Hinweiszeile, 34 Zeilen je Seite) · „Jeder Wurf zählt“ (alphabetisch nach Nachname, Spielreihenfolge, gewertete gold, mehrzeilig, Umbruch nach Platzbedarf). Geprüft mit 18 und 30 Spielern (bis 19 Spiele pro Spieler). |
| P6-14 | erledigt | Umgesetzt 06.12.2026, Abnahme durch Thomas offen. Tablet-Würfe seit E-20 mit Zeit und Board; neu auch Eingaben aus der Turnierleitung. Anzeige in der 180er-Liste und beim höchsten Wurf (ohne Eintrag: Spielbeginn). |
| P6-20 | offen | Neu 13.12.2026 (E-59): Google-Bewertungs-QR als Abschluss-Ansicht der Leinwand. Google-Bewertungslink von Thomas steht noch aus. |

## Entscheidungen 15.11.2026 (E-xx)

| ID | Paket | Status | Bemerkung |
|---|---|---|---|
| E-01 | P1 | erledigt | Schalter „X01 und Teams anzeigen“ (Reiter Turnier, gilt auf dem Laptop), Standard aus: Reiter Teams, Auswahl X01, Team-Rangliste ausgeblendet – umgesetzt 05.12.2026, abgenommen 05.12.2026. |
| E-02 | P2 | erledigt | Abgenommen 02.12.2026. Umgesetzt 02.12.: Einstellungen/Turnier anlegen am Tablet entfernt, Endpunkte Turnier anlegen und Quali-Einstellungen nur mit Anmeldung. |
| E-03 | P1 | erledigt | Genau ein Turnier pro Event: entsteht beim Anlegen, zweites wird abgelehnt; „Neues Turnier“ nur noch bei älteren Events ohne Turnier – umgesetzt 05.12.2026, abgenommen 05.12.2026. |
| E-04 | – | Regel | Board-Namen, Greenscreen, `?monitor=` behalten |
| E-05 | P1c | erledigt | PIN entfällt – umgesetzt mit P1-31 (05.12.2026), abgenommen 05.12.2026. |
| E-06 | P2 | erledigt | Abgenommen 02.12.2026. Umgesetzt 02.12.: automatisch beenden bei neuem Spiel am Board oder nach 5 min; Hinweiszeile im Dashboard mit „Erledigt“. |
| E-07 | P2 | offen | Haltezeit ab Beenden |
| E-08 | P5 | Regel | Platzierung im Baum wie bisher |
| E-09 | P5 | offen | Shootout auch in Gruppen |
| E-10 | P1 | offen | `C:\LPD\daten` + Umzugsschritt (vorher zeigen) |
| E-11 | P1 | offen | Backup auf `L:` + Windows-Anleitung |
| E-12 | P1 | offen | Drive-Pfad wählbar, Standard „Meine Ablage\LPD Events“ |
| E-13 | – | Regel | `main` bleibt bis zur Abnahme v1 |
| E-14 | P1 | offen | Videos per Git LFS unter `frontend/public/media/` |
| E-15 | P1 | in Arbeit | Grundlage umgesetzt (Schritt 1), Ansichten folgen in ihren Schritten. |
| E-16 | – | erledigt | `CLAUDE.md` im Hauptordner (mit erstem Doku-Commit) |
| E-17 | P1 | erledigt | Wurf-Kennung (`TabletTurnHandler`, Tabelle `TurnSubmissions`), feste Ablehnungs-Codes, offline weiterrücken, nichts stillschweigend verwerfen; Backend-Tests `LetsPlayDarts.Tests`. Abgenommen 01.12.2026. |
| E-18 | P1 | erledigt | Neuverbinden ohne Zeitlimit, Neuladen nach jeder Verbindung, erster Abruf mit Wiederholung – Tablet, Board-Monitor, Leinwand, K.O.-Baum, Podest, Greenscreen, `?monitor=`, Kopplung, Turnierleitung. Abgenommen 01.12.2026. |
| E-19 | P1 | erledigt | Korrekturen, Abbrechen, Gleichstand-Auswahl und Knöpfe nach Spielende gesperrt, solange offline oder Würfe warten. Abgenommen 01.12.2026. |
| E-20 | P1 | erledigt | Zeitpunkt + Board pro Tablet-Wurf in `TurnSubmissions`. Abgenommen 01.12.2026. |
| E-21 | P1 | erledigt | Abgelehnte Würfe als rote Leiste nur am Tablet. Abgenommen 01.12.2026. |
| E-22 | P2 | Regel | Kein eigener Knopf für den letzten Wurf, Korrektur über den Verlauf (umgesetzt 02.12.). |
| E-23 | P2 | erledigt | Abgenommen 02.12.2026. Umgesetzt 02.12.: Einträge nacheinander im Verlauf ändern, Kennzeichen „geändert“. |
| E-24 | P2 | in Arbeit | Tablet umgesetzt 02.12. (feste Wurfreihenfolge), Tablet-Teil abgenommen 02.12.2026; Board-Monitor: Stufe 2 (deshalb noch nicht ganz erledigt). |
| E-25 | P4 | offen | Kräftigere Zeilen-Trennlinien, keine festen Top 3 |
| E-26 | P1b | Regel | Zweiten gleichen Namen von Hand anlegen |
| E-27 | P1 | Regel | Nie zwei Laptops gleichzeitig an |
| E-28 | P4 | offen | Rangliste nur einspaltig, gewertete + nächstbeste bis max. 10 Spiele |
| E-29 | Stufe 2 | offen | Board-Monitor aus 10 m lesbar, Neu-Design für 2 Monitore |
| E-30 | P2 | offen | Clips auf einheitliche Länge (Lieferung durch Thomas) |
| E-31 | Stufe 2 | offen | Logos am Board-Monitor – offen |
| E-32 | P1 | in Arbeit | Keine Kundenfarben: umgesetzt in Schritt 1 (fester LPD-Look, Reiter „Logo“ nur mit Logo-Upload). |
| E-33 | – | Regel | Neue Reihenfolge: Design → Tablet → Clips/Rekorde → Siegerehrung → Betrieb P1. |
| E-34 | – | Regel | v1-Reste in v2 anpassen/entfernen, Liste im Plan (ersetzt Regel 9 alt). |
| E-35 | P2 | erledigt | Ziffernfeld 300 px, Spielerliste größer (P2-03, P2-04), abgenommen 02.12.2026. |
| E-36 | P1c | erledigt | Board-Wahl am Tablet durch den Mitarbeiter (P1-31), keine Zuweisung durch die Turnierleitung – umgesetzt 05.12.2026, abgenommen 05.12.2026. |
| E-37 | P1 | erledigt | Android-App statt Chrome-App (P1-35, P1-36) gebaut 06.12. (E-57); Probe am Tablet offen. |
| E-38 | P1 | offen | Updates nur über freigegebene Versionen, Lese-Zugang (P1-17, P1-18). |
| E-39 | P1c | erledigt | Kein „Übernehmen“: belegtes Board erst frei, wenn das Tablet dort aus ist – umgesetzt 05.12.2026, abgenommen 05.12.2026. |
| E-40 | P1c | erledigt | Bereich „Board-Monitore (Stufe 2)“ im Reiter Geräte hinter Schalter „Board-Monitore (Stufe 2) anzeigen“ (Standard aus) – umgesetzt 05.12.2026 mit Paket 1b, abgenommen 05.12.2026. |
| E-41 | P3 | erledigt | Anmeldung bleibt (einfaches Passwort reicht), Bildschirmschoner mit PIN 4719 (P3-13) umgesetzt und abgenommen 05.12.2026; E-43 entfällt. |
| E-42 | P1 | erledigt | App-Schlüssel (Header `X-LPD-App-Key`) für Board-Wahl und Würfe, wirkt mit `App__Key` in `docker\.env`; Test `BetriebTests`. |
| E-43 | P3 | abweichend | Entfällt (Thomas 05.12.): kein eigener Port, Schutz über Anmeldung und Bildschirmschoner. |
| E-44 | P1 | offen | Rückfallebene Ersatzlaptop gleich eingerichtet (Version, IP, Anmeldung, PIN, App-Schlüssel), Backup vom Stick mit Boardzuordnungen – bestätigt 05.12., vorgemerkt mit P1-08, noch nicht bauen. |
| E-45 | P4 | erledigt | Leinwand Paket 4: „Leinwand zeigt“ (Welcome/Rangliste), Finallinie, TV 13 / Beamer 10 Zeilen, Tempo 2–15 s, Welcome als Browser-Ansicht, v1-Szenenwechsel/Board-Kacheln/Tastatur entfernt – umgesetzt und abgenommen 05.12.2026 (Welcome-Gestaltung siehe E-46). |
| E-46 | P4 | erledigt | Welcome: kein Generieren in der Software – Thomas lädt sein fertiges Video pro Event hoch (06.12.2026), Leinwand spielt es in Schleife; Ersatzanzeige nur ohne Video. Migration `Paket6WelcomeVideo`. Umgesetzt 06.12.2026, Abnahme offen. |
| E-47 | P5 | erledigt | K.O. neu aufgebaut (einheitliches K.O.-Spiel), fester Baum, über Kreuz nach Gruppen mit 2 weiter, Gleichstand unter Weitergekommenen → besserer Vorrunden-Platz; v1-Bereiche K.O./Gruppen, „aktuelle Phase“, K.O.-Würfe in der Turnierleitung, Gleichstand von Hand und `?bracket=` entfernt – umgesetzt 05.12.2026, Abnahme offen. |
| E-48 | P6 | erledigt | Siegersheet-Video ohne Text + Einblendungen, ein Leinwand-Video, dunkel auch im Beamer-Modus; Kunden-PDF über den Druckdialog des Browsers nach dem Muster; Podest-Seite `?siegerehrung=` entfernt – umgesetzt 06.12.2026, Abnahme offen. |
| E-49 | P4–P6 | erledigt | Kundenlogo oben im Siegersheet, LPD-Logo unten rechts; Turniername als Titel der Leinwand-Ansichten; Platz 3 eigene Spalte, Final allein und hervorgehoben – umgesetzt 06.12.2026, Abnahme offen. |
| E-50 | P1/P6 | erledigt | Logo-Aufbereitung: Rand weg, hell/dunkel erkannt, passende Darstellung überall, Logofarben gespeichert (fürs Welcome); Reiter „Logo“ mit Vorschau, Umstellen, Innenabstand, „Neu aufbereiten“. Migration `Paket6LogoAufbereitung`. Umgesetzt 06.12.2026, Abnahme offen. |

## Fehler aus der Bestandsaufnahme (F-xx)

| ID | Paket | Status | Fehler |
|---|---|---|---|
| F-01 | P5 | erledigt | Endet ein K.O.-Spiel durch eine Eingabe am Tablet, wird der K.O.-Baum nicht weitergeschaltet (Tablet-Endpunkt `turns` ruft die K.O.-/Gruppen-Auswertung nicht auf, nur die Eingabe über die Turnierleitung).  **Behoben 02.12.** (vorgezogen nach Paket 2): Tablet-Wurf und Tablet-Korrektur schalten K.O.-Baum und Gruppe weiter (`ApplyBracketProgressAsync`), Tests in `TabletPaket2Tests.cs`. |
| F-02 | P2 | abweichend | Prüfung „Spieler spielt schon an einem anderen Board“ (`players/busy`, `FindPlayerAlreadyInProgressAsync`) berücksichtigt laufende Spiele aller Events statt nur des aktiven Events.  **Geprüft 02.12.:** kein echter Fehler, Spieler-IDs sind pro Event eindeutig. Neue Belegungsabfrage für das Tablet trotzdem auf das Event begrenzt. |
| F-03 | P1c | erledigt | Gekoppelte Tablets und Board-Monitore meldeten sich bei jedem Laden kurz als „wartet auf Zuweisung“ (45 s in der Liste der Turnierleitung), weil `DevicePairing.tsx` „Kopplung wird noch abgefragt“ wie „nicht gekoppelt“ behandelte. Gefunden 02.12. beim Test von P1-34. **Behoben:** Meldung und Zuweisungs-Abfrage nur noch bei sicher ungekoppeltem Gerät. Abgenommen (Thomas, Test am Tablet). |
| F-04 | P1c/P3 | erledigt | Zeitangaben aus der Datenbank kamen ohne UTC-Kennzeichen beim Browser an und wurden eine Stunde falsch angezeigt (Geräteprotokoll Paket 1c, Countdown der Durchsage). Gefunden 05.12. beim Test von Paket 3. **Behoben:** Protokoll, Laufzeile und Startseite liefern UTC (`UtcTime`). Abgenommen 05.12.2026. |
