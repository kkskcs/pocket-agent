param([switch]$Detached)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$RootDir = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $RootDir

$LocalBinDir = Join-Path $RootDir ".bin"
$env:PATH = "$(Join-Path $LocalBinDir 'venv\Scripts');$(Join-Path $LocalBinDir 'python');$(Join-Path $LocalBinDir 'node');$LocalBinDir;$env:PATH"

$EnvFile = Join-Path $RootDir "config\pocket.config"
if (-not (Get-Command node -ErrorAction SilentlyContinue) -or
    -not (Test-Path (Join-Path $RootDir "node_modules")) -or
    -not (Test-Path $EnvFile)) {
  Write-Error "Initial setup is not complete. Please run .\pocket.cmd setup first."
  exit 1
}

$CliPort = $env:PORT
foreach ($line in Get-Content $EnvFile) {
  $t = $line.Trim()
  if (-not $t -or $t.StartsWith("#")) { continue }
  $eq = $t.IndexOf("=")
  if ($eq -le 0) { continue }
  $k = $t.Substring(0, $eq).Trim()
  $v = $t.Substring($eq + 1).Trim().Trim("'`"")
  [Environment]::SetEnvironmentVariable($k, $v, "Process")
}
if ($CliPort) { $env:PORT = $CliPort }
if (-not $env:PORT) { $env:PORT = "3789" }
$Port = $env:PORT

$RunDir = Join-Path $RootDir ".run"
New-Item -ItemType Directory -Force -Path $RunDir | Out-Null
$ServerPidFile = Join-Path $RunDir "server.pid"
$TunnelPidFile = Join-Path $RunDir "tunnel.pid"
$ServerLog = Join-Path $RunDir "server.log"
$ServerErrLog = Join-Path $RunDir "server.err.log"
$TunnelLog = Join-Path $RunDir "tunnel.log"
$TunnelErrLog = Join-Path $RunDir "tunnel.err.log"

function Test-IsDescendantOfServer {
  $serverPids = @()
  if (Test-Path $ServerPidFile) {
    $filePid = (Get-Content $ServerPidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($filePid -and $filePid.Trim() -match "^\d+$") {
      $serverPids += [int]$filePid.Trim()
    }
  }
  Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*server.mjs*" } |
    ForEach-Object { $serverPids += [int]$_.ProcessId }
  if ($serverPids.Count -eq 0) { return $false }

  $cur = $PID
  for ($hop = 0; $hop -lt 32 -and $cur -gt 1; $hop++) {
    if ($serverPids -contains $cur) { return $true }
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $cur" -ErrorAction SilentlyContinue
    if (-not $proc -or -not $proc.ParentProcessId -or $proc.ParentProcessId -eq $cur) { break }
    $cur = [int]$proc.ParentProcessId
  }
  return $false
}

if (-not $Detached -and (Test-IsDescendantOfServer)) {
  Write-Host "[reload.ps1] Running inside an active Pocket Agent session; detaching reload..."
  Start-Process -FilePath "powershell.exe" `
    -ArgumentList @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"", "-Detached") `
    -WorkingDirectory $RootDir -WindowStyle Hidden | Out-Null
  Write-Host "[reload.ps1] Detached reload started. Reconnect in a few seconds."
  exit 0
}

if ($Detached) {
  Start-Sleep -Milliseconds 250
}

Write-Host "[reload.ps1] Stopping server (keeping tunnel intact)..."

if (Test-Path $ServerPidFile) {
  $oldPid = (Get-Content $ServerPidFile -ErrorAction SilentlyContinue | Select-Object -First 1).Trim()
  if ($oldPid -match "^\d+$") {
    Stop-Process -Id ([int]$oldPid) -Force -ErrorAction SilentlyContinue
  }
  Remove-Item $ServerPidFile -Force -ErrorAction SilentlyContinue
}

Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like "*server.mjs*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

"" | Set-Content -Path $ServerLog -Encoding UTF8
"" | Set-Content -Path $ServerErrLog -Encoding UTF8

Write-Host "[reload.ps1] Starting server on 127.0.0.1:$Port..."
$NodeExe = (Get-Command node).Source
$serverProc = Start-Process -FilePath $NodeExe -ArgumentList @("server.mjs") `
  -WorkingDirectory $RootDir -WindowStyle Hidden `
  -RedirectStandardOutput $ServerLog -RedirectStandardError $ServerErrLog -PassThru
$serverProc.Id | Set-Content -Path $ServerPidFile -Encoding ASCII

$ready = $false
for ($i = 0; $i -lt 30; $i++) {
  try {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/auth/status" -TimeoutSec 2 -UseBasicParsing
    if ($r.StatusCode -eq 200) { $ready = $true; break }
  } catch {}
  if ($serverProc.HasExited) { break }
  Start-Sleep -Milliseconds 250
}

if (-not $ready) {
  Write-Error "Server failed to start on 127.0.0.1:$Port"
  if (Test-Path $ServerErrLog) { Get-Content $ServerErrLog -Tail 10 }
  exit 1
}

$tunnelPid = $null
if (Test-Path $TunnelPidFile) {
  $cand = (Get-Content $TunnelPidFile -ErrorAction SilentlyContinue | Select-Object -First 1).Trim()
  if ($cand -match "^\d+$" -and (Get-Process -Id ([int]$cand) -ErrorAction SilentlyContinue)) {
    $tunnelPid = [int]$cand
  }
}
if (-not $tunnelPid) {
  $cfProc = Get-CimInstance Win32_Process -Filter "Name = 'cloudflared.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*tunnel --url*" } |
    Select-Object -First 1
  if ($cfProc) { $tunnelPid = $cfProc.ProcessId }
}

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

Write-Host "=========================================================="
Write-Host "  Server reloaded (PID $($serverProc.Id))"
Write-Host "  Local URL  : http://127.0.0.1:$Port"
if ($tunnelPid) {
  Write-Host "  Tunnel     : running (PID $tunnelPid, untouched)"
  Write-Host ("  Public URL : {0}" -f $(if ($publicUrl) { $publicUrl } else { "(check .run\tunnel.log)" }))
} else {
  Write-Host "  Tunnel     : not running (use .\pocket.cmd start or .\pocket.cmd daemon)"
}
Write-Host "=========================================================="
