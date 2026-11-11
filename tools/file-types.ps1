# Tells Windows that Kani can open saved web pages and PDFs, so Kani shows up under "Open with" and in
# Settings > Default apps. It does NOT change what opens them: Windows only lets you pick that yourself.
#
#   powershell -ExecutionPolicy Bypass -File tools\file-types.ps1          add Kani as a choice
#   powershell -ExecutionPolicy Bypass -File tools\file-types.ps1 -Undo    take every trace of it out again
#
# Everything is under HKEY_CURRENT_USER (this Windows account only, no admin). Nothing existing is edited:
# the script only adds its own keys and one value per file type, and -Undo removes exactly those.
param([switch]$Undo)

$exe = Join-Path (Split-Path $PSScriptRoot -Parent) 'dist\Kani-win32-x64\Kani.exe'
$classes = 'HKCU:\Software\Classes'
$types = @{ '.html' = 'KaniHTML'; '.htm' = 'KaniHTML'; '.xhtml' = 'KaniHTML'; '.svg' = 'KaniHTML'; '.pdf' = 'KaniPDF' }
$names = @{ 'KaniHTML' = 'Web page (Kani)'; 'KaniPDF' = 'PDF document (Kani)' }

if ($Undo) {
  foreach ($id in $names.Keys) { Remove-Item "$classes\$id" -Recurse -Force -ErrorAction SilentlyContinue }
  foreach ($ext in $types.Keys) { Remove-ItemProperty "$classes\$ext\OpenWithProgids" -Name $types[$ext] -ErrorAction SilentlyContinue }
  Remove-Item "$classes\Applications\Kani.exe" -Recurse -Force -ErrorAction SilentlyContinue
  Remove-Item 'HKCU:\Software\Kani' -Recurse -Force -ErrorAction SilentlyContinue
  Remove-ItemProperty 'HKCU:\Software\RegisteredApplications' -Name 'Kani' -ErrorAction SilentlyContinue
  Write-Output 'Kani removed from Open with and Default apps.'
  exit 0
}

if (-not (Test-Path $exe)) { Write-Output "Kani.exe not found at $exe. Run 'npm run app' first."; exit 1 }
# Makes a key only when it is missing. An existing key (and other apps' values in it) is left exactly as it is.
function Need($key) { if (-not (Test-Path $key)) { New-Item $key -Force | Out-Null } }
$open = "`"$exe`" `"%1`""

foreach ($id in $names.Keys) {
  Need "$classes\$id\shell\open\command"
  Set-ItemProperty "$classes\$id" -Name '(Default)' -Value $names[$id]
  Need "$classes\$id\DefaultIcon"
  Set-ItemProperty "$classes\$id\DefaultIcon" -Name '(Default)' -Value "`"$exe`",0"
  Set-ItemProperty "$classes\$id\shell\open\command" -Name '(Default)' -Value $open
}
foreach ($ext in $types.Keys) {
  Need "$classes\$ext\OpenWithProgids"
  New-ItemProperty "$classes\$ext\OpenWithProgids" -Name $types[$ext] -Value '' -PropertyType String -Force | Out-Null
}
Need "$classes\Applications\Kani.exe\shell\open\command"
Set-ItemProperty "$classes\Applications\Kani.exe" -Name 'FriendlyAppName' -Value 'Kani'
Set-ItemProperty "$classes\Applications\Kani.exe\shell\open\command" -Name '(Default)' -Value $open
Need "$classes\Applications\Kani.exe\SupportedTypes"
foreach ($ext in $types.Keys) { New-ItemProperty "$classes\Applications\Kani.exe\SupportedTypes" -Name $ext -Value '' -PropertyType String -Force | Out-Null }

Need 'HKCU:\Software\Kani\Capabilities\FileAssociations'
Set-ItemProperty 'HKCU:\Software\Kani\Capabilities' -Name 'ApplicationName' -Value 'Kani'
Set-ItemProperty 'HKCU:\Software\Kani\Capabilities' -Name 'ApplicationDescription' -Value 'Kani browser: web pages and PDFs'
foreach ($ext in $types.Keys) { Set-ItemProperty 'HKCU:\Software\Kani\Capabilities\FileAssociations' -Name $ext -Value $types[$ext] }
Need 'HKCU:\Software\RegisteredApplications'
Set-ItemProperty 'HKCU:\Software\RegisteredApplications' -Name 'Kani' -Value 'Software\Kani\Capabilities'

Write-Output 'Kani is now a choice for .html .htm .xhtml .svg .pdf. Nothing that opens today has changed.'
