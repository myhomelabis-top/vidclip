const { contextBridge, ipcRenderer, webUtils } = require('electron');

function makeListener(channel, callback) {
  const handler = (_evt, data) => callback(data);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('vidclip', {
  getDefaults: () => ipcRenderer.invoke('app:getDefaults'),
  getBinaryStatus: () => ipcRenderer.invoke('binaries:status'),
  installYtDlp: () => ipcRenderer.invoke('binaries:installYtDlp'),
  getFilePath: (file) => {
    try {
      return webUtils && webUtils.getPathForFile ? webUtils.getPathForFile(file) : file.path;
    } catch (_) {
      return file && file.path ? file.path : null;
    }
  },

  openVideoDialog: () => ipcRenderer.invoke('dialog:openVideo'),
  selectFolderDialog: (currentPath) => ipcRenderer.invoke('dialog:selectFolder', currentPath),
  openPath: (targetPath) => ipcRenderer.invoke('shell:openPath', targetPath),
  showInFolder: (targetPath) => ipcRenderer.invoke('shell:showInFolder', targetPath),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),

  fetchUrlInfo: (url) => ipcRenderer.invoke('video:fetchUrlInfo', url),
  downloadVideo: (opts) => ipcRenderer.invoke('video:download', opts),
  cancelDownload: () => ipcRenderer.invoke('video:cancelDownload'),
  probeLocalFile: (filePath) => ipcRenderer.invoke('video:probeLocal', filePath),

  analyzeAudio: (opts) => ipcRenderer.invoke('video:analyzeAudio', opts),
  detectScenes: (opts) => ipcRenderer.invoke('video:detectScenes', opts),
  generateClips: (params) => ipcRenderer.invoke('clips:generate', params),

  exportClipBatch: (payload) => ipcRenderer.invoke('clips:exportBatch', payload),
  cancelExport: () => ipcRenderer.invoke('clips:cancelExport'),
  autoTitleClips: (payload) => ipcRenderer.invoke('clips:autoTitle', payload),

  getPublishConfig: () => ipcRenderer.invoke('publish:getConfig'),
  savePublishConfig: (cfg) => ipcRenderer.invoke('publish:saveConfig', cfg),
  connectYouTube: () => ipcRenderer.invoke('publish:youtubeConnect'),
  disconnectYouTube: () => ipcRenderer.invoke('publish:youtubeDisconnect'),
  publishClips: (payload) => ipcRenderer.invoke('publish:uploadClips', payload),
  quickPostClip: (payload) => ipcRenderer.invoke('publish:quickPost', payload),

  importCaptionsFile: () => ipcRenderer.invoke('captions:importFile'),
  exportCaptionsSrt: (payload) => ipcRenderer.invoke('captions:exportSrt', payload),
  fetchCaptionsFromUrl: (payload) => ipcRenderer.invoke('captions:fetchFromUrl', payload),
  transcribeRanges: (payload) => ipcRenderer.invoke('captions:transcribeRanges', payload),
  uncensorBlanks: (payload) => ipcRenderer.invoke('captions:uncensorBlanks', payload),

  onDownloadProgress: (cb) => makeListener('download:progress', cb),
  onAnalyzeProgress: (cb) => makeListener('analyze:progress', cb),
  onExportProgress: (cb) => makeListener('export:progress', cb),
  onTranscribeProgress: (cb) => makeListener('transcribe:progress', cb),
  onPublishProgress: (cb) => makeListener('publish:progress', cb),
});
