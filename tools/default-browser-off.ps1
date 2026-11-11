# Undoes default-browser-on.ps1: Kani is no longer offered as a browser. Whatever browser you picked in
# Settings before stays picked; links that were set to Kani fall back to Windows asking which app to use.
Remove-ItemProperty -Path 'HKCU:\Software\RegisteredApplications' -Name 'Kani' -ErrorAction SilentlyContinue
foreach ($p in 'HKCU:\Software\Clients\StartMenuInternet\Kani', 'HKCU:\Software\Classes\KaniURL') {
  if (Test-Path $p) { Remove-Item -Path $p -Recurse -Force }
}
'Kani is no longer registered as a browser.'
