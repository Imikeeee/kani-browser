// Run by build-app.js inside Electron (no window): makes or removes Kani's Start Menu shortcut.
// The shortcut carries the app ID, so Windows shows the taskbar button as Kani with Kani's icon.
const { app, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const [action, exe, appId, name] = process.argv.slice(2);
// A throwaway profile folder so this helper never touches the browser's own data.
app.setPath('userData', path.join(app.getPath('temp'), 'kani-shortcut-helper'));

app.whenReady().then(() => {
  const link = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', `${name}.lnk`);
  let ok = true;
  if (action === 'remove') {
    fs.rmSync(link, { force: true });
    console.log('removed', link);
  } else {
    ok = shell.writeShortcutLink(link, fs.existsSync(link) ? 'replace' : 'create', {
      target: exe,
      cwd: path.dirname(exe),
      description: 'Kani browser',
      icon: exe,
      iconIndex: 0,
      appUserModelId: appId,
    });
    console.log(ok ? 'shortcut' : 'shortcut FAILED', link);
  }
  app.exit(ok ? 0 : 1);
});
