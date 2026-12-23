[CmdletBinding()]
param(
  [switch]$Retry
)

$splat = @{ Daemon = $true }
if ($Retry) { $splat.Retry = $true }
& (Join-Path $PSScriptRoot "start.ps1") @splat
