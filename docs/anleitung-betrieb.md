# Anleitung Betrieb – Turniersoftware v2

Diese Anleitung wächst mit dem Betriebsteil (P1-02 bis P1-18). Stand 06.12.2026.

## Datenordner (P1-02, E-10)

Alle Daten der v2 liegen in einem festen Ordner auf dem Laptop:

| Was | Ordner |
|---|---|
| v2 (Event-Betrieb, Port 8080) | `C:\LPD\daten-v2` |
| Testumgebung (Port 8081) | `C:\LPD\daten-v2-test` |

Darin liegen die Datenbank `darts.db` (mit `darts.db-wal` und `darts.db-shm`, gehören zusammen) und der Ordner `uploads` (Logos, Welcome-Videos).

**Nicht** einzelne Dateien kopieren oder löschen, solange die v2 läuft. Sicherungen macht die Software selbst (P1-08, kommt noch).

v1 ist davon nicht betroffen. Sie behält ihre Daten im Docker-Volume `lpd-turniersoftware-main_darts-data`.

### Einmaliger Umzug aus dem alten Docker-Volume

Bis zum 06.12.2026 lagen die Daten der v2 in einem Docker-Volume. Der Umzug wird pro Laptop einmal gemacht.

1. Im Repo-Hauptordner der v2 eine PowerShell öffnen.
2. Den Namen des alten Volumes nachsehen:

   ```powershell
   docker volume ls
   ```

   Das Volume endet auf `_darts-data` und gehört **nicht** zu `lpd-turniersoftware-main`, denn das ist die v1.
3. Umzug starten (Beispiel):

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\daten-umziehen.ps1 -Volume lpd-turniersoftware-v2_darts-data -AltesProjekt lpd-turniersoftware-v2
   ```

   `-AltesProjekt` ist der Teil des Volume-Namens vor `_darts-data`.

Das Skript macht Folgendes:

- Es stoppt die v2.
- Es kopiert alles nach `C:\LPD\daten-v2` und vergleicht die Zahl der Dateien.
- Es startet die v2 mit dem neuen Ordner.

Liegt im Zielordner schon eine Datenbank, bricht das Skript ab und überschreibt nichts.

4. Turnierleitung öffnen und prüfen, ob die Events da sind.
5. Das alte Volume bleibt als Sicherung stehen. Erst wenn alles läuft (z. B. nach dem nächsten Event), löschen:

   ```powershell
   docker volume rm <Name des alten Volumes>
   ```

Testumgebung (nur Büro): gleiches Skript mit `-Volume lpd-v2-test_testdaten -Ziel C:\LPD\daten-v2-test -ComposeDatei docker-compose.test.yml -Projekt lpd-v2-test`.
