$ErrorActionPreference = "SilentlyContinue"
$RootDir = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $RootDir

$RunDir = Join-Path $RootDir ".run"
$ServerPidFile = Join-Path $RunDir "server.pid"
$TunnelPidFile = Join-Path $RunDir "tunnel.pid"

function Stop-PidFile([string]$PidFile) {
  if (-not (Test-Path $PidFile)) { return }
  $raw = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  if ($raw -and $raw.Trim() -match "^\d+$") {
    Stop-Process -Id ([int]$raw.Trim()) -Force -ErrorAction SilentlyContinue
  }
  Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

Stop-PidFile $TunnelPidFile
Stop-PidFile $ServerPidFile

Get-CimInstance Win32_Process -Filter "Name = 'cloudflared.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like "*tunnel --url*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like "*server.mjs*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Write-Host "[stop.ps1] Stopped server and cloudflared tunnel."
