const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const { URL } = require('url');

const CONFIG_FILENAME = 'publish-config.json';
const OAUTH_PORT = 48921;
const OAUTH_REDIRECT = `http://127.0.0.1:${OAUTH_PORT}/oauth2callback`;

const DEFAULT_CONFIG = {
  autoPublishAfterExport: false,
  youtube: {
    enabled: false,
    clientId: '',
    clientSecret: '',
    accessToken: '',
    refreshToken: '',
    tokenExpiry: 0,
    channelTitle: '',
    privacy: 'private',
    categoryId: '22',
    autoAddShortsTag: true,
    madeForKids: false,
    scheduleAt: '',
  },
  discord: {
    enabled: false,
    webhookUrl: '',
    username: 'VidClip Studio',
  },
  webhook: {
    enabled: false,
    url: '',
    authHeader: '',
  },
};

function getConfigPath(userDataDir) {
  return path.join(userDataDir || process.cwd(), CONFIG_FILENAME);
}

function loadConfig(userDataDir) {
  const file = getConfigPath(userDataDir);
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        youtube: { ...DEFAULT_CONFIG.youtube, ...(parsed.youtube || {}) },
        discord: { ...DEFAULT_CONFIG.discord, ...(parsed.discord || {}) },
        webhook: { ...DEFAULT_CONFIG.webhook, ...(parsed.webhook || {}) },
      };
    }
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

