# CLAUDE.md – Turniersoftware Let's Play Darts (Stand 01.12.2026)

> Claude Code liest diese Datei bei jedem Start.

## Projekt
Turniersoftware für Dart-Events von Let's Play Darts: Turnierleitung (Laptop), Tablets an den Boards (Eingabe und in Stufe 1 alle Anzeigen am Board), Board-Monitore (erst ab Stufe 2: 2 × 27" hochkant pro Board), Leinwand (43"-TV quer, Ersatz Beamer). Stufen siehe Pflichtenheft, Abschnitt „Stufen“. Läuft per Docker auf einem Windows-Laptop, **komplett offline** im eigenen Event-Netz (Laptop fest auf 192.168.0.10:8080).

## Verbindliche Unterlagen
**Gültige Fassung aller Unterlagen ist der Ordner `docs/` (und diese Datei) auf Branch `v2` im GitHub-Repo `ThomasTyka/lpd-turniersoftware`.** Kopien an anderen Orten (Claude-Projekt, Büro-PC, Google Drive) sind nur Abzüge; Änderungen kommen als Entwurf und werden hier nach Freigabe übernommen.

- `docs/UEBERGABE.md` – Übergabe aus den Claude-Projekt-Chats (Stand 01.12.2026).
- `docs/v2-pflichtenheft.md` – **maßgeblich** für alles, was in v2 gebaut wird (IDs P1-01 …).
- `docs/v2-status.md` – Status jedes Pflichtenheft-Punkts (offen / erledigt / abweichend + Begründung). Nach jedem Arbeitsschritt aktualisieren.
- `docs/v2-ist-stand.md` – Bestandsaufnahme (erstellt 15.11.2026, P1-01).
- `docs/assets/` – freigegebene Videos, Logos, PDF-Muster, Render-Skripte.

## Arbeitsregeln (nicht verhandelbar)
1. **Erst zeigen, dann committen.** Vor jeder Änderung Plan bzw. Diff zeigen. Committen, pushen oder ausliefern nur nach ausdrücklicher Freigabe durch Thomas – auch bei kleinen Änderungen.
2. Nur auf Branch **`v2`** arbeiten. `v1` (Tag/Branch) nie verändern.
3. **Paketweise** arbeiten. Claude darf Reihenfolge und Zuschnitt der Pakete festlegen (Entscheidung 28.11.2026); der Plan wird vorher gezeigt und von Thomas freigegeben. Keine „Nebenbei“-Features.
4. Unklar? **Fragen statt raten.** Abweichungen vom Pflichtenheft nur nach Rücksprache; Entscheidung im Pflichtenheft nachtragen.
5. Am Ende jedes Pakets: jeden Punkt des Pakets gegen den Code prüfen, `docs/v2-status.md` aktualisieren, Abnahme-Checkliste für Thomas ausgeben.
6. **Offline:** keine CDN-Links, keine Online-Schriften, keine externen Dienste zur Laufzeit. Barlow Condensed, Videos und Logos lokal.
7. Spielstand nur auf dem Server; jede Eingabe sofort dauerhaft speichern; Clients verbinden sich ohne Zeitlimit neu.
8. Spielart (Highscore/501) und Teams im Datenmodell vorsehen, in v2 aber nicht bauen.
9. Funktionen aus v1, die dem Pflichtenheft widersprechen, dürfen in v2 angepasst oder entfernt werden. Sie stehen im Plan des Schritts als Liste „entfernt / geändert“ und werden mit dem Plan freigegeben (E-34). Alles andere bleibt.
10. Antworten und Texte in der Oberfläche auf **Deutsch**; Rundennamen der K.O.-Phase englisch (Round of 16, Quarter-Final, Semi-Final, 3rd Place, Final).

## Design-Kurzfassung
Dunkel, Chrom-Titel, Gold #f4c52d für „jetzt dran/wichtig“, LPD-Streifen Grün #0b5a1e · Gold #f4ad00 · Rot #d0103a, Barlow Condensed, 8° Neigung. Hauptbuttons gold mit dunkler Schrift (keine grünen Buttons). Kundenlogo immer auf heller Fläche. Details: Pflichtenheft Abschnitt 1.

## Geräte
- Tablets: Lenovo Tab M10 3rd Gen (TB328FU), 10,1", 1920 × 1200, hochkant, Layout-Basis 800 × 1280, ca. 40 Stück. Vollbild ohne Adresszeile: **noch offen** (Fully Kiosk abgelehnt, eigene App zu aufwendig, QR hat nicht geklappt) – Vorschläge erst mit Thomas besprechen.
- Board-Monitore (Stufe 2): 2 × 27" hochkant pro Board, je ein Xiaomi TV Stick 4K Gen 2 (`?rotate=cw` / `?rotate=ccw`); vor Stufe 2 neu abzustimmen (Pflichtenheft „Offene Punkte vor Stufe 2“).
- Leinwand: 43"-TV quer, 1920 × 1080; Ersatz bei großen Events: Beamer (Einstellung „Ausgabe: TV / Beamer“, P4-40).
