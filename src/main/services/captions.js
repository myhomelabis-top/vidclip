const fs = require('fs');
const path = require('path');
const os = require('os');

function decodeHtmlEntities(str) {
  return (str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ');
}

function stripTags(str) {
  return decodeHtmlEntities(
    (str || '')
      .replace(/<\d{2}:\d{2}:\d{2}[.,]\d{3}>/g, '')
      .replace(/<\/?[^>]+>/g, '')
      .replace(/\{\\[^}]+\}/g, '')
  );
}

function parseTimestamp(ts) {
  const clean = (ts || '').trim().split(/\s+/)[0];
  const parts = clean.replace(',', '.').split(':');
  if (parts.length === 3) {
    return (
      (parseInt(parts[0], 10) || 0) * 3600 +
      (parseInt(parts[1], 10) || 0) * 60 +
      (parseFloat(parts[2]) || 0)
    );
  }
  if (parts.length === 2) {
    return (parseInt(parts[0], 10) || 0) * 60 + (parseFloat(parts[1]) || 0);
  }
  return parseFloat(clean) || 0;
}

function formatSrtTimestamp(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const ms = Math.round((s - Math.floor(s)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

function formatAssTimestamp(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const cs = Math.min(99, Math.floor((s - Math.floor(s)) * 100));
  return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function parseSubtitleText(rawText) {
  if (!rawText || typeof rawText !== 'string') return [];
  const normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n{2,}/);
  const rawCues = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) continue;
    if (/^(WEBVTT|NOTE|STYLE|REGION|Kind:|Language:)/i.test(lines[0])) continue;
    const timeIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeIdx < 0) continue;

    const [rawStart, rawEnd] = lines[timeIdx].split('-->');
    if (!rawStart || !rawEnd) continue;

    const start = parseTimestamp(rawStart);
    const end = parseTimestamp(rawEnd);
    if (end <= start) continue;
    const textLines = lines
      .slice(timeIdx + 1)
      .map((l) => stripTags(l).replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (!textLines.length) continue;
    rawCues.push({
      start,
      end,
      lines: textLines,
      text: textLines.join('\n'),
    });
  }
  const cleaned = [];
  for (const cue of rawCues) {
    const dur = cue.end - cue.start;
    const prev = cleaned[cleaned.length - 1];
    let lines = [...cue.lines];
    if (prev && lines.length > 1) {
      const prevLines = prev.text.split('\n');
      const prevLast = prevLines[prevLines.length - 1].toLowerCase();
      if (lines[0].toLowerCase() === prevLast) {
        lines.shift();
      }
    }
    const text = lines.join('\n').trim();
    if (!text) continue;

    if (dur < 0.08 && prev && prev.text.toLowerCase().includes(text.toLowerCase())) {
      continue;
    }
    if (prev && prev.text.toLowerCase() === text.toLowerCase() && cue.start - prev.end <= 0.15) {
      prev.end = Math.max(prev.end, cue.end);
      continue;
    }
    if (prev && prev.end > cue.start) {
      if (cue.start - prev.start >= 0.12) {
        prev.end = cue.start;
      }
    }
    cleaned.push({
      id: `cap_${cleaned.length + 1}`,
      start: Math.round(cue.start * 100) / 100,
      end: Math.round(cue.end * 100) / 100,
      text,
    });
  }
  return cleaned.filter((c) => c.end - c.start >= 0.06);
}

function parseSubtitleFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  return parseSubtitleText(raw);
}
function rechunkCues(cues, maxWords = 0) {
  const limit = Number(maxWords) || 0;
  if (limit <= 0) return cues;
  const out = [];
  for (const cue of cues) {
    const words = (cue.text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (words.length <= limit) {
      out.push({ ...cue });
      continue;
    }
    const chunks = [];
    for (let i = 0; i < words.length; i += limit) {
      chunks.push(words.slice(i, i + limit).join(' '));
    }
    const totalWeight = chunks.reduce((acc, ch) => acc + Math.max(2, ch.length), 0);
    const totalDur = Math.max(0.1, cue.end - cue.start);
    let cursor = cue.start;
    for (let i = 0; i < chunks.length; i++) {
      const weight = Math.max(2, chunks[i].length);
      const frac = weight / totalWeight;
      const chunkEnd = i === chunks.length - 1 ? cue.end : Math.min(cue.end, cursor + totalDur * frac);
      out.push({
        id: `${cue.id}_${i + 1}`,
        start: Math.round(cursor * 100) / 100,
        end: Math.round(Math.max(cursor + 0.08, chunkEnd) * 100) / 100,
        text: chunks[i],
      });
      cursor = chunkEnd;
    }
  }
  return out;
}
function serializeSrt(cues) {
  return (
    cues
      .filter((c) => c.text && c.text.trim() && c.end > c.start)
      .sort((a, b) => a.start - b.start)
      .map(
        (c, idx) =>
          `${idx + 1}\n${formatSrtTimestamp(c.start)} --> ${formatSrtTimestamp(c.end)}\n${c.text.trim()}`
      )
      .join('\n\n') + '\n'
  );
}
function hexToAssColor(hex, alpha = 0) {
  const clean = (hex || '#FFFFFF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const r = full.slice(0, 2).toUpperCase();
  const g = full.slice(2, 4).toUpperCase();
  const b = full.slice(4, 6).toUpperCase();
  const a = Math.max(0, Math.min(255, Math.round(alpha)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `&H${a}${b}${g}${r}`;
}
const SWEAR_WORD_RE =
  /\b(motherfuck(?:er|ers|ing|ed|in)?|fuck(?:er|ers|ing|ed|s|in)?|bullshit(?:ting|ted|s)?|shit(?:ty|ting|ted|s|head|heads)?|bitch(?:es|ing|ed|y)?|asshole(?:s)?|bastard(?:s)?|cunt(?:s)?|dick(?:head|heads|s)?|pussy|pussies|cock(?:sucker|suckers|s)?|whore(?:s)?|slut(?:s)?|damn(?:ed|it)?|goddamn(?:it)?|piss(?:ed|ing)?|crap(?:py)?|wanker(?:s)?|twat(?:s)?|prick(?:s)?)\b/gi;
function maskSwearWords(text) {
  if (!text) return text;
  return text.replace(SWEAR_WORD_RE, (match) => {
    if (match.length <= 2) return '*'.repeat(match.length);
    return match[0] + '*'.repeat(match.length - 1);
  });
}

function escapeAssText(text) {
  return (text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\{/g, '\\{')
    .replace(/\}/g, '\\}')
    .replace(/\r?\n/g, '\\N');
}

function buildKaraokeAssLine(text, durationSec) {
  const words = (text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length <= 1) return escapeAssText(text);
  const totalCs = Math.max(10, Math.round(durationSec * 100));
  const totalChars = words.reduce((acc, w) => acc + Math.max(2, w.length), 0);
  let usedCs = 0;
  return words
    .map((w, idx) => {
      const cs =
        idx === words.length - 1
          ? Math.max(5, totalCs - usedCs)
          : Math.max(5, Math.round((Math.max(2, w.length) / totalChars) * totalCs));
      usedCs += cs;
      return `{\\kf${cs}}${escapeAssText(w)}`;
    })
    .join(' ');
}
function createClipAssFile(cues, startSec, endSec, style = {}, playResX = 1080, playResY = 1920, titleOverlay = null) {
  const clipDur = Math.max(0.2, endSec - startSec);
  const sliced = [];
  if (Array.isArray(cues)) {
    for (const cue of cues) {
      if (!cue || !cue.text || !cue.text.trim()) continue;
      if (cue.end <= startSec || cue.start >= endSec) continue;
      const ns = Math.max(0, cue.start - startSec);
      const ne = Math.min(clipDur, cue.end - startSec);
      if (ne - ns < 0.05) continue;
      sliced.push({
        id: cue.id,
        start: ns,
        end: ne,
        text: cue.text.trim(),
      });
    }
  }
  const hasTitleOverlay = Boolean(titleOverlay && titleOverlay.enabled && titleOverlay.text && titleOverlay.text.trim());
  if (sliced.length === 0 && !hasTitleOverlay) return null;
  const chunked = rechunkCues(sliced, style.maxWords || 0);
  const resX = Math.max(320, Math.round(playResX) || 1080);
  const resY = Math.max(240, Math.round(playResY) || 1920);
  const refDim = Math.min(resX, resY);
  const preset = style.preset || 'shorts';
  const fontFamily = style.fontFamily || (preset === 'shorts' || preset === 'yellow' ? 'Impact' : 'Arial');
  const sizeScale = Math.max(20, Math.min(110, Number(style.fontSize) || 54));
  const assFontSize = Math.round((sizeScale / 1080) * refDim * 1.15);

  const primaryHex = style.textColor || (preset === 'yellow' ? '#FACC15' : '#FFFFFF');
  const highlightHex = style.highlightColor || '#FACC15';
  const outlineHex = style.outlineColor || '#000000';
  const isBoxed = style.boxBackground !== undefined ? Boolean(style.boxBackground) : preset === 'boxed';
  const isKaraoke = Boolean(style.karaoke) || preset === 'karaoke';
  const bold = style.bold !== false ? -1 : 0;
  const uppercase = Boolean(style.uppercase);
  const primaryColor = isKaraoke ? hexToAssColor(highlightHex, 0) : hexToAssColor(primaryHex, 0);
  const secondaryColor = hexToAssColor(primaryHex, 0);
  const outlineColor = isBoxed ? hexToAssColor('#000000', 72) : hexToAssColor(outlineHex, 0);
  const backColor = isBoxed ? hexToAssColor('#000000', 72) : hexToAssColor('#000000', 110);
  const borderStyle = isBoxed ? 3 : 1;
  const outlineWidth = isBoxed
    ? Math.max(6, Math.round(assFontSize * 0.22))
    : Math.max(0, Math.round(((Number(style.outlineWidth ?? 4) || 4) / 54) * assFontSize * 0.16));
  const shadowDepth = isBoxed ? 0 : Math.max(1, Math.round(outlineWidth * 0.55));
  const pos = style.position || 'lower';
  let alignment = 2;
  let defaultMarginPct = 14;
  if (pos === 'bottom') {
    alignment = 2;
    defaultMarginPct = 5;
  } else if (pos === 'lower') {
    alignment = 2;
    defaultMarginPct = 17;
  } else if (pos === 'center') {
    alignment = 5;
    defaultMarginPct = 0;
  } else if (pos === 'top') {
    alignment = 8;
    defaultMarginPct = 8;
  }
  const marginPct = style.marginV !== undefined ? Number(style.marginV) : defaultMarginPct;
  const marginV = pos === 'center' ? 0 : Math.round((marginPct / 100) * resY);
  const marginH = Math.round(resX * 0.06);
  const titleFontSize = Math.round((50 / 1080) * refDim * 1.05);
  const titlePad = Math.max(10, Math.round(titleFontSize * 0.28));
  const titleMarginV = Math.round(resY * 0.085);
  const titleFg = hexToAssColor('#080808', 0);
  const titleBg = hexToAssColor('#FFFFFF', 12);

  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${resX}`,
    `PlayResY: ${resY}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${fontFamily},${assFontSize},${primaryColor},${secondaryColor},${outlineColor},${backColor},${bold},0,0,0,100,100,0,0,${borderStyle},${outlineWidth},${shadowDepth},${alignment},${marginH},${marginH},${marginV},1`,
    `Style: TitleBanner,Segoe UI,${titleFontSize},${titleFg},${titleFg},${titleBg},${titleBg},-1,0,0,0,100,100,0,0,3,${titlePad},0,8,${marginH},${marginH},${titleMarginV},1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  const coverSwearWords = Boolean(style.coverSwearWords);
  const events = [];
  if (hasTitleOverlay) {
    const tEnd = titleOverlay.mode === 'full' ? clipDur : Math.min(clipDur, 4.5);
    const titleRaw = coverSwearWords ? maskSwearWords(titleOverlay.text.trim()) : titleOverlay.text.trim();
    events.push(
      `Dialogue: 1,${formatAssTimestamp(0)},${formatAssTimestamp(tEnd)},TitleBanner,,0,0,0,,{\\fad(180,260)}${escapeAssText(titleRaw)}`
    );
  }
  for (const cue of chunked) {
    let raw = coverSwearWords ? maskSwearWords(cue.text) : cue.text;
    if (uppercase) raw = raw.toUpperCase();
    const text = isKaraoke ? buildKaraokeAssLine(raw, cue.end - cue.start) : escapeAssText(raw);
    events.push(`Dialogue: 0,${formatAssTimestamp(cue.start)},${formatAssTimestamp(cue.end)},Default,,0,0,0,,${text}`);
  }
  const tmpPath = path.join(
    os.tmpdir(),
    `vidclip_ass_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.ass`
  );
  fs.writeFileSync(tmpPath, [...header, ...events, ''].join('\n'), 'utf8');
  return tmpPath;
}
module.exports = {
  parseSubtitleText,
  parseSubtitleFile,
  rechunkCues,
  serializeSrt,
  createClipAssFile,
  hexToAssColor,
  maskSwearWords,
};