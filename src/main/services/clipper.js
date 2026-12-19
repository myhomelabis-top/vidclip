const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { getFfmpegPath } = require('./binaries');
const { sanitizeFilename } = require('./downloader');
const { parseSubtitleFile, createClipAssFile } = require('./captions');

let activeExportProc = null;
let cancelRequested = false;

function killProc(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true });
    } else {
      proc.kill('SIGTERM');
    }
  } catch (_) {}
}

function makeEven(n) {
  const val = Math.max(16, Math.round(Number(n) || 0));
  return val % 2 === 0 ? val : val - 1;
}

function resolveTargetDimensions(settings) {
  const aspect = settings.aspectRatio || 'original';
  const res = settings.resolution || 'source';

  if (aspect === 'original') {
    if (res === '1080p') return { width: -2, height: 1080, isOriginalAspect: true };
    if (res === '720p') return { width: -2, height: 720, isOriginalAspect: true };
    if (res === '480p') return { width: -2, height: 480, isOriginalAspect: true };
    return { width: null, height: null, isOriginalAspect: true };
  }

  if (aspect === 'custom') {
    return {
      width: makeEven(settings.customWidth || 1080),
      height: makeEven(settings.customHeight || 1920),
      isOriginalAspect: false,
    };
  }

  const tier = res === '480p' ? 480 : res === '720p' ? 720 : 1080;

  const table = {
    '9:16': {
      1080: { width: 1080, height: 1920 },
      720: { width: 720, height: 1280 },
      480: { width: 480, height: 854 },
    },
    '1:1': {
      1080: { width: 1080, height: 1080 },
      720: { width: 720, height: 720 },
      480: { width: 480, height: 480 },
    },
    '4:5': {
      1080: { width: 1080, height: 1350 },
      720: { width: 720, height: 900 },
      480: { width: 480, height: 600 },
    },
    '16:9': {
      1080: { width: 1920, height: 1080 },
      720: { width: 1280, height: 720 },
      480: { width: 854, height: 480 },
    },
  };

  const dims = (table[aspect] && table[aspect][tier]) || { width: 1080, height: 1920 };
  return { ...dims, isOriginalAspect: false };
}

function parseSrtTimestamp(ts) {
  const m = ts.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/);
  if (!m) return 0;
  return (
    parseInt(m[1], 10) * 3600 +
    parseInt(m[2], 10) * 60 +
    parseInt(m[3], 10) +
    parseInt(m[4].padEnd(3, '0').slice(0, 3), 10) / 1000
  );
}

