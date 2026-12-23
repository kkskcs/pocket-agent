[CmdletBinding()]
param(
  [switch]$Qr
)

$ErrorActionPreference = "SilentlyContinue"
$ProgressPreference = "SilentlyContinue"
$RootDir = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $RootDir

$LocalBinDir = Join-Path $RootDir ".bin"
$env:PATH = "$(Join-Path $LocalBinDir 'node');$LocalBinDir;$env:PATH"

$CliPort = $env:PORT
$EnvFile = Join-Path $RootDir "config\pocket.config"
if (Test-Path $EnvFile) {
  foreach ($line in Get-Content $EnvFile) {
    $t = $line.Trim()
    if (-not $t -or $t.StartsWith("#")) { continue }
    $eq = $t.IndexOf("=")
    if ($eq -le 0) { continue }
    $k = $t.Substring(0, $eq).Trim()
    $v = $t.Substring($eq + 1).Trim().Trim("'`"")
    [Environment]::SetEnvironmentVariable($k, $v, "Process")
  }
}
$Port = if ($CliPort) { $CliPort } elseif ($env:PORT) { $env:PORT } else { "3789" }

$RunDir = Join-Path $RootDir ".run"
$ServerPidFile = Join-Path $RunDir "server.pid"
$TunnelPidFile = Join-Path $RunDir "tunnel.pid"
$TunnelLog = Join-Path $RunDir "tunnel.log"
$TunnelErrLog = Join-Path $RunDir "tunnel.err.log"

function Find-RunningPid([string]$PidFile, [string]$ProcName, [string]$Pattern) {
  if (Test-Path $PidFile) {
    $cand = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($cand -and $cand.Trim() -match "^\d+$") {
      $p = Get-Process -Id ([int]$cand.Trim()) -ErrorAction SilentlyContinue
      if ($p) { return $p.Id }
    }
  }
  $match = Get-CimInstance Win32_Process -Filter "Name = '$ProcName'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*$Pattern*" } |
    Select-Object -First 1
  if ($match) { return $match.ProcessId }
  return $null
}

$serverPid = Find-RunningPid $ServerPidFile "node.exe" "server.mjs"
$tunnelPid = Find-RunningPid $TunnelPidFile "cloudflared.exe" "tunnel --url"

$httpOk = $false
try {
  $r = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/auth/status" -TimeoutSec 2 -UseBasicParsing
  if ($r.StatusCode -eq 200) { $httpOk = $true }
} catch {}

$publicUrl = ""
if ($tunnelPid) {
  $combined = @()
  if (Test-Path $TunnelLog) { $combined += Get-Content $TunnelLog -ErrorAction SilentlyContinue }
  if (Test-Path $TunnelErrLog) { $combined += Get-Content $TunnelErrLog -ErrorAction SilentlyContinue }
  foreach ($line in $combined) {
    if ($line -match "https://[a-zA-Z0-9-]+\.trycloudflare\.com") {
      $publicUrl = $Matches[0]
    }
  }
}

if ($serverPid -and $tunnelPid -and $httpOk) {
  $overall = "running"; $exitCode = 0
} elseif (-not $serverPid -and -not $tunnelPid -and -not $httpOk) {
  $overall = "stopped"; $exitCode = 1
} else {
  $overall = "degraded"; $exitCode = 1
}

Write-Host "=========================================================="
Write-Host "  Status     : $overall"
Write-Host ("  Server     : {0}" -f $(if ($serverPid) { "running (PID $serverPid, " + $(if ($httpOk) { "HTTP ok" } else { "HTTP unreachable" }) + ")" } elseif ($httpOk) { "stopped (PID not found, but HTTP ok on port $Port)" } else { "stopped" }))
Write-Host ("  Tunnel     : {0}" -f $(if ($tunnelPid) { "running (PID $tunnelPid)" } else { "stopped" }))
if ($serverPid -or $httpOk) {
  Write-Host "  Local URL  : http://127.0.0.1:$Port"
}
if ($tunnelPid) {
  Write-Host ("  Public URL : {0}" -f $(if ($publicUrl) { $publicUrl } else { "(waiting... check .run\tunnel.log)" }))
}
Write-Host "=========================================================="

if ($Qr) {
  if ($publicUrl) {
    Write-Host "  Scan with your phone:"
    $NodeExe = (Get-Command node).Source
    & $NodeExe -e 'import(process.argv[2]).then((m) => m.default.generate(process.argv[1], { small: true })).catch(() => {})' $publicUrl qrcode-terminal
  } else {
    Write-Error "[status.ps1] Public URL is not available; cannot generate QR code."
  }
}

exit $exitCode
