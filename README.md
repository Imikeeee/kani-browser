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
  <a href="https://kani.prettierweb.com/#changelog"><strong>Changelog</strong></a>
  &nbsp;&middot;&nbsp;
  <a href="./LICENSE">MIT License</a>
  &nbsp;&middot;&nbsp;
  <a href="./SECURITY.md">Security Policy</a>
</p>

<p align="center">
  <img src="docs/media/kani-home.png" alt="Kani Browser" width="100%" />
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

- **Kani Shields (`34 / 34` checks passing):** Built-in tracker & ad blocking (`29/29`), cosmetic ad-slot hiding, per-session anti-fingerprinting (Canvas & Audio farbling, quantized CPU/RAM, Battery API removed), automatic HTTPS upgrades (with localhost/LAN bypass), 3rd-party subresource cookie stripping, URL tracker stripping (`utm_*`, `fbclid`, `gclid`, `si`), `Sec-GPC: 1`, cross-origin Referrer trimming, WebRTC IP leak lock, and hardware sensor lockdown (USB, HID, Bluetooth, Serial, MIDI).
- **Isolated Workspace Containers & Per-Container Proxy (`Ctrl+Alt+1..9`):** Up to 9 named workspaces with permanent **Pinned Essentials**, optional per-workspace **Isolated Containers** (`persist:kani-ws-*`), and per-container **SOCKS5 / HTTP proxy routing** with zero leaks.
- **Tab Bar Anywhere & Compact Auto-Hide (`Ctrl+Shift+S`):** Place tabs on **Top, Bottom, Left, or Right** (vertical sidebar with drag-reorder), or tuck them away in Compact hover-reveal mode.
- **2D OKLCH Colour Pad, Clear Glass & Acrylic Pop-Outs (`Ctrl+,`):** Drag Ground, Accent & Surface dots live with harmony lines, tune the analogous **Gradient** wash, and tint entire websites (including Shadow DOM: X Chat DMs, Reddit, drawers) with zero-flash first paint.
- **AI Mission Control (`Ctrl+E`) & Local MCP (`kani-mcp.js`):** Inline `+ New Task` composer, live agent cards with step symbols (`✓` / `●` / `⏸` / `✕` / `→`), mid-flight **Steer / Pause / Stop / Focus**, Shadow DOM MCP reading, and 1-click **Copy MCP JSON** in Hub.
- **Flagship 3-Pane Unified Mail (`Ctrl+M`):** SVG icon folder rail, avatars, unmistakable Unread vs Read contrast, guaranteed readable dark reader + 1-click `Original` toggle, Send-As alias pills, and Mouse Button 4/5 Back/Forward.
- **Live Mobile Twin (`Ctrl+Shift+M`) & 4-Tab Tiling:** Desktop + iPhone side-by-side with live scroll/nav sync for `localhost` dev, plus `Shift+Click` 4-tab tiling and `Ctrl+G` tab overview grid.
- **Custom Keybinds & Everyday QoL:** Click-to-remap 15 shortcuts in `Look → Settings → Keys`, background tab autoplay hold (middle-clicked YouTube waits until viewed), multi-frame & Shadow DOM Find/Replace, Smart Home Dock, Hover Preconnect + Prefetch, and 1-click Report a Bug.

---

## Quick Start (Windows, Arch / CachyOS / Omarchy Linux)

### Linux (Arch / CachyOS / Omarchy / Wayland) — 1 Command

```bash
git clone https://github.com/prettierweb/kani-browser.git
cd kani-browser
chmod +x install-linux.sh && ./install-linux.sh
```

Installs dependencies, creates a `.desktop` launcher with icon, and adds the `kani` CLI command with Wayland flags.

### Manual / Windows Dev Run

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

## Contributors

Thanks to community testers and contributors who help harden Kani across Windows and Linux:
- [@Imikeeee](https://github.com/Imikeeee) — CachyOS / Arch / Wayland installer QA & bug reports

## License & Security

Kani Browser is released under the [MIT License](./LICENSE) (provided as-is, without warranty). See [SECURITY.md](./SECURITY.md) for private vulnerability reporting (`kani@prettierweb.com`).
