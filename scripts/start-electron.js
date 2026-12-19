const { spawn } = require('child_process');
const path = require('path');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const electronExe = require('electron');
const appRoot = path.join(__dirname, '..');
const extraArgs = process.argv.slice(2);

const child = spawn(electronExe, [appRoot, ...extraArgs], {
  env,
  stdio: 'inherit',
  windowsHide: false,
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
