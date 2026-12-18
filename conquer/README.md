# LPD Conquer – Unterlagen (Stand 18.12.2026)

LPD Conquer ist das Teambuilding-Format von Let's Play Darts: Teams erobern eine Dartscheibe, Feld für Feld, allein oder im Bündnis mit einem anderen Team.

## Wichtig für Claude Code

- **Conquer ist keine eigene Software, sondern ein Menüpunkt der Turniersoftware** (Entscheidung Thomas, 18.12.2026). Grund: Teams, Boards, Tablets, Board-Monitore, Leinwand, Geräteverbindung und Turnierleitung sind schon gebaut und werden mitgenutzt.
- Dieser Ordner enthält **nur Unterlagen**. Programmcode für Conquer kommt wie alles andere nach `backend/` und `frontend/` (bzw. `android/`), nicht hierher.
- Es gelten die Arbeitsregeln aus `CLAUDE.md` im Hauptverzeichnis, vor allem: erst zeigen, dann committen; paketweise arbeiten; offline; Fragen statt raten.
- **Noch nicht programmieren.** Es fehlt das Conquer-Pflichtenheft (siehe „Offene Punkte“). Erster Schritt ist, mit Thomas aus der Projektgrundlage ein Pflichtenheft mit IDs zu erarbeiten, im Stil von `docs/v2-pflichtenheft.md`. Gebaut wird erst nach dessen Freigabe.

## Welches Dokument gilt

1. **`grundlage/LPD-Conquer-Projektgrundlage-2026-12-18-v2.pdf`** – verbindliche Projektgrundlage: Regeln, Spielfeld, Ablauf des Abends, Wertung und Finale, 14 Spielformen, Sterne-Schwellen (Stufe A), Simulationsergebnisse, Online-Test und App, verworfene Ideen, Boards/Bildschirme/Eingabe, offene Punkte. Anhang A: Zielzahlen je Saal-Schnitt Ø 28–45. Anhang B: Finale-Ziele pro Aufnahme.
2. `grundlage/LPD-Conquer-Projektgrundlage-2026-12-18-v2.md` – derselbe Inhalt als Text, zum Lesen und Durchsuchen. Bei Abweichungen gilt das PDF.
3. `entwuerfe/aenderungen-projektgrundlage-2026-12-18.md` – Änderungsentwurf aus dem Regel-Durchgang vom 17./18.12.2026. Ist in die Fassung v2 bereits eingearbeitet und liegt nur zur Nachvollziehbarkeit hier.
4. `simulation/` – Python-Simulationen und Tabellen, mit denen die Regeln und Zielzahlen belegt sind. Beschreibung in `simulation/README.md`.

## Tabellen für die Software

- `simulation/tables_A.json` bzw. `tables_A.csv` – Sterne-Schwellen Stufe A für Saal-Schnitt Ø 28–45, allein (4 Spieler, 12 Aufnahmen) und Bündnis (8 Spieler, 24 Aufnahmen), je Spielform und Ring. Spalten `s1`/`s2`/`s3` = Zielzahl für 1/2/3 Sterne.
- `simulation/tables_test.json` – Schwellen für den Online-Test (1 Spieler, 6 Aufnahmen; Bündnis 2 Spieler), Ø 30–70.
- `simulation/finale_tab.json` – Finale-Ziele Bronze/Silber/Gold.

Hinweis: `boardsim.py` und `boardsim3.py` lesen ihre JSON-Dateien noch über den Pfad `/home/claude/…`; zum Ausführen den Pfad auf diesen Ordner ändern.

## Offene Punkte (Stand 18.12.2026)

Vollständige Liste im Abschnitt „Offene Punkte“ der Projektgrundlage. Für die Software wichtig:

- **Conquer-Pflichtenheft für die Turniersoftware** fehlt noch.
- Vier kleine Regelpunkte klären: Sackgasse, Board-Ausfall, eingeladenes Team erobert eine „Insel“, Zeitnot.
- Neue Regeln vom 17./18.12. in der Abend-Simulation nachrechnen (Single-Hälften, Besitz für beide Bündnispartner, 301 wird im Bündnis 501, Finale-Ziele pro Aufnahme, Extra-Aufnahme pro Spieler).
- Finale-Werte pro Aufnahme für 2er-, 3er- und 6er-Teams prüfen.
- Entwürfe für Board-Monitore und Tablet-Eingaben fehlen noch; die übrigen Entwürfe (großer Monitor, Gebietskarte, Tablet, Turnierleitung) sind noch nicht im Repository.
- `boardsim3.py` bildet noch nicht ab: gleichzeitige Wahl in Wellen, Countdown/Auto-Wahl, Goldenes Ticket, Nachjustieren durch die Turnierleitung.