function saveConfig(userDataDir, nextConfig) {
  const current = loadConfig(userDataDir);
  const merged = {
    ...current,
    ...nextConfig,
    youtube: { ...current.youtube, ...(nextConfig.youtube || {}) },
    discord: { ...current.discord, ...(nextConfig.discord || {}) },
    webhook: { ...current.webhook, ...(nextConfig.webhook || {}) },
  };
  const file = getConfigPath(userDataDir);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function sanitizePublicConfig(cfg) {
  return {
    autoPublishAfterExport: Boolean(cfg.autoPublishAfterExport),
    youtube: {
      enabled: Boolean(cfg.youtube.enabled),
      clientId: cfg.youtube.clientId || '',
      hasClientSecret: Boolean(cfg.youtube.clientSecret),
      connected: Boolean(cfg.youtube.refreshToken),
      channelTitle: cfg.youtube.channelTitle || '',
      privacy: cfg.youtube.privacy || 'private',
      categoryId: cfg.youtube.categoryId || '22',
      autoAddShortsTag: cfg.youtube.autoAddShortsTag !== false,
      madeForKids: Boolean(cfg.youtube.madeForKids),
      scheduleAt: cfg.youtube.scheduleAt || '',
    },
    discord: {
      enabled: Boolean(cfg.discord.enabled),
      webhookUrl: cfg.discord.webhookUrl || '',
      username: cfg.discord.username || 'VidClip Studio',
    },
    webhook: {
      enabled: Boolean(cfg.webhook.enabled),
      url: cfg.webhook.url || '',
      hasAuthHeader: Boolean(cfg.webhook.authHeader),
    },
  };
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function pickBestQuoteFromCaptions(captions, start, end) {
  if (!Array.isArray(captions) || captions.length === 0) return '';
  const inside = captions.filter(
    (c) => c.end > start && c.start < end && c.text && c.text.trim() && !/\[\s*_+\s*\]/.test(c.text)
  );
  if (!inside.length) return '';

  const mid = (start + end) / 2;
  let best = '';
  let bestScore = -1;

  for (const cue of inside) {
    const clean = cue.text.replace(/\s+/g, ' ').trim();
    const words = clean.split(' ').filter(Boolean);
    if (words.length < 3 || words.length > 14) continue;
    let score = 10;
    if (words.length >= 4 && words.length <= 9) score += 8;
    if (/[!?]/.test(clean)) score += 6;
    const distNorm = Math.abs((cue.start + cue.end) / 2 - mid) / Math.max(1, end - start);
    score += (1 - distNorm) * 5;
    if (score > bestScore) {
      bestScore = score;
      best = clean;
    }
  }

  if (!best && inside.length > 0) {
    best = inside[Math.floor(inside.length / 2)].text.replace(/\s+/g, ' ').trim();
  }
  return best.length > 58 ? best.slice(0, 55).trim() + '...' : best;
}

function autoTitleClips({ clips, videoTitle, uploader, captions, style = 'quote', customTemplate = '', defaultTags = '#shorts #highlights #clips' }) {
  const cleanTitle = (videoTitle || 'Highlight').replace(/\s+/g, ' ').trim().slice(0, 52);
  const cleanChannel = (uploader || '').replace(/\s+/g, ' ').trim().slice(0, 28);
  const tags = (defaultTags || '#shorts #highlights #clips').trim();

  return (clips || []).map((clip, idx) => {
    const n = idx + 1;
    const timeStr = formatClock(clip.start);
    const durStr = `${Math.round(clip.duration || clip.end - clip.start)}s`;
    const quote = pickBestQuoteFromCaptions(captions, clip.start, clip.end);

    let title = '';
    if (style === 'custom' && customTemplate && customTemplate.trim()) {
      title = customTemplate
        .replace(/\{title\}/gi, cleanTitle)
        .replace(/\{channel\}/gi, cleanChannel)
        .replace(/\{n\}/gi, String(n))
        .replace(/\{quote\}/gi, quote || `Highlight #${n}`)
        .replace(/\{time\}/gi, timeStr)
        .replace(/\{duration\}/gi, durStr);
    } else if (style === 'quote' && quote) {
      const capQuote = quote.charAt(0).toUpperCase() + quote.slice(1);
      title = cleanTitle ? `"${capQuote}" | ${cleanTitle}` : `"${capQuote}"`;
    } else if (style === 'timestamp') {
      title = cleanChannel
        ? `${cleanTitle} (${timeStr}) — ${cleanChannel}`
        : `${cleanTitle} — Best Moment at ${timeStr}`;
    } else {
      title = `${cleanTitle} — Part ${n}`;
    }

    title = title.replace(/\s+/g, ' ').trim().slice(0, 95);
    const description =
      clip.description && clip.description.trim()
        ? clip.description
        : `${title}\n${cleanChannel ? `Clip from ${cleanChannel} (${timeStr})\n` : ''}\n${tags}`.trim();

    return {
      ...clip,
      title,
      name: title.slice(0, 60),
      description,
      tags: clip.tags || tags,
      hookText: clip.hookText || (quote ? quote.charAt(0).toUpperCase() + quote.slice(1) : title),
    };
  });
}

function httpsRequestJson(urlStr, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method,
        headers,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let parsed = null;
          try {
            parsed = data ? JSON.parse(data) : {};
          } catch (_) {
            parsed = { raw: data };
          }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, headers: res.headers, data: parsed });
          } else {
            const msg =
              (parsed && parsed.error && (parsed.error.message || parsed.error_description || parsed.error)) ||
              `HTTP ${res.statusCode}: ${data.slice(0, 200)}`;
            reject(new Error(String(msg)));
          }
        });
      }
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function connectYouTubeOAuth(userDataDir, openExternalFn) {
  const cfg = loadConfig(userDataDir);
  const { clientId, clientSecret } = cfg.youtube;
  if (!clientId || !clientSecret) {
    return Promise.reject(
      new Error('Enter your Google OAuth Client ID and Client Secret first (see setup guide in Publish tab).')
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err, val) => {
      if (settled) return;
      settled = true;
      try {
        server.close();
      } catch (_) {}
      if (err) reject(err);
      else resolve(val);
    };

    const server = http.createServer(async (req, res) => {
      try {
        const parsedUrl = new URL(req.url, `http://127.0.0.1:${OAUTH_PORT}`);
        if (parsedUrl.pathname !== '/oauth2callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const errParam = parsedUrl.searchParams.get('error');
        const code = parsedUrl.searchParams.get('code');

        if (errParam || !code) {
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end('<h2>YouTube sign-in cancelled.</h2><p>You can close this tab and return to VidClip Studio.</p>');
          return finish(new Error(errParam || 'No authorization code returned'));
        }

        const form = new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: OAUTH_REDIRECT,
          grant_type: 'authorization_code',
        }).toString();

        const tokRes = await httpsRequestJson('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Content-Length': Buffer.byteLength(form),
          },
          body: form,
        });

        const tokens = tokRes.data;
        const accessToken = tokens.access_token;
        const refreshToken = tokens.refresh_token || cfg.youtube.refreshToken;
        const tokenExpiry = Date.now() + ((Number(tokens.expires_in) || 3500) - 60) * 1000;

        let channelTitle = 'Connected YouTube Channel';
        try {
          const chRes = await httpsRequestJson(
            'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          if (chRes.data.items && chRes.data.items[0] && chRes.data.items[0].snippet) {
            channelTitle = chRes.data.items[0].snippet.title;
          }
        } catch (_) {}

        const updated = saveConfig(userDataDir, {
          youtube: {
            accessToken,
            refreshToken,
            tokenExpiry,
            channelTitle,
            enabled: true,
          },
        });

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(
          `<html><body style="font-family:Segoe UI,sans-serif;background:#0a0a0a;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;"><div style="text-align:center;border:1px solid #333;padding:32px 44px;border-radius:12px;"><h2>Connected to ${channelTitle}</h2><p style="color:#aaa;">You can close this tab and return to VidClip Studio.</p></div></body></html>`
        );
        finish(null, sanitizePublicConfig(updated));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end(`OAuth error: ${err.message}`);
        finish(err);
      }
    });

    server.on('error', (err) => finish(new Error(`Could not start local OAuth listener on port ${OAUTH_PORT}: ${err.message}`)));

    server.listen(OAUTH_PORT, '127.0.0.1', () => {
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', OAUTH_REDIRECT);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('access_type', 'offline');
      authUrl.searchParams.set('prompt', 'consent');
      authUrl.searchParams.set(
        'scope',
        'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly'
      );
      openExternalFn(authUrl.toString());
    });

    setTimeout(() => finish(new Error('YouTube sign-in timed out. Please try again.')), 180000);
  });
}

