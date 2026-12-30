#Requires -Version 5.1
param(
    [string]$ServiceName = "FlabbyCow",
    [string]$Hostname = "flabbycow.local"
)

$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "Administrator privileges are required. Relaunching as Administrator..."
    $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -ServiceName `"$ServiceName`" -Hostname `"$Hostname`""
    Start-Process -FilePath "powershell.exe" -ArgumentList $argList -Verb RunAs -Wait
    exit $LASTEXITCODE
}

$NssmExe = (Get-Command nssm.exe -ErrorAction SilentlyContinue).Source
if (-not $NssmExe) {
    $fallbackNssm = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Links\nssm.exe"
    if (Test-Path $fallbackNssm) {
        $NssmExe = $fallbackNssm
    }
}

$existing = Get-Service -Name $ServiceName -ErrorAction SilentlyContinue
if ($existing) {
    Write-Host "Stopping and removing service '$ServiceName'..."
    if ($NssmExe -and (Test-Path $NssmExe)) {
        & $NssmExe stop $ServiceName | Out-Null
        & $NssmExe remove $ServiceName confirm | Out-Null
    } else {
        Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
        sc.exe delete $ServiceName | Out-Null
    }
} else {
    Write-Host "Service '$ServiceName' is not installed."
}

$HostsPath = Join-Path $env:SystemRoot "System32\drivers\etc\hosts"
$lines = Get-Content -Path $HostsPath
$filtered = $lines | Where-Object { $_ -notmatch "^\s*127\.0\.0\.1\s+$([regex]::Escape($Hostname))\s*$" }
if ($filtered.Count -ne $lines.Count) {
    Write-Host "Removing '$Hostname' from $HostsPath..."
    Set-Content -Path $HostsPath -Value $filtered -Encoding Ascii
    ipconfig /flushdns | Out-Null
}

Write-Host "Uninstall complete." -ForegroundColor Green
