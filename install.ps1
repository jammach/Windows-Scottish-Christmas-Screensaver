<#
.SYNOPSIS  Installs the Scottish Christmas screensaver for the current user (no admin needed).
.DESCRIPTION
  Copies "Scottish Christmas.scr" to %LOCALAPPDATA%\ScottishChristmas and makes it the active screensaver.
  Alternatively, right-click the .scr file in Explorer and choose Install.
.PARAMETER Minutes  Idle time before the screensaver starts (default: leave the current setting alone).
#>
param([int]$Minutes = 0)
$ErrorActionPreference = 'Stop'
$src = Join-Path $PSScriptRoot 'Scottish Christmas.scr'
if (-not (Test-Path $src)) { throw "Cannot find 'Scottish Christmas.scr' next to this script." }

$dir = Join-Path $env:LOCALAPPDATA 'ScottishChristmas'
New-Item -ItemType Directory -Force $dir | Out-Null
$dst = Join-Path $dir 'Scottish Christmas.scr'
Copy-Item $src $dst -Force
Unblock-File $dst -ErrorAction SilentlyContinue     # removes the "downloaded from the internet" mark, so SmartScreen does not warn

$desktop = 'HKCU:\Control Panel\Desktop'
Set-ItemProperty $desktop -Name SCRNSAVE.EXE -Value $dst
Set-ItemProperty $desktop -Name ScreenSaveActive -Value '1'
if ($Minutes -gt 0) { Set-ItemProperty $desktop -Name ScreenSaveTimeOut -Value ([string]($Minutes * 60)) }

# tell Windows straight away (otherwise it only notices at the next sign-in)
Add-Type -Namespace Native -Name Spi -MemberDefinition '[DllImport("user32.dll")] public static extern bool SystemParametersInfo(int a, int b, IntPtr c, int d);'
[void][Native.Spi]::SystemParametersInfo(0x0011, 1, [IntPtr]::Zero, 2)   # SPI_SETSCREENSAVEACTIVE
Write-Host "Installed: $dst"
Write-Host "Preview it now with:  & '$dst' /s     (move the mouse to exit)"
Write-Host "Settings:             & '$dst' /c     (frame rate and sound; sound is off by default)"