function formatSrtTimestamp(sec) {
  const clamped = Math.max(0, sec);
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function createClipSrt(sourceSrtPath, startSec, endSec) {
  if (!sourceSrtPath || !fs.existsSync(sourceSrtPath)) return null;
  const raw = fs.readFileSync(sourceSrtPath, 'utf8');
  const blocks = raw.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const outBlocks = [];
  let idx = 1;
  for (const block of blocks) {
    const lines = block.trim().split('\n');
    if (lines.length < 2) continue;
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx < 0) continue;
    const [rawStart, rawEnd] = lines[timeLineIdx].split('-->');
    if (!rawStart || !rawEnd) continue;
    const s = parseSrtTimestamp(rawStart);
    const e = parseSrtTimestamp(rawEnd);
    if (e <= startSec || s >= endSec) continue;
    const ns = Math.max(0, s - startSec);
    const ne = Math.min(endSec - startSec, e - startSec);
    if (ne - ns < 0.05) continue;
    const text = lines.slice(timeLineIdx + 1).join('\n').trim();
    if (!text) continue;
    outBlocks.push(`${idx}\n${formatSrtTimestamp(ns)} --> ${formatSrtTimestamp(ne)}\n${text}`);
    idx++;
  }
  if (outBlocks.length === 0) return null;
  const tmpPath = path.join(os.tmpdir(), `vidclip_sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.srt`);
  fs.writeFileSync(tmpPath, outBlocks.join('\n\n') + '\n', 'utf8');
  return tmpPath;
}
function escapeFfmpegFilterPath(p) {

  return p
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}
function exportSingleClip(videoPath, clip, settings, outputDir, subtitleOpts, onProgress) {
  return new Promise((resolve, reject) => {
    const ffmpeg = getFfmpegPath();
    fs.mkdirSync(outputDir, { recursive: true });
    const start = Math.max(0, Number(clip.start) || 0);
    const end = Math.max(start + 0.5, Number(clip.end) || start + 30);
    const duration = end - start;
    const safeName = sanitizeFilename(clip.title || clip.name || `clip_${Math.round(start)}`);
    let outputPath = path.join(outputDir, `${safeName}.mp4`);
    let suffix = 2;
    while (fs.existsSync(outputPath)) {
      outputPath = path.join(outputDir, `${safeName}_${suffix}.mp4`);
      suffix++;
    }
    const dims = resolveTargetDimensions(settings);
    const targetSizeMB = Number(settings.targetSizeMB) || 0;
    const quality = settings.quality || 'balanced';
    const normalizeAudio = Boolean(settings.normalizeAudio);
    const fadeEffects = Boolean(settings.fadeEffects);
    const subPath = typeof subtitleOpts === 'string' ? subtitleOpts : subtitleOpts && subtitleOpts.subtitlePath;
    let captionCues =
      subtitleOpts && Array.isArray(subtitleOpts.captions) && subtitleOpts.captions.length
        ? subtitleOpts.captions
        : null;
    if (!captionCues && subPath && fs.existsSync(subPath)) {
      captionCues = parseSubtitleFile(subPath);
    }
    const wantSubs = Boolean(settings.burnSubtitles) && Boolean(captionCues && captionCues.length > 0);
    const titleBannerMode = settings.titleBannerMode || 'off';
    const titleBannerText = (clip.hookText || clip.title || clip.name || '').trim();
    const wantTitleBanner = titleBannerMode !== 'off' && Boolean(titleBannerText);
    const needAssOverlay = wantSubs || wantTitleBanner;
    const canStreamCopy =
      quality === 'copy' &&
      dims.isOriginalAspect &&
      !dims.height &&
      !normalizeAudio &&
      !fadeEffects &&
      !needAssOverlay &&
      targetSizeMB <= 0;
    let tempSubFile = null;
    const cleanup = () => {
      if (tempSubFile && fs.existsSync(tempSubFile)) {
        try {
          fs.unlinkSync(tempSubFile);
        } catch (_) {}
      }
    };
    const args = ['-y', '-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1'];

    if (canStreamCopy) {
      args.push(
        '-ss',
        start.toFixed(3),
        '-t',
        duration.toFixed(3),
        '-i',
        videoPath,
        '-c',
        'copy',
        '-avoid_negative_ts',
        'make_zero',
        '-movflags',
        '+faststart',
        outputPath
      );
    } else {
      args.push('-ss', start.toFixed(3), '-t', duration.toFixed(3), '-i', videoPath);
      const panX = Math.max(0, Math.min(1, settings.panX !== undefined ? Number(settings.panX) : 0.5));
      const panY = Math.max(0, Math.min(1, settings.panY !== undefined ? Number(settings.panY) : 0.5));
      const fitMode = settings.fitMode || 'crop';
      if (needAssOverlay) {
        const srcW = (subtitleOpts && subtitleOpts.sourceWidth) || 1920;
        const srcH = (subtitleOpts && subtitleOpts.sourceHeight) || 1080;
        const playResW = !dims.isOriginalAspect
          ? dims.width
          : dims.height
          ? Math.round((srcW / srcH) * dims.height)
          : srcW;
        const playResH = !dims.isOriginalAspect ? dims.height : dims.height || srcH;
        tempSubFile = createClipAssFile(
          wantSubs ? captionCues : [],
          start,
          end,
          settings.captionStyle || {},
          playResW,
          playResH,
          wantTitleBanner ? { enabled: true, mode: titleBannerMode, text: titleBannerText } : null
        );
      }
      const subFilter = tempSubFile ? `ass='${escapeFfmpegFilterPath(tempSubFile)}'` : null;

      const fadeV = fadeEffects && duration > 1.2
        ? `fade=t=in:st=0:d=0.35,fade=t=out:st=${(duration - 0.35).toFixed(3)}:d=0.35`
        : null;
      let useComplex = false;

      if (!dims.isOriginalAspect && fitMode === 'blur') {
        useComplex = true;
        const { width: W, height: H } = dims;
        const postParts = [];
        if (fadeV) postParts.push(fadeV);
        if (subFilter) postParts.push(subFilter);
        postParts.push('setsar=1', 'format=yuv420p');
        const filterComplex = [
          `[0:v]split=2[bg][fg]`,
          `[bg]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:6[bgb]`,
          `[fg]scale=${W}:${H}:force_original_aspect_ratio=decrease[fgb]`,
          `[bgb][fgb]overlay=(W-w)/2:(H-h)/2,${postParts.join(',')}[vout]`,
        ].join(';');
        args.push('-filter_complex', filterComplex, '-map', '[vout]', '-map', '0:a?');
      } else {
        const vFilters = [];
        if (!dims.isOriginalAspect) {
          const { width: W, height: H } = dims;
          if (fitMode === 'fit') {
            vFilters.push(
              `scale=${W}:${H}:force_original_aspect_ratio=decrease`,
              `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black`
            );
          } else {
            vFilters.push(
              `scale=${W}:${H}:force_original_aspect_ratio=increase`,
              `crop=${W}:${H}:(iw-${W})*${panX.toFixed(3)}:(ih-${H})*${panY.toFixed(3)}`
            );
          }
        } else if (dims.height) {
          vFilters.push(`scale=-2:${dims.height}`);
        }
        if (fadeV) vFilters.push(fadeV);
        if (subFilter) vFilters.push(subFilter);
        vFilters.push('setsar=1', 'format=yuv420p');
        args.push('-vf', vFilters.join(','));
      }
      const aFilters = [];
      if (normalizeAudio) {
        aFilters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
      }
      if (fadeEffects && duration > 1.2) {
        aFilters.push(`afade=t=in:st=0:d=0.35`, `afade=t=out:st=${(duration - 0.35).toFixed(3)}:d=0.35`);
      }
      if (aFilters.length > 0) {
        args.push('-af', aFilters.join(','));
      }
      args.push('-c:v', 'libx264');
      let audioBitrateK = 128;
      if (targetSizeMB > 0) {
        const totalKbps = Math.floor((targetSizeMB * 0.93 * 8192) / duration);
        if (totalKbps < 320) audioBitrateK = 64;
        else if (totalKbps < 600) audioBitrateK = 96;
        const videoKbps = Math.max(150, totalKbps - audioBitrateK);
        args.push(
          '-preset',
          'medium',
          '-b:v',
          `${videoKbps}k`,
          '-maxrate',
          `${Math.floor(videoKbps * 1.35)}k`,
          '-bufsize',
          `${videoKbps * 2}k`
        );
      } else {
        const presetMap = {
          high: { preset: 'slow', crf: '18', audio: 192 },
          balanced: { preset: 'veryfast', crf: '22', audio: 128 },
          compact: { preset: 'veryfast', crf: '27', audio: 96 },
          copy: { preset: 'veryfast', crf: '21', audio: 128 },
        };
        const chosen = presetMap[quality] || presetMap.balanced;
        audioBitrateK = chosen.audio;
        args.push('-preset', chosen.preset, '-crf', chosen.crf);
      }
      args.push('-c:a', 'aac', '-b:a', `${audioBitrateK}k`, '-movflags', '+faststart');
      if (!useComplex) {
        args.push('-map', '0:v:0', '-map', '0:a?');
      }
      args.push(outputPath);
    }
    const proc = spawn(ffmpeg, args, { windowsHide: true });
    activeExportProc = proc;
    let stderrBuf = '';
    let progressBuf = '';
    let lastSpeed = '';
    proc.stdout.on('data', (chunk) => {
      progressBuf += chunk.toString();
      const lines = progressBuf.split(/\r?\n/);
      progressBuf = lines.pop() || '';
      for (const line of lines) {
        if (line.startsWith('speed=')) {
          lastSpeed = line.slice(6).trim();
        } else if (line.startsWith('out_time_us=')) {
          const us = parseInt(line.slice(12).trim(), 10);
          if (!Number.isNaN(us) && duration > 0) {
            const pct = Math.min(99, Math.max(0, Math.round((us / 1e6 / duration) * 100)));
            onProgress && onProgress({ percent: pct, speed: lastSpeed });
          }
        }
      }
    });
    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString();
    });
    proc.on('error', (err) => {
      activeExportProc = null;
      cleanup();
      reject(err);
    });
    proc.on('close', (code) => {
      activeExportProc = null;
      cleanup();
      if (cancelRequested) {
        try {
          if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch (_) {}
        return reject(new Error('Export cancelled'));
      }
      if (code !== 0) {
        return reject(new Error(stderrBuf.trim() || `FFmpeg failed with exit code ${code}`));
      }
      const stat = fs.existsSync(outputPath) ? fs.statSync(outputPath) : { size: 0 };
      onProgress && onProgress({ percent: 100, speed: lastSpeed });
      resolve({
        clipId: clip.id,
        name: clip.name,
        outputPath,
        sizeBytes: stat.size,
        duration,
      });
    });
  });
}
async function exportClipBatch(
  { videoPath, clips, settings, outputDir, subtitlePath, captions, sourceWidth, sourceHeight },
  onProgress
) {
  cancelRequested = false;
  const results = [];
  const total = clips.length;
  for (let i = 0; i < total; i++) {
    if (cancelRequested) break;
    const clip = clips[i];
    onProgress &&
      onProgress({
        clipIndex: i,
        totalClips: total,
        clipId: clip.id,
        clipName: clip.name,
        clipPercent: 0,
        overallPercent: Math.round((i / total) * 100),
        speed: '',
        status: 'rendering',
      });
    try {
      const res = await exportSingleClip(
        videoPath,
        clip,
        settings,
        outputDir,
        { subtitlePath, captions, sourceWidth, sourceHeight },
        ({ percent, speed }) => {
          onProgress &&
            onProgress({
              clipIndex: i,
              totalClips: total,
              clipId: clip.id,
              clipName: clip.name,
              clipPercent: percent,
              overallPercent: Math.round(((i + percent / 100) / total) * 100),
              speed,
              status: 'rendering',
            });
        }
      );
      results.push({ ...res, ok: true });
      onProgress &&
        onProgress({
          clipIndex: i,
          totalClips: total,
          clipId: clip.id,
          clipName: clip.name,
          clipPercent: 100,
          overallPercent: Math.round(((i + 1) / total) * 100),
          outputPath: res.outputPath,
          sizeBytes: res.sizeBytes,
          status: 'done',
        });
    } catch (err) {
      if (cancelRequested) {
        results.push({ clipId: clip.id, name: clip.name, ok: false, error: 'Cancelled' });
        break;
      }
      results.push({ clipId: clip.id, name: clip.name, ok: false, error: err.message });
      onProgress &&
        onProgress({
          clipIndex: i,
          totalClips: total,
          clipId: clip.id,
          clipName: clip.name,
          clipPercent: 0,
          overallPercent: Math.round(((i + 1) / total) * 100),
          error: err.message,
          status: 'error',
        });
    }
  }
  return {
    cancelled: cancelRequested,
    results,
    outputDir,
  };
}
function cancelExport() {
  cancelRequested = true;
  if (activeExportProc) {
    killProc(activeExportProc);
    activeExportProc = null;
    return true;
  }
  return false;
}
module.exports = {
  exportSingleClip,
  exportClipBatch,
  cancelExport,
  resolveTargetDimensions,
};