# LPD Turniersoftware v2 – Update-Datei für eine freigegebene Version bauen (P1-17, E-56)
#
# Nur im Büro, nur nach ausdrücklicher Freigabe durch Thomas:
#
#   powershell -ExecutionPolicy Bypass -File scripts\update-datei-erstellen.ps1 -Version v2.1.0
#
# Baut das Programm einmal (Docker-Image mit fester Version), packt es mit
# den Skripten in  LPD-v2.1.0.lpdupdate  und legt die Datei im Zielordner ab
# (Standard: Drive-Ordner „Updates“). Die Event-Laptops holen sie von dort –
# ohne GitHub, ohne Bauen, alle mit genau demselben Programm.

param(
    [Parameter(Mandatory = $true)][string]$Version,
    [string]$Ziel = "G:\Meine Ablage\Updates"
)

$ErrorActionPreference = "Stop"
if ($Version -notmatch '^v2\.\d+\.\d+$') { throw "Version bitte als v2.X.Y angeben, z. B. v2.1.0." }
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Schritt([string]$Text) { Write-Host ""; Write-Host "==> $Text" -ForegroundColor Yellow }
function Nativ([scriptblock]$Block) {
    $vorher = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { & $Block; if ($LASTEXITCODE -ne 0) { throw "Befehl fehlgeschlagen (Exit $LASTEXITCODE)." } } finally { $ErrorActionPreference = $vorher }
}

$Datei = Join-Path $Ziel "LPD-$Version.lpdupdate"
if (Test-Path $Datei) { throw "$Datei gibt es schon. Eine freigegebene Version wird nie überschrieben – neue Nummer wählen." }
New-Item -ItemType Directory -Force -Path $Ziel | Out-Null

$commit = ""
try { $commit = (git rev-parse --short HEAD 2>$null) } catch { }

$Arbeit = Join-Path ([System.IO.Path]::GetTempPath()) "lpd-update-$Version-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Force -Path $Arbeit | Out-Null
try {
    # P1-36: Die Tablet-App kommt mit ins Programm (frontend\public\app), der Laptop bietet sie den Tablets an.
    $appInfo = Join-Path $RepoRoot "frontend\public\app\app.json"
    if (Test-Path $appInfo) {
        $app = Get-Content -Raw $appInfo | ConvertFrom-Json
        Schritt "Tablet-App LPD Turnier $($app.versionName) (Version $($app.versionCode)) ist dabei"
    } else {
        Write-Host "Hinweis: Keine Tablet-App gebaut (frontend\public\app fehlt) – vorher scripts\android-app-bauen.ps1 ausführen, falls die App mit soll." -ForegroundColor Red
    }

    Schritt "Baue $Version"
    Nativ { docker build -f docker/Dockerfile --build-arg "LPD_VERSION=$Version" -t "lpd-turniersoftware:$Version" . }

    Schritt "Exportiere das Programm"
    $image = Join-Path $Arbeit "image.tar"
    Nativ { docker save -o $image "lpd-turniersoftware:$Version" }

    Schritt "Packe Skripte und Einstellungen"
    Copy-Item docker-compose.yml $Arbeit
    New-Item -ItemType Directory -Force (Join-Path $Arbeit "docker") | Out-Null
    Copy-Item docker\.env.example (Join-Path $Arbeit "docker")
    Copy-Item -Recurse scripts (Join-Path $Arbeit "scripts")
    New-Item -ItemType Directory -Force (Join-Path $Arbeit "docs") | Out-Null
    Copy-Item docs\anleitung-betrieb.md (Join-Path $Arbeit "docs")
    $manifest = [ordered]@{
        format = "lpd-update"; version = $Version; createdAt = (Get-Date).ToUniversalTime().ToString("o"); commit = "$commit"
        imageSha256 = (Get-FileHash -Algorithm SHA256 $image).Hash.ToLowerInvariant()
    }
    [System.IO.File]::WriteAllText((Join-Path $Arbeit "manifest.json"), ($manifest | ConvertTo-Json), (New-Object System.Text.UTF8Encoding $false))

    Schritt "Schreibe $Datei"
    $tmp = "$Datei.tmp"
    if (Test-Path $tmp) { Remove-Item -Force $tmp }
    [System.IO.Compression.ZipFile]::CreateFromDirectory($Arbeit, $tmp, [System.IO.Compression.CompressionLevel]::Optimal, $false)
    Move-Item $tmp $Datei
    Write-Host ""
    Write-Host ("Fertig: {0} ({1:0} MB)" -f $Datei, ((Get-Item $Datei).Length / 1MB)) -ForegroundColor Green
}
finally {
    Remove-Item -Recurse -Force $Arbeit -ErrorAction SilentlyContinue
}
