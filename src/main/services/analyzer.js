const { spawn } = require('child_process');
const { getFfmpegPath } = require('./binaries');

function analyzeAudioEnergy(videoPath, durationSec, onProgress) {
  return new Promise((resolve, reject) => {
    const ffmpeg = getFfmpegPath();
    const sampleRate = 8000;
    const binSec = 0.5;
    const samplesPerBin = Math.floor(sampleRate * binSec);
    const bytesPerBin = samplesPerBin * 2;
    const args = [
      '-v',
      'error',
      '-i',
      videoPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      String(sampleRate),
      '-f',
      's16le',
      'pipe:1',
    ];
    const proc = spawn(ffmpeg, args, { windowsHide: true });
    let leftover = Buffer.alloc(0);
    const rawRms = [];
    let stderrText = '';
    proc.stdout.on('data', (chunk) => {
      const combined = leftover.length ? Buffer.concat([leftover, chunk]) : chunk;
      let offset = 0;
      while (offset + bytesPerBin <= combined.length) {
        let sumSq = 0;
        for (let i = 0; i < bytesPerBin; i += 2) {
          const sample = combined.readInt16LE(offset + i) / 32768;
          sumSq += sample * sample;
        }
        const rms = Math.sqrt(sumSq / samplesPerBin);
        rawRms.push(rms);
        offset += bytesPerBin;
      }
      leftover = combined.subarray(offset);
      if (onProgress && durationSec > 0) {
        const processedSec = rawRms.length * binSec;
        onProgress(Math.min(99, Math.round((processedSec / durationSec) * 100)));
      }
    });
    proc.stderr.on('data', (chunk) => {
      stderrText += chunk.toString();
    });
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => {
      if (rawRms.length === 0) {

        const count = Math.max(1, Math.ceil((durationSec || 60) / binSec));
        return resolve({
          binSec,
          bins: new Array(count).fill(0.25),
          hype: new Array(count).fill(0.25),
          silences: [],
          hasAudioData: false,
          note: code !== 0 ? stderrText.trim() : 'No audio stream',
        });
      }
      const sorted = [...rawRms].sort((a, b) => a - b);
      const p98 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))] || 0.001;
      const p15 = sorted[Math.floor(sorted.length * 0.15)] || 0;
      const normDenom = Math.max(p98, 0.01);
      const bins = rawRms.map((v) => Math.min(1, v / normDenom));

      const windowBins = Math.round(15 / binSec);
      const hype = new Array(bins.length).fill(0);
      let runningSum = 0;
      for (let i = 0; i < bins.length; i++) {
        runningSum += bins[i];
        if (i >= windowBins) runningSum -= bins[i - windowBins];
        const count = Math.min(i + 1, windowBins);
        const localMean = runningSum / count;
        const delta = Math.max(0, bins[i] - localMean);
        hype[i] = Math.min(1, bins[i] * 0.6 + delta * 1.15);
      }
      const silenceThresh = Math.max(0.012, Math.min(p98 * 0.14, p15 * 1.45 + 0.008));
      const silences = [];
      let inSilence = false;
      let silenceStart = 0;
      for (let i = 0; i < rawRms.length; i++) {
        const isSilent = rawRms[i] <= silenceThresh;
        if (isSilent && !inSilence) {
          inSilence = true;
          silenceStart = i * binSec;
        } else if (!isSilent && inSilence) {
          const end = i * binSec;
          if (end - silenceStart >= 0.4) {
            silences.push({ start: silenceStart, end, mid: (silenceStart + end) / 2 });
          }
          inSilence = false;
        }
      }
      if (inSilence) {
        const end = rawRms.length * binSec;
        if (end - silenceStart >= 0.4) {
          silences.push({ start: silenceStart, end, mid: (silenceStart + end) / 2 });
        }
      }
      onProgress && onProgress(100);
      resolve({
        binSec,
        bins,
        hype,
        silences,
        hasAudioData: true,
      });
    });
  });
}
function detectSceneChanges(videoPath, threshold = 0.32, durationSec = 0, onProgress) {
  return new Promise((resolve, reject) => {
    const ffmpeg = getFfmpegPath();
    const t = Math.max(0.1, Math.min(0.85, Number(threshold) || 0.32));
    const args = [
      '-i',
      videoPath,
      '-an',
      '-vf',
      `fps=2,select='gt(scene,${t})',showinfo`,
      '-f',
      'null',
      '-',
    ];
    const proc = spawn(ffmpeg, args, { windowsHide: true });
    const scenes = [];
    let remainder = '';
    const parseLine = (line) => {
      const m = line.match(/pts_time:\s*([\d.]+)/);
      if (m) {
        const sec = parseFloat(m[1]);
        if (!Number.isNaN(sec)) {
          scenes.push(sec);
          if (onProgress && durationSec > 0) {
            onProgress(Math.min(99, Math.round((sec / durationSec) * 100)));
          }
        }
      }
    };
    proc.stderr.on('data', (chunk) => {
      remainder += chunk.toString();
      const lines = remainder.split(/\r?\n/);
      remainder = lines.pop() || '';
      lines.forEach(parseLine);
    });
    proc.on('error', reject);
    proc.on('close', () => {
      if (remainder) parseLine(remainder);
      onProgress && onProgress(100);

      const deduped = [];
      for (const s of scenes.sort((a, b) => a - b)) {
        if (deduped.length === 0 || s - deduped[deduped.length - 1] >= 1.5) {
          deduped.push(s);
        }
      }
      resolve(deduped);
    });
  });
}
function snapTimeToSilence(time, silences, maxShift, minBound, maxBound) {
  if (!silences || silences.length === 0) return clamp(time, minBound, maxBound);
  let best = time;
  let bestDist = maxShift + 0.001;
  for (const s of silences) {
    const candidate = s.mid;
    if (candidate < minBound || candidate > maxBound) continue;
    const dist = Math.abs(candidate - time);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return clamp(best, minBound, maxBound);
}
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function roundTenth(v) {
  return Math.round(v * 10) / 10;
}
function buildHeatmapCurve(heatmap, totalBins, binSec) {
  const curve = new Array(totalBins).fill(0);
  if (!Array.isArray(heatmap) || heatmap.length === 0) return null;
  let maxVal = 0;
  for (const h of heatmap) {
    if (h.value > maxVal) maxVal = h.value;
  }
  if (maxVal <= 0) return null;
  for (const h of heatmap) {
    const startBin = clamp(Math.floor(h.start_time / binSec), 0, totalBins - 1);
    const endBin = clamp(Math.ceil(h.end_time / binSec), 0, totalBins);
    const norm = h.value / maxVal;
    for (let i = startBin; i < endBin; i++) {
      if (norm > curve[i]) curve[i] = norm;
    }
  }
  return curve;
}
function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${mins}:${String(rem).padStart(2, '0')}`;
}
function generateClips(params) {
  const duration = Math.max(1, Number(params.duration) || 60);
  const rangeStart = clamp(Number(params.rangeStart) || 0, 0, Math.max(0, duration - 1));
  const rangeEnd = clamp(Number(params.rangeEnd) || duration, rangeStart + 1, duration);
  const span = rangeEnd - rangeStart;
  const minDuration = Math.max(3, Math.min(Number(params.minDuration) || 30, span));
  const maxDuration = Math.max(minDuration, Math.min(Number(params.maxDuration) || 60, span));
  const targetDuration = clamp(
    Number(params.targetDuration) || Math.round((minDuration + maxDuration) / 2),
    minDuration,
    maxDuration
  );
  const maxClips = Number(params.maxClips) || 8;
  const snapToSilence = params.snapToSilence !== false;
  const mode = params.mode || 'auto';
  const energyProfile = params.energyProfile || null;
  const binSec = (energyProfile && energyProfile.binSec) || 0.5;
  const totalBins = Math.max(1, Math.ceil(duration / binSec));
  const silences = (energyProfile && energyProfile.silences) || [];
  const heatmap = params.heatmap || [];
  const chapters = params.chapters || [];
  const sceneTimes = params.sceneTimes || [];
  if (span <= maxDuration && mode !== 'even') {
    return [
      {
        id: `clip_${Date.now()}_1`,
        name: `Clip 1 (${formatClock(rangeStart)}-${formatClock(rangeEnd)})`,
        start: roundTenth(rangeStart),
        end: roundTenth(rangeEnd),
        duration: roundTenth(span),
        score: 100,
        source: 'Full Range',
        selected: true,
      },
    ];
  }
  if (mode === 'even') {
    const clips = [];
    let cursor = rangeStart;
    let index = 1;
    const limit = maxClips > 0 ? maxClips : 200;

    while (cursor < rangeEnd - 1 && clips.length < limit) {
      const remaining = rangeEnd - cursor;
      if (remaining <= maxDuration && remaining >= minDuration) {
        clips.push({
          id: `clip_${Date.now()}_${index}`,
          name: `Part ${index}`,
          start: roundTenth(cursor),
          end: roundTenth(rangeEnd),
          duration: roundTenth(rangeEnd - cursor),
          score: 80,
          source: 'Even Split',
          selected: true,
        });
        break;
      }
      if (remaining < minDuration) {
        if (clips.length > 0 && clips[clips.length - 1].duration + remaining <= maxDuration + 5) {
          clips[clips.length - 1].end = roundTenth(rangeEnd);
          clips[clips.length - 1].duration = roundTenth(rangeEnd - clips[clips.length - 1].start);
        } else if (remaining >= 3) {
          clips.push({
            id: `clip_${Date.now()}_${index}`,
            name: `Part ${index}`,
            start: roundTenth(cursor),
            end: roundTenth(rangeEnd),
            duration: roundTenth(remaining),
            score: 75,
            source: 'Even Split',
            selected: true,
          });
        }
        break;
      }
      let rawEnd = Math.min(rangeEnd, cursor + targetDuration);
      if (snapToSilence) {
        rawEnd = snapTimeToSilence(
          rawEnd,
          silences,
          Math.min(4, (maxDuration - minDuration) / 2 + 2),
          cursor + minDuration,
          Math.min(rangeEnd, cursor + maxDuration)
        );
      }
      clips.push({
        id: `clip_${Date.now()}_${index}`,
        name: `Part ${index}`,
        start: roundTenth(cursor),
        end: roundTenth(rawEnd),
        duration: roundTenth(rawEnd - cursor),
        score: 85,
        source: 'Even Split',
        selected: true,
      });
      cursor = rawEnd;
      index++;
    }
    return clips;
  }

  if (mode === 'chapters' && chapters.length > 0) {
    const hypeCurve = (energyProfile && energyProfile.hype) || new Array(totalBins).fill(0.5);
    const clips = [];
    const limit = maxClips > 0 ? maxClips : chapters.length;
    for (let i = 0; i < chapters.length && clips.length < limit; i++) {
      const ch = chapters[i];
      const chStart = clamp(ch.start_time, rangeStart, rangeEnd);
      const chEnd = clamp(ch.end_time || duration, chStart, rangeEnd);
      const chLen = chEnd - chStart;
      if (chLen < Math.min(8, minDuration)) continue;

      let start = chStart;
      let end = chEnd;
      if (chLen > maxDuration) {
        const bestWindow = findBestWindowInRange(hypeCurve, binSec, chStart, chEnd, targetDuration);
        start = bestWindow.start;
        end = bestWindow.end;
      }
      if (snapToSilence) {
        start = snapTimeToSilence(start, silences, 2.5, chStart, Math.max(chStart, end - minDuration));
        end = snapTimeToSilence(end, silences, 2.5, Math.min(chEnd, start + minDuration), Math.min(chEnd, start + maxDuration));
      }
      clips.push({
        id: `clip_${Date.now()}_${clips.length + 1}`,
        name: ch.title ? ch.title.slice(0, 40) : `Chapter ${i + 1}`,
        start: roundTenth(start),
        end: roundTenth(end),
        duration: roundTenth(end - start),
        score: 90,
        source: 'Chapter',
        selected: true,
      });
    }
    if (clips.length > 0) return clips;
  }
  if (mode === 'scenes' && sceneTimes.length > 0) {
    const cuts = [rangeStart, ...sceneTimes.filter((t) => t > rangeStart + 2 && t < rangeEnd - 2), rangeEnd];
    const clips = [];
    const limit = maxClips > 0 ? maxClips : 30;
    let start = cuts[0];

    for (let i = 1; i < cuts.length && clips.length < limit; i++) {
      const candidateEnd = cuts[i];
      const len = candidateEnd - start;
      if (len >= minDuration && len <= maxDuration) {
        clips.push({
          id: `clip_${Date.now()}_${clips.length + 1}`,
          name: `Scene Clip ${clips.length + 1}`,
          start: roundTenth(start),
          end: roundTenth(candidateEnd),
          duration: roundTenth(len),
          score: 85,
          source: 'Scene Cut',
          selected: true,
        });
        start = candidateEnd;
      } else if (len > maxDuration) {
        while (candidateEnd - start > maxDuration && clips.length < limit) {
          const splitEnd = Math.min(candidateEnd, start + targetDuration);
          clips.push({
            id: `clip_${Date.now()}_${clips.length + 1}`,
            name: `Scene Clip ${clips.length + 1}`,
            start: roundTenth(start),
            end: roundTenth(splitEnd),
            duration: roundTenth(splitEnd - start),
            score: 80,
            source: 'Scene Cut',
            selected: true,
          });
          start = splitEnd;
        }
      }
    }
    if (clips.length > 0) return clips;
  }
  const heatmapCurve = buildHeatmapCurve(heatmap, totalBins, binSec);
  const audioCurve =
    energyProfile && energyProfile.hype && energyProfile.hype.length
      ? energyProfile.hype
      : new Array(totalBins).fill(0.4);

  let scoreCurve = new Array(totalBins).fill(0);
  let sourceLabel = 'Audio Peak';
  if (mode === 'heatmap' && heatmapCurve) {
    scoreCurve = heatmapCurve;
    sourceLabel = 'Most Replayed';
  } else if (mode === 'audio') {
    scoreCurve = audioCurve;
    sourceLabel = 'Audio Peak';
  } else if (heatmapCurve) {
    for (let i = 0; i < totalBins; i++) {
      const a = audioCurve[i] || 0;
      const h = heatmapCurve[i] || 0;
      scoreCurve[i] = h * 0.65 + a * 0.35;
    }
    sourceLabel = 'Heatmap + Audio';
  } else {
    scoreCurve = audioCurve;
    sourceLabel = energyProfile && energyProfile.hasAudioData ? 'Audio Peak' : 'Auto Split';
  }
  const smoothCurve = smoothArray(scoreCurve, 5);
  const startBinBound = clamp(Math.floor(rangeStart / binSec), 0, totalBins - 1);
  const endBinBound = clamp(Math.ceil(rangeEnd / binSec), startBinBound + 1, totalBins);
  const claimed = new Array(totalBins).fill(false);

  const rawClips = [];
  const targetCount = Math.max(1, maxClips);
  const winBins = Math.max(2, Math.round(targetDuration / binSec));
  for (let k = 0; k < targetCount; k++) {
    let bestScore = -1;
    let bestStartBin = -1;
    let bestPeakBin = -1;

    for (let sBin = startBinBound; sBin <= endBinBound - winBins; sBin++) {
      let overlaps = false;
      let sum = 0;
      let peakVal = -1;
      let peakBin = sBin;

      for (let j = sBin; j < sBin + winBins; j++) {
        if (claimed[j]) {
          overlaps = true;
          break;
        }
        const v = smoothCurve[j] || 0;
        sum += v;
        if (v > peakVal) {
          peakVal = v;
          peakBin = j;
        }
      }
      if (overlaps) continue;
      const relPos = (peakBin - sBin) / winBins;
      const framingBonus = 1 - Math.abs(relPos - 0.45) * 0.35;
      const windowScore = ((sum / winBins) * 0.65 + peakVal * 0.35) * framingBonus;
      if (windowScore > bestScore) {
        bestScore = windowScore;
        bestStartBin = sBin;
        bestPeakBin = peakBin;
      }
    }

    if (bestStartBin < 0 || bestScore <= 0.001) break;
    let clipStart = bestStartBin * binSec;
    let clipEnd = Math.min(rangeEnd, clipStart + targetDuration);
    if (snapToSilence && silences.length > 0) {
      const slack = Math.max(2.5, (maxDuration - minDuration) * 0.35);
      const snappedStart = snapTimeToSilence(
        clipStart,
        silences,
        Math.min(5, slack),
        Math.max(rangeStart, clipEnd - maxDuration),
        Math.min(bestPeakBin * binSec - 3, clipEnd - minDuration)
      );
      const snappedEnd = snapTimeToSilence(
        clipEnd,
        silences,
        Math.min(5, slack),
        Math.max(bestPeakBin * binSec + 3, snappedStart + minDuration),
        Math.min(rangeEnd, snappedStart + maxDuration)
      );
      if (snappedEnd - snappedStart >= minDuration && snappedEnd - snappedStart <= maxDuration) {
        clipStart = snappedStart;
        clipEnd = snappedEnd;
      }
    }
    const guardBins = Math.round(2 / binSec);
    const cStart = clamp(Math.floor(clipStart / binSec) - guardBins, 0, totalBins - 1);
    const cEnd = clamp(Math.ceil(clipEnd / binSec) + guardBins, 0, totalBins);
    for (let j = cStart; j < cEnd; j++) {
      claimed[j] = true;
    }
    rawClips.push({
      start: roundTenth(clipStart),
      end: roundTenth(clipEnd),
      duration: roundTenth(clipEnd - clipStart),
      rawScore: bestScore,
      source: sourceLabel,
    });
  }
  if (rawClips.length === 0) {
    return generateClips({ ...params, mode: 'even' });
  }
  const maxRaw = Math.max(...rawClips.map((c) => c.rawScore), 0.01);
  rawClips.sort((a, b) => a.start - b.start);
  return rawClips.map((c, idx) => ({
    id: `clip_${Date.now()}_${idx + 1}`,
    name: `Highlight ${idx + 1} (${formatClock(c.start)})`,
    start: c.start,
    end: c.end,
    duration: c.duration,
    score: Math.round(55 + (c.rawScore / maxRaw) * 44),
    source: c.source,
    selected: true,
  }));
}
function findBestWindowInRange(curve, binSec, startSec, endSec, targetSec) {
  const sBin = Math.max(0, Math.floor(startSec / binSec));
  const eBin = Math.min(curve.length, Math.ceil(endSec / binSec));
  const win = Math.max(2, Math.round(targetSec / binSec));
  if (eBin - sBin <= win) return { start: startSec, end: endSec };
  let bestSum = -1;
  let bestIdx = sBin;
  let curSum = 0;
  for (let i = sBin; i < eBin; i++) {
    curSum += curve[i] || 0;
    if (i - sBin >= win) curSum -= curve[i - win] || 0;
    if (i - sBin + 1 >= win && curSum > bestSum) {
      bestSum = curSum;
      bestIdx = i - win + 1;
    }
  }
  return {
    start: bestIdx * binSec,
    end: Math.min(endSec, bestIdx * binSec + targetSec),
  };
}
function smoothArray(arr, radius) {
  const out = new Array(arr.length).fill(0);
  for (let i = 0; i < arr.length; i++) {
    let sum = 0;
    let count = 0;
    const lo = Math.max(0, i - radius);
    const hi = Math.min(arr.length - 1, i + radius);
    for (let j = lo; j <= hi; j++) {
      sum += arr[j] || 0;
      count++;
    }
    out[i] = count ? sum / count : 0;
  }
  return out;
}
module.exports = {
  analyzeAudioEnergy,
  detectSceneChanges,
  generateClips,
  formatClock,
};
