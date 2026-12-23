[CmdletBinding()]
param(
  [switch]$Daemon,
  [switch]$Retry
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$RootDir = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $RootDir

$LocalBinDir = Join-Path $RootDir ".bin"
$env:PATH = "$(Join-Path $LocalBinDir 'venv\Scripts');$(Join-Path $LocalBinDir 'python');$(Join-Path $LocalBinDir 'node');$LocalBinDir;$env:PATH"

function Test-HasWorkingPython3 {
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $localCands = @(
      (Join-Path $LocalBinDir "venv\Scripts\python.exe"),
      (Join-Path $LocalBinDir "python\python.exe")
    )
    foreach ($cand in $localCands) {
      if (Test-Path $cand) {
        & $cand -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { return $true }
      }
    }
    foreach ($cand in @("python3", "python", "py")) {
      $cmd = Get-Command $cand -ErrorAction SilentlyContinue
      if ($cmd) {
        if ($cand -eq "py") {
          & $cmd.Source -3 -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" 2>$null | Out-Null
        } else {
          & $cmd.Source -c "import sys; sys.exit(0 if sys.version_info >= (3, 8) else 1)" 2>$null | Out-Null
        }
        if ($LASTEXITCODE -eq 0) { return $true }
      }
    }
    return $false
  } finally {
    $ErrorActionPreference = $prevPref
  }
}

