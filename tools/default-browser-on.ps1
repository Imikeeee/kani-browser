# Lets Windows offer Kani as a browser: it appears in Settings > Apps > Default apps, where you pick it.
# Only your own user's registry (HKCU). Nothing is made default here; Windows only lets you do that yourself.
# Saved pages and PDFs (KaniHTML, KaniPDF) are toolsile-types.ps1's; this only adds web addresses.
# Undo: tools\default-browser-off.ps1
$exe = (Resolve-Path (Join-Path $PSScriptRoot '..\dist\Kani-win32-x64\Kani.exe')).Path
$open = "`"$exe`" `"%1`""
function Key($path, $values) {
  New-Item -Path $path -Force | Out-Null
  foreach ($k in $values.Keys) { Set-ItemProperty -Path $path -Name $k -Value $values[$k] }
}
foreach ($id in @('KaniURL')) {
  $root = "HKCU:\Software\Classes\$id"
  Key $root @{ '(default)' = $(if ($id -eq 'KaniURL') { 'Kani web address' } else { 'Kani page' }) }
  if ($id -eq 'KaniURL') { Set-ItemProperty -Path $root -Name 'URL Protocol' -Value '' }
  Key "$root\DefaultIcon" @{ '(default)' = "$exe,0" }
  Key "$root\shell\open\command" @{ '(default)' = $open }
}
$app = 'HKCU:\Software\Clients\StartMenuInternet\Kani'
Key $app @{ '(default)' = 'Kani' }
Key "$app\DefaultIcon" @{ '(default)' = "$exe,0" }
Key "$app\shell\open\command" @{ '(default)' = "`"$exe`"" }
Key "$app\Capabilities" @{ 'ApplicationName' = 'Kani'; 'ApplicationDescription' = 'Kani browser'; 'ApplicationIcon' = "$exe,0" }
Key "$app\Capabilities\URLAssociations" @{ 'http' = 'KaniURL'; 'https' = 'KaniURL' }
Key "$app\Capabilities\FileAssociations" @{ '.html' = 'KaniHTML'; '.htm' = 'KaniHTML'; '.pdf' = 'KaniPDF'; '.svg' = 'KaniHTML' }
Key 'HKCU:\Software\RegisteredApplications' @{ 'Kani' = 'Software\Clients\StartMenuInternet\Kani\Capabilities' }
'Kani is registered. Pick it in Settings > Apps > Default apps > Kani > Set default.'
