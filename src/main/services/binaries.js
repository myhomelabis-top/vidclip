const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { downloadFile, DOWNLOAD_URL } = require('../../../scripts/download-ytdlp');

function unpackAsarPath(p) {
  if (!p) return p;
  return p.replace('app.asar', 'app.asar.unpacked');
}

function getFfmpegPath() {
  try {
    const p = unpackAsarPath(require('ffmpeg-static'));
    if (p && fs.existsSync(p)) return p;
  } catch (_) {}
  return 'ffmpeg';
}

function getFfprobePath() {
  try {
    const mod = require('ffprobe-static');
    const p = unpackAsarPath(mod && mod.path);
    if (p && fs.existsSync(p)) return p;
  } catch (_) {}
  return 'ffprobe';
}

function getAppBinDir(userDataDir) {
  const devBin = path.join(__dirname, '..', '..', '..', 'bin');
  if (fs.existsSync(devBin) || !userDataDir) {
    return devBin;
  }
  return path.join(userDataDir, 'bin');
}

function getYtDlpPath(userDataDir) {
  const exeName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
  const candidates = [];

  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'bin', exeName));
  }
  candidates.push(path.join(__dirname, '..', '..', '..', 'bin', exeName));
  if (userDataDir) {
    candidates.push(path.join(userDataDir, 'bin', exeName));
  }

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function probeBinaryVersion(binPath, args) {
  return new Promise((resolve) => {
    if (!binPath) return resolve({ ok: false, version: null, path: null });
    execFile(binPath, args, { timeout: 6000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) {
        return resolve({ ok: false, version: null, path: binPath, error: err.message });
      }
      const line = (stdout || stderr || '').split(/\r?\n/).find((l) => l.trim()) || 'OK';
      resolve({ ok: true, version: line.trim(), path: binPath });
    });
  });
}

async function getBinaryStatus(userDataDir) {
  const ffmpegPath = getFfmpegPath();
  const ffprobePath = getFfprobePath();
  let ytDlpPath = getYtDlpPath(userDataDir);

  const [ffmpeg, ffprobe, ytDlp] = await Promise.all([
    probeBinaryVersion(ffmpegPath, ['-version']),
    probeBinaryVersion(ffprobePath, ['-version']),
    ytDlpPath
      ? probeBinaryVersion(ytDlpPath, ['--version'])
      : probeBinaryVersion('yt-dlp', ['--version']),
  ]);

  if (!ytDlpPath && ytDlp.ok) {
    ytDlpPath = 'yt-dlp';
  }

  return {
    ffmpeg: { ...ffmpeg, path: ffmpegPath },
    ffprobe: { ...ffprobe, path: ffprobePath },
    ytDlp: { ...ytDlp, path: ytDlpPath },
  };
}

async function installOrUpdateYtDlp(userDataDir) {
  const exeName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
  const targetDir = userDataDir
    ? path.join(userDataDir, 'bin')
    : path.join(__dirname, '..', '..', '..', 'bin');

  const devBinDir = path.join(__dirname, '..', '..', '..', 'bin');
  const destDir = !process.resourcesPath || fs.existsSync(path.join(__dirname, '..', '..', '..', 'package.json'))
    ? devBinDir
    : targetDir;

  const dest = path.join(destDir, exeName);
  await downloadFile(DOWNLOAD_URL, dest);
  const status = await probeBinaryVersion(dest, ['--version']);
  return { ...status, path: dest };
}

module.exports = {
  getFfmpegPath,
  getFfprobePath,
  getYtDlpPath,
  getAppBinDir,
  getBinaryStatus,
  installOrUpdateYtDlp,
};
