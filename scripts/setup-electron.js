const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { downloadArtifact } = require('@electron/get');

async function run() {
  const electronPkg = require('../node_modules/electron/package.json');
  const version = electronPkg.version;
  const distDir = path.join(__dirname, '..', 'node_modules', 'electron', 'dist');
  const pathTxt = path.join(__dirname, '..', 'node_modules', 'electron', 'path.txt');

  console.log(`Ensuring Electron v${version} (${process.platform}-${process.arch})...`);
  const zipPath = await downloadArtifact({
    version,
    artifactName: 'electron',
    platform: process.platform,
    arch: process.arch,
  });
  console.log(`Archive ready: ${zipPath}`);

  fs.mkdirSync(distDir, { recursive: true });
  console.log(`Extracting to ${distDir}...`);
  if (process.platform === 'win32') {
    execFileSync('tar', ['-xf', zipPath, '-C', distDir], { stdio: 'inherit', windowsHide: true });
  } else {
    execFileSync('unzip', ['-qo', zipPath, '-d', distDir], { stdio: 'inherit' });
  }

  const exeName = process.platform === 'win32' ? 'electron.exe' : 'electron';
  fs.writeFileSync(pathTxt, exeName);
  const exePath = path.join(distDir, exeName);
  if (!fs.existsSync(exePath)) {
    throw new Error(`Expected Electron binary not found at ${exePath}`);
  }
  console.log(`Done! Electron ready at ${exePath}`);
}

run().catch((err) => {
  console.error('Setup Electron failed:', err);
  process.exit(1);
});
