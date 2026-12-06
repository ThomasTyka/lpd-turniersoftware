# Anleitung Betrieb – Turniersoftware v2

Diese Anleitung wächst mit dem Betriebsteil (P1-02 bis P1-17). Stand 06.12.2026.

**Neuer Event-Laptop?** Zuerst die Checkliste ganz unten unter „Event-Laptop einrichten“ abarbeiten.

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

### Nach dem Event: Ergebnisse ins Büro (P1-07)

1. Nach dem Finale in der Event-Ansicht, Reiter „Event“, auf **„Ergebnisse in Event-Ordner speichern“** klicken.
   - Die Datei `JJJJ-MM-TT_Eventname_Ergebnis.lpdevent` mit allen Spielständen landet im Event-Ordner.
   - Drive lädt sie hoch, sobald der Laptop wieder online ist. Am Event braucht es kein Internet.
2. **Im Büro:** Die Datei steht unter „Im Event-Ordner“ mit dem Hinweis **„mit Ergebnissen“**.
   - **„Laden“** holt das komplette Event mit Rangliste, Turnierbaum und allen Spielen auf den Büro-PC.
   - Dort **„Kunden-PDF“** öffnen und als PDF speichern, für die Rechnung.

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

## Netzwerk und Autostart (P1-02, P1-03)

Die Turnierleitung und alle Geräte erreichen den Laptop immer unter **`http://192.168.0.10:8080`**. Am Laptop selbst gilt `http://localhost:8080`, das braucht man für den Event-Ordner (P1-05/06).

### Feste IP 192.168.0.10

Der Laptop braucht im Event-Netz immer dieselbe Adresse. Dafür gibt es zwei Wege, einer reicht.

**A. Im Router reservieren (empfohlen):**
1. In der Oberfläche des Event-Routers die DHCP-Einstellungen öffnen.
2. Dem Laptop, erkennbar am Namen oder an der MAC-Adresse, fest **192.168.0.10** zuweisen.
3. Gilt für WLAN und Kabel getrennt. Also für den Adapter einrichten, mit dem der Laptop am Event verbunden ist.

**B. Am Laptop fest einstellen:**
1. **Einstellungen**, dann **Netzwerk und Internet**, dann WLAN bzw. Ethernet, dann das Event-Netz, dann **IP-Zuweisung bearbeiten**, dann **Manuell**, dann **IPv4 ein**.
2. Eintragen:
   - IP-Adresse **192.168.0.10**
   - Subnetzmaske **255.255.255.0**
   - Gateway und DNS: die Adresse des Event-Routers (meist 192.168.0.1)
3. Die Einstellung gilt nur für dieses Netz. Im Büro- oder Heimnetz bleibt alles automatisch.

Prüfen: Auf einem Tablet im Event-Netz `http://192.168.0.10:8080` öffnen. Dort muss die Turnierleitung bzw. die Tablet-Ansicht erscheinen.

### Netzwerkprofil und Firewall

1. Das Event-Netz auf **Privat** stellen: **Einstellungen**, dann **Netzwerk und Internet**, dann das Netz, dann **Netzwerkprofiltyp: Privates Netzwerk**.
2. Port 8080 freigeben. Dazu einmal eine **PowerShell als Administrator** öffnen:

   ```powershell
   New-NetFirewallRule -DisplayName "LPD Turniersoftware 8080" -Direction Inbound -Protocol TCP -LocalPort 8080 -Action Allow -Profile Private
   ```

   Die Regel gilt für v1 und v2, beide nutzen Port 8080. Docker Desktop legt oft selbst eine Regel an, diese hier sorgt aber sicher dafür.

### Nach einem Neustart läuft alles von selbst

1. **Docker Desktop startet mit Windows:**
   - Docker Desktop öffnen, dann **Settings**, dann **General**.
   - Den Haken bei **„Start Docker Desktop when you sign in to your computer“** setzen.
2. **Die zuletzt gewählte Version startet mit Docker.** Das ist eingebaut: `restart: unless-stopped`. Die mit dem Desktop-Symbol gestoppte Version bleibt aus.
3. **Backup-Helfer und Update-Helfer** starten bei der Anmeldung (siehe die Abschnitte Backup und Updates).
4. **Docker startet erst nach der Windows-Anmeldung.** Soll der Laptop ohne Eingabe durchstarten, die automatische Anmeldung des Event-Benutzers einrichten:
   - `Win + R`, dann `netplwiz`.
   - Den Haken bei „Benutzer müssen Benutzernamen und Kennwort eingeben“ entfernen. Ist der Punkt nicht da, vorher unter **Einstellungen**, dann **Konten**, dann **Anmeldeoptionen** „Nur Windows Hello-Anmeldung zulassen“ ausschalten.

Prüfen (Abnahme P1-02): Laptop neu starten, nichts anfassen. Nach ein bis zwei Minuten ist `http://192.168.0.10:8080` erreichbar, und die Daten sind da.

## Tablet-App „LPD Turnier“ (P1-35, P1-36, E-42)

Die Tablets an den Boards laufen mit der eigenen App **„LPD Turnier“**:

- Sie zeigt nur die Tablet-Ansicht vom Laptop (`http://192.168.0.10:8080/?tablet=current`).
- Dauerhaft Vollbild und fest hochkant. Der Bildschirm bleibt an.
- Sie startet mit dem Tablet.
- Ohne Verbindung zeigt sie „Verbinde …“ und verbindet sich von selbst.

