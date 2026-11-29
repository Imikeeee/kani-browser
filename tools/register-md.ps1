# Register Kani.exe as a Windows "Open with" & right-click "Open in Kani" handler for .md / .markdown files (HKCU, no admin required).
$root = Split-Path $PSScriptRoot -Parent
$exe = Join-Path $root "dist\Kani-win32-x64\Kani.exe"
$cmd = "`"$exe`" `"%1`""

# 1. Applications\Kani.exe (shows Kani in Windows "Open with" list)
New-Item -Path "HKCU:\Software\Classes\Applications\Kani.exe\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\Applications\Kani.exe\shell\open\command" -Name "(Default)" -Value $cmd
New-Item -Path "HKCU:\Software\Classes\Applications\Kani.exe\SupportedTypes" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\Applications\Kani.exe\SupportedTypes" -Name ".md" -Value ""
Set-ItemProperty -Path "HKCU:\Software\Classes\Applications\Kani.exe\SupportedTypes" -Name ".markdown" -Value ""

# 2. ProgID Kani.Markdown + OpenWithProgids for .md and .markdown
New-Item -Path "HKCU:\Software\Classes\Kani.Markdown\shell\open\command" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\Kani.Markdown" -Name "(Default)" -Value "Kani Markdown Document"
Set-ItemProperty -Path "HKCU:\Software\Classes\Kani.Markdown\DefaultIcon" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Classes\Kani.Markdown\DefaultIcon" -Name "(Default)" -Value "`"$exe`",0"
Set-ItemProperty -Path "HKCU:\Software\Classes\Kani.Markdown\shell\open\command" -Name "(Default)" -Value $cmd

foreach ($ext in @(".md", ".markdown")) {
  New-Item -Path "HKCU:\Software\Classes\$ext\OpenWithProgids" -Force | Out-Null
  Set-ItemProperty -Path "HKCU:\Software\Classes\$ext\OpenWithProgids" -Name "Kani.Markdown" -Value ""

  # 3. Direct "Open in Kani" right-click context menu entry on .md / .markdown files
  New-Item -Path "HKCU:\Software\Classes\SystemFileAssociations\$ext\shell\OpenInKani\command" -Force | Out-Null
  Set-ItemProperty -Path "HKCU:\Software\Classes\SystemFileAssociations\$ext\shell\OpenInKani" -Name "(Default)" -Value "Open in Kani"
  Set-ItemProperty -Path "HKCU:\Software\Classes\SystemFileAssociations\$ext\shell\OpenInKani" -Name "Icon" -Value "`"$exe`",0"
  Set-ItemProperty -Path "HKCU:\Software\Classes\SystemFileAssociations\$ext\shell\OpenInKani\command" -Name "(Default)" -Value $cmd
}

Write-Output "Registered Kani as .md / .markdown Open With + right-click 'Open in Kani' handler."
