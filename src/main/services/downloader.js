const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { getFfmpegPath, getFfprobePath, getYtDlpPath } = require('./binaries');

let activeDownloadProc = null;

function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true });
    } else {
      proc.kill('SIGTERM');
    }
  } catch (_) {}
}

function sanitizeFilename(name) {
  return (name || 'video')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'video';
}

function resolveYtDlp(userDataDir) {
  return getYtDlpPath(userDataDir) || 'yt-dlp';
}

function getJsRuntimeArgs() {
  const candidates = [];
  if (process.platform === 'win32') {
    candidates.push(
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'),
      path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'nodejs', 'node.exe')
    );
  }
  for (const c of candidates) {
    if (c && fs.existsSync(c)) {
      return ['--js-runtimes', `node:${c}`];
    }
  }
  return ['--js-runtimes', 'node'];
}

function cleanYtDlpError(stderrText, fallback) {
  const lines = (stderrText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const errorLines = lines.filter((l) => /^ERROR:/i.test(l));
  if (errorLines.length > 0) {
    return errorLines.join(' | ');
  }
  const nonWarn = lines.filter((l) => !/^WARNING:/i.test(l));
  if (nonWarn.length > 0) {
    return nonWarn.slice(-3).join(' | ');
  }
  return fallback;
}

function runSubtitleFetch(ytDlp, args, downloadDir, baseName) {
  return new Promise((resolve) => {
    execFile(ytDlp, args, { timeout: 15000, windowsHide: true }, () => {
      try {
        const files = fs.readdirSync(downloadDir).filter((f) => f.startsWith(baseName));
        const subFile =
          files.find((f) => /\.srt$/i.test(f)) ||
          files.find((f) => /\.vtt$/i.test(f));
        resolve(subFile ? path.join(downloadDir, subFile) : null);
      } catch (_) {
        resolve(null);
      }
    });
  });
}

async function downloadSubtitlesBestEffort(url, downloadDir, baseName, userDataDir, lang = 'en') {
  const ytDlp = resolveYtDlp(userDataDir);
  const outTemplate = path.join(downloadDir, `${baseName}.%(ext)s`);
  const subLang = lang === 'en' ? 'en,en-US,en-GB,en-orig' : `${lang},${lang}.*`;

  const commonArgs = [
    ...getJsRuntimeArgs(),
    '--no-playlist',
    '--skip-download',
    '--no-warnings',
    '--ignore-errors',
    '--sub-lang',
    subLang,
    '--sub-format',
    'vtt/srt/best',
    '-o',
    outTemplate,
  ];

  const manualSub = await runSubtitleFetch(
    ytDlp,
    [...commonArgs, '--write-sub', url.trim()],
    downloadDir,
    baseName
  );
  if (manualSub) return manualSub;

  return runSubtitleFetch(
    ytDlp,
    [...commonArgs, '--write-auto-sub', url.trim()],
    downloadDir,
    baseName
  );
}

async function fetchCaptionsForUrl(url, downloadDir, lang, userDataDir) {
  fs.mkdirSync(downloadDir, { recursive: true });
  const baseName = `captions_${Date.now()}`;
  return downloadSubtitlesBestEffort(url, downloadDir, baseName, userDataDir, lang || 'en');
}

function fetchUrlInfo(url, userDataDir) {
  return new Promise((resolve, reject) => {
    const ytDlp = resolveYtDlp(userDataDir);
    const args = [
      ...getJsRuntimeArgs(),
      '--dump-single-json',
      '--no-playlist',
      '--skip-download',
      '--no-warnings',
      url.trim(),
    ];

    execFile(
      ytDlp,
      args,
      { maxBuffer: 50 * 1024 * 1024, timeout: 60000, windowsHide: true },
      (err, stdout, stderr) => {
        if (err) {
          const msg = cleanYtDlpError(stderr, err.message || 'Failed to fetch video info');
          return reject(new Error(msg));
        }
        try {
          const data = JSON.parse(stdout);
          const heights = new Set();
          if (Array.isArray(data.formats)) {
            for (const f of data.formats) {
              if (f.vcodec && f.vcodec !== 'none' && typeof f.height === 'number' && f.height >= 240) {
                heights.add(f.height);
              }
            }
          }
          const sortedHeights = Array.from(heights).sort((a, b) => b - a);
          const hasSubtitles =
            (data.subtitles && Object.keys(data.subtitles).length > 0) ||
            (data.automatic_captions && Object.keys(data.automatic_captions).length > 0);

          const heatmap = Array.isArray(data.heatmap)
            ? data.heatmap.map((h) => ({
                start_time: Number(h.start_time) || 0,
                end_time: Number(h.end_time) || 0,
                value: Number(h.value) || 0,
              }))
            : [];

          const chapters = Array.isArray(data.chapters)
            ? data.chapters.map((c) => ({
                start_time: Number(c.start_time) || 0,
                end_time: Number(c.end_time) || 0,
                title: c.title || 'Chapter',
              }))
            : [];

          resolve({
            id: data.id || String(Date.now()),
            title: data.title || 'Untitled Video',
            uploader: data.uploader || data.channel || data.extractor || 'Unknown',
            duration: Number(data.duration) || 0,
            thumbnail: data.thumbnail || '',
            webpageUrl: data.webpage_url || url.trim(),
            extractor: data.extractor_key || data.extractor || 'Web',
            width: Number(data.width) || 1920,
            height: Number(data.height) || 1080,
            availableHeights: sortedHeights.length ? sortedHeights : [1080, 720, 480],
            heatmap,
            chapters,
            hasSubtitles,
          });
        } catch (parseErr) {
          reject(new Error(`Could not parse video metadata: ${parseErr.message}`));
        }
      }
    );
  });
}

function downloadVideo(url, options, userDataDir, onProgress) {
  return new Promise((resolve, reject) => {
    if (activeDownloadProc) {
      killProcessTree(activeDownloadProc);
      activeDownloadProc = null;
    }

    const ytDlp = resolveYtDlp(userDataDir);
    const ffmpegPath = getFfmpegPath();
    const ffmpegDir = path.dirname(ffmpegPath);

    const downloadDir = options.downloadDir;
    fs.mkdirSync(downloadDir, { recursive: true });

    const maxHeight = Number(options.maxHeight) || 1080;
    const baseName = `${sanitizeFilename(options.title || 'video')}_${Date.now()}`;
    const outTemplate = path.join(downloadDir, `${baseName}.%(ext)s`);

    const formatSelector =
      maxHeight >= 4320
        ? 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best'
        : `bestvideo[height<=${maxHeight}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${maxHeight}]+bestaudio/best[height<=${maxHeight}]/best`;

    const args = [
      ...getJsRuntimeArgs(),
      '--no-playlist',
      '--newline',
      '--progress',
      '--ffmpeg-location',
      ffmpegDir,
      '-f',
      formatSelector,
      '--merge-output-format',
      'mp4',
      '-o',
      outTemplate,
      url.trim(),
    ];

    const proc = spawn(ytDlp, args, { windowsHide: true });
    activeDownloadProc = proc;

    let stderrBuf = '';
    let finalFile = null;
    let stage = 'Downloading video';
    let cancelled = false;

    proc.on('close', async (code) => {
      activeDownloadProc = null;
      if (cancelled) {
        return reject(new Error('Download cancelled'));
      }

      const files = fs.readdirSync(downloadDir).filter((f) => f.startsWith(baseName));
      const videoFile =
        files.find((f) => f.endsWith('.mp4')) ||
        files.find((f) => /\.(mkv|webm|mov|m4v)$/i.test(f));

      const resolvedVideo = videoFile ? path.join(downloadDir, videoFile) : finalFile;
      if (code !== 0 && (!resolvedVideo || !fs.existsSync(resolvedVideo))) {
        return reject(new Error(cleanYtDlpError(stderrBuf, `yt-dlp exited with code ${code}`)));
      }
      if (!resolvedVideo || !fs.existsSync(resolvedVideo)) {
        return reject(new Error('Download completed but output video file could not be located.'));
      }

      let subtitlePath = null;
      if (options.downloadSubtitles) {
        onProgress && onProgress({ percent: 99, speed: '', eta: '', stage: 'Checking captions (optional)...' });
        subtitlePath = await downloadSubtitlesBestEffort(url, downloadDir, baseName, userDataDir);
      }

      resolve({
        videoPath: resolvedVideo,
        subtitlePath,
      });
    });

    proc.on('error', (err) => {
      activeDownloadProc = null;
      reject(err);
    });

    const handleLine = (line) => {
      const trimmed = line.trim();
      if (!trimmed) return;

      if (trimmed.includes('[Merger]') || trimmed.includes('Merging formats')) {
        stage = 'Merging video & audio';
        onProgress && onProgress({ percent: 99, speed: '', eta: '', stage });
        return;
      }

      const destMatch = trimmed.match(/\[(?:download|Merger)\]\s+(?:Destination:|Merging formats into)\s+"?([^"]+)"?/i);
      if (destMatch && destMatch[1]) {
        finalFile = destMatch[1].trim();
      }

      const progMatch = trimmed.match(
        /\[download\]\s+(\d+(?:\.\d+)?)%\s+of\s+~?\s*([\d.]+\w+)(?:\s+at\s+([\d.]+\w+\/s))?(?:\s+ETA\s+([\d:]+))?/i
      );
      if (progMatch) {
        onProgress &&
          onProgress({
            percent: Math.min(99, parseFloat(progMatch[1])),
            size: progMatch[2] || '',
            speed: progMatch[3] || '',
            eta: progMatch[4] || '',
            stage,
          });
      }
    };

    let stdoutRemainder = '';
    proc.stdout.on('data', (chunk) => {
      stdoutRemainder += chunk.toString();
      const lines = stdoutRemainder.split(/\r?\n/);
      stdoutRemainder = lines.pop() || '';
      lines.forEach(handleLine);
    });

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      stderrBuf += text;
      text.split(/\r?\n/).forEach(handleLine);
    });

    proc._markCancelled = () => {
      cancelled = true;
    };
  });
}