async function getValidYouTubeAccessToken(userDataDir) {
  const cfg = loadConfig(userDataDir);
  const yt = cfg.youtube;
  if (!yt.refreshToken || !yt.clientId || !yt.clientSecret) {
    throw new Error('YouTube account is not connected.');
  }
  if (yt.accessToken && yt.tokenExpiry && Date.now() < yt.tokenExpiry) {
    return yt.accessToken;
  }

  const form = new URLSearchParams({
    client_id: yt.clientId,
    client_secret: yt.clientSecret,
    refresh_token: yt.refreshToken,
    grant_type: 'refresh_token',
  }).toString();

  const res = await httpsRequestJson('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Content-Length': Buffer.byteLength(form),
    },
    body: form,
  });

  const accessToken = res.data.access_token;
  const tokenExpiry = Date.now() + ((Number(res.data.expires_in) || 3500) - 60) * 1000;
  saveConfig(userDataDir, { youtube: { accessToken, tokenExpiry } });
  return accessToken;
}

async function uploadToYouTube(clip, userDataDir, onProgress) {
  const cfg = loadConfig(userDataDir);
  const yt = cfg.youtube;
  const token = await getValidYouTubeAccessToken(userDataDir);

  if (!clip.outputPath || !fs.existsSync(clip.outputPath)) {
    throw new Error('Clip file not found on disk. Export the clip first.');
  }

  const stat = fs.statSync(clip.outputPath);
  const rawTags = (clip.tags || '')
    .split(/[\s,]+/)
    .map((t) => t.replace(/^#/, '').trim())
    .filter(Boolean);

  let title = (clip.title || clip.name || 'Highlight Clip').trim();
  if (yt.autoAddShortsTag && (clip.duration || 0) <= 61 && !/#shorts/i.test(title)) {
    if (title.length <= 92) title = `${title} #Shorts`;
  }
  title = title.slice(0, 100);

  const description = (clip.description || `${title}\n${clip.tags || ''}`).trim().slice(0, 4900);

  const statusObj = {
    privacyStatus: yt.privacy || 'private',
    selfDeclaredMadeForKids: Boolean(yt.madeForKids),
  };

  if (yt.scheduleAt && yt.scheduleAt.trim()) {
    const dt = new Date(yt.scheduleAt);
    if (!Number.isNaN(dt.getTime()) && dt.getTime() > Date.now() + 60000) {
      statusObj.privacyStatus = 'private';
      statusObj.publishAt = dt.toISOString();
    }
  }

  const metadata = JSON.stringify({
    snippet: {
      title,
      description,
      tags: rawTags.slice(0, 25),
      categoryId: yt.categoryId || '22',
    },
    status: statusObj,
  });

  const initRes = await httpsRequestJson(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'Content-Length': Buffer.byteLength(metadata),
        'X-Upload-Content-Length': String(stat.size),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: metadata,
    }
  );

  const uploadUrl = initRes.headers.location;
  if (!uploadUrl) {
    throw new Error('YouTube did not return an upload URL.');
  }

  return new Promise((resolve, reject) => {
    const u = new URL(uploadUrl);
    const req = https.request(
      {
        hostname: u.hostname,
        port: u.port || 443,
        path: u.pathname + u.search,
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'video/mp4',
          'Content-Length': String(stat.size),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = data ? JSON.parse(data) : {};
            if (res.statusCode >= 200 && res.statusCode < 300 && parsed.id) {
              onProgress && onProgress(100);
              resolve({
                platform: 'youtube',
                videoId: parsed.id,
                url: `https://youtube.com/watch?v=${parsed.id}`,
              });
            } else {
              const msg = (parsed.error && parsed.error.message) || `Upload failed (HTTP ${res.statusCode})`;
              reject(new Error(msg));
            }
          } catch (err) {
            reject(err);
          }
        });
      }
    );

    req.on('error', reject);

    let sent = 0;
    const stream = fs.createReadStream(clip.outputPath);
    stream.on('data', (chunk) => {
      sent += chunk.length;
      if (stat.size > 0 && onProgress) {
        onProgress(Math.min(99, Math.round((sent / stat.size) * 100)));
      }
    });
    stream.on('error', (err) => {
      req.destroy(err);
      reject(err);
    });
    stream.pipe(req);
  });
}

