#!/usr/bin/env bash
set -euo pipefail

# Kani Browser — 1-command Linux / Arch / CachyOS / Omarchy installer
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="${HOME}/.local/share/applications"
BIN_DIR="${HOME}/.local/bin"
ICON_DIR="${HOME}/.local/share/icons/hicolor/512x512/apps"

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: Node.js and npm are required to install Kani Browser."
  echo "  Arch / CachyOS / Omarchy: sudo pacman -S nodejs npm"
  echo "  Ubuntu / Debian:          sudo apt install nodejs npm"
  echo "  Fedora:                   sudo dnf install nodejs npm"
  exit 1
fi

echo "Installing Kani Browser dependencies..."
cd "$DIR"
npm install

ELECTRON_BIN="$DIR/node_modules/.bin/electron"
if [ ! -x "$ELECTRON_BIN" ]; then
  echo "Error: Electron binary not found at $ELECTRON_BIN"
  exit 1
fi

# Ensure Electron runtime is downloaded during install so first launch is instant
"$ELECTRON_BIN" --version >/dev/null 2>&1 || true

mkdir -p "$APP_DIR" "$BIN_DIR" "$ICON_DIR"

if [ -f "$DIR/site-app/public/kani-icon.png" ]; then
  cp "$DIR/site-app/public/kani-icon.png" "$ICON_DIR/kani-browser.png"
elif [ -f "$DIR/build/icon.png" ]; then
  cp "$DIR/build/icon.png" "$ICON_DIR/kani-browser.png"
fi

cat > "$BIN_DIR/kani" <<EOF
#!/usr/bin/env bash
export PATH="$BIN_DIR:\$PATH"
unset ELECTRON_RUN_AS_NODE
exec "$ELECTRON_BIN" "$DIR" --ozone-platform-hint=auto --disable-features=Vulkan "\$@"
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

command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APP_DIR" 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -f -t "${HOME}/.local/share/icons/hicolor" 2>/dev/null || true

echo ""
echo "Done! Launch Kani from your app launcher or run: kani"
case ":$PATH:" in
  *":$BIN_DIR:"*) ;;
  *) echo "Note: add $BIN_DIR to your PATH to run 'kani' from any terminal." ;;
esac
