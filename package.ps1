# Makes dist\Scottish-Christmas-Screensaver-Windows-<version>.zip: the .scr, the two scripts and a short README.
param([string]$Version = '1.0.0')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path 'dist/Scottish Christmas.scr')) { throw 'Run .\build.ps1 first.' }
$name = "Scottish-Christmas-Screensaver-Windows-$Version"
$stage = Join-Path $env:TEMP $name
Remove-Item $stage -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory $stage | Out-Null
Copy-Item 'dist/Scottish Christmas.scr' $stage
Copy-Item install.ps1, uninstall.ps1, LICENSE $stage
@"
Scottish Christmas Screensaver for Windows $Version
=====================================================

An endless flight over snowy UK rooftops and treetops, with Santa's sleigh dropping presents down the chimneys.
(Windows port of the Mac Scottish Christmas Screensaver. MIT licence, see LICENSE.)

INSTALL
  Right-click install.ps1 and choose "Run with PowerShell".
  (If PowerShell refuses:  powershell -ExecutionPolicy Bypass -File .\install.ps1 )
  Then open Settings > Personalisation > Lock screen > Screen saver settings to preview it or set the wait time.
  Settings (frame rate, sound): the Settings button there, or  "Scottish Christmas.scr" /c

REMOVE
  Right-click uninstall.ps1 and choose "Run with PowerShell".   (add -Purge to delete saved settings too)

IF WINDOWS BLOCKS IT
  "Windows protected your PC":  click More info, then Run anyway. (The file is not code-signed.)
  "An Application Control policy has blocked this file":  that is Smart App Control, which blocks all unsigned
  programs. Turn it off in Windows Security > App & browser control > Smart App Control settings (this cannot be
  undone without resetting Windows), or use a copy signed with a publicly trusted certificate.

Needs Windows 10 or 11 (64-bit) and the Microsoft Edge WebView2 runtime (already part of Windows 11).
Sound is off by default; turn it on in Settings.
Full README, source and troubleshooting: the project page.
"@ | Set-Content (Join-Path $stage 'README.txt') -Encoding UTF8
$zip = "dist/$name.zip"
Remove-Item $zip -Force -ErrorAction SilentlyContinue
Compress-Archive -Path "$stage\*" -DestinationPath $zip -CompressionLevel Optimal
Remove-Item $stage -Recurse -Force
$f = Get-Item $zip
"Built $($f.FullName) ($([math]::Round($f.Length / 1MB, 1)) MB)"
(Get-FileHash $zip -Algorithm SHA256).Hash + '  ' + $f.Name
