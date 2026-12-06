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

## Backup auf den USB-Stick (P1-08, E-11, E-44, E-54)

Die Software sichert nach jeder Änderung, höchstens alle 30 Sekunden, in `C:\LPD\daten-v2\backup` und behält dort die letzten 10 Stände. Der **Backup-Helfer** kopiert sie zusammen mit Logos und Welcome-Videos alle 5 Sekunden auf den Stick:

```
L:\LPD-Backup\<Rechnername>\darts-JJJJMMTT-HHMMSS.db   (die letzten 10)
L:\LPD-Backup\<Rechnername>\uploads\…
```

Jeder Laptop schreibt in seinen eigenen Ordner. Startet der Ersatzlaptop mit dem Stick, überschreibt er nichts vom Event-Laptop.

### Einmalig pro Laptop: Stick als `L:` (E-11)

1. Stick einstecken.
2. Rechtsklick auf Start und **Datenträgerverwaltung** öffnen.
3. Rechtsklick auf den Stick, dann **„Laufwerkbuchstaben und -pfade ändern …“**, dann **Ändern**, dann **L** wählen.
4. Windows merkt sich das für diesen Stick. Das wird auf jedem Laptop einmal gemacht, mit jedem Stick.

### Einmalig pro Laptop: Backup-Helfer automatisch starten

In einer PowerShell den Ordner der v2 einsetzen und ausführen:

```powershell
schtasks /Create /TN "LPD Backup-Helfer" /SC ONLOGON /RL LIMITED /F /TR "powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File <v2-Ordner>\scripts\backup-stick.ps1"
```

Ab der nächsten Anmeldung läuft er unsichtbar im Hintergrund. Sofort starten:

```powershell
schtasks /Run /TN "LPD Backup-Helfer"
```

### Am Event

Oben in der Seitenleiste der Turnierleitung steht der Backup-Stand:

- **Grün:** „Backup 21:43 · Stick L:“, alles gut.
- **Rot:** „Backup fehlt“ mit Grund, zum Beispiel „Stick L: fehlt“ oder „Backup-Helfer läuft nicht“. Dann Stick prüfen bzw. den Helfer starten (`schtasks /Run …`).

### Event-Laptop fällt aus: Backup laden (E-44)

Es ist nie mehr als ein Laptop gleichzeitig an (E-27).

1. Event-Laptop aus. Stick in den Ersatzlaptop stecken und den Ersatzlaptop starten. Er ist gleich eingerichtet: feste IP, gleiche v2-Version.
2. Turnierleitung öffnen. Ganz unten in der Eventliste steht **„Backup vom Stick“** mit dem Stand des Event-Laptops (Rechnername, Uhrzeit).
3. **„Backup laden“** klicken und bestätigen.
   - Alle Daten des Ersatzlaptops werden durch den Stand vom Stick ersetzt: Events, Spiele, Logos, Videos und Tablet-Zuordnungen.
   - Nach etwa 10 Sekunden steht dort „Backup geladen“.
4. Die Tablets verbinden sich von selbst neu und spielen weiter.

## LPD alt und LPD neu nebeneinander (P1-14, P1-15, E-55)

v1 und v2 liegen getrennt auf dem Laptop. Beide laufen auf Port 8080 und 192.168.0.10, aber **immer nur eine**. Die Tablets brauchen keine Änderung.

| | Ordner | Daten |
|---|---|---|
| LPD alt (v1) | bisheriger Ordner der v1 | Docker-Volume der v1 (bleibt, wie es ist) |
| LPD neu (v2) | z. B. `C:\LPD\v2` | `C:\LPD\daten-v2` |

### Einmalig pro Laptop: Desktop-Symbole anlegen

