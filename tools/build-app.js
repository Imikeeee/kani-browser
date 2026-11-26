// Builds the real app: dist/Kani-win32-x64/Kani.exe with its own name, icon and app ID,
// locks it down with fuses, and puts one shortcut in the Start Menu.
//
//   node tools/build-app.js             build + shortcut
//   node tools/build-app.js --no-link   build only
//   node tools/build-app.js --unlink    remove the Start Menu shortcut (the only thing this touches in Windows)
//   node tools/build-app.js --out=<dir> build into another folder, no shortcut (Kani can stay open meanwhile)
//
// It does not change the default browser, file associations, the registry or any Windows setting.
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
const pkg = require(path.join(root, 'package.json'));
const NAME = pkg.productName || 'Kani';
const APP_ID = 'com.seankani.browser'; // must match app.setAppUserModelId in main.js
const outArg = (process.argv.find((x) => x.startsWith('--out=')) || '').slice(6);
const out = outArg ? path.resolve(outArg) : path.join(root, 'dist');
const exe = path.join(out, `${NAME}-win32-x64`, `${NAME}.exe`);

// Runs tools/shortcut.js inside Electron, because only Electron can stamp the app ID on a shortcut.
function shortcut(action) {
  const electron = require('electron');
  const r = spawnSync(electron, [path.join(__dirname, 'shortcut.js'), action, exe, APP_ID, NAME], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('shortcut step failed');
}

async function main() {
  if (process.argv.includes('--unlink')) return shortcut('remove');

  const { packager } = require('@electron/packager');
  const { flipFuses, FuseVersion, FuseV1Options } = require('@electron/fuses');

  // Only the app itself goes in: no notes, tools, build output, git data, test pictures (shots/ held 32 MB of them,
  // some of Sean's real screen, until 11-25), Claude's project folder or backups. Dev dependencies are pruned.
  const keepOut = [/^\/dist($|\/)/, /^\/tools($|\/)/, /^\/docs($|\/)/, /^\/shots($|\/)/, /^\/\.claude($|\/)/, /^\/\.git($|\/)/, /^\/\.gitignore$/, /^\/[^/]+\.md$/, /^\/build\/(icon\.ico|art)($|\/)/, /\.bak[^/]*$/, /^\/[^/]*[{(][^/]*$/];

  let dirs;
  try {
    dirs = await packager({
      dir: root,
      out,
      name: NAME,
      platform: 'win32',
      arch: 'x64',
      overwrite: true,
      asar: true,
      prune: true,
      icon: path.join(root, 'build', 'icon.ico'),
      appVersion: pkg.version,
      appCopyright: 'Sean Kanishov',
      win32metadata: { CompanyName: 'Sean Kanishov', FileDescription: NAME, ProductName: NAME, InternalName: NAME, OriginalFilename: `${NAME}.exe` },
      ignore: keepOut,
    });
  } catch (err) {
    if (/EBUSY|EPERM/.test(String(err && err.code) + String(err))) {
      console.error(`\nCould not replace ${exe}.\nKani is probably running from dist. Close it and run this again.`);
      process.exit(1);
    }
    throw err;
  }
  if (!fs.existsSync(exe)) throw new Error('packager did not produce ' + exe);

  await flipFuses(exe, {
    version: FuseVersion.V1,
    [FuseV1Options.EnableCookieEncryption]: true, // cookies on disk are encrypted with Windows' own key store
    [FuseV1Options.RunAsNode]: false, // ELECTRON_RUN_AS_NODE cannot turn the app into a bare Node
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false, // NODE_OPTIONS is ignored
    [FuseV1Options.EnableNodeCliInspectArguments]: false, // no --inspect debugger port
    [FuseV1Options.OnlyLoadAppFromAsar]: true, // code only loads from app.asar, not a loose folder dropped beside it
  });

  console.log('built', exe, '(' + dirs.join(', ') + ')');
  if (!outArg && !process.argv.includes('--no-link')) shortcut('make');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
