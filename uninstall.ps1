<#
.SYNOPSIS  Removes the Scottish Christmas screensaver for the current user.
.PARAMETER Purge  Also delete the saved settings (HKCU\Software\ScottishChristmas) and the browser cache.
#>
param([switch]$Purge)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'ScottishChristmas'
$dst = Join-Path $dir 'Scottish Christmas.scr'

$desktop = 'HKCU:\Control Panel\Desktop'
$current = (Get-ItemProperty $desktop -Name SCRNSAVE.EXE -ErrorAction SilentlyContinue).'SCRNSAVE.EXE'
if ($current -eq $dst) {
  Remove-ItemProperty $desktop -Name SCRNSAVE.EXE -ErrorAction SilentlyContinue
  Set-ItemProperty $desktop -Name ScreenSaveActive -Value '0'
  Write-Host 'Screensaver turned off (it was the active one).'
}
# stop a running copy, and any browser process that is using this app's own data folder (and only that one)
Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $dst } | Stop-Process -Force
Get-CimInstance Win32_Process -Filter "Name = 'msedgewebview2.exe'" | Where-Object { $_.CommandLine -match 'ScottishChristmas' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 500
Remove-Item $dst -Force -ErrorAction SilentlyContinue
if ($Purge) {
  Remove-Item $dir -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item 'HKCU:\Software\ScottishChristmas' -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host 'Settings and cache removed.'
}
Write-Host 'Uninstalled.'
