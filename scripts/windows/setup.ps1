[CmdletBinding()]
param(
  [switch]$AutoInstall,
  [switch]$Defaults
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch {}
$RootDir = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $RootDir

$LocalBinDir = Join-Path $RootDir ".bin"
$VenvDir = Join-Path $LocalBinDir "venv"
$PythonBinDir = Join-Path $LocalBinDir "python"
$NodeBinDir = Join-Path $LocalBinDir "node"
$env:PATH = "$(Join-Path $VenvDir 'Scripts');$PythonBinDir;$NodeBinDir;$LocalBinDir;$env:PATH"

Write-Host "== Pocket Agent Setup (Windows) =="

function Test-PythonExe([string]$ExePath, [string[]]$PrefixArgs = @()) {
  if (-not $ExePath) { return $null }
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $argsList = @()
    if ($PrefixArgs) { $argsList += $PrefixArgs }
    $argsList += @("-c", "import sys; sys.version_info >= (3, 8) or sys.exit(1); print(sys.executable)")
    $out = & $ExePath @argsList 2>$null
    if ($LASTEXITCODE -eq 0 -and $out) {
      $resolved = ($out | Select-Object -Last 1).ToString().Trim()
      if ($resolved -and (Test-Path $resolved)) {
        return $resolved
      }
    }
  } catch {
  } finally {
    $ErrorActionPreference = $prevPref
  }
  return $null
}

function Resolve-PythonCommand {
  $localCandidates = @(
    (Join-Path $VenvDir "Scripts\python.exe"),
    (Join-Path $PythonBinDir "python.exe")
  )
  foreach ($cand in $localCandidates) {
    if (Test-Path $cand) {
      $resolved = Test-PythonExe $cand
      if ($resolved) { return $resolved }
    }
  }
  foreach ($cand in @("python3", "python", "py")) {
    $cmd = Get-Command $cand -ErrorAction SilentlyContinue
    if ($cmd) {
      $prefix = if ($cand -eq "py") { @("-3") } else { @() }
      $resolved = Test-PythonExe $cmd.Source $prefix
      if ($resolved) { return $resolved }
    }
  }
  return $null
}

function Test-HasWinpty([string]$PyExe) {
  if (-not $PyExe) { return $false }
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $PyExe -c "import winpty" 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  } finally {
    $ErrorActionPreference = $prevPref
  }
}

function Test-WorkingCloudflared {
  $cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
  if (-not $cmd) { return $false }
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $cmd.Source --version 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  } finally {
    $ErrorActionPreference = $prevPref
  }
}

$PythonCmd = Resolve-PythonCommand
$NeedPython = ($null -eq $PythonCmd)
$NeedWinpty = if ($NeedPython) { $true } else { -not (Test-HasWinpty $PythonCmd) }
$NeedNode = $false
$NeedCf = -not (Test-WorkingCloudflared)

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  $NeedNode = $true
} else {
  $nodeMajor = 0
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $nodeMajor = [int](& $nodeCmd.Source -p 'parseInt(process.versions.node, 10)' 2>$null)
  } catch {
  } finally {
    $ErrorActionPreference = $prevPref
  }
  if ($nodeMajor -lt 18) { $NeedNode = $true }
}

function Invoke-DownloadFile([string]$Url, [string]$OutFile) {
  $parentDir = Split-Path $OutFile -Parent
  if ($parentDir) {
    New-Item -ItemType Directory -Force -Path $parentDir | Out-Null
  }
  $tmpFile = "$OutFile.tmp"
  if (Test-Path $tmpFile) { Remove-Item $tmpFile -Force -ErrorAction SilentlyContinue }

  $curlCmd = Get-Command curl.exe -ErrorAction SilentlyContinue
  if ($curlCmd) {
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
      & $curlCmd.Source -fsSL --retry 3 --retry-delay 2 --connect-timeout 20 -o $tmpFile $Url | Out-Null
      $curlExit = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $prevPref
    }
    if ($curlExit -eq 0 -and (Test-Path $tmpFile) -and (Get-Item $tmpFile).Length -gt 0) {
      Move-Item -Path $tmpFile -Destination $OutFile -Force | Out-Null
      return
    }
    if (Test-Path $tmpFile) { Remove-Item $tmpFile -Force -ErrorAction SilentlyContinue }
  }

  $lastErr = $null
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    try {
      Invoke-WebRequest -Uri $Url -OutFile $tmpFile -UseBasicParsing | Out-Null
      if ((Test-Path $tmpFile) -and (Get-Item $tmpFile).Length -gt 0) {
        Move-Item -Path $tmpFile -Destination $OutFile -Force | Out-Null
        return
      }
    } catch {
      $lastErr = $_
      if (Test-Path $tmpFile) { Remove-Item $tmpFile -Force -ErrorAction SilentlyContinue }
      if ($attempt -lt 3) { Start-Sleep -Seconds 2 }
    }
  }
  throw "Failed to download $Url : $lastErr"
}

