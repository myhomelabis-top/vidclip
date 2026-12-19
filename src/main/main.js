const fs = require('fs');
const path = require('path');
const os = require('os');
const { pathToFileURL } = require('url');
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require('electron');

const binaries = require('./services/binaries');
const downloader = require('./services/downloader');
const analyzer = require('./services/analyzer');
const clipper = require('./services/clipper');
const captions = require('./services/captions');
const transcriber = require('./services/transcriber');
const publisher = require('./services/publisher');

let mainWindow = null;

function getDefaultOutputDir() {
  const videosDir = app.getPath('videos') || path.join(os.homedir(), 'Videos');
  return path.join(videosDir, 'VidClip Studio');
}

function getDownloadCacheDir() {
  return path.join(getDefaultOutputDir(), '_downloads');
}

function getAppIconPath() {
  const icoPath = path.join(__dirname, '..', '..', 'assets', 'icon.ico');
  const pngPath = path.join(__dirname, '..', '..', 'icon.png');
  if (process.platform === 'win32' && fs.existsSync(icoPath)) return icoPath;
  if (fs.existsSync(pngPath)) return pngPath;
  return undefined;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#060606',
    title: 'VidClip Studio',
    icon: getAppIconPath(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  if (process.argv.includes('--smoke-test')) {
    let failed = false;
    mainWindow.webContents.on('console-message', (_e, level, msg) => {
      if (level >= 3) {
        console.error('[Renderer Error]', msg);
        failed = true;
      }
    });
    mainWindow.webContents.on('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 1500));
        const check = await mainWindow.webContents.executeJavaScript(`({
          title: document.title,
          hasApi: typeof window.vidclip === 'object',
          ffmpegPill: document.getElementById('pillFfmpeg')?.textContent,
          ytdlpPill: document.getElementById('pillYtdlp')?.textContent,
          outputDir: document.getElementById('outputDirInput')?.value
        })`);
        console.log('SMOKE_TEST_RESULT:', JSON.stringify(check));
        app.exit(failed || !check.hasApi ? 1 : 0);
      } catch (err) {
        console.error('SMOKE_TEST_ERROR:', err);
        app.exit(1);
      }
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function sendEvent(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

if (process.platform === 'win32') {
  app.setAppUserModelId('com.vidclip.studio');
}

app.whenReady().then(() => {
  fs.mkdirSync(getDefaultOutputDir(), { recursive: true });
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  downloader.cancelDownload();
  clipper.cancelExport();
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('app:getDefaults', () => {
  return {
    outputDir: getDefaultOutputDir(),
    downloadDir: getDownloadCacheDir(),
    version: app.getVersion(),
    platform: process.platform,
  };
});

ipcMain.handle('binaries:status', async () => {
  return binaries.getBinaryStatus(app.getPath('userData'));
});

ipcMain.handle('binaries:installYtDlp', async () => {
  return binaries.installOrUpdateYtDlp(app.getPath('userData'));
});

ipcMain.handle('dialog:openVideo', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Select a Video File',
    properties: ['openFile'],
    filters: [
      { name: 'Video Files', extensions: ['mp4', 'mkv', 'mov', 'webm', 'avi', 'm4v', 'flv', 'ts'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (res.canceled || !res.filePaths.length) return null;
  return res.filePaths[0];
});

ipcMain.handle('dialog:selectFolder', async (_evt, currentPath) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose Output Folder for Clips',
    defaultPath: currentPath || getDefaultOutputDir(),
    properties: ['openDirectory', 'createDirectory'],
  });
  if (res.canceled || !res.filePaths.length) return null;
  return res.filePaths[0];
});

ipcMain.handle('shell:openPath', async (_evt, targetPath) => {
  if (!targetPath) return false;
  if (!fs.existsSync(targetPath)) {
    fs.mkdirSync(targetPath, { recursive: true });
  }
  await shell.openPath(targetPath);
  return true;
});

ipcMain.handle('shell:showInFolder', async (_evt, targetPath) => {
  if (!targetPath || !fs.existsSync(targetPath)) return false;
  shell.showItemInFolder(targetPath);
  return true;
});

ipcMain.handle('video:fetchUrlInfo', async (_evt, url) => {
  if (!url || !url.trim()) {
    throw new Error('Please paste a valid video URL.');
  }
  return downloader.fetchUrlInfo(url.trim(), app.getPath('userData'));
});

ipcMain.handle('video:download', async (_evt, { url, title, maxHeight, downloadSubtitles }) => {
  const downloadDir = getDownloadCacheDir();
  const result = await downloader.downloadVideo(
    url,
    {
      downloadDir,
      title,
      maxHeight,
      downloadSubtitles,
    },
    app.getPath('userData'),
    (progress) => sendEvent('download:progress', progress)
  );

  const probe = await downloader.probeLocalFile(result.videoPath);
  const resolvedSub = result.subtitlePath || probe.subtitlePath;
  const parsedCaptions = resolvedSub ? captions.parseSubtitleFile(resolvedSub) : [];
  return {
    ...probe,
    subtitlePath: resolvedSub,
    captions: parsedCaptions,
    mediaUrl: pathToFileURL(result.videoPath).href,
  };
});

ipcMain.handle('video:cancelDownload', () => {
  return downloader.cancelDownload();
});

ipcMain.handle('video:probeLocal', async (_evt, filePath) => {
  const probe = await downloader.probeLocalFile(filePath);
  const parsedCaptions = probe.subtitlePath ? captions.parseSubtitleFile(probe.subtitlePath) : [];
  return {
    ...probe,
    captions: parsedCaptions,
    mediaUrl: pathToFileURL(probe.videoPath).href,
  };
});

ipcMain.handle('captions:importFile', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Captions (.srt or .vtt)',
    properties: ['openFile'],
    filters: [
      { name: 'Subtitle Files', extensions: ['srt', 'vtt'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (res.canceled || !res.filePaths.length) return null;
  const filePath = res.filePaths[0];
  const cues = captions.parseSubtitleFile(filePath);
  return { filePath, cues };
});

ipcMain.handle('captions:exportSrt', async (_evt, { cues, defaultName }) => {
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Captions as SRT',
    defaultPath: path.join(getDefaultOutputDir(), `${downloader.sanitizeFilename(defaultName || 'captions')}.srt`),
    filters: [{ name: 'SubRip Subtitle (*.srt)', extensions: ['srt'] }],
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, captions.serializeSrt(cues || []), 'utf8');
  return res.filePath;
});

ipcMain.handle('captions:fetchFromUrl', async (_evt, { url, lang }) => {
  if (!url || !url.trim()) {
    throw new Error('No source link available to fetch captions from.');
  }
  const subPath = await downloader.fetchCaptionsForUrl(
    url.trim(),
    getDownloadCacheDir(),
    lang || 'en',
    app.getPath('userData')
  );
  if (!subPath) {
    return { subtitlePath: null, cues: [] };
  }
  const cues = captions.parseSubtitleFile(subPath);
  return { subtitlePath: subPath, cues };
});

ipcMain.handle('video:analyzeAudio', async (_evt, { videoPath, duration }) => {
  return analyzer.analyzeAudioEnergy(videoPath, duration, (percent) => {
    sendEvent('analyze:progress', { stage: 'audio', percent });
  });
});

ipcMain.handle('video:detectScenes', async (_evt, { videoPath, threshold, duration }) => {
  return analyzer.detectSceneChanges(videoPath, threshold, duration, (percent) => {
    sendEvent('analyze:progress', { stage: 'scenes', percent });
  });
});

ipcMain.handle('clips:generate', async (_evt, params) => {
  return analyzer.generateClips(params);
});

ipcMain.handle('captions:transcribeRanges', async (_evt, { videoPath, ranges, existingCues }) => {
  return transcriber.transcribeRanges(
    videoPath,
    ranges,
    existingCues,
    app.getPath('userData'),
    (progress) => sendEvent('transcribe:progress', progress)
  );
});

ipcMain.handle('captions:uncensorBlanks', async (_evt, { videoPath, cues, scopeRanges }) => {
  return transcriber.uncensorYouTubeBlanks(
    videoPath,
    cues,
    scopeRanges,
    app.getPath('userData'),
    (progress) => sendEvent('transcribe:progress', progress)
  );
});

ipcMain.handle('clips:exportBatch', async (_evt, payload) => {
  let finalPayload = payload;
  if (
    payload &&
    payload.settings &&
    payload.settings.burnSubtitles &&
    !(payload.settings.captionStyle && payload.settings.captionStyle.coverSwearWords) &&
    Array.isArray(payload.captions) &&
    payload.captions.length > 0
  ) {
    const clipRanges = (payload.clips || []).map((c) => ({ start: c.start, end: c.end }));
    const uncensored = await transcriber.uncensorYouTubeBlanks(
      payload.videoPath,
      payload.captions,
      clipRanges,
      app.getPath('userData')
    );
    finalPayload = { ...payload, captions: uncensored };
  }

  return clipper.exportClipBatch(finalPayload, (progress) => {
    sendEvent('export:progress', progress);
  });
});

ipcMain.handle('clips:cancelExport', () => {
  return clipper.cancelExport();
});

ipcMain.handle('clips:autoTitle', (_evt, payload) => {
  return publisher.autoTitleClips(payload);
});

ipcMain.handle('publish:getConfig', () => {
  const cfg = publisher.loadConfig(app.getPath('userData'));
  return {
    ...publisher.sanitizePublicConfig(cfg),
    oauthRedirectUri: publisher.OAUTH_REDIRECT,
  };
});

ipcMain.handle('publish:saveConfig', (_evt, nextConfig) => {
  const saved = publisher.saveConfig(app.getPath('userData'), nextConfig);
  return {
    ...publisher.sanitizePublicConfig(saved),
    oauthRedirectUri: publisher.OAUTH_REDIRECT,
  };
});

ipcMain.handle('publish:youtubeConnect', async () => {
  return publisher.connectYouTubeOAuth(app.getPath('userData'), (url) => shell.openExternal(url));
});

ipcMain.handle('publish:youtubeDisconnect', () => {
  const saved = publisher.saveConfig(app.getPath('userData'), {
    youtube: {
      enabled: false,
      accessToken: '',
      refreshToken: '',
      tokenExpiry: 0,
      channelTitle: '',
    },
  });
  return publisher.sanitizePublicConfig(saved);
});

ipcMain.handle('publish:uploadClips', async (_evt, { clips }) => {
  return publisher.publishClipBatch(clips, app.getPath('userData'), (progress) => {
    sendEvent('publish:progress', progress);
  });
});

ipcMain.handle('publish:quickPost', async (_evt, { platform, clip }) => {
  const title = (clip.title || clip.name || '').trim();
  const desc = (clip.description || '').trim();
  const tags = (clip.tags || '').trim();
  const text = [title, desc && desc !== title ? desc : '', tags && !desc.includes(tags) ? tags : '']
    .filter(Boolean)
    .join('\n\n');

  if (text) clipboard.writeText(text);
  if (clip.outputPath && fs.existsSync(clip.outputPath)) {
    shell.showItemInFolder(clip.outputPath);
  }

  const urls = {
    tiktok: 'https://www.tiktok.com/creator-center/upload',
    instagram: 'https://www.instagram.com/',
    youtube: 'https://studio.youtube.com/',
  };
  if (urls[platform]) {
    await shell.openExternal(urls[platform]);
  }
  return { copied: Boolean(text) };
});

ipcMain.handle('shell:openExternal', async (_evt, url) => {
  if (url && /^https?:\/\//i.test(url)) {
    await shell.openExternal(url);
    return true;
  }
  return false;
});
