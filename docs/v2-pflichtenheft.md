# Pflichtenheft Turniersoftware LPD – Version 2 (Highscore)

Stand 01.12.2026 (aktualisiert: Entscheidungen 01.12.2026 E-22–E-34, u. a. keine Kundenfarben und neue Reihenfolge; Stufen S-01–S-04, P1-14–P1-16, P4-01, P4-05, P4-40–P4-42 vom 28.11.2026; vorher P2-17, P1-22) · Quelle: alle Abstimmungen zwischen Thomas Tyka und Claude vom 06.–12.11.2026 (Projektnotiz „Stand-Turniersoftware“, Änderungsliste, Funktionsbeschreibung Highscore-Clip, Vorschauen).
Repository: `ThomasTyka/lpd-turniersoftware` (Backend mit SignalR, Frontend React/TypeScript, Betrieb per Docker).

> **So wird dieses Dokument benutzt**
> - Es ist die verbindliche Liste für v2. Jeder Punkt hat eine ID (z. B. `P2-07`) und ein Abnahmekriterium.
> - Gearbeitet wird **Paket für Paket**. Zu Beginn eines Pakets: alle Punkte des Pakets lesen, Plan zeigen, Freigabe abwarten.
> - Am Ende eines Pakets: jeden Punkt einzeln gegen den Code prüfen, Status in `docs/v2-status.md` eintragen (offen / erledigt / abweichend + Begründung), Thomas testet anhand der Abnahmekriterien.
> - Was hier nicht steht, wird nicht „nebenbei“ gebaut. Was unklar ist, wird gefragt, nicht geraten.
> - Abweichungen vom Pflichtenheft nur nach Rücksprache mit Thomas; Entscheidung wird hier nachgetragen.

---

## 0. Grundregeln (gelten für alle Pakete)

| ID | Regel |
|---|---|
| G-01 | Erst zeigen (Plan, Vorschau, Diff), dann nach **ausdrücklicher Freigabe** von Thomas committen/pushen/ausliefern – auch bei kleinen Änderungen. |
| G-02 | v1 bleibt als Tag/Branch `v1` eingefroren und jederzeit für Events einsetzbar. Gearbeitet wird ausschließlich auf Branch `v2`. |
| G-03 | Kein paralleles Arbeiten: Sandy arbeitet während der Umbauphase nicht am Code (Abstimmung durch Thomas). |
| G-04 | **Komplett offline lauffähig.** Keine CDN-Links, keine Online-Schriften, keine externen APIs zur Laufzeit. Schriften (Barlow Condensed), Videos, Logos werden lokal ausgeliefert. |
| G-05 | Spielstand liegt **nur auf dem Laptop**. Tablets, Board-Monitore und Leinwand sind reine Ein-/Ausgabegeräte und jederzeit ersetzbar. |
| G-06 | Jede Eingabe wird **sofort** dauerhaft gespeichert. Nach Neustart von Laptop/Docker ist alles da. |
| G-07 | Bestehende Reiter der Turnierleitung (Spieler, Geräte usw.) bleiben erhalten; Neues kommt dazu. |
| G-08 | Texte deutsch. **Ausnahme:** Rundennamen der K.O.-Phase englisch (siehe P5). Begriffe HIGHSCORE, MAXIMUM!, SHOOTOUT bleiben englisch. |
| G-09 | Später kommen 501, Teams und freies Spiel dazu. Datenmodell und Code so anlegen, dass die Spielart (Highscore/501) und Teams sauber ergänzt werden können – aber in v2 **nicht** bauen. **Nachtrag 06.12.2026 (Thomas):** Freies Spielen mit Highscore und X01 am Tablet wird gebaut (P2-40); Umfang wird noch besprochen. |

## 1. Design-System (gilt überall)

