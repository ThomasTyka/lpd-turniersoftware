# LPD Turniersoftware – Android-App „LPD Turnier“ bauen (P1-35, P1-36) – nur im Büro
#
#   powershell -ExecutionPolicy Bypass -File scripts\android-app-bauen.ps1
#
# Baut das signierte App-Paket in Docker und legt es unter
# frontend\public\app\ ab (lpd-turnier.apk + app.json). Von dort kommt es in
# die Turniersoftware: der Laptop bietet es den Tablets als Update an.
#
# Signatur und App-Schlüssel liegen AUSSERHALB des Repositorys in
# C:\LPD\android-signatur\ und werden beim ersten Aufruf erzeugt.
# WICHTIG: Diesen Ordner sichern! Ohne denselben Signatur-Schlüssel lassen
# sich Updates nicht installieren (App müsste auf jedem Tablet neu drauf).

param(
    [string]$Signatur = "C:\LPD\android-signatur"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$Android = Join-Path $RepoRoot "android"
$Ausgabe = Join-Path $RepoRoot "frontend\public\app"

function Schritt([string]$Text) { Write-Host ""; Write-Host "==> $Text" -ForegroundColor Yellow }
function Nativ([scriptblock]$Block) {
    $vorher = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { & $Block; if ($LASTEXITCODE -ne 0) { throw "Befehl fehlgeschlagen (Exit $LASTEXITCODE)." } } finally { $ErrorActionPreference = $vorher }
}
function Zufall([int]$Bytes) {
    $b = New-Object byte[] $Bytes
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
    return (($b | ForEach-Object { $_.ToString("x2") }) -join "")
}

# --- Signatur und App-Schlüssel (einmalig) ---
$props = Join-Path $Signatur "signatur.properties"
$keystore = Join-Path $Signatur "lpd-turnier.jks"
if (-not (Test-Path $props)) {
    Schritt "Erzeuge Signatur-Schlüssel und App-Schlüssel in $Signatur (einmalig)"
    New-Item -ItemType Directory -Force -Path $Signatur | Out-Null
    $pass = Zufall 16
    $appKey = Zufall 24
    $sigDocker = $Signatur -replace '\\', '/'
    Nativ { docker run --rm -v "${sigDocker}:/sign" eclipse-temurin:17-jdk keytool -genkeypair -keystore /sign/lpd-turnier.jks -storepass $pass -keypass $pass -alias lpd-turnier -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=LPD Turnier, O=Lets Play Darts, C=DE" }
    $text = "lpdKeystorePass=$pass`r`nlpdKeyPass=$pass`r`nlpdKeyAlias=lpd-turnier`r`nlpdAppKey=$appKey`r`n"
    [System.IO.File]::WriteAllText($props, $text, (New-Object System.Text.UTF8Encoding $false))
    Write-Host "Angelegt. BITTE den Ordner $Signatur sichern (z. B. auf einen zweiten Stick)." -ForegroundColor Red
    Write-Host "App-Schlüssel für docker\.env der Laptops (E-42):  App__Key=$appKey" -ForegroundColor Yellow
}
$werte = @{}
foreach ($z in Get-Content $props) { if ($z -match '^([^=]+)=(.*)$') { $werte[$Matches[1]] = $Matches[2] } }

# --- Bauumgebung ---
Schritt "Bauumgebung (Android SDK, Gradle) bereitstellen"
Nativ { docker build -q -t lpd-android-builder -f (Join-Path $Android "Dockerfile.build") $Android | Out-Null }

# --- Bauen ---
Schritt "Baue LPD Turnier"
$androidDocker = $Android -replace '\\', '/'
$sigDocker = $Signatur -replace '\\', '/'
Nativ {
    docker run --rm -v "${androidDocker}:/src" -v "${sigDocker}:/sign:ro" -v lpd-gradle-cache:/root/.gradle lpd-android-builder `
        gradle --no-daemon -q assembleRelease "-PlpdKeystore=/sign/lpd-turnier.jks" "-PlpdKeystorePass=$($werte.lpdKeystorePass)" `
        "-PlpdKeyPass=$($werte.lpdKeyPass)" "-PlpdKeyAlias=$($werte.lpdKeyAlias)" "-PlpdAppKey=$($werte.lpdAppKey)"
}

# --- Ablegen ---
$apk = Join-Path $Android "app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $apk)) { throw "Kein App-Paket gebaut ($apk fehlt)." }
$gradle = Get-Content -Raw (Join-Path $Android "app\build.gradle.kts")
$code = [int]([regex]::Match($gradle, 'versionCode\s*=\s*(\d+)').Groups[1].Value)
$name = [regex]::Match($gradle, 'versionName\s*=\s*"([^"]+)"').Groups[1].Value
New-Item -ItemType Directory -Force -Path $Ausgabe | Out-Null
Copy-Item -Force $apk (Join-Path $Ausgabe "lpd-turnier.apk")
$info = [ordered]@{ versionCode = $code; versionName = $name; builtAt = (Get-Date).ToUniversalTime().ToString("o") }
[System.IO.File]::WriteAllText((Join-Path $Ausgabe "app.json"), ($info | ConvertTo-Json), (New-Object System.Text.UTF8Encoding $false))
Write-Host ""
Write-Host ("Fertig: LPD Turnier {0} (Version {1}), {2:0.0} MB -> {3}" -f $name, $code, ((Get-Item $apk).Length / 1MB), $Ausgabe) -ForegroundColor Green