async function uploadToDiscord(clip, discordCfg) {
  if (!discordCfg.webhookUrl || !discordCfg.webhookUrl.trim()) {
    throw new Error('Discord Webhook URL is empty.');
  }
  if (!clip.outputPath || !fs.existsSync(clip.outputPath)) {
    throw new Error('Clip file not found on disk.');
  }

  const fileBuf = fs.readFileSync(clip.outputPath);
  const fileName = path.basename(clip.outputPath);
  const title = (clip.title || clip.name || fileName).trim();
  const desc = (clip.description || '').trim();
  const content = `**${title}**${desc && desc !== title ? `\n${desc}` : ''}`.slice(0, 1900);

  const form = new FormData();
  form.append(
    'payload_json',
    JSON.stringify({
      username: discordCfg.username || 'VidClip Studio',
      content,
    })
  );
  form.append('files[0]', new Blob([fileBuf], { type: 'video/mp4' }), fileName);

  const res = await fetch(discordCfg.webhookUrl.trim(), {
    method: 'POST',
    body: form,
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => '');
    if (res.status === 413) {
      throw new Error('File too large for Discord limit. Set Max File Size Cap to 8 MB or 25 MB in Size tab.');
    }
    throw new Error(`Discord HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
  }

  return { platform: 'discord', ok: true };
}

async function uploadToCustomWebhook(clip, webhookCfg) {
  if (!webhookCfg.url || !webhookCfg.url.trim()) {
    throw new Error('Custom Webhook URL is empty.');
  }
  if (!clip.outputPath || !fs.existsSync(clip.outputPath)) {
    throw new Error('Clip file not found on disk.');
  }

  const fileBuf = fs.readFileSync(clip.outputPath);
  const fileName = path.basename(clip.outputPath);

  const form = new FormData();
  form.append('title', clip.title || clip.name || fileName);
  form.append('description', clip.description || '');
  form.append('tags', clip.tags || '');
  form.append('duration', String(clip.duration || 0));
  form.append('video', new Blob([fileBuf], { type: 'video/mp4' }), fileName);

  const headers = {};
  if (webhookCfg.authHeader && webhookCfg.authHeader.trim()) {
    headers.Authorization = webhookCfg.authHeader.trim();
  }

  const res = await fetch(webhookCfg.url.trim(), {
    method: 'POST',
    headers,
    body: form,
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => '');
    throw new Error(`Webhook HTTP ${res.status}: ${errTxt.slice(0, 180)}`);
  }

  return { platform: 'webhook', ok: true };
}

async function publishClipBatch(clips, userDataDir, onProgress) {
  const cfg = loadConfig(userDataDir);
  const destinations = [];
  if (cfg.youtube.enabled && cfg.youtube.refreshToken) destinations.push('youtube');
  if (cfg.discord.enabled && cfg.discord.webhookUrl) destinations.push('discord');
  if (cfg.webhook.enabled && cfg.webhook.url) destinations.push('webhook');

  if (destinations.length === 0) {
    throw new Error('No publish destination is enabled. Configure YouTube, Discord, or Custom Webhook in the Publish tab.');
  }

  const results = [];
  const totalJobs = clips.length * destinations.length;
  let completed = 0;

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    const clipRes = { clipId: clip.id, title: clip.title || clip.name, uploads: [] };

    for (const dest of destinations) {
      onProgress &&
        onProgress({
          clipId: clip.id,
          clipTitle: clip.title || clip.name,
          platform: dest,
          percent: Math.round((completed / totalJobs) * 100),
          status: 'uploading',
        });

      try {
        let upRes;
        if (dest === 'youtube') {
          upRes = await uploadToYouTube(clip, userDataDir, (pct) => {
            onProgress &&
              onProgress({
                clipId: clip.id,
                clipTitle: clip.title || clip.name,
                platform: 'youtube',
                percent: Math.round(((completed + pct / 100) / totalJobs) * 100),
                clipPercent: pct,
                status: 'uploading',
              });
          });
        } else if (dest === 'discord') {
          upRes = await uploadToDiscord(clip, cfg.discord);
        } else if (dest === 'webhook') {
          upRes = await uploadToCustomWebhook(clip, cfg.webhook);
        }

        clipRes.uploads.push({ ...upRes, ok: true });
        completed++;
        onProgress &&
          onProgress({
            clipId: clip.id,
            clipTitle: clip.title || clip.name,
            platform: dest,
            url: upRes && upRes.url,
            percent: Math.round((completed / totalJobs) * 100),
            status: 'done',
          });
      } catch (err) {
        clipRes.uploads.push({ platform: dest, ok: false, error: err.message });
        completed++;
        onProgress &&
          onProgress({
            clipId: clip.id,
            clipTitle: clip.title || clip.name,
            platform: dest,
            error: err.message,
            percent: Math.round((completed / totalJobs) * 100),
            status: 'error',
          });
      }
    }

    results.push(clipRes);
  }

  return { results, destinations };
}

module.exports = {
  loadConfig,
  saveConfig,
  sanitizePublicConfig,
  autoTitleClips,
  connectYouTubeOAuth,
  publishClipBatch,
  OAUTH_REDIRECT,
};
