# Pflichtenheft v2 – Änderungen (Entwurf, Stand 28.11.2026)

Noch nicht gespeichert und nicht committet. Wird nach Freigabe durch Thomas in `docs/v2-pflichtenheft.md` und `docs/v2-status.md` übernommen.

## Neu: Abschnitt „Stufen“ (vor Paket 1)

| ID | Regel |
|---|---|
| S-01 | **Stufe 1 = alte Boardanlage ohne Board-Monitore.** Alle Anzeigen am Board laufen auf dem Tablet. Gebaut werden: Turnierleitung, Tablet-Ansicht, Leinwand. |
| S-02 | **Stufe 2 = neue Boardanlage** mit 2 × 27" hochkant pro Board. Kommt, sobald die Anlage fertig ist. Vorher werden die Board-Monitor-Punkte neu abgestimmt (siehe unten). |
| S-03 | In Stufe 1 wird nichts gebaut, was Stufe 2 verbaut. Die Board-Monitor-Ansicht der v1 bleibt technisch erhalten (E-04). |
| S-04 | Event-Einstellung „Board-Monitore ja/nein“ (P1-21) ist in Stufe 1 fest auf **nein**. |

## Zuordnung der Pakete zu Stufe 1 / Stufe 2

| Paket | Stufe 1 | Stufe 2 |
|---|---|---|
| P1 Fundament | komplett (P1-01 … P1-13, Monitor-Teile von P1-12/P1-13 nur vorbereitet) | Vorladen auf den Sticks (P1-13) |
| P1b Event & Import | komplett | – |
| P1c Aufbau & Geräte | P1-31 Tablet-Kopplung, P1-32 Geräteübersicht (nur Tablets), P1-33 Ersatz-Tablet | P1-30 Sticks + Drehung, Ersatz-Stick |
| P2 Spielbetrieb | Tablet komplett (P2-01 … P2-17), Clips 100+/180 **auf dem Tablet** (P2-17, P2-20, P2-21 sinngemäß), Rekord-Einblendung auf Tablets + Leinwand (P2-22) | P2-30, P2-31 Board-Monitor, „Nochmal zeigen“ am Monitor (P2-16) |
| P3 Turnierleitung | komplett, Laufzeile nur auf Tablets (P3-10) | Laufzeile auf Board-Monitoren |
| P4 Leinwand | komplett, neu mit P4-40 … P4-42 | Welcome-Loop hochkant für Board-Monitore (P4-30) |
| P5 K.O. | komplett ohne P5-10 | P5-10 Board-Monitor im K.O. |
| P6 Abschluss | Siegersheet Leinwand (P6-01, P6-02, P6-03, P6-05 Leinwand-Fassungen), Kunden-PDF (P6-10 … P6-14) | Siegersheet auf Board-Monitoren (P6-04) |

**Reihenfolge der Umsetzung:** P1 → P1b → P1c → P2 → P3 → P4 → P5 → P6. Nach jedem Paket Vorschau + Abnahmeliste, Commit erst nach Freigabe.

## Neu bzw. geändert: Leinwand (Paket 4)

| ID | Anforderung | Abnahme |
|---|---|---|
| P4-01 (geändert) | Leinwand ist ein **43"-TV quer** (1920 × 1080). Ersatz bei großen Events oder großen Räumen: **Beamer**. | – |
| P4-40 (neu) | Einstellung **„Ausgabe: TV / Beamer“** in der Turnierleitung, jederzeit umschaltbar. Gilt für **alle** Leinwand-Ansichten (Welcome, Rangliste, Turnierbaum, Spiele, Siegersheet). TV: dunkel. Beamer: hell, kräftigere Kontraste, größere Schrift, weniger Zeilen. Ersetzt den bisherigen Schalter hell/dunkel. | Umschalten → alle Ansichten passen sich ohne Neuladen an. |
| P4-41 (neu) | Rangliste standardmäßig **einspaltig**. Zweispaltig (P4-02) als Einstellung „Rangliste: einspaltig / zweispaltig“. Die endgültige Wahl trifft Thomas nach der Vorschau. | Beide Varianten am 43" geprüft. |
| P4-42 (neu) | Zeilenzahl, Schriftgröße und Scroll-Schrittweite richten sich nach Ausgabe (TV/Beamer) und Layout (ein-/zweispaltig), Richtwert einspaltig TV 12–14 Zeilen. | Rangliste aus ca. 5 m lesbar. |
| P4-05 | entfällt (durch P4-41 abgedeckt). | – |

## Neu: Paket 1 – Alte und neue Version nebeneinander

| ID | Anforderung | Abnahme |
|---|---|---|
| P1-14 (neu) | v1 und v2 liegen getrennt auf dem Laptop: eigener Ordner, eigene Docker-Daten, beide auf Port 8080 und IP 192.168.0.10. Es läuft immer nur eine Version. | Daten der v1 bleiben nach Start der v2 unverändert. |
| P1-15 (neu) | Zwei Desktop-Symbole **„LPD alt starten“** und **„LPD neu starten“**: stoppt die jeweils andere Version und startet die gewählte. Turnierleitung zeigt groß „v1“ bzw. „v2“. Tablets brauchen keine Änderung. | Umschalten per Doppelklick in < 1 min, Tablets verbinden sich selbst neu. |
| P1-16 (neu) | Einrichtung zuerst auf dem Büro-Testaufbau, am Event-Laptop erst **nach dem Event am 03.12.2026**. Beim ersten Event mit v2 ist v1 als Rückfallebene eingerichtet. | Test im Büro bestanden. |

## Offene Punkte vor Stufe 2 (Board-Monitore)

- P2-30/P2-31 und P5-10 sind für **einen 22"-Monitor** beschrieben. Neu: **2 × 27" hochkant** pro Board (`?rotate=cw` / `?rotate=ccw`), links „Jetzt spielt“ + Eventname, rechts Tabelle bis 10 Spieler; ohne Spiel links LPD-Logo „warte auf nächstes Spiel“, rechts Welcome/Regeln. Clips (P2-21) und Siegersheet (P6-01) für zwei Monitore neu abstimmen.
- Ein Stick pro Monitor → Kopplung „Board 3 links / rechts“ (P1-30) neu beschreiben.

## Offene Frage

- Siegersheet am **Beamer**: Die Videos sind dunkel (Bühne, Bokeh). Am Beamer in hellen Räumen wirken sie schwach. Vorschlag: gleiches Video, aber hellere Fassung für „Ausgabe: Beamer“ – Entscheidung nach Vorschau.
