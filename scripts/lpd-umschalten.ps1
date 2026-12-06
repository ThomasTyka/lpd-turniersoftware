# LPD Turniersoftware – zwischen v1 („LPD alt“) und v2 („LPD neu“) umschalten (P1-14, P1-15)
#
# Wird von den Desktop-Symbolen „LPD alt starten“ / „LPD neu starten“
# aufgerufen (angelegt mit scripts\desktop-symbole-anlegen.ps1).
# Ablauf: Docker prüfen (ggf. starten) → andere Version stoppen (bleibt auch
# nach einem Neustart aus) → gewählte Version starten → warten, bis die
# Turnierleitung antwortet → Turnierleitung im Browser öffnen.
# An v1 selbst wird nichts verändert – sie wird nur gestoppt bzw. gestartet.

param(
    [Parameter(Mandatory = $true)][ValidateSet("v1", "v2")][string]$Version,
    [Parameter(Mandatory = $true)][string]$V1Ordner,
    [string]$V1Projekt = "",
    [string]$V1Datei = "docker-compose.yml",
    # Standard: der Ordner, in dem dieses Skript liegt (…\scripts → v2-Ordner).
    [string]$V2Ordner = "",
    [string]$V2Projekt = "lpd-v2",
    [string]$V2Datei = "docker-compose.yml",
    [int]$Port = 8080,
    [int]$WarteSekunden = 120,
    # Für Tests: keinen Browser öffnen, am Ende nicht auf Enter warten.
    [switch]$OhneBrowser,
    [switch]$OhneWarten
)

$ErrorActionPreference = "Stop"
if (-not $V2Ordner) { $V2Ordner = Split-Path -Parent $PSScriptRoot }
$Uhr = [System.Diagnostics.Stopwatch]::StartNew()

function Projektname([string]$Ordner) {
    # Wie Docker Compose den Namen aus dem Ordner bildet.
    return ((Split-Path -Leaf $Ordner).ToLowerInvariant() -replace "[^a-z0-9_-]", "")
}
if (-not $V1Projekt) { $V1Projekt = Projektname $V1Ordner }

$Versionen = @{
    v1 = @{ Name = "LPD ALT (v1)"; Ordner = $V1Ordner; Projekt = $V1Projekt; Datei = $V1Datei }
    v2 = @{ Name = "LPD NEU (v2)"; Ordner = $V2Ordner; Projekt = $V2Projekt; Datei = $V2Datei }
}
$Ziel = $Versionen[$Version]
$Andere = $Versionen[$(if ($Version -eq "v1") { "v2" } else { "v1" })]

$Host.UI.RawUI.WindowTitle = "$($Ziel.Name) starten"

function Schritt([string]$Text) { Write-Host ("  {0,5:0.0} s  {1}" -f $Uhr.Elapsed.TotalSeconds, $Text) }

# Docker schreibt Fortschritt nach stderr – in Windows PowerShell 5.1 darf das kein Fehler sein.
function Leise([scriptblock]$Block) {
    $vorher = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try { & $Block *> $null; return $LASTEXITCODE } finally { $ErrorActionPreference = $vorher }
}

function Compose($V, [string[]]$Befehl) {
    $datei = Join-Path $V.Ordner $V.Datei
    return Leise { docker compose --project-directory $V.Ordner -f $datei -p $V.Projekt @Befehl }
}

function Ende([bool]$Ok, [string]$Text) {
    Write-Host ""
    if ($Ok) {
        Write-Host "  ==============================================" -ForegroundColor Yellow
        Write-Host "     $Text" -ForegroundColor Yellow
        Write-Host "  ==============================================" -ForegroundColor Yellow
    } else {
        Write-Host "  FEHLER: $Text" -ForegroundColor Red
    }
    if (-not $OhneWarten) {
        if ($Ok) { Start-Sleep -Seconds 5 } else { Read-Host "  Enter zum Schließen" | Out-Null }
    }
    exit $(if ($Ok) { 0 } else { 1 })
}

Write-Host ""
Write-Host "  $($Ziel.Name) wird gestartet …" -ForegroundColor Yellow
Write-Host ""

try {
    if (-not (Test-Path (Join-Path $Ziel.Ordner $Ziel.Datei))) {
        Ende $false "Ordner von $($Ziel.Name) nicht gefunden: $($Ziel.Ordner)"
    }

    # 1. Docker läuft?
    if ((Leise { docker info }) -ne 0) {
        Schritt "Docker ist aus – starte Docker Desktop …"
        $exe = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
        if (Test-Path $exe) { Start-Process $exe }
        $bis = (Get-Date).AddSeconds($WarteSekunden)
        do {
            Start-Sleep -Seconds 3
            $code = Leise { docker info }
        } while ($code -ne 0 -and (Get-Date) -lt $bis)
        if ($code -ne 0) { Ende $false "Docker startet nicht. Bitte Docker Desktop von Hand starten und noch einmal versuchen." }
    }
    Schritt "Docker läuft"

    # 2. Andere Version stoppen (stop statt down: Daten und Container bleiben, kein Neustart beim Hochfahren).
    if (Test-Path (Join-Path $Andere.Ordner $Andere.Datei)) {
        Schritt "Stoppe $($Andere.Name) …"
        if ((Compose $Andere @("stop")) -ne 0) { Ende $false "$($Andere.Name) ließ sich nicht stoppen." }
    } else {
        Schritt "$($Andere.Name) ist auf diesem Laptop nicht eingerichtet – übersprungen"
    }

    # Port frei? (Nur melden – fremde Container werden nicht angefasst.)
    $belegt = docker ps --filter "publish=$Port" --format "{{.Names}}" | Where-Object { $_ -and ($_ -notlike "$($Ziel.Projekt)-*") }
    if ($belegt) { Ende $false "Port $Port ist noch belegt von: $($belegt -join ', ')" }

    # 3. Gewählte Version starten (baut nur, wenn es noch kein Image gibt).
    Schritt "Starte $($Ziel.Name) …"
    if ((Compose $Ziel @("up", "-d")) -ne 0) { Ende $false "$($Ziel.Name) ließ sich nicht starten." }

    # 4. Warten, bis die Turnierleitung antwortet.
    $url = "http://localhost:$Port/"
    $bis = (Get-Date).AddSeconds($WarteSekunden)
    $bereit = $false
    while (-not $bereit -and (Get-Date) -lt $bis) {
        try {
            $antwort = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
            $bereit = $antwort.StatusCode -eq 200
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    if (-not $bereit) { Ende $false "$($Ziel.Name) antwortet nicht unter $url." }
    Schritt "Turnierleitung antwortet"

    if (-not $OhneBrowser) { Start-Process $url }
    Ende $true ("{0} läuft  ({1:0} s)" -f $Ziel.Name, $Uhr.Elapsed.TotalSeconds)
}
catch {
    Ende $false $_.Exception.Message
}