| ID | Vorgabe |
|---|---|
| D-01 | Dunkler Look, Chrom-Titel (Silber-Verlauf), Gold (#f4c52d) = „jetzt dran / wichtig“, LPD-Streifen Grün #0b5a1e · Gold #f4ad00 · Rot #d0103a. |
| D-02 | Schrift **Barlow Condensed** (lokal mitgeliefert), ein einheitlicher Neigungswinkel von 8° für schräge Elemente. |
| D-03 | Spieler, der dran ist: Nummer, Name, Punkte in Gold + goldene Hinterlegung (Tablet, Board-Monitor, Leinwand-Kacheln). |
| D-04 | Kundenlogo immer auf heller Fläche. LPD-Logo hell (weiße Schrift) auf dunklem Grund, dunkel auf hellem Grund. |
| D-05 | Hauptaktions-Buttons in **Gold mit dunkler Schrift** (z. B. EINTRAGEN, „Vorrunde beenden“, „Durchsage senden“). **Keine grünen Buttons mit schwarzer Schrift.** |
| D-06 | **Entfällt 01.12.2026 (E-32):** keine Kundenfarben mehr, alle Ansichten im festen LPD-Design. *(Bisher: Kundenfarbe nur als Akzent; zu dunkle Kundenfarben automatisch aufhellen.)* |
| D-07 | Kein Sound im Spielbetrieb. Optional Sound nur für Siegerehrung/Finalstart (Schalter, Standard aus). |

Referenz-Vorschauen (Optik verbindlich, Code nicht übernehmen):
- Board-Monitor 22" hochkant: https://claude.ai/artifact/Y1ZgQr5MPEJHKizcFYMwFb (Variante B)
- Tablet: https://claude.ai/artifact/UbuBbeXqEEf6VPDP8AtpE7
- Spielbetrieb Tablet + Monitor (klickbar, inkl. neuer Eingabebereich): https://claude.ai/artifact/Bxz5CYe7nZvN4RfiATway3
- Leinwand Rangliste: https://claude.ai/artifact/Cxn62iuU1MSSgm1p9E7WTp
- Spieler-Import: https://claude.ai/artifact/UqucpgkAjcFc1eBWGAEooQ
- Turnierleitung Startseite: https://claude.ai/artifact/1WrHaxrisPx9xaWoChSuzZ
- K.O.-Runden + Leinwand + 65"-Rangliste: https://claude.ai/artifact/Qr8jZ1cHyLVLdixN2NEUx6
(Claude Code kann diese Links ggf. nicht öffnen → Thomas stellt bei Bedarf Screenshots bereit; die Texte hier sind maßgeblich.)

---

## Stufen (Entscheidung 28.11.2026)

Die neue Boardanlage verzögert sich. v2 wird deshalb in zwei Stufen gebaut.

| ID | Regel |
|---|---|
| S-01 | **Stufe 1 = alte Boardanlage ohne Board-Monitore.** Alle Anzeigen am Board laufen auf dem Tablet. Gebaut werden: Turnierleitung, Tablet-Ansicht, Leinwand. |
| S-02 | **Stufe 2 = neue Boardanlage** mit 2 × 27" hochkant pro Board. Kommt, sobald die Anlage fertig ist. Vorher werden die Board-Monitor-Punkte neu abgestimmt (siehe „Offene Punkte vor Stufe 2“). |
| S-03 | In Stufe 1 wird nichts gebaut, was Stufe 2 verbaut. Die Board-Monitor-Ansicht der v1 bleibt technisch erhalten (E-04). |
| S-04 | Event-Einstellung „Board-Monitore ja/nein“ (P1-21) ist in Stufe 1 fest auf **nein**. |

### Zuordnung der Pakete zu Stufe 1 / Stufe 2

| Paket | Stufe 1 | Stufe 2 |
|---|---|---|
| P1 Fundament | komplett (P1-01 … P1-16, Monitor-Teile von P1-12/P1-13 nur vorbereitet) | Vorladen auf den Sticks (P1-13) |
| P1b Event & Import | komplett | – |
| P1c Aufbau & Geräte | P1-31 Tablet-Kopplung, P1-32 Geräteübersicht (nur Tablets), P1-33 Ersatz-Tablet | P1-30 Sticks + Drehung, Ersatz-Stick |
| P2 Spielbetrieb | Tablet komplett (P2-01 … P2-17), Clips 100+/180 **auf dem Tablet** (P2-17, P2-20, P2-21 sinngemäß), Rekord-Einblendung auf Tablets + Leinwand (P2-22) | P2-30, P2-31 Board-Monitor, „Nochmal zeigen“ am Monitor (P2-16) |
| P3 Turnierleitung | komplett, Laufzeile nur auf Tablets (P3-10) | Laufzeile auf Board-Monitoren |
| P4 Leinwand | komplett, neu mit P4-40 … P4-42 | Welcome-Loop hochkant für Board-Monitore (P4-30) |
| P5 K.O. | komplett ohne P5-10 | P5-10 Board-Monitor im K.O. |
| P6 Abschluss | Siegersheet Leinwand (P6-01, P6-02, P6-03, P6-05 Leinwand-Fassungen), Kunden-PDF (P6-10 … P6-14) | Siegersheet auf Board-Monitoren (P6-04) |

**Reihenfolge der Umsetzung:** P1 → P1b → P1c → P2 → P3 → P4 → P5 → P6. Nach jedem Paket Vorschau + Abnahmeliste, Commit erst nach Freigabe. **Geändert 01.12.2026 (E-33):** Das Sichtbare wird vorgezogen, siehe Entscheidungen 01.12.2026.

---

## Paket 1 – Fundament (Betrieb, Daten, Ausfallsicherheit)

| ID | Anforderung | Abnahme |
|---|---|---|
| P1-01 | Bestandsaufnahme: Architektur, Datenhaltung, SignalR-Verbindungen, Docker-Setup dokumentieren (`docs/v2-ist-stand.md`). Prüffragen: Liegt der Spielstand nur auf dem Server? Wird jede Eingabe sofort gespeichert? Verbinden Clients automatisch neu? Gibt es einen Zwischenspeicher am Tablet? | Dokument liegt vor, Thomas hat es gelesen. |
| P1-02 | Docker Desktop (Windows) startet mit Windows, Container mit automatischem Neustart; Daten in festem Ordner außerhalb des Containers. | Laptop neu starten → Turnierleitung ohne Eingriff erreichbar, Daten vorhanden. |
| P1-03 | Port **8080** (Doku korrigieren, alte Angabe 5289). Feste IP **192.168.0.10** für jeden Event-Laptop; Windows-Firewall-Freigabe dokumentiert. | Anleitung stimmt; Aufruf `http://192.168.0.10:8080` klappt. |
| P1-04 | Pro Laptop immer **genau ein aktives Event**. Anderes Event aktivieren nur mit Rückfrage; alte Events bleiben als Archiv. | Umschalten fragt nach; Archiv sichtbar. |
| P1-05 | **Event bereitstellen** (zu Hause): ein Klick exportiert das komplette Event (Einstellungen, Spieler, Teams, Logos, Welcome-Video) als eine Datei in den Google-Drive-Ordner „LPD Events“ (Drive für Desktop gleicht ab). | Datei erscheint im Ordner. |
| P1-06 | **Update + Events laden** am Laptop: Event aus dem Ordner laden, Anzeige „Stand: Datum, Uhrzeit“. Erneutes Laden bei Änderungen (Nachmeldungen am Vorabend) überschreibt nach Rückfrage. Jeder Laptop (auch Sandys/Ersatz) kann jedes Event spielen. | Event auf zweitem Laptop geladen und spielbar. |
| P1-07 | Nach dem Event: Ergebnisse + Kunden-PDF in den Drive-Ordner; Upload sobald der Laptop online ist (vorher lokal in Warteschlange). | Offline beendet → später online → Dateien im Ordner. |
| P1-08 | **Backup** alle paar Minuten automatisch auf fest steckenden USB-Stick. „Backup laden“ am Ersatzlaptop stellt alles inkl. Boardzuordnungen wieder her. Backup-Stand in der Kopfzeile der Turnierleitung. Es ist **nie mehr als ein Laptop gleichzeitig eingeschaltet**; der Ersatzlaptop bleibt aus, bis er gebraucht wird (E-27). | Laptop A aus, Laptop B + Stick → Spiel läuft weiter. |
| P1-09 | Automatisches **Neuverbinden ohne Zeitlimit** für alle Clients (heute gibt der Board-Monitor nach ca. 45 s ohne WLAN auf). Gleiche Boardnummer bleibt erhalten. | WLAN 5 min trennen → Geräte verbinden sich selbst wieder. |
| P1-10 | **Netzausfall am Tablet:** weiterspielen, Würfe zwischenspeichern („Offline – 4 Würfe warten“), danach nachsenden; Monitore/Leinwand holen auf. | Tablet offline 3 Würfe → online → alles korrekt übernommen. |
| P1-11 | Ohne aktives Event zeigen Geräte „Kein Event aktiv – bitte Turnierleitung“ bzw. „Warte auf Turnierleitung …“ und verbinden sich automatisch. | Laptop ohne aktives Event → Hinweis auf allen Geräten. |
| P1-12 | **Entfällt 01.12.2026 (E-32):** keine Kundenfarben; das Logo steht vor dem Event fest und wird bei jedem (Neu-)Verbinden ohnehin neu geladen. *(Bisher: Branding (Logo, Farben) wird live übernommen.)* | – |
| P1-13 | Barlow Condensed, Videos (Clips, Siegersheets, Welcome) und Logos lokal ausliefern; Vorladen auf den Sticks beim Start. | Netzwerk ohne Internet → alles erscheint korrekt. |
| P1-14 | **Neu 28.11.2026:** v1 und v2 liegen getrennt auf dem Laptop: eigener Ordner, eigene Docker-Daten, beide auf Port 8080 und IP 192.168.0.10. Es läuft immer nur eine Version. | Daten der v1 bleiben nach Start der v2 unverändert. |
| P1-15 | **Neu 28.11.2026:** Zwei Desktop-Symbole **„LPD alt starten“** und **„LPD neu starten“**: stoppt die jeweils andere Version und startet die gewählte. Turnierleitung zeigt groß „v1“ bzw. „v2“. Tablets brauchen keine Änderung. | Umschalten per Doppelklick in < 1 min, Tablets verbinden sich selbst neu. |
| P1-16 | **Neu 28.11.2026:** Einrichtung zuerst auf dem Büro-Testaufbau, am Event-Laptop erst **nach dem Event am 03.12.2026**. Beim ersten Event mit v2 ist v1 als Rückfallebene eingerichtet. | Test im Büro bestanden. |
| P1-17 | **Neu 02.12.2026 – Updates nur über freigegebene Versionen:** Event-Laptops holen beim Update nicht den neuesten Stand eines Branches, sondern nur Versionen mit Tag (z. B. `v2.0.0`, `v2.1.0`), die Thomas ausdrücklich freigibt. Zwischenstände (laufende Pakete, `v2-wip-…`) landen nie auf einem Event-Laptop. Die Turnierleitung zeigt **installierte** und **verfügbare** Version. Ablauf: Laptop kurz online → „Update“ → neue freigegebene Version wird geholt und gebaut. Bestehendes Skript `scripts/update-watcher.ps1` prüfen und anpassen. Ersetzt E-13, sobald v2 zum ersten Mal auf einem Event-Laptop läuft. **Muss vor dem ersten Event-Einsatz von v2 fertig sein.** | Zwischenstand auf `v2` gepusht → Update am Laptop holt ihn **nicht**; neuer Tag → Update holt ihn, Version stimmt. |
| P1-18 | **Neu 02.12.2026 – Lese-Zugang für Event-Laptops:** Das Repository ist privat. Jeder Event-Laptop bekommt nur einen Schlüssel mit **reinem Lesezugriff** (z. B. Deploy-Key oder Token nur zum Lesen), keine Schreibrechte, kein Thomas-Konto auf dem Laptop. Anleitung für Thomas: Schlüssel anlegen, auf einem Laptop einrichten, bei Verlust eines Laptops sperren. **Muss vor dem ersten Event-Einsatz von v2 fertig sein.** | Push vom Event-Laptop scheitert; Update klappt; gesperrter Schlüssel → Update scheitert mit verständlicher Meldung. |

## Paket 1b – Event vorbereiten & Import (Workflow 1)

| ID | Anforderung | Abnahme |
|---|---|---|
| P1-20 | Event anlegen: Eventname, Kunde, Datum, Ort/Halle, Kundenlogo, optional Notiz fürs Team. *(Kundenfarbe entfällt, E-32.)* Kein Ansprechpartner. | Felder vorhanden. |
| P1-21 | Einstellungen: Spielart (v2: Highscore; 501 nur vorbereitet), **Runden als freie Zahl**, gewertete Spiele (z. B. beste 3), Finalplätze, Team-Wertung (Summe aller Würfe des Teams – nur vorbereitet), Board-Monitore ja/nein, Haltezeit Siegerehrung (Standard 60 s), Leinwand-Startwerte (hell/dunkel, Tempo, Schrittweite), Sound (Standard aus). **Alles im Turnier änderbar**, Finalplätze bis Finalstart. | Werte im laufenden Event änderbar. |
| P1-22 | Spieler-Import Excel/CSV (Komma oder Semikolon), Spalten frei zuordnen, Teams mitimportieren, keine doppelten Namen. Zusammenfassung „Datei: 73 Zeilen → 73 importiert, 0 übersprungen“, übersprungene Zeilen mit Grund. Gesamtzahl Spieler/Teams immer sichtbar. Nachrücker jederzeit eintragbar. Doppelte Namen in der Datei: der erste wird übernommen, weitere übersprungen und in der Zusammenfassung mit Grund aufgeführt; einen zweiten gleichen Namen legt Thomas bei Bedarf von Hand an (z. B. „Peter Müller2“, E-26). Teams-Spalte wird mit eingelesen und gespeichert; alles Weitere zu Teams kommt später (Teams nicht in v2). | Kundenliste mit 73 Zeilen → Zusammenfassung stimmt. |
| P1-23 | Boards: nur Anzahl (Board 1 … n), vor Ort änderbar. Stick→Board-Zuordnung **jedes Event neu** (kein „vom letzten Event übernehmen“). | – |

## Paket 1c – Aufbau vor Ort & Geräte (Workflow 2)

| ID | Anforderung | Abnahme |
|---|---|---|
| P1-30 | TV-Sticks (Fully Kiosk, feste Startadresse) melden sich als **„Neuer Monitor“**; Thomas vergibt Boardnummern in der Turnierleitung. Drehung pro Gerät **einstellbar** (Sticks drehen selbst, kein festes `&rotate=cw`). | Neuer Stick erscheint, Nummer vergeben, Bild richtig. |
| P1-31 | **Tablet-Kopplung ohne QR-Code:** Icon „LPD Turnier“ (fest auf 192.168.0.10:8080) → Ziffernfeld „Welches Board?“ → automatisch im aktiven Event. ~~Board belegt → „Board 3 ist schon belegt – übernehmen?“~~ **Geändert 05.12.2026 (E-39):** Board belegt (Tablet dort eingeschaltet und verbunden) → „Board 3 ist belegt. Bitte zuerst das Tablet an Board 3 ausschalten.“; das neue Tablet wartet und verbindet sich von selbst, sobald das Board frei ist. Kein „Übernehmen“. „Board wechseln“ nur zwischen den Spielen (Bildschirm „Neues Spiel“). PIN entfällt (E-05). Der QR-Code-Weg (Änderungsliste Nr. 8) entfällt. | Tablet in < 10 s an Board gekoppelt. |
| P1-32 | Geräteübersicht: jedes Board mit Monitor/Tablet grün/rot, Verbindungsqualität, Protokoll der Abbrüche. **Grenzen (Thomas 05.12.2026):** „gut“ unter 300 ms Antwortzeit und kein Abbruch in den letzten 30 min, sonst „schwach“ (ab 300 ms oder mit Abbruch in den letzten 30 min; ein einzelner Abbruch zählt damit schon als „schwach“). Kurze Unterbrechungen unter 5 s (Seite neu geladen, App neu geöffnet) sind kein Abbruch; das Herunterfahren des Servers auch nicht. | Stick abziehen → rot + Protokolleintrag. |
| P1-33 | Ersatzgeräte: **Geändert 05.12.2026 (E-39):** altes Tablet ausschalten → anderes Tablet → Boardnummer eintippen → laufendes Spiel erscheint. Das alte Tablet zeigt beim Wiedereinschalten „Board 3 ist jetzt mit einem anderen Tablet verbunden“ und fragt die Boardnummer neu. Ersatz-Stick → zuweisen → zeigt sofort laufendes Spiel. | Tausch mitten im Spiel ohne Datenverlust. |
| P1-34 | **Tablet als App im Vollbild** (Entscheidung Thomas 02.12.2026): Die Tablet-Ansicht wird einmal pro Tablet als App auf den Startbildschirm gelegt und öffnet sich immer im Vollbild hochkant mit `?tablet=current`. Dafür bekommt Chrome einmalig die Event-Adresse als „sicher“ eingetragen (`chrome://flags` → „Insecure origins treated as secure“). Kein Fully Kiosk, keine eigene App. Zuerst Test mit einem Tablet. Damit auch die Android-Statusleiste verschwindet, schaltet die Tablet-Ansicht bei jedem Tipp wieder ins Vollbild, falls sie es nicht mehr ist (Ergänzung Thomas 02.12.2026). Die Chrome-Meldung „Ziehe zum Beenden des Vollbildmodus …“ (einige Sekunden nach dem Start und nach einem Wischen) lässt sich von der Seite aus nicht abschalten und wird **vorerst hingenommen** (Thomas 02.12.2026). Die Ansicht bleibt fest hochkant. Spätere Option, falls die Meldung im Betrieb stört: eigene kleine Android-Hülle als Geräteeigentümer (Kiosk-Sperre, Updates ohne Tipp). | Tablet startet vom Symbol ohne Adresszeile und – nach dem ersten Tipp – ohne Statusleiste, auch nach Neustart des Tablets und des Servers. |
| P1-35 | **Neu 02.12.2026 – Eigene kleine Android-App „LPD Turnier“ statt Chrome-App** (Entscheidung Thomas): Grund: Die Chrome-Meldung „Ziehe zum Beenden des Vollbildmodus …“ liegt beim Wischen einige Sekunden über dem Ziffernfeld (Tasten 2 und 3) und lässt sich in Chrome nicht abschalten. Die App zeigt **nur die Tablet-Ansicht** (WebView), dauerhaft Vollbild ohne Status- und Navigationsleiste (immersive sticky: nach Wischen vom Rand nach ca. 2 s wieder weg, **ohne Hinweis**). Feste Adresse `http://192.168.0.10:8080/?tablet=current`; versteckter Schalter (z. B. 5× auf das Logo im Ladebildschirm) für eine Test-Adresse wie `192.168.1.71:8081`. **Autostart beim Einschalten** des Tablets, Bildschirm bleibt an, fest hochkant. Ohne Verbindung eigener Ladebildschirm im LPD-Design „Verbinde …“ mit automatischem Neuverbinden, nie ein Android-Fehlerbild. Kein Chrome-Flag mehr nötig. APK wird per GitHub Actions gebaut. Kein Fully Kiosk. **Zuerst Plan mit Aufwand und Einrichtungsschritten pro Tablet zeigen.** Ersetzt P1-34 nach Abnahme. **Plan freigegeben 05.12.2026 (Thomas):** Autostart, indem die App sich als **Startbildschirm** von Android anmeldet (einmal „LPD Turnier → Immer“; Ausweg über das versteckte Menü „Android-Einstellungen“); App-Symbol ist das **LPD-Logo**. **Bau zurückgestellt**, bis die übrige Turniersoftware läuft; bis dahin gilt P1-34 (Chrome-App). | Tablet einschalten → App startet von selbst im Vollbild → Wischen vom Rand: Leisten verschwinden ohne Meldung über dem Ziffernfeld → Laptop aus/an: „Verbinde …“, danach weiter. |
| P1-36 | **Neu 02.12.2026 – Update der Android-App über den Laptop (offline):** Die Tablet-Ansicht selbst kommt immer vom Laptop (Updates der Turniersoftware brauchen an den Tablets nichts). Nur für ein neues App-Paket: Das APK liegt auf dem Laptop; die App prüft beim Start, ob dort eine neuere Version liegt, und fragt „Update installieren?“ – ein Tipp „Installieren“ (Android verlangt diesen Tipp). Kein Internet am Event nötig. | Neues APK auf dem Laptop → Tablet-Neustart → Abfrage → nach einem Tipp neue Version installiert. |
| P1-37 | **Neu 06.12.2026 – Laptop über das Internet einrichten (vorgemerkt, nach Thomas’ Tests bauen):** Im privaten Event-Drive liegt ein Ordner „LPD Installation“. Thomas schickt Christian, Sandy oder neuen Mitarbeitern den Link; am Laptop: herunterladen → Doppelklick „LPD installieren“ → einmal „Ja“ (Administrator) → ein Neustart → Installer läuft selbst weiter und öffnet am Ende die Turnierleitung. Der Installer erledigt: Docker Desktop (still, Autostart), Turniersoftware aus der neuesten Update-Datei (inkl. Tablet-App und Zugangsdaten), Update- und Backup-Helfer, Firewall-Freigabe Port 8080, Desktop-Symbole. Von Hand bleibt: Google Drive mit dem Event-Konto anmelden, in der Turnierleitung einmal „Event-Ordner wählen“, Stick als `L:`. Feste IP über Reservierung im Router. Ohne Code-Signatur-Zertifikat zeigt Windows einmal „Trotzdem ausführen“; Docker-Lizenz (für kleine Firmen kostenlos) bei der Installation – Zustimmung Thomas einholen. Installer nur im privaten Event-Drive (enthält Zugangsdaten). | Frischer Laptop (Windows 10/11) + Link → nach Doppelklick, „Ja“ und Neustart läuft die Turnierleitung, ohne dass der Laptop ins Büro muss. |
| P1-38 | **Neu 06.12.2026 – Tablets per QR-Code einrichten (vorgemerkt, nach Thomas’ Tests):** Android-Einrichtung als Firmengerät („Device Owner“): Tablet auf Werkseinstellungen → auf dem Begrüßungsbildschirm 6× tippen → QR-Code aus der Turnierleitung scannen (für alle Tablets derselbe) → Tablet verbindet sich mit dem Event-WLAN, lädt „LPD Turnier“ vom Laptop, installiert und startet sie. Dann echter Kiosk-Modus (kein Herauswischen), App-Updates ohne Tipp, Einstellungen (Bildschirm, Sperrbildschirm, Startbildschirm) setzt die App selbst. Zurück zum normalen Tablet nur über Werksreset bzw. verstecktes Menü. Am Lenovo M10 zu prüfen (u. a. Download per `http` vom Laptop). Erweiterung der App aus P1-35. **Stand 06.12.2026: nicht entschieden.** Thomas: Werksreset und „nur noch unsere App“ ist zu kurz gedacht, die Tablets sollen evtl. auch andere Apps nutzen; Tendenz zur **Mischform** (App als Startbildschirm, geschützter Menüpunkt zu ausgewählten anderen Apps, ohne Werksreset). Erst weiter besprechen, nichts bauen. | Werksreset → 6× tippen → QR scannen → nach ca. 2 min läuft die App im Kiosk-Modus. |
| P1-39 | **Neu 06.12.2026 – TV-Sticks per Muster-Einstellung (vorgemerkt, Stufe 2 bzw. nach Thomas’ Tests):** Sticks bleiben bei **Fully Kiosk** (E-58). Ein Muster-Stick wird einmal komplett eingerichtet (Startadresse `?boardmonitor=current`, Start nach Einschalten, Bildschirm an, kein Bildschirmschoner, Neuladen bei Fehlern, Remote Admin mit Passwort) und seine Einstellungen exportiert. Der Laptop stellt die Datei bereit (z. B. `/fully/lpd-stick.json`, kommt mit der Update-Datei); jeder weitere Stick: Fully installieren → „Einstellungen importieren“ → diese Adresse. Änderungen später über Remote Admin im Browser am Laptop (Lizenz **Fully Plus** pro Stick). Boardnummer und Drehung weiter in der Turnierleitung (P1-30). Optional, erst nach Test mit einem Stick: Einrichtung per Netzwerk-Debugging vom Laptop aus (laut Fully nur auf manchen Android-TV-Geräten, Google-Konten vorher entfernen). | Neuer Stick: Fully installieren, eine Adresse eintippen → zeigt „Neuer Monitor“; Einstellung ändern ohne Fernbedienung über Remote Admin. |

---

## Paket 2 – Spielbetrieb am Board: Tablet + Board-Monitor (Workflow 3)

### Tablet (Lenovo Tab M10 3rd Gen, 10,1", 1920 × 1200, hochkant, Layout-Basis 800 × 1280)

| ID | Anforderung | Abnahme |
|---|---|---|
| P2-01 | **Eine** Tablet-Ansicht für alle Events (mit und ohne Board-Monitore). Oben Anzeige inkl. Animationen, unten Eingabe. | – |
| P2-02 | Logos: Kundenlogo und LPD-Logo immer sichtbar. Auswahl/Korrektur/Siegerehrung: Kopfzeile Kundenlogo · Eventname · LPD-Logo. Im Spiel: Logos links/rechts in der Zeile „BOARD 1 · Runde 3/5“. | – |
| P2-03 | **Neuer Eingabebereich:** oben eine Zeile **KORRIGIEREN** (links, ca. 150 px, neutral grau/silber umrandet) · **Punkte-Anzeige** (Mitte) · **EINTRAGEN** (rechts, ca. 250 × 92 px, Gold-Verlauf, dunkle Schrift, ✓-Symbol). Darunter Ziffernfeld **4 × 3**: `7 8 9 ⌫ / 4 5 6 C / 1 2 3 0`. **Entscheidung Thomas 02.12.2026:** Ziffernfeld flacher – 300 px hoch statt 387 px (Tasten ca. 93 px), Ziffern 48 px; die Eingabezeile bleibt 92 px; der obere Bereich (Kopf, Punkte-Box, Spielerliste) wächst dafür von 744 auf 831 px. **Keine Schnellwahl-Zeile** (0/26/41/… entfällt). | Vergleich mit Vorschau „Tablet-Eintragen-Neu“ / „-Farben“ (Variante A). |
| P2-04 | Gewonnener Platz geht in die Spielerliste: Richtwerte (Entscheidung Thomas 02.12.2026) 6 Spieler ≈ 91 px Zeile / 50 px Name, 10 Spieler ≈ 65 px / 36 px, Zwischenwerte entsprechend. Ab 8 Spielern kompakt: Board/Runde + Name des aktiven Spielers (gold) in einer Zeile, Punkte-Box flacher. **Keine zwei Spalten.** Die Liste steht in **Wurfreihenfolge**, die Reihenfolge bleibt während des ganzen Spiels gleich (keine Sortierung nach Punkten; gilt auch für den Board-Monitor, E-24). | 10 Spieler mit langen Namen gut lesbar. |
| P2-05 | Ziffernfeld blockiert **nie** (auch nicht während Hochzählen/Clip). | Schnell hintereinander eingeben → nichts geht verloren. |
| P2-06 | Neues Spiel: oben Wurfreihenfolge (nummeriert, max. 10, je Spieler ✕ zum Entfernen), darunter Volltextsuche (ab 2 Buchstaben, Vor-/Nachname/Team), darunter Teilnehmerliste. Antippen = hinzufügen, Reihenfolge des Antippens = Wurfreihenfolge. Keine Pfeile. Ausgegraut: schon gewählt oder in laufendem Spiel an anderem Board. Neue Spieler legt nur die Turnierleitung an. | – |
| P2-07 | Button **„Gleiche Spieler“** (wenn vorheriges Spiel am Board): übernimmt alle Spieler des letzten Spiels in **zufälliger neuer Reihenfolge**, startet aber nicht. Danach rausnehmen/dazunehmen, dann „Spiel starten“. | – |
| P2-08 | Eingabe: pro Aufnahme die Summe der 3 Darts → EINTRAGEN → „+Wurf“, Punkte zählen hoch (ca. 0,8 s), kurz stehen, nächster Spieler automatisch. Ab 100 erst Clip (P2-20). | – |
| P2-09 | **Korrigieren:** Verlauf aller Eingaben, neueste oben, Kopfleiste „Runde · Spieler · Wurf“, Hinweis „Neuester Wurf oben“; neuester mit „letzter“, geänderte mit „geändert“ markiert. Eintrag antippen → neue Zahl → Übernehmen. Ohne Clip; wer dran ist, ändert sich nicht. **Kein „Würfe tauschen“:** War die Wurfreihenfolge vertauscht, werden die betroffenen Einträge nacheinander im Verlauf geändert (E-23). Korrigiert wird ausschließlich über diesen Verlauf, kein eigener Knopf für den letzten Wurf (E-22). | – |
| P2-10 | Spieler geht weg: wird mit 0 durchgedrückt, ohne Markierung/Animation. | – |
| P2-11 | **Spiel abbrechen** (nur während des Spiels): langer Druck (ca. 1,5 s) aufs LPD-Logo, Logo füllt sich rot, dann „Weiterspielen / Spiel abbrechen“. Abbruch **löscht das Spiel komplett** (keine Rangliste, Spieler sofort frei, Auswahl leer; „Gleiche Spieler“ übernimmt die Spieler des gelöschten Spiels). Monitor → Welcome-Loop. Auf der Siegerehrung kein Abbruch. | – |
| P2-12 | Nach dem letzten Wurf: **Siegerehrung** auf Tablet und Monitor. Sieger direkt unter „Siegerehrung“ (bei wenigen Spielern weiter oben). Aufbau von unten nach oben (letzter Platz zuerst), kurzer Delay, Sieger gold und fetter. | – |
| P2-13 | Unter der Siegerehrung am Tablet nur **„Spiel beenden“** und **„Nochmal korrigieren“** (gleicher Verlauf, danach zurück zur Siegerehrung). | – |
| P2-14 | „Spiel beenden“: erst jetzt in die Rangliste und Leinwand-Aktualisierung. Danach korrigiert nur noch die Turnierleitung. Tablet → „Neues Spiel“. | – |
| P2-15 | Kein Spiel-Limit pro Spieler. | – |
| P2-16 | Tablet-Knopf **„Nochmal zeigen“** (ca. 30 s nach einem Wurf ab 100 sichtbar): spielt die Clip-Animation am Board-Monitor erneut, Schlussbild ca. 5 s für Fotos; ändert keine Punkte/Rangliste/Rekorde, keine Laufzeile. Später: Abspiel-Symbol im Korrektur-Verlauf bei Würfen ab 100. | – |
| P2-17 | **Entschieden 15.11.2026:** Die Highscore-Animation läuft **auch auf dem Tablet** – im oberen Anzeigebereich, gleichzeitig mit dem Board-Monitor (100–179 und eigener 180-Clip, gleiche Einblendungen). Das Ziffernfeld bleibt dabei sichtbar und bedienbar (P2-05). Korrekturen lösen auch am Tablet keinen Clip aus. | Wurf 140 → Clip auf Monitor und Tablet, Eingabe des nächsten Wurfs währenddessen möglich. |

### Board-Monitor (22", hochkant, 1080 × 1920, Xiaomi TV Stick 4K Gen 2 + Fully Kiosk)

| ID | Anforderung | Abnahme |
|---|---|---|
| P2-30 | Spielansicht nach Entwurf „LPD Live-Monitor“ (Variante B): Eventname einzeilig Chrom (= Laufzeilen-Platz, P3), Kundenlogo auf heller Fläche 400 × 128 (Option „Logo füllt Fläche“), Board-Nummer, aktiver Spieler, große Punkte-Box mit umlaufendem Licht und „+Wurf“, Liste in Wurfreihenfolge, max. 10 Spieler ohne Scrollen. | Vergleich mit Vorschau. |
| P2-31 | Ruhezustand / zwischen Spielen: **Welcome-Video-Loop** (P4-30). Nach „Spiel beenden“ bleibt die Siegerehrung stehen bis zum nächsten Spielstart, spätestens nach Haltezeit (Standard 60 s) → Welcome-Loop. | – |
| P2-20 | **Highscore-Clips** ersetzen das Konfetti (heute `useThrowConfetti` in `frontend/src/LiveGameView.tsx`, Lottie `confetti.json`). Clip **100–179** und eigener Clip **180**. Video als `<video muted playsInline>`, Ende über `ended` + Sicherung nach 4 s, beim Start vorladen, bei Fehler ohne Clip weiter. Hochzählen (`useCountUp`) und Pokal (`useGameFinishedTrophy`) warten auf das Clip-Ende; während des Clips eintreffende SignalR-Stände in Warteschlange, danach in Reihenfolge. Nie zwei Dinge gleichzeitig, laufender Clip wird nie abgebrochen. Korrektur löst keinen Clip aus. Leinwand zeigt keinen Clip. | Testfälle siehe Funktionsbeschreibung (99 kein Clip, 100/180 Clip, Eingabe/Korrektur während Clip, Siegwurf, zwei Boards gleichzeitig, Datei fehlt, erster Wurf nach Neustart, Dauerbetrieb Stick). |
| P2-21 | Clip-Inhalt: Video enthält nur Hintergrund + Schriftzug + Effekte (1080 × 1920). Die Software blendet darüber ein: drei LPD-Flights (oben, von Anfang an), Eventname 2-zeilig Chrom (klein), **Spielername**, **Punktzahl** groß gold (bei 180: „MAXIMUM!“ statt Punktzahl, Name + MAXIMUM! erst nach dem Einschlag), Kundenlogo klein auf heller Fläche. Gewichtung: Punkte/MAXIMUM! > Name > Eventname > Logo. Weiche Überblendung zurück (~0,3 s). **Ergänzung 05.12.2026 (Clips geliefert, liegen in `frontend/public/media/`):** 100+ = 2,0 s, 180 = 3,0 s (Längen damit nachgetragen; E-30 offen, ob angeglichen wird). Der **180-Clip enthält die drei Flights selbst** (fliegen nacheinander ein, Zähler 60 → 120 → 180) → bei der 180 blendet die Software **keine Flights** darüber. Einschlag der „180“ bei ca. **1,2 s** → Name und „MAXIMUM!“ erst ab diesem Zeitpunkt einblenden (genauen Zeitpunkt am Clip prüfen). 180-Clip 3,7 MB (über Richtwert 2 MB, im lokalen Netz unkritisch, wird vorgeladen). | Clip-Dateien: `LPD-Clip-100plus-v8-nur-Effekte-1080x1920.mp4` (2 s), `LPD-Clip-180-v2-nur-Effekte-1080x1920.mp4` (3 s) – von Thomas ins Repo. Die beiden Clips werden noch auf **eine einheitliche Länge** gebracht (E-30); Längen werden nach Lieferung nachgetragen. |
| P2-22 | **Rekord-Einblendung** im Eventnamen (alle Monitore, alle Tablets, Leinwand): „Neuer höchster Wurf“ / „Neues höchstes Ergebnis“ / „180!“ → Name + Punkte → Lobwort (Mega!, Stark!, Lecker Darts! …), ca. 3–4 s, 3 Wiederholungen, dann Eventname. Regeln: höchster Wurf ab 90; höchstes Ergebnis erst nach Boardanzahl × 2 Spielen; nur echte Rekorde (übertreffen); jede 180. Am werfenden Board erst Clip, dann Rekord. Tablet: Rekord-Leiste ersetzt kurz die oberste Zeile (aktiver Spieler bleibt in der Liste sichtbar). Rangfolge gegenüber Technik/Durchsage siehe P3-10. | – |
| P2-40 | **Neu 06.12.2026 – Freies Spielen am Tablet (fest eingeplant, Umfang noch zu besprechen):** Das freie Spielen, für das die Tablets heute eine fremde Darts-App nutzen, kommt in die App bzw. Tablet-Ansicht „LPD Turnier“ – **Highscore und X01** (z. B. 301/501). Offen und vor dem Bau mit Thomas zu klären: Einstieg am Tablet (eigener Knopf, auch ohne aktives Event?), Spielerzahl und Namenseingabe (frei oder aus der Spielerliste), X01-Regeln (Double-Out, Legs/Sets, Checkout-Hilfe), ob freie Spiele gespeichert, auf Board-Monitor/Leinwand gezeigt oder für Rekorde/Clips gezählt werden, Abgrenzung zur Turnierwertung. Datenmodell für die Spielart ist nach G-09 vorbereitet. | Am Tablet ein freies Highscore- und ein X01-Spiel starten und zu Ende spielen, ohne die Turnierwertung zu berühren. |

---

## Paket 3 – Turnierleitung während des Events (Workflow 4)

| ID | Anforderung | Abnahme |
|---|---|---|
| P3-01 | Ziel: Laptop muss in der Vorrunde praktisch nicht bedient werden. Rangliste und Leinwand aktualisieren sich **vollautomatisch** (kein „Scoreboard aktualisieren“ mehr). | Vorrunde läuft 1 h ohne Eingriff. |
| P3-02 | **Startseite** = Live-Übersicht vor den bestehenden Reitern: Kopfzeile (Event, Spieler, Boards, Spiele, Laufzeit, Backup-Stand, LPD-Logo); Meldungen nur bei Bedarf (mit „Erledigt“); Board-Kacheln mit Status, Monitor/Tablet grün/rot; Live-Rangliste mit Finallinie und Rekorden; unten Nachrücker, Spieler & Spiele, Einstellungen, Leinwand-Steuerung (langsamer/schneller, Pause, hell/dunkel), Button **„Vorrunde beenden → K.O.-Runde“ (gold)**. | Vergleich mit Vorschau Startseite. |
| P3-03 | Keine Handy-Benachrichtigungen. | – |
| P3-04 | Korrektur beendeter Spiele nur in der Turnierleitung. | – |
| P3-10 | **Laufzeile** auf allen Board-Monitoren (Eventname-Zeile) und Tablets (oberste Zeile), **nicht** auf der Leinwand. Feste Rangfolge: **1. Technik-Meldung** (rot, z. B. „Turnierleitung bitte zu Board 4“ bei Gerät getrennt; bleibt bis gelöst/quittiert, wird nie überschrieben) · **2. Durchsage** · **3. Rekorde** (warten während Durchsage). Sonst: **Eventname steht still** (Chrom, zentriert); nur Meldungen laufen, danach blendet der Eventname wieder ein. **Bestätigt Thomas 05.12.2026:** Technik-Meldung läuft auf **allen** Tablets. | Szenario aus der Startseiten-Vorschau nachstellen. |
| P3-11 | Laufgeschwindigkeit **fest in Pixel pro Sekunde** (gleich für alle Meldungen, unabhängig von der Textlänge), Startwert ca. 120 px/s, beim Stick-Test feinjustieren. | Kurze und lange Meldung gleich schnell. |
| P3-12 | **Durchsage-Feld** auf der Startseite: Freitext + Vorlagen „Ende der Vorrunde um … Uhr“ und „Ende der Vorrunde in … Minuten“ (mit Countdown); Wahl „3× durchlaufen“ oder „Stehen lassen bis Beenden“; „Durchsage senden“ (gold); laufende Durchsage mit „Beenden“. Weitere Vorlagen später. | – |
| P3-13 | **Bildschirmschoner für die Turnierleitung** (E-41, Thomas 05.12.2026): Die Anmeldung bleibt. Zusätzlich ein Bildschirmschoner, der sich nach **3 Minuten** ohne Bedienung einschaltet und jederzeit **sofort von Hand** aktivierbar ist (Knopf „Sperren“ und Tastenkürzel), damit kein Kunde am Laptop etwas bedienen kann. Aussehen: dunkel mit LPD-Logo, Eventname und Uhrzeit. Entsperren nur mit **PIN 4719**. Kein eigener Port (E-43 entfällt). | Knopf „Sperren“ → sofort gesperrt; ohne PIN 4719 keine Bedienung; nach 3 min ohne Bedienung von selbst gesperrt. |

---

## Paket 4 – Leinwand (Vorrunde) und Welcome

| ID | Anforderung | Abnahme |
|---|---|---|
| P4-01 | **Geändert 28.11.2026:** Leinwand ist ein **43"-TV quer** (1920 × 1080). Ersatz bei großen Events oder großen Räumen: **Beamer**. *(Bisher: Leinwand per Mini-PC (HDMI) oder Laptop-Ausgang, 1920 × 1080; dunkel mit Umschalter Hell (Beamer); Finalplätze pro Event; Finallinie.)* | – |
| P4-02 | **Geändert 01.12.2026 (E-28): Rangliste einspaltig.** Pro Zeile: **Platz · Name · Summe der gewerteten Spiele** (z. B. beste 3; diese Summe bestimmt den Platz) · **die gewerteten Spiele farbig (gold) hinterlegt, danach die nächstbesten Spiele** – insgesamt höchstens **10 Spiele, absteigend**; alle weiteren Spiele werden nicht angezeigt · klein grau **„X Spiele“** (Anzahl aller gespielten Spiele). **Kräftige Zeilen-Trennlinien** (E-25). Keine festen Top 3 – alle Plätze laufen gleich durch. Kräftige Spaltenköpfe mit Goldlinie, Titel „RANGLISTE VORRUNDE“ mit LPD-Logo (hell) links, Kundenlogo rechts. Keine Dauer-Lichteffekte. | Vorschau am 43" (TV und Beamer). *(Bisher: zweispaltig für 65" quer, Plätze 1–12 / 13–24, pro Zeile nur Gesamt + beste 3.)* |
| P4-03 | Schrittweises Scrollen (Schrittweite z. B. 4 Zeilen); Tempo 2–15 s und Schrittweite einstellbar, jederzeit schneller/langsamer/Pause; am Ende Stopp, Neustart bei Platz 1. | – |
| P4-04 | Spotlight-Animation nur bei **Aufstieg in die Finalplätze**; Rekord-Einblendung (P2-22). | – |
| P4-05 | **Entfällt 28.11.2026** (durch P4-41 abgedeckt). *(Bisher: Falls statt 65" quer ein 43" hochkant gekauft wird: einspaltige Variante mit ca. 14–16 Zeilen.)* | – |
| P4-40 | **Neu 28.11.2026:** Einstellung **„Ausgabe: TV / Beamer“** in der Turnierleitung, jederzeit umschaltbar. Gilt für **alle** Leinwand-Ansichten (Welcome, Rangliste, Turnierbaum, Spiele, Siegersheet). TV: dunkel. Beamer: hell, kräftigere Kontraste, größere Schrift, weniger Zeilen. Ersetzt den bisherigen Schalter hell/dunkel. | Umschalten → alle Ansichten passen sich ohne Neuladen an. |
| P4-41 | **Neu 28.11.2026, geändert 01.12.2026 (E-28):** Rangliste nur **einspaltig**; die zweispaltige Variante entfällt. | – |
| P4-42 | **Neu 28.11.2026:** Zeilenzahl, Schriftgröße und Scroll-Schrittweite richten sich nach der Ausgabe (TV/Beamer) und dem Platz für die 10 Spiel-Spalten, Richtwert TV 12–14 Zeilen. | Rangliste aus ca. 5 m lesbar. |
| P4-30 | **Welcome-Video** (Leinwand quer + Board-Monitore hochkant) wird von der Software aus den Event-Daten **erzeugt** (Eventname, Datum, Kundenlogo, Regeln: Spielart, Runden × Darts, so oft du möchtest, beste X zählen, K.O.-Modus, Finalplätze; Seite 1 Willkommen, Seite 2 „Dein Weg ins Finale“) beim Bereitstellen (P1-05); vor Ort per Knopf neu erzeugbar (Richtwert 1–2 min). Wiedergabe als Video-Loop. Vorbild: Thomas' Welcome-Video. **Hinweis:** Gestaltung im Detail noch mit Thomas abstimmen (Vorschau vor Umsetzung). | Video passt zu den Event-Einstellungen. |
| P4-31 | Leinwand-Ansicht „Welcome“ zu Beginn des Events. **Geändert 06.12.2026 (E-46):** spielt das hochgeladene Welcome-Video des Events in Schleife; ohne Video eine einfache Ersatzanzeige. | – |