$EnvFile = Join-Path $RootDir "config\pocket.config"
if (-not (Test-HasWorkingPython3) -or
    -not (Get-Command node -ErrorAction SilentlyContinue) -or
    -not (Get-Command cloudflared -ErrorAction SilentlyContinue) -or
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
$TunnelLog = Join-Path $RunDir "tunnel.log"
$ServerErrLog = Join-Path $RunDir "server.err.log"
$TunnelErrLog = Join-Path $RunDir "tunnel.err.log"

function Send-Notifications([string]$PublicUrl) {
  $hostName = $env:COMPUTERNAME
  if (-not $hostName) { $hostName = [System.Net.Dns]::GetHostName() }
  $activePw = $env:POCKET_AGENT_PASSWORD
  $msgUrl = "Pocket Agent ($hostName, port $Port)`n$PublicUrl"
  $sentAny = $false
  $sendPw = ($env:NOTIFY_SEND_PASSWORD -eq "1")

  if ($env:SLACK_WEBHOOK_URL) {
    $sentAny = $true
    try {
      $body = @{ text = $msgUrl } | ConvertTo-Json -Compress
      Invoke-RestMethod -Method Post -Uri $env:SLACK_WEBHOOK_URL -ContentType "application/json; charset=utf-8" -Body $body | Out-Null
      if ($sendPw -and $activePw) {
        $pwBody = @{ text = $activePw } | ConvertTo-Json -Compress
        Invoke-RestMethod -Method Post -Uri $env:SLACK_WEBHOOK_URL -ContentType "application/json; charset=utf-8" -Body $pwBody | Out-Null
      }
      Write-Host "[start.ps1] Slack notification sent."
    } catch {
      Write-Warning "[start.ps1] Failed to send Slack notification."
    }
  } elseif ($env:SLACK_BOT_TOKEN -and $env:SLACK_CHANNEL) {
    $sentAny = $true
    try {
      $headers = @{ Authorization = "Bearer $($env:SLACK_BOT_TOKEN)" }
      $body = @{ channel = $env:SLACK_CHANNEL; text = $msgUrl } | ConvertTo-Json -Compress
      Invoke-RestMethod -Method Post -Uri "https://slack.com/api/chat.postMessage" -Headers $headers -ContentType "application/json; charset=utf-8" -Body $body | Out-Null
      if ($sendPw -and $activePw) {
        $pwBody = @{ channel = $env:SLACK_CHANNEL; text = $activePw } | ConvertTo-Json -Compress
        Invoke-RestMethod -Method Post -Uri "https://slack.com/api/chat.postMessage" -Headers $headers -ContentType "application/json; charset=utf-8" -Body $pwBody | Out-Null
      }
      Write-Host "[start.ps1] Slack notification sent."
    } catch {
      Write-Warning "[start.ps1] Failed to send Slack notification."
    }
  }

  if ($env:DISCORD_WEBHOOK_URL) {
    $sentAny = $true
    try {
      $body = @{ content = $msgUrl } | ConvertTo-Json -Compress
      Invoke-RestMethod -Method Post -Uri $env:DISCORD_WEBHOOK_URL -ContentType "application/json; charset=utf-8" -Body $body | Out-Null
      if ($sendPw -and $activePw) {
        $pwBody = @{ content = $activePw } | ConvertTo-Json -Compress
        Invoke-RestMethod -Method Post -Uri $env:DISCORD_WEBHOOK_URL -ContentType "application/json; charset=utf-8" -Body $pwBody | Out-Null
      }
      Write-Host "[start.ps1] Discord notification sent."
    } catch {
      Write-Warning "[start.ps1] Failed to send Discord notification."
    }
  }

  if ($env:TELEGRAM_BOT_TOKEN -and $env:TELEGRAM_CHAT_ID) {
    $sentAny = $true
    try {
      $tgUrl = "https://api.telegram.org/bot$($env:TELEGRAM_BOT_TOKEN)/sendMessage"
      $body = @{ chat_id = $env:TELEGRAM_CHAT_ID; text = $msgUrl } | ConvertTo-Json -Compress
      Invoke-RestMethod -Method Post -Uri $tgUrl -ContentType "application/json; charset=utf-8" -Body $body | Out-Null
      if ($sendPw -and $activePw) {
        $pwBody = @{ chat_id = $env:TELEGRAM_CHAT_ID; text = $activePw } | ConvertTo-Json -Compress
        Invoke-RestMethod -Method Post -Uri $tgUrl -ContentType "application/json; charset=utf-8" -Body $pwBody | Out-Null
      }
      Write-Host "[start.ps1] Telegram notification sent."
    } catch {
      Write-Warning "[start.ps1] Failed to send Telegram notification."
    }
  }

  if ($env:NTFY_URL) {
    $sentAny = $true
    try {
      $headers = @{}
      if ($env:NTFY_TOKEN) { $headers.Authorization = "Bearer $($env:NTFY_TOKEN)" }
      Invoke-RestMethod -Method Post -Uri $env:NTFY_URL -Headers $headers -Body $msgUrl | Out-Null
      if ($sendPw -and $activePw) {
        Invoke-RestMethod -Method Post -Uri $env:NTFY_URL -Headers $headers -Body $activePw | Out-Null
      }
      Write-Host "[start.ps1] ntfy notification sent."
    } catch {
      Write-Warning "[start.ps1] Failed to send ntfy notification."
    }
  }

  if (-not $sentAny) {
    Write-Host "[start.ps1] Notifications skipped (configure Slack, Discord, Telegram, or ntfy in config\pocket.config)."
  }
}

function Test-ServerHealthy {
  try {
    $r = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/auth/status" -TimeoutSec 2 -UseBasicParsing
    return ($r.StatusCode -eq 200)
  } catch {
    return $false
  }
}

$NodeExe = (Get-Command node).Source
$CfExe = (Get-Command cloudflared).Source

"" | Set-Content -Path $ServerLog -Encoding UTF8
"" | Set-Content -Path $ServerErrLog -Encoding UTF8
"" | Set-Content -Path $TunnelLog -Encoding UTF8
"" | Set-Content -Path $TunnelErrLog -Encoding UTF8

$DaemonStarted = $false
try {
  Write-Host "[start.ps1] Starting server on 127.0.0.1:$Port..."
  $serverProc = Start-Process -FilePath $NodeExe -ArgumentList @("server.mjs") `
    -WorkingDirectory $RootDir -WindowStyle Hidden `
    -RedirectStandardOutput $ServerLog -RedirectStandardError $ServerErrLog -PassThru
  $serverProc.Id | Set-Content -Path $ServerPidFile -Encoding ASCII

  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    if (Test-ServerHealthy) { $ready = $true; break }
    if ($serverProc.HasExited) { break }
    Start-Sleep -Milliseconds 250
  }
  if (-not $ready) {
    Write-Error "Server failed to start on 127.0.0.1:$Port"
    if (Test-Path $ServerErrLog) { Get-Content $ServerErrLog -Tail 10 }
    exit 1
  }

  Write-Host "[start.ps1] Starting Cloudflare tunnel..."
  $publicUrl = ""
  $retryWait = 10
  $tunnelProc = $null

  while ($true) {
    "" | Set-Content -Path $TunnelLog -Encoding UTF8
    "" | Set-Content -Path $TunnelErrLog -Encoding UTF8

    $tunnelProc = Start-Process -FilePath $CfExe -ArgumentList @("tunnel", "--url", "http://127.0.0.1:$Port") `
      -WorkingDirectory $RootDir -WindowStyle Hidden `
      -RedirectStandardOutput $TunnelLog -RedirectStandardError $TunnelErrLog -PassThru
    $tunnelProc.Id | Set-Content -Path $TunnelPidFile -Encoding ASCII

    $publicUrl = ""
    $tunnelExited = $false
    for ($i = 0; $i -lt 60; $i++) {
      $combined = @()
      if (Test-Path $TunnelLog) { $combined += Get-Content $TunnelLog -ErrorAction SilentlyContinue }
      if (Test-Path $TunnelErrLog) { $combined += Get-Content $TunnelErrLog -ErrorAction SilentlyContinue }
      foreach ($line in $combined) {
        if ($line -match "https://[a-zA-Z0-9-]+\.trycloudflare\.com") {
          $publicUrl = $Matches[0]
          break
        }
      }
      if ($publicUrl) { break }
      if ($tunnelProc.HasExited) { $tunnelExited = $true; break }
      Start-Sleep -Milliseconds 500
    }

    if ($publicUrl) { break }

    if ($tunnelExited) {
      $errText = (Get-Content $TunnelErrLog -Raw -ErrorAction SilentlyContinue) + (Get-Content $TunnelLog -Raw -ErrorAction SilentlyContinue)
      if ($errText -match "status 429|429 Too Many Requests") {
        if (-not $Retry) {
          $ans = Read-Host "[start.ps1] Cloudflare Quick Tunnel rate-limited (429). Retry automatically until available? [Y/n]"
          if ([string]::IsNullOrWhiteSpace($ans) -or $ans -match "^[Yy]") {
            $Retry = $true
          } else {
            exit 1
          }
        }
        Write-Host "[start.ps1] Retrying Cloudflare tunnel in ${retryWait}s... (Press Ctrl+C to cancel)"
        Start-Sleep -Seconds $retryWait
        if ($retryWait -lt 30) { $retryWait += 10 }
        continue
      }
      Write-Error "Cloudflare tunnel exited before providing a URL."
      if (Test-Path $TunnelErrLog) { Get-Content $TunnelErrLog -Tail 5 }
      exit 1
    }
    break
  }

  if ($publicUrl) {
    Send-Notifications $publicUrl
  }

  Write-Host ""
  Write-Host "=========================================================="
  Write-Host "  Pocket Agent is running"
  Write-Host "  Config     : config\pocket.config"
  Write-Host ("  Public URL : {0}" -f $(if ($publicUrl) { $publicUrl } else { "(waiting... check .run\tunnel.log)" }))
  Write-Host "  Local URL  : http://127.0.0.1:$Port"
  Write-Host "  Password   : $($env:POCKET_AGENT_PASSWORD)"
  if ($Daemon) {
    Write-Host "  Mode       : background (-Daemon)"
    Write-Host "  Stop with  : .\pocket.cmd stop"
  } else {
    Write-Host "  Press Ctrl+C to stop"
  }
  Write-Host "=========================================================="

  if ($publicUrl) {
    Write-Host "  Scan with your phone:"
    & $NodeExe -e 'import(process.argv[2]).then((m) => m.default.generate(process.argv[1], { small: true })).catch(() => {})' $publicUrl qrcode-terminal
  }

  if ($Daemon) {
    $DaemonStarted = $true
    exit 0
  }

  while (-not $serverProc.HasExited -and -not $tunnelProc.HasExited) {
    Start-Sleep -Seconds 1
  }
} finally {
  if (-not ($Daemon -and $DaemonStarted)) {
    Write-Host ""
    Write-Host "[start.ps1] Shutting down..."
    & (Join-Path $PSScriptRoot "stop.ps1") | Out-Null
  }
}
