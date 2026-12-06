# docs/assets – Referenzmaterial

Freigegebene Vorlagen und Muster (Referenz, nicht von der Software ausgeliefert).
Dateien, die die Software zur Laufzeit braucht (Clips, Siegersheet-Videos, Welcome-Video, Schrift), liegen unter `frontend/public/media/` bzw. `frontend/public/fonts/` und werden per **Git LFS** versioniert (E-14).

Vorhanden:

| Datei | Zweck |
|---|---|
| `LPD-Tablet-Spiel-final.html` / `.png` | **Verbindliche Vorlage** Tablet im Spiel (P2-01 bis P2-05), 6 und 10 Spieler, Stand 01.12.2026. Ohne Schnellwahl-Zeile, EINTRAGEN gold, KORRIGIEREN grau/silber. Schrift in der Vorschau nur Ersatz (Barlow Condensed lokal einbinden). |
| `LPD-Tablet-Ablauf-final.html` / `.png` | **Verbindliche Vorlage** Tablet: Neues Spiel (P2-06, P2-07), Korrigieren (P2-09), Siegerehrung (P2-12, P2-13), Spiel abbrechen (P2-11). Stand 01.12.2026, freigegeben 02.12.2026. Keine grünen Knöpfe; Abbruch löscht das Spiel komplett. |
| `frontend/public/media/LPD-Clip-100plus-v8-nur-Effekte-1080x1920.mp4` | Highscore-Clip 100–179 (P2-20/21), 2,0 s, 1080 × 1920, 30 fps, ohne Ton, 1,9 MB. Geliefert 05.12.2026. |
| `frontend/public/media/LPD-Clip-180-v2-nur-Effekte-1080x1920.mp4` | Clip 180 (P2-20/21), 3,0 s, 1080 × 1920, 30 fps, ohne Ton, 3,7 MB. Enthält die drei Flights selbst (fliegen nacheinander ein, Zähler 60 → 120 → 180), Einschlag bei ca. 1,2 s. Geliefert 05.12.2026. |
| `Darts-Night-2026_Ihr-Abend.pdf` | **Freigegebenes Muster** Kunden-PDF (P6-10 bis P6-13). Geliefert 06.12.2026. |
| `Kunden-PDF-Muster-gen.py` | Skript, mit dem das Muster erzeugt wurde – Aufbau und Formulierungen für `frontend/src/ReportView.tsx`. |
| `Siegersheet-render_v3.py` | Render-Skript Siegersheet v3 (mit Text, Vorschau). |
| `Siegersheet-render_v3-ohne-Text.py` | Fassung ohne Text/Logos für die Software (P6-05), Podest-Ziffern in Barlow. Ergebnis: `frontend/public/media/LPD-Siegersheet-Leinwand-ohne-Text-v3.mp4`. |
| `lpd-hell.png` / `lpd-dunkel.png` | LPD-Logo für dunklen / hellen Grund (D-04), auch unter `frontend/src/assets/`. |
| `emo-claim.png` | Schriftzug „Emotions for all“ (P6-11), auch unter `frontend/src/assets/`. |

Erwartet (Bereitstellung durch Thomas):

| Datei | Zweck | Ablage |
|---|---|---|
| `LPD-Siegersheet-Leinwand-Vorschau-v3.mp4` | Vorschau Siegersheet quer (P6-05) | nicht im Repo (Desktop „LPD-v2-Unterlagen“, je ca. 5 MB) – nur Vorschau |
| `LPD-Siegersheet-Leinwand-zwei-Dritte-v3.mp4` | Vorschau quer, zwei Dritte | nicht im Repo (Desktop „LPD-v2-Unterlagen“, je ca. 5 MB) – nur Vorschau |
| `LPD-Siegersheet-Monitor-hochkant-v3.mp4` | Vorschau hochkant | nicht im Repo (Desktop „LPD-v2-Unterlagen“, je ca. 5 MB) – nur Vorschau |
| `LPD-Siegersheet-Monitor-hochkant-zwei-Dritte-v3.mp4` | Vorschau hochkant, zwei Dritte | nicht im Repo (Desktop „LPD-v2-Unterlagen“, je ca. 5 MB) – nur Vorschau |
| Welcome-Video (Vorbild) | P4-30 | `docs/assets/` |
| Barlow Condensed (Schriftdateien) | D-02, G-04 | `frontend/public/fonts/` |