---

## Paket 5 – K.O.-Runden / Finale (Workflow 5)

| ID | Anforderung | Abnahme |
|---|---|---|
| P5-01 | Einrichten pro K.O.-Runde: Finalspieler (vorab im Event, hier änderbar, z. B. 16 → 8), Spiele in Runde 1, Boards, Runden pro Spiel, **„Weiter pro Spiel“ nur als Zahl** (1, 2, 3), Modus Best of 1/3/5 (1 gegen 1), Haken „Spiel um Platz 3“. | Vergleich mit K.O.-Vorschau. |
| P5-02 | Spieler pro Spiel = Finalspieler ÷ Spiele. **Durchgänge:** so wenige wie nötig, gleichmäßig (8 Spiele an 5 Boards = 4 + 4; 10 an 4 = 4 + 3 + 3); Anzeige im Baum und auf der Leinwand. | – |
| P5-03 | **Setzliste:** Gruppen ab 3 Spielern der Reihe nach (16 in 4 Gruppen: 1/5/9/13, 2/6/10/14 …; 8 in 2: 1/3/5/7, 2/4/6/8). 1 gegen 1 von außen nach innen (1–8, 2–7, 3–6, 4–5). | Prüfbeispiele stimmen. |
| P5-04 | **Turnierbaum** komplett bis zum Finale erzeugen und zuerst zeigen. Alles manuell änderbar. ⇄ am Spieler öffnet Menü: **„Tauschen mit …“** (zweiten Spieler in beliebigem Spiel der Runde antippen) oder **„Ersetzen …“** (Liste der Nachrücker ab Platz N+1 mit Suche; nächster logischer ist als „Vorschlag“ markiert und vorausgewählt; Thomas kann frei wählen). Manuell geänderte Spieler markiert („getauscht“/„ersetzt“). | – |
| P5-05 | **Boards zuweisen** pro Spiel (Standard mittig; Finale am mittleren Board), Durchgang je Spiel. | – |
| P5-06 | **Rundennamen englisch**, nach Spielerzahl der Runde (auch bei Gruppen à 3/4): Round of 32 · Round of 24 · Round of 16 · Quarter-Final · Semi-Final · 3rd Place · Final (krumme Zahlen „Round of N“). Überall gleich (Turnierleitung, Tablet, Monitor, Leinwand, PDF). Name je Runde von Hand änderbar. | – |
| P5-07 | **Freigabe:** Nach Rundenende trägt die Software die Weitergekommenen ein und verteilt vor; Tablets/Monitore zeigen „Nächste Runde wird vorbereitet …“. Thomas plant (Boards, Spieler, Leinwand-Haken) und tippt **„<Runde> freigeben“** – erst dann erscheinen die Spiele auf Tablets/Monitoren. Bei mehreren Durchgängen Freigabe je Durchgang. Nach Freigabe änderbar, solange nicht gestartet (Tablet zeigt kurz „Geändert“); laufende Spiele gesperrt. | Kunden sehen kein Hin- und Herwandern. |
| P5-08 | Tablet: Finalspiele am Board **voreingestellt**, Mitarbeiter drückt nur „Spiel starten“. | – |
| P5-09 | **Gleichstand** (auch in Best of): immer 3-Dart-Shootout, nur wenn entscheidend; bei erneutem Gleichstand weiteres Shootout. Monitor zeigt „SHOOTOUT“, Tablet erfasst je Spieler eine Aufnahme. | – |
| P5-10 | Board-Monitor im K.O.: oben Runde + Spiel (z. B. „Semi-Final · Spiel 2“), bei Best of Satzstand („1 : 0“), im Finale groß „FINAL“. | – |
| P5-11 | **„Leinwand zeigt“** – nie automatischer Wechsel, genau eine aktive Ansicht, sanfte Überblendung: **Welcome · Rangliste Vorrunde · Turnierbaum · Spiele · Siegersheet**. Bei „Spiele“ pro Spiel Haken „Leinwand“ (keine Block-Schnellknöpfe). | – |
| P5-12 | **Leinwand „Spiele“ live:** Kacheln teilen sich automatisch (1 groß, 2 nebeneinander, 4 als 2 × 2, 6 als 3 × 2, 8 als 4 × 2). Live-Scores bei jeder Aufnahme, Spieler am Zug gold hinterlegt, „Runde 2/5“, bei Best of „Satz 2 · 1 : 0“, bei Gleichstand „SHOOTOUT“. Wurf ab 100: kurzer Akzent in der Kachel („+140“ leuchtet gold auf, bei 180 „180!“ stärker), kein Vollbild-Clip. | – |
| P5-13 | **Spielende:** Spieler absteigend sortiert (kurze Umsortier-Animation), Weitergekommene/Gewinner mit kleinem 🏆 hinter dem Namen (überall einheitlich). Beendete Spiele bleiben mit Endstand stehen, bis umgeschaltet wird (Fotos). Platz 3 und Finale nacheinander oder parallel (beide angehakt → geteilt). | – |