function Install-PythonLocal {
  $ver = "3.12.16"
  $tag = "20261215"
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "aarch64" } else { "x86_64" }
  $url = "https://github.com/astral-sh/python-build-standalone/releases/download/$tag/cpython-$ver%2B$tag-$arch-pc-windows-msvc-install_only_stripped.tar.gz"
  $tmpTgz = Join-Path $LocalBinDir "python.tar.gz"
  $tmpExtract = Join-Path $LocalBinDir "python_tmp"

  New-Item -ItemType Directory -Force -Path $LocalBinDir | Out-Null
  Write-Host "[setup.ps1] Downloading Python $ver ($arch-pc-windows-msvc) into .\.bin\python ..."
  Invoke-DownloadFile $url $tmpTgz
  if (Test-Path $tmpExtract) { Remove-Item $tmpExtract -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $tmpExtract | Out-Null
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & tar.exe -xzf $tmpTgz -C $tmpExtract 2>&1 | Out-Null
    $tarExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevPref
  }
  if ($tarExit -ne 0) {
    Write-Error "Failed to extract Python archive with tar.exe."
    exit 1
  }
  if (Test-Path $PythonBinDir) { Remove-Item $PythonBinDir -Recurse -Force }
  Move-Item -Path (Join-Path $tmpExtract "python") -Destination $PythonBinDir | Out-Null
  Remove-Item $tmpTgz -Force -ErrorAction SilentlyContinue
  Remove-Item $tmpExtract -Recurse -Force -ErrorAction SilentlyContinue

  $pyExe = Join-Path $PythonBinDir "python.exe"
  $verified = Test-PythonExe $pyExe
  if (-not $verified) {
    Write-Error "Python installation verification failed at $pyExe"
    exit 1
  }
  $script:PythonCmd = $verified
}

function Install-WinptyLocal([string]$PyExe) {
  $targetPy = $PyExe
  $inLocalBin = $targetPy.StartsWith($LocalBinDir, [System.StringComparison]::OrdinalIgnoreCase)
  if (-not $inLocalBin) {
    Write-Host "[setup.ps1] Creating isolated Python venv in .\.bin\venv ..."
    if (Test-Path $VenvDir) { Remove-Item $VenvDir -Recurse -Force }
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
      & $targetPy -m venv $VenvDir 2>$null | Out-Null
    } finally {
      $ErrorActionPreference = $prevPref
    }
    $venvPy = Join-Path $VenvDir "Scripts\python.exe"
    if ($LASTEXITCODE -eq 0 -and (Test-Path $venvPy)) {
      $targetPy = $venvPy
    } else {
      Write-Warning "[setup.ps1] System Python venv unavailable; installing isolated Python into .\.bin\python ..."
      Install-PythonLocal
      $targetPy = $script:PythonCmd
    }
  }

  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $targetPy -m pip --version 2>$null | Out-Null
    $pipExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevPref
  }
  if ($pipExit -ne 0) {
    Write-Host "[setup.ps1] Bootstrapping pip..."
    $prevPref = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
      & $targetPy -m ensurepip --upgrade | Out-Host
      $ensureExit = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $prevPref
    }
    if ($ensureExit -ne 0) {
      Write-Error "Failed to bootstrap pip."
      exit 1
    }
  }

  Write-Host "[setup.ps1] Installing pywinpty into isolated environment..."
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $targetPy -m pip install --no-warn-script-location --upgrade pywinpty | Out-Host
    $pipInstExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevPref
  }
  if ($pipInstExit -ne 0 -or -not (Test-HasWinpty $targetPy)) {
    Write-Error "Failed to install pywinpty. Check your internet connection or install manually."
    exit 1
  }
  $script:PythonCmd = $targetPy
}

