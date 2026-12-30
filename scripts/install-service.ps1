#Requires -Version 5.1
param(
    [string]$ServiceName = "FlabbyCow",
    [string]$Hostname = "flabbycow.local",
    [int]$Port = 80
)

$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "Administrator privileges are required to install a Windows Service and edit the hosts file."
    Write-Host "Relaunching as Administrator..."
    $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -ServiceName `"$ServiceName`" -Hostname `"$Hostname`" -Port $Port"
    Start-Process -FilePath "powershell.exe" -ArgumentList $argList -Verb RunAs -Wait
    exit $LASTEXITCODE
}

$RepoDir = Split-Path -Parent $PSScriptRoot
$ServeScript = Join-Path $RepoDir "scripts\serve.mjs"
$DistDir = Join-Path $RepoDir "dist"
$LogsDir = Join-Path $RepoDir "logs"
$LogFile = Join-Path $LogsDir "service.log"

if (-not (Test-Path $DistDir)) {
    throw "Build directory not found at $DistDir. Run 'npm run build' first."
}

$NodeExe = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
if (-not $NodeExe) {
    $NodeExe = "C:\Program Files\nodejs\node.exe"
}
if (-not (Test-Path $NodeExe)) {
    throw "node.exe not found. Please install Node.js."
}

$NssmExe = (Get-Command nssm.exe -ErrorAction SilentlyContinue).Source
if (-not $NssmExe) {
    $fallbackNssm = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Links\nssm.exe"
    if (Test-Path $fallbackNssm) {
        $NssmExe = $fallbackNssm
    }
}
if (-not $NssmExe -or -not (Test-Path $NssmExe)) {
    throw "nssm.exe not found. Install it via 'winget install NSSM.NSSM'."
}

if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir -Force | Out-Null
}

# Remove existing service if present
$existing = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Stopping and removing existing service '$ServiceName'..."
    & $NssmExe stop $ServiceName | Out-Null
    & $NssmExe remove $ServiceName confirm | Out-Null
}

Write-Host "Installing Windows Service '$ServiceName'..."
& $NssmExe install $ServiceName $NodeExe "`"$ServeScript`""
if ($LASTEXITCODE -ne 0) { throw "nssm install failed with exit code $LASTEXITCODE" }

& $NssmExe set $ServiceName AppDirectory $RepoDir
& $NssmExe set $ServiceName DisplayName "Flabby Cow Local Server"
& $NssmExe set $ServiceName Description "Hosts the Flabby Cow web game locally on port $Port"
& $NssmExe set $ServiceName AppEnvironmentExtra "PORT=$Port" "HOST=0.0.0.0"
& $NssmExe set $ServiceName Start SERVICE_AUTO_START
& $NssmExe set $ServiceName AppStdout $LogFile
& $NssmExe set $ServiceName AppStderr $LogFile
& $NssmExe set $ServiceName AppRotateFiles 1
& $NssmExe set $ServiceName AppRotateOnline 1
& $NssmExe set $ServiceName AppRotateBytes 1048576

Write-Host "Starting service '$ServiceName'..."
& $NssmExe start $ServiceName
if ($LASTEXITCODE -ne 0) { throw "nssm start failed with exit code $LASTEXITCODE" }

# Update hosts file idempotently
$HostsPath = Join-Path $env:SystemRoot "System32\drivers\etc\hosts"
$HostsContent = Get-Content -Path $HostsPath -Raw
$HostsPattern = "(?m)^\s*127\.0\.0\.1\s+$([regex]::Escape($Hostname))\s*$"

if ($HostsContent -notmatch $HostsPattern) {
    Write-Host "Adding '127.0.0.1 $Hostname' to $HostsPath..."
    $entry = "`r`n127.0.0.1 $Hostname"
    Add-Content -Path $HostsPath -Value $entry -Encoding Ascii
} else {
    Write-Host "Hosts entry for '$Hostname' already exists."
}

ipconfig /flushdns | Out-Null

Start-Sleep -Seconds 1
$ProgressPreference = 'SilentlyContinue'
$url = if ($Port -eq 80) { "http://$Hostname/" } else { "http://${Hostname}:$Port/" }
try {
    $resp = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
    Write-Host "Success! $url responded with HTTP $($resp.StatusCode)." -ForegroundColor Green
} catch {
    Write-Warning "Service started, but verification request to $url failed: $_"
}
