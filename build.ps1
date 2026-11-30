# Builds dist\Scottish Christmas.scr: inline the web files -> dotnet publish -> copy the single exe.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
node tools/inline.mjs
if ($LASTEXITCODE) { throw 'inline failed' }
dotnet publish host -c Release -o host/publish
if ($LASTEXITCODE) { throw 'dotnet publish failed' }
New-Item -ItemType Directory -Force dist | Out-Null
Copy-Item host/publish/ScottishChristmas.exe 'dist/Scottish Christmas.scr' -Force
$f = Get-Item 'dist/Scottish Christmas.scr'
"Built $($f.FullName) ($([math]::Round($f.Length / 1MB, 1)) MB)"
