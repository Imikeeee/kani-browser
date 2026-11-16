// Makes the app icon from a drawing in build/art. Run with Electron, which does the drawing:
//   npm run icon night-planet -> build/art/night-planet.svg (the app icon since 11-16)
//   npm run icon              -> build/art/loading.svg (the old one: the loading ring with a smile)
//   npm run icon strip-face   -> build/art/strip-face.svg (the backup: Kani's tab strip with a face)
// Writes build/icon.png (256) and build/icon.ico (16 to 256). Then `npm run app` to put it on the app.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const name = (process.argv.slice(2).find((a) => /^[a-z0-9-]+$/i.test(a)) || 'loading').replace(/\.svg$/, '');
const art = path.join(__dirname, '..', 'build', 'art', name + '.svg');
const out = path.join(__dirname, '..', 'build');

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    const svg = fs.readFileSync(art, 'utf8');
    const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, webPreferences: { offscreen: true, sandbox: true } });
    const page = `<body style="margin:0;background:transparent;overflow:hidden"><img style="display:block;width:512px;height:512px" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`;
    await win.loadURL('data:text/html;base64,' + Buffer.from(page).toString('base64'));
    await new Promise((r) => setTimeout(r, 600));
    const shot = await win.webContents.capturePage();
    const at = (size) => shot.resize({ width: size, height: size, quality: 'best' }).toPNG();
    fs.writeFileSync(path.join(out, 'icon.png'), at(256));
    // .ico that carries PNG images, which Windows reads directly.
    const sizes = [16, 20, 24, 32, 40, 48, 64, 256];
    const images = sizes.map(at);
    const dir = Buffer.alloc(6 + 16 * sizes.length);
    dir.writeUInt16LE(1, 2);
    dir.writeUInt16LE(sizes.length, 4);
    let offset = dir.length;
    sizes.forEach((s, i) => {
      const e = 6 + i * 16;
      dir[e] = s === 256 ? 0 : s;
      dir[e + 1] = s === 256 ? 0 : s;
      dir.writeUInt16LE(1, e + 4);
      dir.writeUInt16LE(32, e + 6);
      dir.writeUInt32LE(images[i].length, e + 8);
      dir.writeUInt32LE(offset, e + 12);
      offset += images[i].length;
    });
    fs.writeFileSync(path.join(out, 'icon.ico'), Buffer.concat([dir, ...images]));
    console.log('icon written from', name, shot.getSize());
  } catch (err) {
    console.error('icon failed:', err);
  }
  app.exit(0);
});
