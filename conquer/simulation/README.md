# LPD Conquer – Simulationsdateien (Stand 18.12.2026)

Python 3 mit numpy. Alle Skripte im selben Ordner starten (z. B. `python3 boardsim3.py` bzw. die unten genannten Aufrufe). Einige ältere Skripte erwarten `/home/claude/...` als Pfad; dann den Pfad in der Datei auf den eigenen Ordner ändern.

## Grundlage
- `board.py` – Dartscheibe (Geometrie, Felder) und Wurfmodell: Pfeile streuen normalverteilt um den Zielpunkt.
- `games.py` – alle 14 Spielformen, Umrechnung Average ↔ Streuung, Spieler erzeugen (Ø des Saals, Streuung 5).
- `calib.py` – Kalibrierung Streuung → Average pro Aufnahme.

## Sterne-Schwellen
- `tables.py` → `tables_A.json` / `tables_A.csv` – Zielzahlen Stufe A für Saal-Schnitt Ø 28–45, allein (4 Spieler, 12 Aufnahmen) und Bündnis (8 Spieler, 24 Aufnahmen), je Ring. Spalten: avg, mode (solo/bund), key, form, ring, s1/s2/s3 (Zielzahl für 1/2/3 Sterne), q1/q2/q3 (erreichte Quote in %).
- `tables_test.py` → `tables_test.json` – Zielzahlen für das Online-Testformat (1 Spieler, 6 Aufnahmen; Bündnis 2 Spieler), Ø 30–70.
- `thresholds.py`, `run.py`, `ttt_search.py`, `ctb2.py` – frühere Zwischenschritte (Quoten, Tic-Tac-Toe-Anordnung, Close the Board).

## Abend-Simulation
- `boardsim.py` – erste Abend-Simulation (feste Bündnisse ab Runde 3), Bull ×6.
- `evening2.py` – dazu Finale „Sturm aufs Bull“ mit `finale_tab.json`.
- `finale.py` → `finale_tab.json` – Finale-Ziele Bronze/Silber/Gold je gemessenem Saal-Schnitt und Teamzahl.
- `boardsim3.py` – aktuelle Simulation mit freiwilligen Bündnissen und aktuellem Regelstand (Ringverteilung, Bull immer 501, Bull-Partner ohne erobertes Bull, Schutzregel, Wahlreihenfolge `fair_order=True`).
- `run3.py` → `run3.json` – Szenarien „fast immer Bündnis“ bis „fast immer allein“, 6/8/12 Teams, Einzelgänger-Mix.
- `bullval.py`, `variant.py`, `evening.py` – Vergleiche aus der Diskussion (Bull-Wert, Nachbarschaft im Triple-Ring).

Noch nicht abgebildet in `boardsim3.py`: gleichzeitige Wahl in Wellen, Countdown/Auto-Wahl, Goldenes Ticket, Nachjustieren durch die Turnierleitung.