### App bauen (Büro)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\android-app-bauen.ps1
```

- Das App-Paket landet in `frontend\public\app\` und kommt mit der nächsten Update-Datei (P1-17) auf die Laptops.
- Beim ersten Mal entstehen Signatur und App-Schlüssel in **`C:\LPD\android-signatur\`**.
- **Diesen Ordner sichern!** Ohne denselben Signatur-Schlüssel lassen sich App-Updates nicht installieren. Die App müsste dann auf jedem Tablet neu installiert werden.
- Bei Änderungen an der App in `android\app\build.gradle.kts` die `versionCode` um 1 erhöhen. Nur dann bieten die Tablets das Update an.

### Einmalig pro Tablet einrichten (ca. 5 Minuten)

1. Tablet ins Event-WLAN bringen und sicherstellen, dass der Laptop läuft.
2. In Chrome **`http://192.168.0.10:8080/app/lpd-turnier.apk`** öffnen, das App-Paket herunterladen und öffnen.
   - Android fragt einmal: „Aus dieser Quelle zulassen“ für Chrome einschalten.
   - Dann **Installieren**.
3. Die **Home-Taste** (bzw. von unten wischen) drücken. Android fragt nach dem Startbildschirm: **„LPD Turnier“ → „Immer“**.
4. Die App öffnet sich im Vollbild und zeigt „Welches Board?“. Danach startet sie bei jedem Einschalten von selbst.
5. Optional in den Android-Einstellungen:
   - Bildschirm-Timeout auf das Maximum stellen. Die App hält den Bildschirm ohnehin an, solange sie läuft.
   - Automatische Updates des Play Store ausschalten.

### Verstecktes Menü

Im Ladebildschirm „Verbinde …“ **5× schnell auf das Logo** tippen:

- **Event-Adresse verwenden:** `192.168.0.10:8080`, der Normalfall.
- **Test-Adresse eingeben:** z. B. `192.168.1.71:8081` für den Büro-Testaufbau.
- **Android-Einstellungen öffnen:** der Ausweg. Den Startbildschirm zurückstellen geht unter **Einstellungen → Apps → Standard-Apps → Startbildschirm-App**.

### App-Update (P1-36)

- Liegt auf dem Laptop eine neuere App, fragt das Tablet beim Start **„Update installieren?“**.
- Dann **Installieren** tippen. Android verlangt danach noch einmal **„Installieren“**.
- Beim ersten Update fragt Android einmal nach „Aus dieser Quelle zulassen“ für LPD Turnier. Einschalten und zurück.
- Kein Internet nötig.

### App-Schlüssel (E-42)

Nur Geräte mit der App bekommen ein Board und dürfen Würfe eintragen, wenn der Schlüssel eingeschaltet ist. Ein Handy im Browser bekommt dann kein Board.

- **Einschalten:** In `docker\.env` jedes Laptops die Zeile `App__Key=<Schlüssel>` eintragen und die Software neu starten.
  - Den Schlüssel zeigt das Bau-Skript beim ersten Lauf an.
  - Er steht auch in `C:\LPD\android-signatur\signatur.properties` als `lpdAppKey`.
- **Ausgeschaltet** (Zeile fehlt): Auch Tablets mit Chrome funktionieren wie bisher. Das ist gut zum Testen und für den Übergang.

## Event-Laptop einrichten (Checkliste)

Einmal pro Laptop, in dieser Reihenfolge. Zuerst am Büro-Testaufbau, am Event-Laptop erst danach (P1-16).

1. **Docker Desktop installieren.** Autostart einschalten (siehe „Nach einem Neustart läuft alles von selbst“).
2. **v2 installieren:** siehe „Erstinstallation auf einem neuen Laptop“ unter Updates. Dazu gehört `docker\.env` von einem eingerichteten Laptop.
3. **Daten:** Läuft auf dem Laptop schon eine ältere v2 mit Docker-Volume, einmal „Daten umziehen“ (oben).
4. **Google Drive für Desktop** mit dem Event-Konto anmelden. Ordner `LPD Events` und `Updates` sind sichtbar unter `G:\Meine Ablage`.
5. **Helfer automatisch starten:** Update-Helfer und Backup-Helfer (`schtasks …`, siehe dort).
6. **Stick als `L:`** einrichten (Backup).
7. **Desktop-Symbole** „LPD alt starten“ / „LPD neu starten“ anlegen (`-V1Ordner` = Ordner der v1).
8. **Netzwerk:** feste IP 192.168.0.10, Netz „Privat“, Firewall-Regel für Port 8080.
9. **Automatische Anmeldung** einrichten (`netplwiz`).
10. **App-Schlüssel** (E-42) in `docker\.env` eintragen, sobald alle Tablets die App haben.
11. **Turnierleitung** in Chrome unter `http://localhost:8080` öffnen. Dort:
    - Anmelden.
    - **Event-Ordner wählen** (`G:\Meine Ablage\LPD Events`) und Zugriff „bei jedem Besuch“ erlauben.
    - Seitenleiste prüfen: Backup grün und „Installiert: v2.X.Y“.
12. **Probe:**
    - Laptop neu starten, die Turnierleitung kommt von selbst.
    - Ein Tablet verbindet sich über `http://192.168.0.10:8080/?tablet=current`.
    - Einmal mit den Desktop-Symbolen umschalten.

