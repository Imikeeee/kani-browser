<p align="center">
  <img src="build/icon.png" width="104" height="104" alt="Kani Browser Icon" />
</p>

<h1 align="center">Kani Browser</h1>

<p align="center">
  <strong>Built for colour, clarity, and speed.</strong><br/>
  Frosted Clear glass · 2, 3 &amp; 4-tone live tinting · 4-tab tiling · 3-mode Unified Mail · Embedded AI &amp; MCP
</p>

<p align="center">
  <a href="https://kani.prettierweb.com"><strong>Try Kani Live &rarr; kani.prettierweb.com</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="./LICENSE">MIT License</a>
  &nbsp;&middot;&nbsp;
  <a href="./SECURITY.md">Security Policy</a>
</p>

<p align="center">
  <img src="docs/media/kani-home.jpg" alt="Kani Browser Glass Studio Home" width="100%" />
</p>

---

## Why Kani?

Kani is an open-source Electron/Chromium desktop browser for **Windows 11** and **Omarchy Linux (Wayland/Hyprland)** built for zero bloat, real translucent glass, and first-class multi-model AI integration — with zero telemetry.

### Measured Performance (`tools/bench.js`, Windows 11, Ryzen 9 7900X)

| Metric | Kani |
|---|---|
| **Cold start (`ready-to-show`, median)** | **400 ms** |
| **UI ready** | **225 ms** |
| **Trackers blocked** | **29 / 29 (100%)** |
| **Telemetry & background sync** | **0** |

Run the benchmark yourself: `node tools/bench.js --runs=3 --no-sites`

---

### Highlights

- **Colour & Clear Glass (`Ctrl+,`):** Turn the entire browser and live websites into translucent frosted glass over your desktop, or switch between **Matte**, **Glass**, **Clear**, **Planet**, and **Wild**. Roll OKLCH palettes across **2, 3, or 4 tones** with 1-click `Surface` (`Matte` / `Clear`), `Shift hue`, `Swap`, and `Keep`.
- **Viewport-First 120–240 FPS Tinting:** `sitelook.js` tints visible viewport elements first and time-slices offscreen DOM nodes during idle/scroll frames, with automatic high-contrast ink protection on light/dark overlays and subframe tinting.
- **Glass Studio Home (`Ctrl+T`):** Instant cached New Tab paint with a centered Search + AI Dispatch bar (`Alt+Enter` asks AI), collapsible **Localhost** dev-server rail, collapsible **Mail & Active AI** rail, floating customizable shortcut dock, and toggleable ambient **Flow**.
- **3-Mode Unified Mail (`Ctrl+M`):** Switch between **Stream**, **Split**, and **Command** layouts in one click across all your IMAP/SMTP accounts.
- **4-Tab Tiling, Multi-Tab Select & `Ctrl+G` Overview Grid:** `Shift+Click` to tile up to 4 tabs side-by-side with 1-click **Untile**; `Ctrl+Click` / `Ctrl+Shift+Click` to multi-select and drag tab groups; `Ctrl+G` to see every tab as a live card.
- **Real `kani://` Full-Page Tabs:** Click **Full** on Mail, Look, Bookmarks, History, Downloads, Applications, or AI Dashboard to open it as its own real tab (`kani://mail`, `kani://look`, `kani://bookmarks`, `kani://ai`, etc.).
- **Embedded AI Dashboard (`Ctrl+E`) & Local MCP (`kani-mcp.js`):** Ask about the page you are on, run autonomous browser tasks, switch accounts and models (Claude & Antigravity), and wire any local MCP client into Kani.
- **Speed & Everyday QoL:**
  - **Hover Preconnect + Prefetch** on `https://` links so clicks feel instant
  - **`Ctrl+Shift+C` Clean URL Copy** (strips `utm_*`, `fbclid`, `gclid`, `si`, etc.)
  - **Command Palette (`Ctrl+L` → `>`):** `> roll`, `> clear`, `> matte`, `> copy`, `> mute`, `> screenshot`
  - **Link Hover Peek**, **Native Interactive Markdown Reader (`kani-md://`)**, **Session Restore (`On startup`)**, **PiP Back-to-Tab focus**, **Check for updates**, and **Report a bug**

---

## Quick Start (Windows & Omarchy Linux)

```bash
git clone https://github.com/prettierweb/kani-browser.git
cd kani-browser
npm install
npm start
```

### Build the Standalone Windows App (`Kani.exe`)

```bash
npm run app
```

Builds `dist/Kani-win32-x64/Kani.exe` and creates a Start Menu shortcut.

### Connect Claude Code / Antigravity / MCP

Add Kani's local MCP server to your AI client config:

```json
{
  "mcpServers": {
    "kani": {
      "command": "node",
      "args": ["/absolute/path/to/kani-browser/kani-mcp.js"]
    }
  }
}
```

---

## License & Security

Kani Browser is released under the [MIT License](./LICENSE) (provided as-is, without warranty). See [SECURITY.md](./SECURITY.md) for private vulnerability reporting (`kani@prettierweb.com`).