Im Ordner der v2 eine PowerShell öffnen, den Ordner der v1 einsetzen und ausführen:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\desktop-symbole-anlegen.ps1 -V1Ordner "<Ordner der v1>"
```

Auf dem Desktop erscheinen **„LPD alt starten“** (graues „v1“) und **„LPD neu starten“** (goldenes „v2“). An der v1 selbst wird nichts verändert.

### Umschalten

Doppelklick auf das gewünschte Symbol. Ein kleines Fenster zeigt die Schritte:

1. Docker prüfen. Ist Docker aus, wird Docker Desktop gestartet.
2. Die andere Version stoppen. Sie bleibt auch nach einem Neustart des Laptops aus.
3. Die gewählte Version starten und warten, bis die Turnierleitung antwortet.
4. Die Turnierleitung im Browser öffnen. Das Fenster zeigt groß, welche Version läuft, z. B. „LPD NEU (v2) läuft“.

Das dauert normalerweise unter 10 Sekunden, beim allerersten Start der v2 länger, weil sie dann einmal gebaut wird. Die Tablets verbinden sich danach von selbst neu.

Bei einem Fehler, zum Beispiel wenn der Ordner nicht gefunden wird oder der Port belegt ist, bleibt das Fenster mit einer Meldung offen.

Woran man die Version erkennt: Die v2 zeigt in der Turnierleitung groß das goldene **„v2“**. Die v1 hat das nicht.

## Updates (P1-17, E-56)

Event-Laptops bekommen neue Versionen nur als **freigegebene Update-Datei** über den Event-Drive. Es gibt kein GitHub auf den Laptops und kein Bauen auf dem Laptop.

### Version freigeben (Büro)

1. Thomas sagt, welcher Stand als Version freigegeben wird, z. B. „v2.1.0 freigeben“.
2. Im Ordner der v2 im Büro wird gebaut:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\update-datei-erstellen.ps1 -Version v2.1.0
   ```

   Das ergibt **`G:\Meine Ablage\Updates\LPD-v2.1.0.lpdupdate`**. Die Datei ist etwa 150 MB groß und enthält das fertige Programm, die Skripte und eine Prüfsumme. Eine Nummer, die es schon gibt, wird nie überschrieben.
3. Drive lädt die Datei hoch. Fertig.

### Update am Event-Laptop

1. Den Laptop kurz ins Internet bringen und warten, bis Drive den Ordner „Updates“ abgeglichen hat.
2. In der Turnierleitung unten links auf **„Nach Update suchen“** klicken. Dort steht dann z. B. „Installiert: v2.0.0 · Verfügbar: v2.1.0“.
3. **„v2.1.0 installieren“** klicken.
   - Die Datei wird geprüft, das Programm geladen und die Software neu gestartet.
   - Nach etwa einer Minute lädt die Turnierleitung neu und zeigt „Installiert: v2.1.0“.
   - Daten, Logos, Videos und Zugangsdaten bleiben unberührt. Die vorherige Version bleibt als Rückfall in Docker.
4. Ist die Datei noch nicht ganz von Drive geladen, kommt „Die Update-Datei ist unvollständig …“. Dann kurz warten und noch einmal versuchen.

### Einmalig pro Laptop: Update-Helfer automatisch starten

```powershell
schtasks /Create /TN "LPD Update-Helfer" /SC ONLOGON /RL LIMITED /F /TR "powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File <v2-Ordner>\scripts\update-watcher.ps1"
```

```powershell
schtasks /Run /TN "LPD Update-Helfer"
```

### Erstinstallation auf einem neuen Laptop

1. Die neueste Update-Datei aus `G:\Meine Ablage\Updates` nach `C:\LPD\v2` kopieren, in `.zip` umbenennen und dort entpacken.
2. `docker\.env` (Zugangsdaten) von einem eingerichteten Laptop nach `C:\LPD\v2\docker\` kopieren. Alle Laptops haben die gleichen Zugangsdaten (E-44).
3. In `C:\LPD\v2` eine PowerShell öffnen und installieren:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\update-watcher.ps1 -Datei "G:\Meine Ablage\Updates\LPD-v2.1.0.lpdupdate"
   ```

4. Danach einrichten wie oben beschrieben:
   - Update-Helfer und Backup-Helfer automatisch starten,
   - Stick als `L:` einrichten,
   - Desktop-Symbole anlegen,
   - in der Turnierleitung den Event-Ordner wählen.