function Install-NodeLocal {
  $ver = "v22.14.0"
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "arm64" } else { "x64" }
  $zipName = "node-$ver-win-$arch"
  $url = "https://nodejs.org/dist/$ver/$zipName.zip"
  $tmpZip = Join-Path $LocalBinDir "node.zip"
  $tmpExtract = Join-Path $LocalBinDir "node_tmp"

  New-Item -ItemType Directory -Force -Path $LocalBinDir | Out-Null
  Write-Host "[setup.ps1] Downloading Node.js $ver (win-$arch) into .\.bin\node ..."
  Invoke-DownloadFile $url $tmpZip
  if (Test-Path $tmpExtract) { Remove-Item $tmpExtract -Recurse -Force }
  Expand-Archive -Path $tmpZip -DestinationPath $tmpExtract -Force | Out-Null
  if (Test-Path $NodeBinDir) { Remove-Item $NodeBinDir -Recurse -Force }
  Move-Item -Path (Join-Path $tmpExtract $zipName) -Destination $NodeBinDir | Out-Null
  Remove-Item $tmpZip -Force -ErrorAction SilentlyContinue
  Remove-Item $tmpExtract -Recurse -Force -ErrorAction SilentlyContinue
}

function Install-CloudflaredLocal {
  $url = "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
  $dest = Join-Path $LocalBinDir "cloudflared.exe"

  New-Item -ItemType Directory -Force -Path $LocalBinDir | Out-Null
  Write-Host "[setup.ps1] Downloading cloudflared.exe into .\.bin\cloudflared.exe ..."
  Invoke-DownloadFile $url $dest
  if (-not (Test-WorkingCloudflared)) {
    Write-Error "Downloaded cloudflared.exe failed verification at $dest"
    exit 1
  }
}

if ($NeedPython -or $NeedWinpty -or $NeedNode -or $NeedCf) {
  Write-Host ""
  Write-Host "Missing required tools:"
  if ($NeedPython) { Write-Host "  - python (>= 3.8)  (manual: https://www.python.org/downloads/windows/)" }
  if ($NeedWinpty) { Write-Host "  - pywinpty         (manual: pip install pywinpty)" }
  if ($NeedNode)   { Write-Host "  - node (>= 18)     (manual: https://nodejs.org)" }
  if ($NeedCf)     { Write-Host "  - cloudflared      (manual: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)" }
  Write-Host ""

  $doLocal = $false
  if ($AutoInstall) {
    $doLocal = $true
  } else {
    Write-Host "Install missing tools locally into .\.bin\ (no admin required, isolated)?"
    Write-Host "Choose 'n' to exit, install them yourself, and re-run .\pocket.cmd setup."
    $reply = Read-Host "Proceed with local install? [Y/n]"
    if ([string]::IsNullOrWhiteSpace($reply) -or $reply -match "^[Yy]") {
      $doLocal = $true
    }
  }

  if ($doLocal) {
    if ($NeedPython) { Install-PythonLocal }
    if ($NeedWinpty) { Install-WinptyLocal $script:PythonCmd }
    if ($NeedNode)   { Install-NodeLocal }
    if ($NeedCf)     { Install-CloudflaredLocal }
  } else {
    Write-Error "Please install the missing tools manually and re-run .\pocket.cmd setup (or run: .\pocket.cmd setup -AutoInstall)."
    exit 1
  }
}

$pyVer = (& $PythonCmd -c "import platform; print(platform.python_version())").Trim()
Write-Host ("  [OK] python      : {0} (Python {1})" -f $PythonCmd, $pyVer)
Write-Host ("  [OK] node        : {0} ({1})" -f (Get-Command node).Source, (& node -v))
Write-Host ("  [OK] cloudflared : {0}" -f (Get-Command cloudflared).Source)

if (-not (Test-Path (Join-Path $RootDir "node_modules"))) {
  Write-Host "[setup.ps1] Installing npm packages..."
  $prevPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & npm install --no-audit --no-fund
    $npmExit = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prevPref
  }
  if ($npmExit -ne 0) { exit $npmExit }
} else {
  Write-Host "  [OK] node_modules: ready"
}

$EnvFile = Join-Path $RootDir "config\pocket.config"
$WriteConfig = $true

if (Test-Path $EnvFile) {
  if ($Defaults) {
    $WriteConfig = $false
  } else {
    Write-Host ""
    $reconf = Read-Host "config\pocket.config already exists. Reconfigure it now? [y/N]"
    if ($reconf -notmatch "^[Yy]") {
      $WriteConfig = $false
    }
  }
}

