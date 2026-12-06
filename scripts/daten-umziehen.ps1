# LPD Turniersoftware v2 – Daten aus dem Docker-Volume in den festen Ordner umziehen
# (P1-02, E-10). Einmal pro Laptop ausführen, im Repo-Hauptordner:
#
#   powershell -ExecutionPolicy Bypass -File scripts\daten-umziehen.ps1 -Volume lpd-turniersoftware-v2_darts-data
#
# Ablauf: Container stoppen → Inhalt des Volumes nach C:\LPD\daten-v2 kopieren →
# Dateien und Größe vergleichen → Container mit dem neuen Ordner starten.
# Das alte Volume bleibt als Sicherung stehen (wird NICHT gelöscht).
# v1 (Volume lpd-turniersoftware-main_darts-data) wird nie angefasst.

param(
    # Name des bisherigen Docker-Volumes der v2 (docker volume ls zeigt alle).
    [Parameter(Mandatory = $true)][string]$Volume,
    # Neuer Datenordner (Standard wie in docker-compose.yml).
    [string]$Ziel = "C:\LPD\daten-v2",
    # Compose-Datei und Projektname der v2 (Testumgebung: docker-compose.test.yml / lpd-v2-test).
    [string]$ComposeDatei = "docker-compose.yml",
    [string]$Projekt = "lpd-v2",
    # Altes Docker-Projekt, dessen Container vorher gestoppt werden muss (falls anders benannt).
    [string]$AltesProjekt = "",
    # Vorhandene Daten im Zielordner überschreiben.
    [switch]$Ueberschreiben
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

function Schritt([string]$Text) { Write-Host ""; Write-Host "==> $Text" -ForegroundColor Yellow }

# --- Schutz: v1 nie anfassen ---
$V1Volume = "lpd-turniersoftware-main_darts-data"
if ($Volume -eq $V1Volume) {
    throw "Das ist das Volume der v1 ($V1Volume). Die v1 wird nicht umgezogen und nicht angefasst."
}

Schritt "Prüfe das Volume '$Volume'"
docker volume inspect $Volume | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Volume '$Volume' gibt es nicht. Vorhandene Volumes: docker volume ls" }

Schritt "Prüfe den Zielordner $Ziel"
New-Item -ItemType Directory -Force -Path $Ziel | Out-Null
if ((Test-Path (Join-Path $Ziel "darts.db")) -and -not $Ueberschreiben) {
    throw "In $Ziel liegt schon eine Datenbank. Abbruch, damit nichts überschrieben wird. (Bewusst überschreiben: -Ueberschreiben)"
}

Schritt "Stoppe die v2 (Projekt '$Projekt')"
docker compose -p $Projekt -f $ComposeDatei stop | Out-Null
if ($AltesProjekt) { docker compose -p $AltesProjekt -f $ComposeDatei stop | Out-Null }

Schritt "Kopiere die Daten aus dem Volume nach $Ziel"
$ZielDocker = $Ziel -replace '\\', '/'
docker run --rm -v "${Volume}:/von:ro" -v "${ZielDocker}:/nach" alpine sh -c "cp -a /von/. /nach/"
if ($LASTEXITCODE -ne 0) { throw "Kopieren fehlgeschlagen." }

Schritt "Vergleiche Anzahl und Größe der Dateien"
$von = docker run --rm -v "${Volume}:/d:ro" alpine sh -c "find /d -type f | wc -l; du -sb /d | cut -f1"
$nach = docker run --rm -v "${ZielDocker}:/d:ro" alpine sh -c "find /d -type f | wc -l; du -sb /d | cut -f1"
Write-Host "   Volume:     $($von -join ' Dateien, ') Bytes"
Write-Host "   Zielordner: $($nach -join ' Dateien, ') Bytes"
if ($von[0] -ne $nach[0]) { throw "Anzahl der Dateien stimmt nicht überein – bitte prüfen, die v2 bleibt gestoppt." }
if (-not (Test-Path (Join-Path $Ziel "darts.db"))) { throw "Keine Datenbank im Zielordner – bitte prüfen, die v2 bleibt gestoppt." }

Schritt "Starte die v2 mit dem neuen Datenordner"
if ($Ziel -ne "C:\LPD\daten-v2") { $env:LPD_DATEN = $ZielDocker; $env:LPD_TESTDATEN = $ZielDocker }
docker compose -p $Projekt -f $ComposeDatei up -d --build
if ($LASTEXITCODE -ne 0) { throw "Start fehlgeschlagen." }

Write-Host ""
Write-Host "Fertig. Die Daten liegen jetzt in $Ziel." -ForegroundColor Green
Write-Host "Das alte Volume '$Volume' bleibt als Sicherung stehen. Löschen erst, wenn alles läuft:"
Write-Host "   docker volume rm $Volume"
