# Übergabe Turniersoftware v2 (Stand 01.12.2026)

Diese Datei ist für Claude Code gedacht. Sie fasst zusammen, was in den Claude-Chats besprochen und entschieden wurde. Claude Code kennt diese Chats nicht. Verbindlich sind diese Datei, `CLAUDE.md`, `docs/v2-pflichtenheft.md` und `docs/v2-status.md`.

**Ablageort (Entscheidung 01.12.2026):** Gültige Fassung aller Unterlagen ist `docs/` auf Branch `v2` im GitHub-Repo `ThomasTyka/lpd-turniersoftware`. Kopien im Claude-Projekt, auf dem Büro-PC oder in Google Drive sind nur Abzüge.

## Arbeitsregeln (Kurzfassung, Details in CLAUDE.md)

- Gearbeitet wird nur auf Branch `v2`.
- Erst Design und Funktion mit Thomas besprechen und Vorschau zeigen. Gespeichert, committet oder gepusht wird erst nach seiner ausdrücklichen Freigabe. Das gilt auch für kleine Änderungen.
- Es wird Paket für Paket gearbeitet. Nach jedem Paket gibt es eine Vorschau und eine Abnahmeliste.
- Am Ende jeder Sitzung `docs/v2-status.md` aktualisieren (nach Freigabe).

## Ausgangslage

- v1 stammt von einer Mitarbeiterin und wurde am 05.11.2026 hochgeladen. Technik: Backend in C#/.NET, Oberfläche in React, beides zusammen in einem Docker-Container mit einer Datenbank-Datei. Es gibt 52 Tests.
- Entscheidung: v2 baut auf v1 auf, es wird nicht neu angefangen.
- Betrieb: lokal auf einem Windows-Laptop mit Docker, eigenes WLAN, feste IP 192.168.0.10, Port 8080. Jedes Event läuft autark. Vor jedem Event kommen die Laptops kurz ins Internet für Updates.
- Typische Größe: 10–12 Boards, selten 30–40.

## Erster Auftrag

0. Diese Datei und `Pflichtenheft-Aenderungen-Entwurf.md` liegen auf dem Büro-Rechner unter `Desktop\LPD Turniersoftware`. Der Ordner `lpd-turniersoftware-main` daneben ist nur ein ZIP-Download von `main`, kein Git-Ordner. Er gehört zum laufenden Testaufbau und wird nicht verändert. Für die Arbeit `ThomasTyka/lpd-turniersoftware` mit Branch `v2` in einen neuen Ordner klonen und beide Dateien nach `docs/` legen.
1. Die Änderungen aus `docs/Pflichtenheft-Aenderungen-Entwurf.md` in `docs/v2-pflichtenheft.md` und `docs/v2-status.md` übernehmen und Thomas den Diff zeigen. Commit erst nach Freigabe.
2. Die Prüfliste unten mit dem Pflichtenheft abgleichen und Thomas melden, was fehlt oder abweicht.
3. Danach mit Paket 1 weitermachen.

## Entscheidungen vom 28.11.2026

- **Stufenplan:** Die neue Boardanlage verzögert sich.
  - **Stufe 1:** Die alte Boardanlage bleibt. Neu gebaut werden die Turnierleitung am Laptop, die Tablet-Ansicht und die Leinwand/Rangliste. Alle Anzeigen am Board laufen in Stufe 1 auf dem Tablet.
  - **Stufe 2:** Die Board-Monitore mit 2 × 27 Zoll hochkant kommen erst mit der neuen Anlage. In Stufe 1 darf nichts gebaut werden, was Stufe 2 verbaut.