if ($WriteConfig) {
  $curPort = "3789"
  $curSecret = ""
  if (Test-Path $EnvFile) {
    foreach ($line in Get-Content $EnvFile) {
      $t = $line.Trim()
      if (-not $t -or $t.StartsWith("#")) { continue }
      $eq = $t.IndexOf("=")
      if ($eq -le 0) { continue }
      $k = $t.Substring(0, $eq).Trim()
      $v = $t.Substring($eq + 1).Trim().Trim("'`"")
      if ($k -eq "PORT" -and $v) { $curPort = $v }
      if ($k -eq "POCKET_AGENT_SESSION_SECRET" -and $v) { $curSecret = $v }
    }
  }

  $genPass = (& $PythonCmd -c "import secrets; print(secrets.token_urlsafe(12))").Trim()
  $genSecret = if ($curSecret) { $curSecret } else { (& $PythonCmd -c "import secrets; print(secrets.token_hex(32))").Trim() }

  $cfgPort = $curPort
  $cfgPass = $genPass
  $cfgCwd = ""
  $cfgNotifyPw = "0"
  $cfgSlack = ""
  $cfgDiscord = ""
  $cfgTgToken = ""
  $cfgTgChat = ""
  $cfgNtfy = ""

  if (-not $Defaults) {
    Write-Host ""
    Write-Host "--- Configuration (press Enter to accept defaults) ---"
    $inPort = Read-Host "1) Local port [$curPort]"
    if (-not [string]::IsNullOrWhiteSpace($inPort)) { $cfgPort = $inPort.Trim() }

    $inPass = Read-Host "2) Access password [Enter = auto-generate random]"
    if (-not [string]::IsNullOrWhiteSpace($inPass)) { $cfgPass = $inPass }

    $inCwd = Read-Host "3) Default starting folder [Enter = user home]"
    if (-not [string]::IsNullOrWhiteSpace($inCwd)) { $cfgCwd = $inCwd.Trim() }

    Write-Host "4) Optional startup notification channel:"
    Write-Host "     0) None - just scan QR code in terminal (default)"
    Write-Host "     1) Slack (Incoming Webhook URL)"
    Write-Host "     2) Discord (Webhook URL)"
    Write-Host "     3) Telegram (Bot Token + Chat ID)"
    Write-Host "     4) ntfy (Topic URL, e.g. https://ntfy.sh/my-topic)"
    $inCh = Read-Host "   Select [0-4, Enter = 0]"
    switch ($inCh) {
      "1" { $cfgSlack = Read-Host "   Slack Webhook URL" }
      "2" { $cfgDiscord = Read-Host "   Discord Webhook URL" }
      "3" {
        $cfgTgToken = Read-Host "   Telegram Bot Token"
        $cfgTgChat = Read-Host "   Telegram Chat ID  "
      }
      "4" { $cfgNtfy = Read-Host "   ntfy Topic URL" }
    }

    if ($cfgSlack -or $cfgDiscord -or $cfgTgToken -or $cfgNtfy) {
      $inNpw = Read-Host "   Also send password in notifications? [y/N]"
      if ($inNpw -match "^[Yy]") { $cfgNotifyPw = "1" }
    }
  }

  New-Item -ItemType Directory -Force -Path (Split-Path $EnvFile -Parent) | Out-Null
  $lines = @(
    "PORT=$cfgPort"
    "POCKET_AGENT_PASSWORD=$cfgPass"
    "POCKET_AGENT_SESSION_SECRET=$genSecret"
    "NOTIFY_SEND_PASSWORD=$cfgNotifyPw"
    ($(if ($cfgCwd) { "DEFAULT_CWD=$cfgCwd" } else { "# DEFAULT_CWD=~" }))
    ($(if ($cfgSlack) { "SLACK_WEBHOOK_URL=$cfgSlack" } else { "# SLACK_WEBHOOK_URL=" }))
    ($(if ($cfgDiscord) { "DISCORD_WEBHOOK_URL=$cfgDiscord" } else { "# DISCORD_WEBHOOK_URL=" }))
    ($(if ($cfgTgToken) { "TELEGRAM_BOT_TOKEN=$cfgTgToken" } else { "# TELEGRAM_BOT_TOKEN=" }))
    ($(if ($cfgTgChat) { "TELEGRAM_CHAT_ID=$cfgTgChat" } else { "# TELEGRAM_CHAT_ID=" }))
    ($(if ($cfgNtfy) { "NTFY_URL=$cfgNtfy" } else { "# NTFY_URL=" }))
  )
  [System.IO.File]::WriteAllLines($EnvFile, [string[]]$lines, [System.Text.UTF8Encoding]::new($false))
  Write-Host "[setup.ps1] Saved config\pocket.config."
}

Write-Host ""
Write-Host "Setup ready! Start anytime with: .\pocket.cmd start  (or .\pocket.cmd daemon)"