function cancelDownload() {
  if (activeDownloadProc) {
    if (activeDownloadProc._markCancelled) activeDownloadProc._markCancelled();
    killProcessTree(activeDownloadProc);
    activeDownloadProc = null;
    return true;
  }
  return false;
}

function probeLocalFile(filePath) {
  return new Promise((resolve, reject) => {
    const ffprobe = getFfprobePath();
    execFile(
      ffprobe,
      ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
      { maxBuffer: 10 * 1024 * 1024, timeout: 20000, windowsHide: true },
      (err, stdout) => {
        if (err) {
          return reject(new Error(`Failed to inspect video: ${err.message}`));
        }
        try {
          const data = JSON.parse(stdout);
          const streams = data.streams || [];
          const vStream = streams.find((s) => s.codec_type === 'video');
          const aStream = streams.find((s) => s.codec_type === 'audio');
          const format = data.format || {};

          if (!vStream) {
            return reject(new Error('No video stream found in this file.'));
          }

          let fps = 30;
          if (vStream.avg_frame_rate && vStream.avg_frame_rate.includes('/')) {
            const [num, den] = vStream.avg_frame_rate.split('/').map(Number);
            if (num > 0 && den > 0) fps = Math.round((num / den) * 100) / 100;
          }

          const duration = parseFloat(format.duration || vStream.duration || '0') || 0;
          const sizeBytes = parseInt(format.size || '0', 10) || fs.statSync(filePath).size;

          const parsedPath = path.parse(filePath);
          const candidateSrt = path.join(parsedPath.dir, `${parsedPath.name}.srt`);
          const candidateVtt = path.join(parsedPath.dir, `${parsedPath.name}.vtt`);
          const subtitlePath = fs.existsSync(candidateSrt)
            ? candidateSrt
            : fs.existsSync(candidateVtt)
            ? candidateVtt
            : null;

          resolve({
            videoPath: filePath,
            subtitlePath,
            title: parsedPath.name,
            duration,
            width: Number(vStream.width) || 1920,
            height: Number(vStream.height) || 1080,
            fps,
            hasAudio: Boolean(aStream),
            codec: vStream.codec_name || 'unknown',
            sizeBytes,
          });
        } catch (parseErr) {
          reject(new Error(`Invalid ffprobe output: ${parseErr.message}`));
        }
      }
    );
  });
}

module.exports = {
  fetchUrlInfo,
  downloadVideo,
  cancelDownload,
  probeLocalFile,
  fetchCaptionsForUrl,
  sanitizeFilename,
};