---

## Paket 6 – Siegerehrung und Abschluss (Workflow 6)

| ID | Anforderung | Abnahme |
|---|---|---|
| P6-01 | **Siegersheet** als 5. Leinwand-Ansicht (Thomas schaltet von Hand ein) **und** auf allen Board-Monitoren (hochkant). Technik wie Clips: Hintergrund-/Effektvideo + Einblendung von Kundenlogo, LPD-Logo, Eventname (2-zeilig Chrom), „DIE SIEGER“ (gold) und Namen auf den Podesten durch die Software. | Vergleich mit den 4 freigegebenen Videos. |
| P6-02 | Ablauf (ca. 10 s): dunkle Bühne mit warmem Bokeh · Podeste Gold/Silber/Bronze wachsen nacheinander **von unten** (3 → 2 → 1, Nachfedern), warmer Spot pro Platz, danach steigt der Name ein · Platz 1: Lichtblitz, Pokal, Funkenfontänen links/rechts (ca. 3 s), Goldregen · danach ruhiges Standbild (Fotos), Goldregen schwächer, Glanz läuft immer wieder über die Namen (auch auf Silber sichtbar). Keine Strahlenkränze/gezeichneten Lichtkegel, keine Flights im Hintergrund. | – |
| P6-03 | Ohne Spiel um Platz 3: **zwei Dritte** (beide Semi-Final-Verlierer) untereinander auf Podest 3. | – |
| P6-04 | Board-Monitore: Siegersheet ersetzt nach dem Event das Ruhebild; startet am Tablet ein freies Spiel (später), übernimmt das Spiel den Monitor, danach zurück. In der Turnierleitung jederzeit abschaltbar (→ Welcome/aus). | Siegersheet bleibt nie „hängen“. |
| P6-05 | Video-Dateien: `LPD-Siegersheet-Leinwand-Vorschau-v3.mp4`, `LPD-Siegersheet-Leinwand-zwei-Dritte-v3.mp4`, `LPD-Siegersheet-Monitor-hochkant-v3.mp4`, `LPD-Siegersheet-Monitor-hochkant-zwei-Dritte-v3.mp4` (aktuell mit Namen eingebrannt = Vorschau). Für die Software: Fassung **ohne** Text/Logos rendern (Skript `Siegersheet-render_v3.py`, Schalter ORI=L/P, P3=1/0), Einblendungen per Software. | – |
| P6-10 | **Kunden-PDF** auf Knopfdruck nach dem Event, Dateiname z. B. `Darts-Night-2026_Ihr-Abend.pdf`, Ablage im Drive-Ordner (P1-07). Formulierungen **beibehalten**. | Vergleich mit freigegebenem Muster. |
| P6-11 | Seite 1 (dunkel): Kundenlogo (helle Fläche) + LPD-Logo; **„Was für ein Abend!“** groß gold; darunter Original-Claim **„Emotions for all“** (roter Schriftzug); Eventname groß; Kunde · Datum · Ort; Siegertreppchen; Zeile „X Teilnehmer · Y Spiele · Z× 180 · Danke für einen großartigen Abend!“. | – |
| P6-12 | Innenseiten hell (druckfreundlich). Kopfzeile: Kundenlogo links · Eventname + „Was für ein Abend!“ Mitte · LPD-Logo rechts. Fußzeile: LPD-Streifen als Linie, drei Farbpunkte, „Let’s Play Darts“ fett + „Emotions for all“ rot kursiv + letsplaydarts.de, Seitenzahl im goldenen Kästchen. | – |
| P6-13 | Kapitel: **„Der Weg zum Pokal“** (Round-of-Gruppenkarten mit Punkten; 1-gegen-1-Karten mit Satzstand und Einzelsätzen; **Gewinner immer oben** mit 🏆; Final hervorgehoben) · **„Die großen Momente“** (Kacheln: Teilnehmer, Spiele, Aufnahmen, 180er, Ø Spiel, Boards; höchstes Ergebnis; höchster Wurf; Liste aller 180er mit Board und Uhrzeit) · **„Alle Heldinnen und Helden“** (Rangliste: Platz, Name, Gesamt, beste 3, Anzahl Spiele; Finalplätze gelb; kräftige rote Finallinie mit Hinweiszeile; automatisch mehrseitig) · **„Jeder Wurf zählt“** (alle Spiele jedes Spielers alphabetisch nach Nachname, in Spielreihenfolge, gewertete gold, **mehrzeilig** bei vielen Spielen – z. B. 35 Spiele; unter dem Namen „X Spiele“; Seitenumbruch nach Platzbedarf). Bei Team-Events später zusätzlich Team-Wertung. | Muster mit 48 Spielern inkl. einem mit 35 Spielen reproduzierbar. |
| P6-14 | Uhrzeit und Board jeder Aufnahme werden gespeichert (nötig für 180er-Liste und Bericht). | – |
| P6-20 | **Neu 13.12.2026 – Google-Bewertung per QR-Code auf der Leinwand** (Idee #090 aus dem Ideen-Katalog, Entscheidung Thomas): Nach dem Siegersheet bzw. am Event-Ende zeigt die Leinwand eine Abschluss-Ansicht „Hat’s euch gefallen? Bewertet uns auf Google“ mit großem **QR-Code** auf den Google-Bewertungslink von Let's Play Darts, dazu LPD-Logo und Kundenlogo, im LPD-Design (dunkel, gold). Ansicht in beiden Ausgaben (TV / Beamer, P4-40). **Thomas schaltet sie von Hand ein** (wie das Siegersheet); pro Event abschaltbar, falls ein Kunde das nicht möchte. Der **Link wird einmal in den Einstellungen der Turnierleitung hinterlegt** (Text-Feld, Vorschau des QR-Codes); der QR-Code wird **offline** in der Software erzeugt (keine Online-Dienste, Regel 6). Gäste scannen mit dem eigenen Handy über ihr Mobilnetz. Keine Einblendung auf Tablets oder Board-Monitoren. Den Google-Bewertungslink liefert Thomas. | Link eintragen → QR-Vorschau in den Einstellungen → Ansicht auf der Leinwand einschalten → QR mit dem Handy scannen öffnet die Google-Bewertungsseite; Event mit „aus“ → Ansicht nicht wählbar; ohne Link → Hinweis statt leerer Ansicht. |

---

## Offene Punkte vor Stufe 2 (Board-Monitore)

- P2-30/P2-31 und P5-10 sind für **einen 22"-Monitor** beschrieben. Neu: **2 × 27" hochkant** pro Board (`?rotate=cw` / `?rotate=ccw`), links „Jetzt spielt“ + Eventname, rechts Tabelle bis 10 Spieler; ohne Spiel links LPD-Logo „warte auf nächstes Spiel“, rechts Welcome/Regeln. Clips (P2-21) und Siegersheet (P6-01) für zwei Monitore neu abstimmen.
- Ein Stick pro Monitor → Kopplung „Board 3 links / rechts“ (P1-30) neu beschreiben.
- Die Board-Monitor-Ansicht wird für zwei Monitore **neu gestaltet**; die Schrift muss aus ca. **10 m** lesbar sein (E-29).
- **Offen:** Logos am Board-Monitor – nur Kundenlogo (wie bisher P2-30) oder Kunden- **und** LPD-Logo in einem festen Platzhalter? Wird beim Neu-Design geklärt (E-31).

**Offene Frage:** Siegersheet am **Beamer**: Die Videos sind dunkel (Bühne, Bokeh). Am Beamer in hellen Räumen wirken sie schwach. Vorschlag: gleiches Video, aber hellere Fassung für „Ausgabe: Beamer“ – Entscheidung nach Vorschau.

## Nicht in v2 (spätere Pakete – nichts davon bauen, aber nicht verbauen)
- **501**: eigener Ablauf, eigene Board-Monitor-Ansicht – wird separat abgestimmt.
- **Teams**: Reihenfolge der Teams und der Spieler im Team (bis 10), Team-Wertung = Summe aller Würfe; offene Fragen (Team gegen Team an einem Board? Wechsel pro Aufnahme?).
- **Freies Spiel**: am Tablet ohne Rangliste, Spielart frei; nur solange Laptop und Netz laufen; offen: Spieler frei eintippen? Anzeige am Monitor?
- Anzeigesprache Englisch als Event-Einstellung.
- Konfetti als alternative Siegersheet-Variante; Flights im Welcome-Video.
- Dunkle Variante des LPD-Logos für helle Leinwand.

## Vor bzw. parallel zur Umsetzung durch Thomas
- [ ] Mit Sandy abstimmen (kein paralleles Arbeiten, Mittesten).
- [ ] Repo auf **privat** stellen (Empfehlung).
- [ ] Freigabe: v1 taggen, Branch `v2` anlegen, `CLAUDE.md` und `docs/` ins Repo.
- [ ] Dateien bereitstellen (nach `docs/assets/` bzw. `frontend/public/media/`): 2 Clips, 4 Siegersheet-Videos (Vorschau), Welcome-Video als Vorbild, LPD-Logo hell/dunkel, „Emotions for all“-Schriftzug, Barlow-Condensed-Schriftdateien, PDF-Muster, Render-Skript.
- [ ] Hardware: Netzwerk-Test-Set (siehe „Netzwerk-Testset-und-Testplan“), Mini-PC für Leinwand, Entscheidung 65" quer vs. 43" hochkant.
- [ ] Stick-Test: Videos auf Xiaomi-Stick + Fully Kiosk (Hochkant-Ausgabe, Autoplay ohne Ton, Dauerbetrieb, Temperatur, 4K vs. 1080p).
- [x] Geklärt 15.11.: Highscore-Animation auch auf dem Tablet (P2-17); Teams kommen später, Import nur mit Basis-Regeln (P1-22).
- [ ] Klären: Datenschutz Google Drive (Workspace mit AV-Vertrag vs. Google One).
- [ ] Clips/Siegersheets mit Barlow statt Ersatzschrift neu rendern, sobald die Schrift vorliegt.

---

## Entscheidungen 15.11.2026

Antworten von Thomas auf die Fragen aus der Bestandsaufnahme (`docs/v2-ist-stand.md`). Die IDs E-xx werden in `docs/v2-status.md` mitgeführt; das zuständige Paket steht in Klammern.

| ID | Thema | Entscheidung |
|---|---|---|
| E-01 | X01 und Teams (bereits im Code) | Bisher auf keinem Event genutzt. **Im Code lassen, in der Oberfläche ausblenden** (Teams-Reiter, X01-Auswahl, Team-Rangliste), z. B. hinter einem Schalter in den Einstellungen. In v2 nicht erweitern und nichts davon kaputt machen – beides wird später in eigenen Paketen neu abgestimmt. (P1) |
| E-02 | Tablet ändert Turnier-Einstellungen / legt Turniere an | **Am Tablet entfernen.** Einstellungen und neue Spieler nur in der Turnierleitung. (P2) |
| E-03 | Turniere pro Event | **Genau ein Turnier pro Event.** (P1) |
| E-04 | Board-Namen, Greenscreen, `?monitor=` | Vorerst **alles behalten**, nichts entfernen. Entscheidung später. |
| E-05 | Tablet-PIN 4719 | **Entfällt** mit P1-31 (Icon + Boardnummer). (P1c) |
| E-06 | P2-14: „Spiel beenden“ wird nie gedrückt | Das Spiel wird **automatisch beendet**, sobald am selben Board ein neues Spiel gestartet wird, **spätestens nach 5 Minuten**. In der Turnierleitung erscheint der Hinweis „Board X: automatisch beendet“. (P2) |
| E-07 | P2-31: Beginn der Haltezeit | Die Haltezeit beginnt mit **„Spiel beenden“** bzw. dem automatischen Beenden (E-06). (P2) |
| E-08 | P5-03/P5-04: Setzliste im Baum | Paarungen 1–8, 2–7, 3–6, 4–5 wie beschrieben, aber **im Baum so platziert wie bisher im Code**: 1 und 2 in verschiedenen Hälften, Reihenfolge 1–8, 4–5, 2–7, 3–6. Ziel: Beste treffen sich möglichst spät. (P5) |
| E-09 | P5-09: Gleichstand in Gruppen | **Shootout auch bei Gleichstand an der Weiterkommens-Grenze** in Gruppen. Kein Entscheiden von Hand mehr. (P5) |
| E-10 | P1-02: Datenordner | Fester Datenordner **`C:\LPD\daten`**. Bestehende Daten werden mit einem **Umzugsschritt** aus dem Docker-Volume übernommen (Ablauf vorher zeigen). (P1) **Nachtrag 06.12.2026:** Wegen der Trennung v1/v2 (P1-14) heißt der Ordner der v2 **`C:\LPD\daten-v2`** (Testumgebung `C:\LPD\daten-v2-test`); v1 behält ihr Volume. Umzug mit `scripts\daten-umziehen.ps1`, das alte Volume bleibt als Sicherung stehen. |
| E-11 | P1-08: Backup-Stick | Der Stick bekommt auf allen Laptops den festen Laufwerksbuchstaben **`L:`**. Anleitung, wie man das in Windows einstellt, wird dokumentiert. (P1) |
| E-12 | P1-05/P1-07: Drive-Ordner | Die Software schreibt in den lokalen Drive-Ordner, Drive für Desktop lädt hoch, sobald online. Der **Pfad ist in den Einstellungen wählbar**, Standard: der übliche Google-Drive-Pfad **„Meine Ablage\LPD Events“**. (P1) **Nachtrag 06.12.2026 (Thomas):** Der Ordner wird **in der Turnierleitung** gewählt (Chrome/Edge am Laptop, „Event-Ordner wählen“) und gemerkt – nicht über Docker eingebunden, damit ein fehlendes Laufwerk G: nie den Start verhindert. Export schreibt direkt in den Ordner, die Eventliste zeigt die Dateien dort mit „Laden“/„Aktualisieren“. Kein Notweg für andere Geräte: Events werden nur am Laptop geleitet. Eine Event-Datei (`.lpdevent`) enthält Einstellungen, Turnier, Spieler, Teams, Boards, Leinwand, K.O.-Runden, Logo und Welcome-Video, keine Spielstände. Überschreiben nach Rückfrage, mit Warnung, wenn schon Spiele gespielt wurden; der Status (aktiv usw.) und gekoppelte Tablets bleiben. |
| E-13 | Update-Knopf / Branch `main` | **`main` bleibt bis zur v2-Abnahme auf v1.** Event-Laptops ziehen weiter `main`. |
| E-14 | Videos | Ins Git unter **`frontend/public/media/`**, mit **Git LFS**. Das Repo wird privat gestellt (Thomas). (P1) |
| E-15 | Design-System | **Grundlage in Paket 1** (Farben, Schrift Barlow Condensed, CSS-Variablen); die einzelnen Ansichten werden im jeweiligen Paket umgestellt. Ziel ist der neue Look (Gold #f4c52d, Chrom, dunkel) statt Orange auf Braun. (P1 + jeweiliges Paket) |
| E-16 | Ablage `CLAUDE.md` | Im **Hauptordner** des Repos. |
| E-17 | Tablet-Fehler: Würfe verloren / doppelt | **Höchste Priorität in Paket 1.** Jeder Wurf bekommt eine **eindeutige Kennung** (Server erkennt Wiederholungen), das Tablet **rückt offline korrekt zum nächsten Spieler weiter**, abgelehnte Würfe werden **nie stillschweigend verworfen** (sichtbarer Hinweis). (P1) |
| E-18 | Neuverbinden und erster Abruf | Nach erfolgreichem Neuverbinden **holt jedes Gerät den aktuellen Stand neu**; der **erste Abruf beim Start wird wiederholt, bis er klappt**. (P1) |
| E-19 | Korrekturen am Tablet offline | **Gesperrt**, solange keine Verbindung besteht oder noch Würfe warten (Hinweis „Korrektur erst wieder mit Verbindung“). Gilt auch für Abbrechen, Gleichstand entscheiden und die Knöpfe nach Spielende. (P1) |
| E-20 | Zeitpunkt und Board pro Wurf | Werden **ab Paket 1 mitgespeichert** (Tabelle der empfangenen Würfe), Anzeige erst mit P6-14. (P1) |
| E-21 | Abgelehnte Würfe melden | In Paket 1 **nur am Tablet**; Meldung in der Turnierleitung später mit P3-02. (P1) |

## Entscheidungen 01.12.2026

Abgleich der Prüfliste aus `docs/UEBERGABE.md` mit dem Pflichtenheft; Antworten von Thomas.

| ID | Thema | Entscheidung |
|---|---|---|
| E-22 | Korrektur des letzten Wurfs | Kein eigener Knopf; der Verlauf (P2-09) reicht. (P2) |
| E-23 | Vertauschte Wurfreihenfolge | Betroffene Einträge nacheinander im Verlauf ändern, kein „Würfe tauschen“ (P2-09). (P2) |
| E-24 | Reihenfolge der Spielerliste | Tablet und Board-Monitor zeigen die Spieler in **Wurfreihenfolge**; sie bleibt im Spiel immer gleich (P2-04, P2-30). (P2) |
| E-25 | Leinwand-Rangliste: Linien und Top 3 | **Kräftigere Zeilen-Trennlinien.** Keine festen Top 3. (P4) |
| E-26 | Doppelte Namen | Zweiten gleichen Namen legt Thomas von Hand an, z. B. „Peter Müller2“ (P1-22). (P1b) |
| E-27 | Laptops | Nie zwei Laptops gleichzeitig eingeschaltet; der Ersatzlaptop bleibt aus, bis er gebraucht wird (P1-08). (P1) |
| E-28 | Rangliste auf der Leinwand | **Nur einspaltig** (keine zweispaltige Variante mehr). Platz nach der **Summe der gewerteten Spiele** (z. B. beste 3). Angezeigt werden die gewerteten Spiele farbig, danach die nächstbesten bis **höchstens 10 Spiele** (absteigend), alle weiteren fallen weg; klein die Anzahl aller gespielten Spiele (P4-02, P4-41). (P4) |
| E-29 | Lesbarkeit Board-Monitor | Schrift aus ca. 10 m lesbar; Ansicht wird für 2 Monitore neu gestaltet (Stufe 2). |
| E-30 | Länge der Clips | Clips 100+ und 180 bekommen eine **einheitliche Länge** (P2-21). (P2) |
| E-31 | Logos am Board-Monitor | Offen – wird beim Neu-Design für Stufe 2 geklärt. |
| – | Rekord-Text | P2-22 bleibt wie beschrieben („Neuer höchster Wurf“ für den höchsten Wurf). |
| – | Kunden-PDF | Rangliste im PDF (P6-13) bleibt bei den besten 3 Spielen + Anzahl Spiele. |
| E-32 | Keine Kundenfarben | v2 arbeitet **nicht mehr mit Kundenfarben**. Alle Ansichten laufen im festen LPD-Design (D-01). Das **Kundenlogo bleibt** (D-04). D-06 und P1-12 entfallen, bei P1-20 und P4-30 fällt die Kundenfarbe weg. Der Reiter „Branding“ heißt „Logo“ und enthält nur noch den Logo-Upload. Gespeicherte Farben alter Events bleiben in der Datenbank, werden aber nicht mehr benutzt. |
| E-33 | Reihenfolge | Das Sichtbare wird vorgezogen, damit Thomas die neue Version früh testen kann: **1. Design-Grundlage** (E-15, E-32, G-04) → **2. neues Tablet** (P2-01 bis P2-11, E-02, E-22 bis E-24) → **3. Clips und Rekorde** (P2-17, P2-20 bis P2-22) → **4. Siegerehrung am Tablet** (P2-12 bis P2-14, E-06) → danach der Betriebsteil aus Paket 1 (P1-02 bis P1-08, P1-11, P1-14 bis P1-16; vor dem ersten echten Event mit v2). Rest wie Pflichtenheft. |
| E-34 | v1-Reste in v2 | Funktionen aus v1, die dem Pflichtenheft widersprechen, darf Claude in v2 anpassen oder entfernen. Sie werden im Plan des jeweiligen Schritts als Liste „entfernt / geändert“ aufgeführt und mit dem Plan freigegeben (ersetzt die bisherige Regel 9 der CLAUDE.md). |

Sicherung v1 (G-02): Tag `v1.0` und Branch `v1` auf Commit `9a6be3e`; gearbeitet wird auf Branch `v2`. Branch `v1` wird von Thomas auf GitHub geschützt.

## Entscheidungen 02.12.2026

| ID | Thema | Entscheidung |
|---|---|---|
| E-35 | Ziffernblock Tablet | Ziffernfeld flacher (300 px), Spielerliste dafür größer (P2-03, P2-04). Abgenommen 02.12.2026. |
| E-36 | Board-Wahl am Tablet | **Bleibt beim Mitarbeiter:** Er tippt die Boardnummer am Tablet ein (P1-31), wie heute gewohnt. Keine Zuweisung durch die Turnierleitung. |
| E-37 | Vollbild am Tablet | Chrome-App (P1-34) wird durch eine eigene kleine Android-App ersetzt (P1-35), weil die Chrome-Meldung über dem Ziffernfeld stört. App-Updates über den Laptop (P1-36). |
| E-38 | Updates und GitHub | GitHub bleibt dauerhaft Ablage und Update-Weg. Event-Laptops holen nur freigegebene Versionen (P1-17) mit reinem Lesezugriff (P1-18). Thomas stellt das Repository auf **privat** und schaltet für sein GitHub-Konto die **Zwei-Faktor-Anmeldung** ein. |

**Reihenfolge als Nächstes (Stand 02.12.2026):**
1. **P1-35 Plan** für die Android-App zeigen (noch nicht bauen), danach nach Freigabe bauen, zusammen mit P1-36. *Stand 05.12.2026: Plan freigegeben, Bau zurückgestellt, bis die übrige Turniersoftware läuft (Thomas).*
2. **Paket 1c** (Stufe 1): P1-31 Board-Eingabe am Tablet, P1-32 Geräteübersicht (nur Tablets), P1-33 Ersatz-Tablet.
3. **P1-17 und P1-18** (Updates nur über freigegebene Versionen, Lese-Zugang) – spätestens vor dem ersten Event-Einsatz von v2, zusammen mit P1-14 bis P1-16 (v1 und v2 nebeneinander).

## Entscheidungen 05.12.2026

| ID | Thema | Entscheidung |
|---|---|---|
| E-39 | Belegtes Board | **Kein „Übernehmen“.** Ist ein Board mit einem eingeschalteten, verbundenen Tablet belegt, muss dieses Tablet zuerst ausgeschaltet werden; dann ist das Board frei und ein anderes Tablet kann sich verbinden (P1-31, P1-33). Der Server erkennt ein ausgeschaltetes Tablet nach bis zu ca. 30 s; ein Tablet ohne WLAN zählt in dieser Zeit genauso als „aus“. Bei Ausfall des ganzen WLANs bleiben alle Kopplungen bestehen. |
| E-40 | Board-Monitore in der Turnierleitung | Der Bereich „Board-Monitore (Stufe 2)“ im Reiter Geräte (Link/QR-Code für die TV-Sticks, „Warten auf Zuweisung“, gekoppelte Monitore) ist ausgeblendet und erscheint nur mit dem Schalter „Board-Monitore (Stufe 2) anzeigen“ (Reiter Turnier → Einstellungen, gilt auf dem Laptop). Im Code bleibt alles (S-03). Der veraltete Tablet-QR-Code auf der Board-Monitor-Ansicht wird beim Neu-Design für Stufe 2 erledigt (E-29). |
| E-41 | Anmeldung Turnierleitung | ~~Entfällt~~ **Geändert 05.12.2026 (Thomas): Die Anmeldung bleibt** (einfaches Passwort reicht, Mitarbeitern wird vertraut) und **zusätzlich kommt der Bildschirmschoner** mit PIN 4719, jederzeit sofort von Hand einschaltbar (P3-13). Kein eigener Port für die Turnierleitung (E-43 entfällt). |
| E-42 | Nur echte Tablets am Board | **Gemeinsamer App-Schlüssel** (vorgemerkt, mit der Android-App P1-35, noch nicht bauen): Die App sendet bei jeder Anfrage und bei der Live-Verbindung einen fest eingebauten Schlüssel; Geräte ohne Schlüssel (z. B. ein Handy im Browser) bekommen kein Board und können keine Würfe eintragen. Bewusst **kein** Freischalten einzelner Tablets (kein Klicken pro Gerät). Einordnung: Schutz gegen neugierige Gäste, nicht gegen Fachleute; bei Verlust des Schlüssels neue App auf alle Tablets. Erste Hürde bleibt das WLAN-Passwort. |
| E-43 | Turnierleitung nur am Laptop | **Entfällt (Thomas 05.12.2026):** Kein eigener Port. Die Turnierleitung ist durch die Anmeldung (E-41) und den Bildschirmschoner (P3-13) geschützt; den Mitarbeitern wird vertraut, ein einfaches Passwort reicht. |
| E-44 | Rückfallebene Ersatzlaptop | **Vorgemerkt, von Thomas bestätigt 05.12.2026, noch nicht bauen:** Fällt der Event-Laptop aus, übernimmt der Ersatzlaptop (P1-08, nie beide gleichzeitig an, E-27). Er ist dafür **gleich eingerichtet**: gleiche v2-Version (P1-17), feste IP 192.168.0.10, Port 8080, Firewall-Freigabe, gleiche Anmeldedaten, gleiche PIN für den Bildschirmschoner und **gleicher App-Schlüssel** (E-42). „Backup laden“ vom USB-Stick bringt Spielstand und Boardzuordnungen der Tablets mit; die Tablets verbinden sich von selbst neu, ohne Boardnummer erneut einzugeben. Die Turnierleitung läuft dann nur auf dem Ersatzlaptop (E-43). Abnahme: Ausfallprobe im Büro (Laptop A aus, Laptop B an + Stick → Spiel läuft an allen Tablets weiter). |
| E-45 | Leinwand Paket 4 (Plan freigegeben 05.12.2026) | **„Leinwand zeigt“** in der Turnierleitung (Startseite und Reiter Leinwand): genau eine Ansicht, kein automatischer Wechsel, Start mit **Welcome**; in Paket 4 Welcome und Rangliste, Paket 5 ergänzt Turnierbaum, Spiele, Siegersheet (P5-11). Rangliste mit **goldener Finallinie** unter dem letzten Finalplatz. **TV 13 Zeilen, Beamer 10 Zeilen** (P4-42), Tempo **2–15 s** (P4-03), Schrittweite aus der Leinwand-Steuerung; am Ende einen Schritt stehen bleiben, dann mit Überblendung zurück zu Platz 1. **Welcome als Browser-Ansicht** (zwei Seiten „Willkommen“ / „Dein Weg ins Finale“ aus den Event-Daten), erste Fassung zur Abstimmung; das erzeugte **Videofile** (P4-30) kommt mit dem Betriebsteil (P1-05) bzw. Stufe 2. **Entfernt (E-34):** Szenen-Rotation und -Auswahl, Ansicht Board-Kacheln (kommt als „Spiele“ mit P5-11), Tastatur-Steuerung am Leinwand-PC, Pokal/Hervorhebung Platz 1, Textanzeige „Verbindung: live“ (nur noch roter Punkt bei Störung). Die 180-Einblendung bleibt bis P2-22. |
| E-46 | Welcome-Gestaltung | **Thomas 05.12.2026:** Die erste Fassung von Welcome und Regeln („Herzlich Willkommen“ / „Dein Weg ins Finale“) gefällt nicht. **Zurückgestellt bis nach Paket 6**, dann neu abstimmen (Vorschau vor Umsetzung, P4-30). Bis dahin bleibt die erste Fassung als Platzhalter; „Leinwand zeigt“, Rangliste, TV/Beamer und Steuerung aus Paket 4 sind abgenommen. **Ergänzung 06.12.2026:** Welcome wird – wie bisher bei LPD – ein **animiertes Video in den Farben des Kunden** (Vorbilder: `LPD_E_CLASS_Koeln_Darts_Cup_03-12-2026.mp4`, `LPD_FPS_Darts_Cup_26-11-2026.mp4`, `LPD_Volksbank_Rhein_Erft_Bruehl_Welcome_21-11-2026.mp4`, je 20 s, Seite „Herzlich willkommen“ + „Dein Weg ins Finale“); Farben aus der Logo-Auswertung (E-50). **Geändert 06.12.2026 (Thomas):** Die Welcome-Videos erstellt Thomas weiterhin selbst (ChatGPT) und **lädt sie pro Event in die Software hoch** – wie das Logo. Die Software erzeugt kein Welcome-Video selbst (P4-30 entsprechend geändert). |
| E-47 | K.O.-Runden Paket 5 (Plan freigegeben 05.12.2026, in einem Stück) | K.O.-Teil **neu aufgebaut**: ein einheitliches „K.O.-Spiel“ (N Spieler, „Weiter pro Spiel“, Best of 1/3/5 nur bei 1 gegen 1) ersetzt K.O.-Paarungen und Gruppen aus v1. **Baum mit festen Wegen** bis zum Finale; nach einer Gruppenrunde mit „2 weiter“ **über Kreuz**: 1. Spiel 1 gegen 2. Spiel 2, 1. Spiel 2 gegen 2. Spiel 1 usw. (bei ungerader Spielzahl reihum), danach 1 gegen 1 bis zum Finale; jede Runde bleibt änderbar. Reihenfolge unter Weitergekommenen bei Punktgleichheit: besserer Vorrunden-Platz (kein Shootout, weil nicht entscheidend). Shootout nur an der Grenze „weiter / raus“ bzw. Sieg. **Entfernt (E-34):** Bereiche „K.O.-Runde“/„Gruppen“ (v1), Feld „aktuelle Phase“, Würfe für K.O.-Spiele in der Turnierleitung eintragen (Vorrunden-Spiele unverändert), Gleichstand von Hand, Seite `?bracket=`. |
| E-48 | Siegersheet und Kunden-PDF Paket 6 (Plan freigegeben 06.12.2026) | **Siegersheet:** Video ohne Text/Logos aus dem Render-Skript v3 (`docs/assets/Siegersheet-render_v3-ohne-Text.py`, Podest-Ziffern in Barlow), für die Leinwand **ein** Video (ohne Namen sind „mit Platz 3“ und „zwei Dritte“ gleich); Kundenlogo, LPD-Logo, Eventname 2-zeilig Chrom, „DIE SIEGER“ und Namen blendet die Software zeitgleich zum Video ein. Plätze aus dem K.O.-Baum; ohne Spiel um Platz 3 beide Semi-Final-Verlierer auf Podest 3. Bleibt auch im Beamer-Modus dunkel. 5. Knopf „Siegersheet“ bei „Leinwand zeigt“. **Kunden-PDF:** Berichtsseite im Browser nach dem freigegebenen Muster (Formulierungen übernommen, Schrift Barlow statt Inter), Knopf „Kunden-PDF“ öffnet Druckdialog, „Als PDF speichern“ mit Dateiname `<Eventname>_Ihr-Abend.pdf`; Ablage im Drive-Ordner mit P1-07. **Entfernt (E-34):** Podest-Seite `?siegerehrung=`. P6-14: auch Eingaben aus der Turnierleitung werden mit Zeit und Board gespeichert (bestätigt von Thomas 06.12.2026: bleibt so). |
| E-49 | Leinwand-Feinschliff (Thomas 06.12.2026) | **Siegersheet:** oben mittig das **Kundenlogo** (helle Fläche), das LPD-Logo klein unten rechts außen. **Titel aller Leinwand-Ansichten** (Rangliste, Turnierbaum, Spiele): groß der **Name des Turniers/Events**, klein darunter in Gold die Ansicht („Rangliste Vorrunde“, „Turnierbaum“, „K.O.-Runde“/„Final“). **Turnierbaum:** Spiel um Platz 3 in eigener, schmalerer Spalte zwischen Semi-Final und Final, in der Höhe zwischen den Halbfinals; das **Finale steht allein am Ende**, größer mit goldenem Rahmen. Das Finale heißt überall „Final“ (nicht „Spiel 1“), in der Final-Runde wird kein Durchgang angezeigt. |
| E-50 | Logo-Aufbereitung (Thomas 06.12.2026) | Beim Hochladen wertet die Software das Kundenlogo aus (im Browser der Turnierleitung, offline): **Rand weg** (Hintergrund erkennen, zuschneiden), heller Hintergrund wird durchsichtig, **Darstellung** automatisch: dunkle Schrift/Symbole → helle Fläche (eng geschnitten, gleichmäßiger Innenabstand), helles Logo → direkt auf Schwarz (im Beamer-Modus/PDF auf dunkler Fläche), Logo mit eigenem farbigem Hintergrund → so wie es ist. Überall so groß wie möglich. Im Reiter „Logo“: Vorschau dunkel/Tablet/hell, Darstellung umstellbar (Automatisch / helle Fläche / direkt auf Schwarz / eigener Hintergrund), Innenabstand, „Neu aufbereiten“ für vorhandene Logos. Original bleibt gespeichert. **Logofarben** (häufigste, Akzent = kräftigste helle Farbe) werden mit ausgewertet und gespeichert – genutzt erst beim Welcome (E-46); sonst bleibt es bei E-32 (keine Kundenfarben). Ergänzt D-04 und P1-20. |
| E-51 | P1-07 Ergebnisse nach dem Event (Thomas 06.12.2026) | **Kein automatisches Hochladen** – am Event gibt es kein Internet. Das Kunden-PDF wird vor Ort lokal gespeichert (Druckdialog „Als PDF speichern“) oder später abgerufen, wenn Thomas die Rechnung schreibt. Dafür bleibt jedes Event mit allen Daten auf dem Laptop (Archiv) und im Backup erhalten; das PDF lässt sich jederzeit neu erzeugen. **Nachtrag 06.12.2026 (Thomas):** Nach dem Event „Ergebnisse in Event-Ordner speichern“ (Event-Ansicht): Ergebnis-Datei `JJJJ-MM-TT_Name_Ergebnis.lpdevent` mit allen Spielständen in den Event-Ordner; Drive lädt sie hoch, sobald der Laptop online ist. Im Büro die Datei laden und dort den Kunden-PDF erzeugen – am Event ist kein PDF nötig. |
| E-52 | P1-04 Event umschalten (Thomas 06.12.2026) | Ist schon ein Event aktiv, fragt die Turnierleitung vor dem Aktivieren eines anderen nach („… ist gerade aktiv. Auf … umschalten?“). Nach Bestätigung kommt das bisher aktive Event **immer ins Archiv**; es bleibt mit allen Daten erhalten und lässt sich wieder aktivieren (wieder mit Rückfrage). Die Eventliste zeigt drei Bereiche: Aktives Event, In Vorbereitung, Archiv (eingeklappt). Der Server schaltet ohne Bestätigung nicht um. |
| E-53 | P1-11 Wartebildschirm (Thomas 06.12.2026) | Texte statt „Kein Event aktiv – bitte Turnierleitung“ / „Warte auf Turnierleitung …“: Laptop erreichbar, kein Event aktiv → **„Gleich geht's los … warte auf das Event“**; Laptop nicht erreichbar → **„Gleich fliegen die Pfeile … warte nur noch auf die Turnierleitung“**. Gleicher Wartebildschirm (LPD-Logo, Streifen) für Tablet, Board-Monitor und Leinwand. Neu `?leinwand=current` (folgt dem aktiven Event, Adresse steht in der Leinwand-Steuerung). Geräte fragen alle 5 s nach dem aktiven Event. |
| E-54 | P1-08 Backup (Thomas 06.12.2026) | Gesichert wird **nach jeder Änderung, höchstens alle 30 s** (statt alle paar Minuten – die Datenbank ist nur wenige MB). Die Software legt die Stände in `<Datenordner>ackup` ab (letzte 10). Auf den Stick `L:` kopiert der **Backup-Helfer** `scriptsackup-stick.ps1` unter Windows (Docker bindet `L:` nicht ein, sonst startet die Software ohne Stick nicht). Jeder Laptop schreibt in **eigenen Ordner** `L:\LPD-Backup\<Rechnername>` – ein Ersatzlaptop überschreibt nie die Sicherung des Event-Laptops. Logos/Videos nur bei Änderung. Kopfzeile: grün „Backup HH:MM · Stick L:“, rot „Backup fehlt“ (Helfer still > 2 min oder neuester Stand nicht kopiert). „Backup laden“ (Eventliste) übernimmt nach Rückfrage den Stand eines anderen Laptops vom Stick und ersetzt alle Daten dieses Laptops inkl. Tablet-Zuordnungen. |
| E-55 | P1-14/15 Umschalten v1/v2 (Thomas 06.12.2026) | Desktop-Symbole „LPD alt starten“ (graues „v1“) und „LPD neu starten“ (goldenes „v2“), angelegt mit `scripts\desktop-symbole-anlegen.ps1`; sie rufen `scripts\lpd-umschalten.ps1` auf: Docker prüfen/starten, andere Version **stoppen** (bleibt auch nach Neustart aus), gewählte starten, warten bis die Turnierleitung antwortet, Browser öffnen. **v1 wird nicht verändert** – sie zeigt kein „v1“ in der Turnierleitung (Abweichung von P1-15); erkennbar am fehlenden goldenen „v2“, und das Umschalt-Fenster nennt groß „LPD ALT (v1) läuft“. |
| E-56 | P1-17/18 Updates über den Event-Drive (Thomas 06.12.2026) | **Kein GitHub-Zugriff auf den Event-Laptops.** Freigegebene Versionen kommen als Update-Datei **`LPD-v2.X.Y.lpdupdate`** in den Drive-Ordner **„Updates“** (Event-Drive). Gebaut wird sie im Büro nur nach Thomas’ Freigabe („v2.X.Y freigeben“) mit `scripts\update-datei-erstellen.ps1`: fertiges Docker-Image mit fester Version, Skripte, Prüfsumme; eine freigegebene Nummer wird nie überschrieben, der Stand bekommt zusätzlich den Git-Tag. Am Laptop: „Nach Update suchen“ → „v2.X.Y installieren“ (Update-Helfer `scripts\update-watcher.ps1`: prüfen, `docker load`, Skripte erneuern, Neustart; Daten und `docker\.env` bleiben, vorherige Version bleibt als Rückfall in Docker). Turnierleitung zeigt installierte und verfügbare Version. Ersetzt E-13 für v2 (v1 behält ihr Update über `main`). **P1-18 entfällt** (kein Repository-Zugang auf den Laptops nötig). |
| E-57 | P1-35/36 Android-App bauen (Thomas 06.12.2026) | Das App-Paket wird **im Büro in Docker gebaut** (`scripts\android-app-bauen.ps1`) statt per GitHub Actions; Signatur und App-Schlüssel liegen außerhalb des Repositorys in `C:\LPD\android-signatur\` (sichern!). Das APK kommt über `frontend\public\app\` ins Programm und damit in die Update-Datei (E-56); der Laptop liefert es unter `/app/lpd-turnier.apk` aus, die App fragt beim Start `/app/app.json` ab (P1-36). Der **App-Schlüssel (E-42)** ist eingebaut, wirkt aber erst mit `App__Key` in `docker\.env` – vorher funktionieren auch Chrome-Tablets (P1-34) weiter. Android-SDK-Lizenz von Google angenommen (Thomas 06.12.2026). |
| E-58 | Fully Kiosk oder eigene App (Thomas 06.12.2026) | **Robuster ist heute Fully Kiosk** (erprobt im Dauerbetrieb, gerade auf TV-Sticks); die eigene App bringt Komfort und Kontrolle (keine Meldung über dem Ziffernfeld, Updates vom Laptop, App-Schlüssel, keine Lizenz), ist aber noch ungetestet. Daher: **Sticks bleiben bei Fully Kiosk**; eine eigene Stick-App höchstens später und nur nach bestandenem Stick-Test über mehrere Abende. **Tablets:** die App „LPD Turnier“ (P1-35) wird getestet; beim ersten Event mit v2 liegen einige Tablets mit Fully Kiosk als Rückfall bereit; Standard wird die App erst, wenn sie ein paar Event-Abende ohne Probleme gelaufen ist. |

**Entscheidung Thomas 05.12.2026:** Zuerst **alle Funktionen von v2** fertig bauen (Paket 1c, Clips und Rekorde sobald die Videos da sind, Paket 3 bis 6), **danach** der Betriebsteil (P1-02 bis P1-08, P1-11, P1-14 bis P1-18) und die Android-App (P1-35, P1-36). Bis dahin laufen Events mit v1.

## Entscheidungen 13.12.2026

| ID | Thema | Entscheidung |
|---|---|---|
| E-59 | Ideen-Katalog (86 Ideen, maschinfo.com/ideen.html) | Mit dem Pflichtenheft abgeglichen. Übernommen wird **nur #090 Google-Bewertungs-QR** (→ P6-20). Alle übrigen Ideen werden **nicht** umgesetzt (Thomas 13.12.2026); viele davon sind ohnehin schon im Pflichtenheft enthalten. |