- **Reihenfolge:** P1 → P1b → P1c → P2 → P3 → P4 → P5 → P6. Claude darf Reihenfolge und Zuschnitt der Pakete festlegen.
- **Leinwand:** 43-Zoll-TV, quer (1920 × 1080). Die Rangliste ist standardmäßig einspaltig, zweispaltig gibt es als Einstellung. Die endgültige Wahl trifft Thomas nach der Vorschau. Für große Events bleibt der Beamer dabei.
- **Ausgabe TV/Beamer:** Eine Einstellung in der Turnierleitung schaltet alle Leinwand-Ansichten um. TV ist dunkel, Beamer hell mit größerer Schrift. Sie ersetzt den bisherigen Schalter hell/dunkel.
- **Alt und neu nebeneinander:** v1 und v2 bekommen getrennte Ordner und getrennte Daten, es läuft immer nur eine. Umgeschaltet wird über zwei Desktop-Symbole „LPD alt starten“ und „LPD neu starten“. Die Turnierleitung zeigt groß „v1“ bzw. „v2“.
- **Termine:** Das Event am 03.12.2026 läuft mit v1. Am Event-Laptop wird bis dahin nichts geändert. v1/v2 nebeneinander wird zuerst auf dem Büro-Testaufbau eingerichtet und erst danach auf dem Event-Laptop.

## Offene Punkte

- **2 offene Tests aus Paket 1:** Tablet-Warteschlange (Offline-Puffer) und automatisches Neuverbinden. Beide lassen sich mit der alten Anlage abnehmen.
- **Branch `v2-wip-e17-e18`:** Hier liegt ungeprüfte Arbeit (Offline-Warteschlange am Tablet, Auto-Reconnect). Sie ist nicht freigegeben. Vor einer Übernahme mit Thomas sichten.
- **Fehler 1:** Der K.O.-Baum rückt nicht weiter, wenn ein Ergebnis am Tablet eingegeben wird.
- **Fehler 2:** Die Belegungsprüfung zählt Spiele über alle Events hinweg statt nur im aktuellen Event.
- **Offene Frage Siegersheet am Beamer:** Die Videos sind dunkel. Vorschlag ist eine hellere Fassung für „Ausgabe: Beamer“, entschieden wird nach der Vorschau.
- **Vor Stufe 2:** Die Board-Monitor-Punkte (P2-30, P2-31, P5-10, P1-30, P2-21, P6-01) auf 2 × 27 Zoll hochkant umschreiben. Dazu gehört je ein TV-Stick pro Monitor (`?rotate=cw` / `?rotate=ccw`). Links steht „Jetzt spielt“ mit dem Eventnamen, rechts die Tabelle mit bis zu 10 Spielern. Ohne laufendes Spiel zeigt links das LPD-Logo „warte auf nächstes Spiel“, rechts Welcome/Regeln.
- **Tablet im Vollbild ohne Adresszeile:** Hier gibt es noch keine Lösung. Fully Kiosk auf den Tablets hat Thomas abgelehnt, eine eigene App ist ihm zu aufwendig, QR hat nicht geklappt. Vorschläge erst mit Thomas besprechen.
- **Repository:** Es ist noch öffentlich und sollte auf privat gestellt werden.

## Prüfliste aus dem Claude-Projekt (mit Pflichtenheft abgleichen)

Diese Entscheidungen stammen aus den Projekt-Chats. Das Konzept mit den Workflows 1–6 hat Thomas am 12.11.2026 freigegeben. Sie sollten im Pflichtenheft stehen. Bitte jeden Punkt prüfen und Thomas melden, was fehlt oder abweicht.

