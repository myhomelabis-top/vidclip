const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { getFfmpegPath } = require('./binaries');
const { parseSubtitleFile } = require('./captions');
const { findFileRecursive, MODEL_FILENAME } = require('../../../scripts/download-whisper');

const YT_CENSOR_RE = /\[\s*_+\s*\]/;

function getWhisperPaths(userDataDir) {
  const dirs = [];
  if (process.resourcesPath) {
    dirs.push(path.join(process.resourcesPath, 'bin', 'whisper'));
  }
  dirs.push(path.join(__dirname, '..', '..', '..', 'bin', 'whisper'));
  if (userDataDir) {
    dirs.push(path.join(userDataDir, 'bin', 'whisper'));
  }

  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    const exePath = findFileRecursive(d, process.platform === 'win32' ? 'whisper-cli.exe' : 'whisper-cli');
    const modelPath =
      findFileRecursive(d, MODEL_FILENAME) ||
      findFileRecursive(d, 'ggml-base.en.bin') ||
      findFileRecursive(d, 'ggml-tiny.en.bin');
    if (exePath && modelPath) {
      return { ok: true, exePath, modelPath };
    }
  }
  return { ok: false, exePath: null, modelPath: null };
}

function extractWavSlice(videoPath, startSec, endSec, wavPath) {
  return new Promise((resolve, reject) => {
    const ffmpeg = getFfmpegPath();
    const dur = Math.max(0.4, endSec - startSec);
    const args = [
      '-y',
      '-v', 'error',
      '-ss', Math.max(0, startSec).toFixed(3),
      '-t', dur.toFixed(3),
      '-i', videoPath,
      '-vn',
      '-ac', '1',
      '-ar', '16000',
      '-c:a', 'pcm_s16le',
      wavPath,
    ];
    execFile(ffmpeg, args, { timeout: 60000, windowsHide: true }, (err, _out, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(wavPath);
    });
  });
}

function runWhisperOnWav(exePath, modelPath, wavPath, outBase) {
  return new Promise((resolve, reject) => {
    const threads = Math.max(2, Math.min(8, os.cpus().length || 4));
    const args = [
      '-m', modelPath,
      '-f', wavPath,
      '-osrt',
      '-of', outBase,
      '-t', String(threads),
      '-l', 'en',
      '--no-prints',
      '--suppress-nst',
    ];
    execFile(
      exePath,
      args,
      { cwd: path.dirname(exePath), timeout: 180000, windowsHide: true },
      (err, _out, stderr) => {
        const srtPath = `${outBase}.srt`;
        if (err && !fs.existsSync(srtPath)) {
          return reject(new Error(stderr || err.message || 'Transcription failed'));
        }
        if (!fs.existsSync(srtPath)) {
          return resolve([]);
        }
        const cues = parseSubtitleFile(srtPath);
        resolve(cues);
      }
    );
  });
}

async function transcribeRange(videoPath, startSec, endSec, userDataDir) {
  const w = getWhisperPaths(userDataDir);
  if (!w.ok) {
    throw new Error('Local speech engine not installed (run npm run setup:whisper).');
  }
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vidclip-stt-'));
  const wavPath = path.join(tmpDir, 'slice.wav');
  const outBase = path.join(tmpDir, 'out');
  try {
    await extractWavSlice(videoPath, startSec, endSec, wavPath);
    const localCues = await runWhisperOnWav(w.exePath, w.modelPath, wavPath, outBase);
    return localCues
      .map((c, idx) => ({
        id: `stt_${Math.round(startSec * 10)}_${idx + 1}`,
        start: Math.round((c.start + startSec) * 100) / 100,
        end: Math.round((c.end + startSec) * 100) / 100,
        text: (c.text || '').replace(/^\s*-\s*/, '').trim(),
      }))
      .filter((c) => c.text && !/^\[(music|applause|laughter|blank_audio)\]$/i.test(c.text));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
async function transcribeRanges(videoPath, ranges, existingCues, userDataDir, onProgress) {
  const sorted = [...ranges]
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);
  const merged = [];
  for (const r of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && r.start <= prev.end + 1.0) {
      prev.end = Math.max(prev.end, r.end);
    } else {
      merged.push({ start: r.start, end: r.end });
    }
  }
  let updated = Array.isArray(existingCues) ? existingCues.map((c) => ({ ...c })) : [];
  for (let i = 0; i < merged.length; i++) {
    const seg = merged[i];
    onProgress &&
      onProgress({
        index: i,
        total: merged.length,
        percent: Math.round((i / merged.length) * 100),
        detail: `Transcribing segment ${i + 1}/${merged.length}...`,
      });
    const fresh = await transcribeRange(videoPath, seg.start, seg.end, userDataDir);
    updated = updated.filter((c) => c.end <= seg.start + 0.1 || c.start >= seg.end - 0.1);
    updated.push(...fresh);
  }
  updated.sort((a, b) => a.start - b.start);
  const reindexed = updated.map((c, idx) => ({ ...c, id: `cap_${idx + 1}` }));
  onProgress && onProgress({ index: merged.length, total: merged.length, percent: 100, detail: 'Done' });
  return reindexed;
}

async function uncensorYouTubeBlanks(videoPath, cues, scopeRanges, userDataDir, onProgress) {
  if (!Array.isArray(cues) || cues.length === 0) return cues;
  const w = getWhisperPaths(userDataDir);
  if (!w.ok) return cues;
  const inScope = (cue) => {
    if (!Array.isArray(scopeRanges) || scopeRanges.length === 0) return true;
    return scopeRanges.some((r) => cue.end > r.start && cue.start < r.end);
  };
  const censoredCues = cues.filter((c) => inScope(c) && YT_CENSOR_RE.test(c.text || ''));
  if (censoredCues.length === 0) return cues;
  const rawWindows = censoredCues.map((c) => ({
    start: Math.max(0, c.start - 1.0),
    end: c.end + 1.0,
  }));
  const windows = [];
  for (const win of rawWindows.sort((a, b) => a.start - b.start)) {
    const prev = windows[windows.length - 1];
    if (prev && win.start <= prev.end + 2.5) {
      prev.end = Math.max(prev.end, win.end);
    } else {
      windows.push({ ...win });
    }
  }
  const targetWindows = windows.slice(0, 20);
  return transcribeRanges(videoPath, targetWindows, cues, userDataDir, onProgress);
}
module.exports = {
  getWhisperPaths,
  transcribeRange,
  transcribeRanges,
  uncensorYouTubeBlanks,
};
