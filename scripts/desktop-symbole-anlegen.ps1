# LPD Turniersoftware – Desktop-Symbole „LPD alt starten“ / „LPD neu starten“ anlegen (P1-15)
# Einmal pro Laptop, im Ordner der v2 ausführen:
#
#   powershell -ExecutionPolicy Bypass -File scripts\desktop-symbole-anlegen.ps1 -V1Ordner "C:\LPD\v1"
#
# -V1Ordner: Ordner der v1 (dort liegt ihre docker-compose.yml). Die v1 wird
# dabei nicht verändert. Die Symbole rufen scripts\lpd-umschalten.ps1 auf.

param(
    [Parameter(Mandatory = $true)][string]$V1Ordner,
    [string]$V1Projekt = "",
    # Standard: der Ordner, in dem dieses Skript liegt (…\scripts → v2-Ordner).
    [string]$V2Ordner = "",
    [string]$V2Projekt = "lpd-v2",
    [int]$Port = 8080,
    # Wohin die Symbole kommen (Standard: Desktop des angemeldeten Benutzers).
    [string]$Ziel = [Environment]::GetFolderPath("Desktop")
)

$ErrorActionPreference = "Stop"
if (-not $V2Ordner) { $V2Ordner = Split-Path -Parent $PSScriptRoot }
$V1Ordner = (Resolve-Path $V1Ordner).Path
$V2Ordner = (Resolve-Path $V2Ordner).Path
if (-not (Test-Path (Join-Path $V1Ordner "docker-compose.yml"))) { throw "Im Ordner $V1Ordner liegt keine docker-compose.yml – ist das der Ordner der v1?" }
if (-not (Test-Path (Join-Path $V2Ordner "docker-compose.yml"))) { throw "Im Ordner $V2Ordner liegt keine docker-compose.yml – ist das der Ordner der v2?" }

$skript = Join-Path $V2Ordner "scripts\lpd-umschalten.ps1"
$shell = New-Object -ComObject WScript.Shell

function Symbol([string]$Name, [string]$Version, [string]$Icon) {
    $argumente = "-NoProfile -ExecutionPolicy Bypass -File `"$skript`" -Version $Version -V1Ordner `"$V1Ordner`" -V2Ordner `"$V2Ordner`" -V2Projekt $V2Projekt -Port $Port"
    if ($V1Projekt) { $argumente += " -V1Projekt $V1Projekt" }
    $lnk = $shell.CreateShortcut((Join-Path $Ziel "$Name.lnk"))
    $lnk.TargetPath = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
    $lnk.Arguments = $argumente
    $lnk.WorkingDirectory = $V2Ordner
    $lnk.IconLocation = Join-Path $V2Ordner "scripts\icons\$Icon"
    $lnk.Description = "$Name – stoppt die andere Version und startet diese"
    $lnk.Save()
    Write-Host "Angelegt: $(Join-Path $Ziel "$Name.lnk")"
}

Symbol "LPD alt starten" "v1" "lpd-alt.ico"
Symbol "LPD neu starten" "v2" "lpd-neu.ico"
Write-Host "Fertig. Doppelklick auf ein Symbol stoppt die andere Version und startet die gewählte." -ForegroundColor Green
