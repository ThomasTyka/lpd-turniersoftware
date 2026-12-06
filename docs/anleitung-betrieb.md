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

## Events bereitstellen und laden (P1-05, P1-06, E-12)

Events werden zu Hause vorbereitet und als **eine Datei** über Google Drive auf die Event-Laptops gebracht. Jeder Laptop kann jedes Event laden.

### Einmalig pro Rechner: Event-Ordner wählen

1. Turnierleitung in **Chrome** (oder Edge) direkt am Rechner öffnen (`http://localhost:8080`).
2. In der Eventliste im Bereich **„Im Event-Ordner“** auf **„Event-Ordner wählen“** klicken.
3. Den Drive-Ordner **`G:\Meine Ablage\LPD Events`** auswählen und Chrome den Zugriff erlauben.
   - Am besten „Bei jedem Besuch erlauben“ wählen.
   - Sonst fragt Chrome nach jedem Neustart einmal nach. Dann einfach „Zugriff erlauben“ klicken.

### Event bereitstellen (zu Hause)

1. Event öffnen, Reiter **„Event“**.
2. **„In Event-Ordner exportieren“** klicken.
   - Die Datei `JJJJ-MM-TT_Eventname.lpdevent` landet im Ordner, und Drive lädt sie hoch.
   - Darüber steht der Stand (Datum, Uhrzeit).
3. Bei Änderungen (z. B. Nachmeldungen) einfach noch einmal exportieren. Die Datei wird ersetzt.

In der Datei stecken Einstellungen, Turnier, Spieler, Teams, Boards, Leinwand-Einstellungen, Logo und Welcome-Video, aber keine Spielstände.

### Event am Laptop laden

1. Den Laptop kurz ins Internet bringen, damit Drive die Dateien holt.
2. In der Eventliste zeigt **„Im Event-Ordner“** alle Event-Dateien mit „Stand der Datei“. Daneben steht, wie es auf dem Laptop aussieht:
   - „Noch nicht geladen“
   - „Geladen, gleicher Stand“
   - „Neuerer Stand in der Datei“
   - „Laptop hat neueren Stand“
3. **„Laden“** bzw. **„Aktualisieren“** klicken.
   - Gibt es das Event schon, kommt eine Rückfrage.
   - Wurden auf dem Laptop schon Spiele gespielt, warnt sie deutlich: Die Spiele gehen beim Überschreiben verloren.
   - Status (aktiv usw.) und gekoppelte Tablets bleiben erhalten.
4. Ein neu geladenes Event steht unter „In Vorbereitung“. Aktivieren wie gewohnt über „Status ändern“.

Ist der Ordner nicht erreichbar (Drive läuft nicht), steht dort ein Hinweis. Die Turnierleitung läuft trotzdem normal.

