# LPD Turniersoftware v2 – Backup-Helfer für den USB-Stick (P1-08, E-11, E-44)
#
# Läuft direkt unter Windows (nicht in Docker), still im Hintergrund ab der
# Anmeldung (Aufgabenplanung, siehe docs/anleitung-betrieb.md). Die Software
# legt ihre Sicherungen in <Datenordner>\backup ab; dieses Skript kopiert sie
# alle 5 s auf den Stick L:, zusammen mit Logos und Welcome-Videos.
#
#   L:\LPD-Backup\<Rechnername>\darts-JJJJMMTT-HHMMSS.db   (die letzten 10)
#   L:\LPD-Backup\<Rechnername>\uploads\...                 (Logos, Videos)
#
# Jeder Laptop schreibt in seinen eigenen Ordner – ein Ersatzlaptop, der mit
# dem Stick startet, überschreibt nie die Sicherung des Event-Laptops.
# „Backup laden“ in der Turnierleitung legt restore-request.json ab; dieses
# Skript holt dann Dateien und Datenbank vom Stick, die Software übernimmt sie.
# Rückmeldung an die Turnierleitung: <Datenordner>\backup\stick.json.

param(
    [string]$Daten = "C:\LPD\daten-v2",
    [string]$Stick = "L:\",
    [int]$IntervallSekunden = 5,
    # Nur einmal durchlaufen (zum Testen).
    [switch]$Einmal
)

$ErrorActionPreference = "Stop"
$BackupDir = Join-Path $Daten "backup"
$Uploads = Join-Path $Daten "uploads"
$Rechner = $env:COMPUTERNAME
$Behalten = 10
$Utf8 = New-Object System.Text.UTF8Encoding $false
$script:LetzteKopie = $null

function Write-Json([string]$Pfad, $Wert) {
    $tmp = "$Pfad.tmp"
    [System.IO.File]::WriteAllText($tmp, ($Wert | ConvertTo-Json -Depth 5), $Utf8)
    Move-Item -Force $tmp $Pfad
}

function Zeit-Aus-Name([string]$Name) {
    $teil = [System.IO.Path]::GetFileNameWithoutExtension($Name).Replace("darts-", "")
    $t = [datetime]::ParseExact($teil, "yyyyMMdd-HHmmss", [Globalization.CultureInfo]::InvariantCulture,
        [Globalization.DateTimeStyles]::AssumeUniversal -bor [Globalization.DateTimeStyles]::AdjustToUniversal)
    return $t.ToString("o")
}

function Kopiere-Datei([string]$Von, [string]$Nach) {
    $tmp = "$Nach.tmp"
    Copy-Item -Force $Von $tmp
    Move-Item -Force $tmp $Nach
}

function Robocopy-Ordner([string]$Von, [string]$Nach) {
    if (-not (Test-Path $Von)) { return }
    robocopy $Von $Nach /E /XO /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if ($LASTEXITCODE -ge 8) { throw "Kopieren von $Von nach $Nach fehlgeschlagen (robocopy $LASTEXITCODE)." }
    $global:LASTEXITCODE = 0
}

function Stick-Staende([string]$Wurzel) {
    $liste = @()
    if (-not (Test-Path $Wurzel)) { return ,$liste }
    foreach ($ordner in Get-ChildItem -Directory $Wurzel) {
        $neueste = Get-ChildItem -File (Join-Path $ordner.FullName "darts-*.db") -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First 1
        if ($neueste) {
            $liste += [ordered]@{ computer = $ordner.Name; file = $neueste.Name; at = (Zeit-Aus-Name $neueste.Name); size = $neueste.Length }
        }
    }
    return ,$liste
}

function Durchlauf {
    New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
    $status = [ordered]@{ state = "missing"; at = (Get-Date).ToUniversalTime().ToString("o"); lastCopyAt = $script:LetzteKopie;
        drive = $Stick.TrimEnd('\'); computer = $Rechner; message = "Stick $($Stick.TrimEnd('\')) fehlt"; available = @() }
    try {
        if (Test-Path $Stick) {
            $wurzel = Join-Path $Stick "LPD-Backup"
            $ziel = Join-Path $wurzel $Rechner
            New-Item -ItemType Directory -Force -Path $ziel | Out-Null

            # Neue Stände der Software auf den Stick (die letzten 10 behalten).
            $lokal = @(Get-ChildItem -File (Join-Path $BackupDir "darts-*.db") -ErrorAction SilentlyContinue | Sort-Object Name -Descending | Select-Object -First $Behalten)
            foreach ($f in $lokal) {
                $nach = Join-Path $ziel $f.Name
                if (-not (Test-Path $nach)) { Kopiere-Datei $f.FullName $nach }
            }
            Get-ChildItem -File (Join-Path $ziel "darts-*.db") | Sort-Object Name -Descending | Select-Object -Skip $Behalten | Remove-Item -Force
            Robocopy-Ordner $Uploads (Join-Path $ziel "uploads")
            if ($lokal.Count -gt 0 -and (Test-Path (Join-Path $ziel $lokal[0].Name))) {
                if (-not $script:LetzteKopie -or $script:NeuesteKopiert -ne $lokal[0].Name) {
                    $script:LetzteKopie = (Get-Date).ToUniversalTime().ToString("o")
                    $script:NeuesteKopiert = $lokal[0].Name
                }
            }
            $status.state = "ok"
            $status.lastCopyAt = $script:LetzteKopie
            $status.message = "Backup auf Stick $($Stick.TrimEnd('\'))"
            $status.available = Stick-Staende $wurzel

            # „Backup laden“: Dateien und Datenbank vom Stick holen.
            $auftragPfad = Join-Path $BackupDir "restore-request.json"
            if (Test-Path $auftragPfad) {
                $auftrag = Get-Content -Raw $auftragPfad | ConvertFrom-Json
                $quelle = Join-Path (Join-Path $wurzel $auftrag.computer) $auftrag.file
                if (Test-Path $quelle) {
                    Robocopy-Ordner (Join-Path (Join-Path $wurzel $auftrag.computer) "uploads") $Uploads
                    Kopiere-Datei $quelle (Join-Path $BackupDir "restore.db")
                }
                Remove-Item -Force $auftragPfad
            }
        }
    }
    catch {
        $status.state = "error"
        $status.message = "Backup-Fehler: $($_.Exception.Message)"
    }
    Write-Json (Join-Path $BackupDir "stick.json") $status
}

do {
    Durchlauf
    if ($Einmal) { break }
    Start-Sleep -Seconds $IntervallSekunden
} while ($true)