**Spielbetrieb am Tablet**
- Eingabe als Summe pro Aufnahme (3 Darts).
- Neue Spieler legt nur die Turnierleitung an, nicht das Tablet.
- Geht ein Spieler weg, wird er mit 0 Punkten durchgedrückt.
- Korrektur: Die letzte Eingabe ist einfach zu korrigieren. Dazu gibt es eine Liste der letzten Würfe (Spieler + Punkte, neueste oben), in der mehrere Eingaben geändert werden können, falls die Wurfreihenfolge vertauscht wurde.
- Am Tablet sind Korrekturen nur bis „Spiel beenden“ möglich, danach nur noch durch die Turnierleitung.
- Höchstens 10 Spieler pro Board-Spiel. Die Spielerliste steht immer in Aufnahme- bzw. Wurfreihenfolge.
- Es gibt eine einzige Tablet-Ansicht für alle Events. Tablets: Lenovo Tab M10 3rd Gen (TB328FU, 10,1 Zoll). LPD hat 40 Stück.
- Kopplung ohne QR und ohne URL-Eingabe: Der Mitarbeiter tippt das Icon an und wählt die Boardnummer. Jedes Gerät muss problemlos ersetzbar sein.
- Idee für später: freie Spiele am Tablet außerhalb des Events, z. B. Highscore, 501 oder Teammatch.

**Highscore-Clips und Rekorde**
- Ab 100 Punkten läuft ein bildschirmfüllender Clip von ca. 2 s, ein Clip für 100–179 und ein eigener für die 180. Während des Clips pausiert das Hochzählen der Punkte. Nach einer Korrektur kommt kein Clip.
- Der Clip läuft nur am Board bzw. Tablet, nicht auf der Leinwand.
- Rekord-Einblendung auf Boards und Leinwand: „Neuer Highscore“ → Name + Punkte → Lobwort (Mega, Stark, Lecker Darts …), ca. 3–4 s, 3× wiederholt.
  - Sie kommt für den höchsten Wurf (erst ab 90 Punkten), das höchste Ergebnis (erst nach Boardanzahl × 2 Spielen) und für die 180.
  - Am werfenden Board läuft zuerst der 100+-Clip.

**Leinwand / Rangliste**
- Dunkler Hintergrund (TV). Pro Spieler werden die besten 10 Spiele absteigend gezeigt. Die gewerteten Spiele (Anzahl pro Event, z. B. 3) sind farbig hinterlegt, dazu kommt ihre Punktesumme.
- Es gibt keine festen Top 3. Die Liste scrollt, stoppt am Ende und beginnt wieder bei Platz 1. Das Scroll-Tempo ist einstellbar und die Zeilen-Trennlinien sind kräftiger.
- Animationen bei neuem Bestergebnis oder Platzgewinn gibt es nur, wenn die Finalplätze betroffen sind. Eine Meldeleiste hat Thomas noch nicht überzeugt.
- Rundenzahl (3, 5, 7 oder 10) und Finalplätze werden pro Event vorab festgelegt.

**Import und Event**
- Spielerimport aus Excel, die Spalten für Vor- und Nachname wählt Thomas selbst aus. Auch Teams (Teamname + Spieler) sollen übernommen werden, Teams kommen aber erst später.
- Doppelte Namen sind nicht zulässig. Den zweiten gleichen Namen legt Thomas von Hand an, z. B. „Peter Müller2“.
- Es ist immer nur ein Event aktiv.
- Thomas legt Events zu Hause an und stellt sie über Google Drive bereit. Sandy lädt das Event zusammen mit dem Update auf ihren Laptop.
- Nach dem Event kommen die Ergebnisse nach Google Drive, dazu ein Ergebnisbericht für Kunden inklusive Finalspiele.

**Betrieb**
- Alles läuft komplett offline, auf Events gibt es praktisch nie Internet. Jede Eingabe wird sofort gespeichert.
- Es sind nie zwei Laptops gleichzeitig eingeschaltet. Der Ersatzlaptop bleibt aus, bis er gebraucht wird.
- 501 und Teams werden auf Events bisher nicht genutzt.

**Board-Monitor (Stufe 2, nur als Hinweis)**
- Kunden- und LPD-Logo kommen in einen festen Platzhalter, der Eventname steht einzeilig in Chrom, aber dezent. Die Ansicht soll nach Sport-Event wirken.
- Die Schrift muss aus ca. 10 m lesbar sein. Welcome und Regeln laufen als Video-Loop.
