#!/usr/bin/env bash
set -euo pipefail

# Kani Browser — 1-command Linux / Arch / CachyOS / Omarchy installer
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${HOME}/.local/share/applications"
BIN_DIR="${HOME}/.local/bin"
ICON_DIR="${HOME}/.local/share/icons/hicolor/256x256/apps"

echo "Installing Kani Browser dependencies..."
cd "$DIR"
npm install

mkdir -p "$APP_DIR" "$BIN_DIR" "$ICON_DIR"

if [ -f "$DIR/site-app/public/kani-icon.png" ]; then
  cp "$DIR/site-app/public/kani-icon.png" "$ICON_DIR/kani-browser.png"
fi

cat > "$BIN_DIR/kani" <<EOF
#!/usr/bin/env bash
unset ELECTRON_RUN_AS_NODE
cd "$DIR"
exec npx electron . --ozone-platform-hint=auto "\$@"
EOF
chmod +x "$BIN_DIR/kani"

cat > "$APP_DIR/kani-browser.desktop" <<EOF
[Desktop Entry]
Name=Kani Browser
Comment=Built for colour, clarity, and speed
Exec=$BIN_DIR/kani %U
Icon=kani-browser
Terminal=false
Type=Application
Categories=Network;WebBrowser;
MimeType=text/html;text/xml;application/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;
StartupWMClass=kani-browser
EOF

echo ""
echo "Done! Launch Kani from your app launcher or run: kani"
