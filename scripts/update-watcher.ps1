# LPD Turniersoftware v2 – Update-Helfer (P1-17, E-56)
#
# Läuft direkt unter Windows (nicht in Docker), still ab der Anmeldung
# (Aufgabenplanung, siehe docs/anleitung-betrieb.md). Der Container kann sich
# nicht selbst erneuern: die Turnierleitung legt update-ipc\trigger.json ab,
# dieses Skript erledigt die Arbeit und meldet über update-ipc\status.json.
#
# Updates kommen NUR als freigegebene Update-Dateien  LPD-v2.X.Y.lpdupdate
# aus dem Drive-Ordner „Updates“ – kein GitHub, kein Bauen auf dem Laptop.
#   „check“   → neueste Version im Ordner suchen
#   „install“ → genau diese Version installieren (Programm laden, Skripte
#               erneuern, neu starten). Daten, Logos, Videos und docker\.env
#               (Zugangsdaten) bleiben unberührt.
#
# Erstinstallation / Update ohne Turnierleitung (z. B. Datei vom USB-Stick):
#   powershell -ExecutionPolicy Bypass -File scripts\update-watcher.ps1 -Datei <Pfad>\LPD-v2.1.0.lpdupdate

param(
    [string]$UpdateOrdner = "G:\Meine Ablage\Updates",
    # Diese Update-Datei sofort installieren und beenden.
    [string]$Datei = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$IpcDir = Join-Path $RepoRoot "update-ipc"
$TriggerPath = Join-Path $IpcDir "trigger.json"
$StatusPath = Join-Path $IpcDir "status.json"
$EnvPath = Join-Path $RepoRoot ".env"
$Utf8 = New-Object System.Text.UTF8Encoding $false
$script:Verfuegbar = $null
Add-Type -AssemblyName System.IO.Compression.FileSystem

New-Item -ItemType Directory -Force -Path $IpcDir | Out-Null

function Write-Status([string]$State, [string]$Message) {
    $payload = [ordered]@{ state = $State; message = $Message; at = (Get-Date).ToUniversalTime().ToString("o"); available = $script:Verfuegbar }
    $tmp = "$StatusPath.tmp"
    [System.IO.File]::WriteAllText($tmp, ($payload | ConvertTo-Json), $Utf8)
    Move-Item -Force $tmp $StatusPath
    if ($Datei) { Write-Host "[$State] $Message" }
}

function Nativ([scriptblock]$Block) {
    $vorher = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { & $Block *> $null; return $LASTEXITCODE } finally { $ErrorActionPreference = $vorher }
}

# --- .env neben docker-compose.yml (LPD_VERSION, ggf. LPD_PORT/LPD_DATEN) ---
function Env-Lesen {
    $werte = [ordered]@{}
    if (Test-Path $EnvPath) {
        foreach ($zeile in Get-Content $EnvPath) {
            if ($zeile -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') { $werte[$Matches[1]] = $Matches[2].Trim() }
        }
    }
    return $werte
}
function Env-Setzen([string]$Name, [string]$Wert) {
    $werte = Env-Lesen
    $werte[$Name] = $Wert
    $text = ($werte.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }) -join "`r`n"
    [System.IO.File]::WriteAllText($EnvPath, $text + "`r`n", $Utf8)
}
function Installiert { $v = (Env-Lesen)["LPD_VERSION"]; if ($v) { $v } else { "entwicklung" } }
function Port { $p = (Env-Lesen)["LPD_PORT"]; if ($p) { $p } else { "8080" } }

function Versionsnummer([string]$V) {
    if ($V -match '^v(\d+\.\d+\.\d+)$') { return [version]$Matches[1] }
    return [version]"0.0.0"
}

# --- Suchen ---
function Run-Check {
    Write-Status "running" "Suche im Update-Ordner …"
    if (-not (Test-Path $UpdateOrdner)) {
        $script:Verfuegbar = $null
        Write-Status "error" "Update-Ordner nicht erreichbar ($UpdateOrdner) – läuft Google Drive? Laptop kurz ins Internet bringen."
        return
    }
    $installiert = Installiert
    $beste = Get-ChildItem -File (Join-Path $UpdateOrdner "LPD-v2.*.lpdupdate") -ErrorAction SilentlyContinue |
        ForEach-Object { $_.BaseName -replace '^LPD-', '' } |
        Where-Object { $_ -match '^v2\.\d+\.\d+$' } |
        Sort-Object { Versionsnummer $_ } -Descending | Select-Object -First 1
    if ($beste -and (Versionsnummer $beste) -gt (Versionsnummer $installiert)) {
        $script:Verfuegbar = $beste
        Write-Status "success" "Version $beste ist verfügbar (installiert: $installiert)."
    } else {
        $script:Verfuegbar = $null
        Write-Status "success" "Aktuell – keine neuere Version im Update-Ordner (installiert: $installiert)."
    }
}

# --- Installieren ---
function Run-Install([string]$Pfad) {
    $arbeit = Join-Path ([System.IO.Path]::GetTempPath()) "lpd-install-$([guid]::NewGuid().ToString('N'))"
    try {
        if (-not (Test-Path $Pfad)) { throw "Update-Datei nicht gefunden: $Pfad" }
        New-Item -ItemType Directory -Force -Path $arbeit | Out-Null

        Write-Status "running" "Hole die Update-Datei …"
        $kopie = Join-Path $arbeit "update.zip"
        Copy-Item $Pfad $kopie
        $inhalt = Join-Path $arbeit "inhalt"
        $unvollstaendig = "Die Update-Datei ist unvollständig oder beschädigt – bitte warten, bis Drive sie ganz geladen hat, und noch einmal versuchen."
        try { [System.IO.Compression.ZipFile]::ExtractToDirectory($kopie, $inhalt) } catch { throw $unvollstaendig }
        Remove-Item -Force $kopie

        $manifestPfad = Join-Path $inhalt "manifest.json"
        if (-not (Test-Path $manifestPfad)) { throw "Das ist keine LPD-Update-Datei." }
        $manifest = Get-Content -Raw $manifestPfad | ConvertFrom-Json
        if ($manifest.format -ne "lpd-update") { throw "Das ist keine LPD-Update-Datei." }
        $version = $manifest.version
        $image = Join-Path $inhalt "image.tar"
        Write-Status "running" "Prüfe $version …"
        if ((Get-FileHash -Algorithm SHA256 $image).Hash.ToLowerInvariant() -ne $manifest.imageSha256) {
            throw $unvollstaendig
        }

        Write-Status "running" "Lade $version in Docker …"
        if ((Nativ { docker load -i $image }) -ne 0) { throw "Docker konnte das Programm nicht laden. Läuft Docker Desktop?" }

        Write-Status "running" "Erneuere Skripte …"
        Copy-Item -Force (Join-Path $inhalt "docker-compose.yml") $RepoRoot
        Copy-Item -Force -Recurse (Join-Path $inhalt "scripts\*") (Join-Path $RepoRoot "scripts")
        New-Item -ItemType Directory -Force (Join-Path $RepoRoot "docker") | Out-Null
        Copy-Item -Force (Join-Path $inhalt "docker\.env.example") (Join-Path $RepoRoot "docker")
        New-Item -ItemType Directory -Force (Join-Path $RepoRoot "docs") | Out-Null
        Copy-Item -Force (Join-Path $inhalt "docs\*") (Join-Path $RepoRoot "docs")
        if (-not (Test-Path (Join-Path $RepoRoot "docker\.env"))) {
            throw "docker\.env (Zugangsdaten) fehlt – bitte von einem anderen Laptop kopieren (gleiche Daten auf allen Laptops, E-44), dann noch einmal installieren."
        }
        $vorher = Installiert
        Env-Setzen "LPD_VERSION" $version

        Write-Status "running" "Starte $version …"
        Push-Location $RepoRoot
        try { $code = Nativ { docker compose up -d } } finally { Pop-Location }
        if ($code -ne 0) {
            Env-Setzen "LPD_VERSION" $vorher
            throw "Neustart mit $version fehlgeschlagen – $vorher bleibt eingestellt."
        }

        # Warten, bis die neue Version antwortet.
        $url = "http://localhost:$(Port)/api/version"
        $bis = (Get-Date).AddSeconds(120)
        $laeuft = $false
        while (-not $laeuft -and (Get-Date) -lt $bis) {
            try { $laeuft = (Invoke-RestMethod -Uri $url -TimeoutSec 3).version -eq $version } catch { Start-Sleep -Seconds 2 }
        }
        if (-not $laeuft) { throw "$version wurde installiert, antwortet aber nicht unter $url." }

        $script:Verfuegbar = $null
        Write-Status "success" "Version $version installiert (vorher: $vorher)."
    }
    catch {
        Write-Status "error" $_.Exception.Message
    }
    finally {
        Remove-Item -Recurse -Force $arbeit -ErrorAction SilentlyContinue
    }
}

if ($Datei) {
    Run-Install (Resolve-Path $Datei).Path
    exit
}

Write-Status "idle" "Bereit (installiert: $(Installiert))."

while ($true) {
    if (Test-Path $TriggerPath) {
        $auftrag = $null
        try { $auftrag = Get-Content -Raw $TriggerPath | ConvertFrom-Json } catch { }
        Remove-Item -Force $TriggerPath
        if ($auftrag -and $auftrag.action -eq "install" -and $auftrag.version -match '^v2\.\d+\.\d+$') {
            Run-Install (Join-Path $UpdateOrdner "LPD-$($auftrag.version).lpdupdate")
        } else {
            Run-Check
        }
    }
    Start-Sleep -Seconds 2
}
