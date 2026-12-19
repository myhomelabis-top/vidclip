(() => {
  'use strict';

  const api = window.vidclip;

  const state = {
    video: null,
    urlInfo: null,
    energyProfile: null,
    sceneTimes: null,
    clips: [],
    selectedClipId: null,
    outputDir: '',
    binaries: null,
    isBusy: false,
    busyCancellable: null,
    isExporting: false,
    isPublishing: false,
    publishConfig: null,
    autoMode: 'auto',
    aspectRatio: 'original',
    fitMode: 'crop',
    targetSizeMB: 0,
    timelineZoom: 1,
    captions: [],
    burnCaptions: false,
    filterCensoredOnly: false,
    captionStyle: {
      preset: 'shorts',
      fontFamily: 'Impact',
      fontSize: 56,
      textColor: '#ffffff',
      highlightColor: '#facc15',
      position: 'lower',
      maxWords: 3,
      uppercase: true,
      boxBackground: false,
      karaoke: false,
      coverSwearWords: false,
    },
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    urlInput: $('urlInput'),
    downloadQuality: $('downloadQuality'),
    btnLoadUrl: $('btnLoadUrl'),
    btnOpenLocal: $('btnOpenLocal'),
    btnEmptyOpenLocal: $('btnEmptyOpenLocal'),
    pillFfmpeg: $('pillFfmpeg'),
    pillYtdlp: $('pillYtdlp'),

    dropZone: $('dropZone'),
    emptyState: $('emptyState'),
    playerWrap: $('playerWrap'),
    videoViewport: $('videoViewport'),
    videoEl: $('videoEl'),
    cropOverlay: $('cropOverlay'),
    cropBox: $('cropBox'),
    cropLabel: $('cropLabel'),
    maskTop: $('maskTop'),
    maskBottom: $('maskBottom'),
    maskLeft: $('maskLeft'),
    maskRight: $('maskRight'),
    fitBadge: $('fitBadge'),
    titlePreviewLayer: $('titlePreviewLayer'),
    titlePreviewText: $('titlePreviewText'),
    captionPreviewLayer: $('captionPreviewLayer'),
    captionPreviewText: $('captionPreviewText'),

    busyOverlay: $('busyOverlay'),
    busyTitle: $('busyTitle'),
    busyDetail: $('busyDetail'),
    busyBar: $('busyBar'),
    busyStats: $('busyStats'),
    btnCancelBusy: $('btnCancelBusy'),

    btnPlayPause: $('btnPlayPause'),
    btnBack5: $('btnBack5'),
    btnBack1: $('btnBack1'),
    btnFwd1: $('btnFwd1'),
    btnFwd5: $('btnFwd5'),
    curTime: $('curTime'),
    totTime: $('totTime'),
    btnSetIn: $('btnSetIn'),
    btnSetOut: $('btnSetOut'),
    btnAddClip: $('btnAddClip'),
    btnAddCaptionQuick: $('btnAddCaptionQuick'),
    chkLoopClip: $('chkLoopClip'),
    playbackRate: $('playbackRate'),
    volumeSlider: $('volumeSlider'),

    videoTitleBadge: $('videoTitleBadge'),
    videoMetaBadge: $('videoMetaBadge'),
    legendHeatmap: $('legendHeatmap'),
    timelineZoom: $('timelineZoom'),
    btnClearClips: $('btnClearClips'),
    timelineScroll: $('timelineScroll'),
    timelineInner: $('timelineInner'),
    timelineCanvas: $('timelineCanvas'),
    clipsTrack: $('clipsTrack'),
    playhead: $('playhead'),

    clipCountBadge: $('clipCountBadge'),
    modeGrid: $('modeGrid'),
    heatmapAvailText: $('heatmapAvailText'),
    chaptersAvailText: $('chaptersAvailText'),
    durationPresets: $('durationPresets'),
    minDur: $('minDur'),
    targetDur: $('targetDur'),
    maxDur: $('maxDur'),
    maxClips: $('maxClips'),
    sceneThreshold: $('sceneThreshold'),
    snapToSilence: $('snapToSilence'),
    rangeStart: $('rangeStart'),
    rangeEnd: $('rangeEnd'),
    btnGenerateClips: $('btnGenerateClips'),

    aspectGrid: $('aspectGrid'),
    customDimsRow: $('customDimsRow'),
    customWidth: $('customWidth'),
    customHeight: $('customHeight'),
    framingSection: $('framingSection'),
    fitModeRow: $('fitModeRow'),
    panSliders: $('panSliders'),
    panX: $('panX'),
    panY: $('panY'),
    panXVal: $('panXVal'),
    panYVal: $('panYVal'),
    exportResolution: $('exportResolution'),
    exportQuality: $('exportQuality'),
    sizeCapPresets: $('sizeCapPresets'),
    customSizeRow: $('customSizeRow'),
    targetSizeMB: $('targetSizeMB'),
    normalizeAudio: $('normalizeAudio'),
    fadeEffects: $('fadeEffects'),
    burnSubtitles: $('burnSubtitles'),
    burnSubtitlesLabel: $('burnSubtitlesLabel'),

    captionCountBadge: $('captionCountBadge'),
    capEnableBurn: $('capEnableBurn'),
    btnTranscribeClips: $('btnTranscribeClips'),
    btnImportCaptions: $('btnImportCaptions'),
    btnExportSrt: $('btnExportSrt'),
    btnClearCaptions: $('btnClearCaptions'),
    capFetchLang: $('capFetchLang'),
    btnFetchUrlCaptions: $('btnFetchUrlCaptions'),
    capPresetRow: $('capPresetRow'),
    capFontFamily: $('capFontFamily'),
    capPosition: $('capPosition'),
    capMaxWords: $('capMaxWords'),
    capTextColor: $('capTextColor'),
    capHighlightColor: $('capHighlightColor'),
    capFontSize: $('capFontSize'),
    capFontSizeVal: $('capFontSizeVal'),
    capUppercase: $('capUppercase'),
    capBoxBg: $('capBoxBg'),
    capCoverSwears: $('capCoverSwears'),
    capFilterClip: $('capFilterClip'),
    capFilterLabel: $('capFilterLabel'),
    capCensorBanner: $('capCensorBanner'),
    capCensorText: $('capCensorText'),
    btnUncensorFromAudio: $('btnUncensorFromAudio'),
    btnFilterCensored: $('btnFilterCensored'),
    btnAddCaption: $('btnAddCaption'),
    captionsList: $('captionsList'),

    autoTitleStyle: $('autoTitleStyle'),
    customTitleTemplate: $('customTitleTemplate'),
    btnAutoTitleAll: $('btnAutoTitleAll'),
    titleBannerMode: $('titleBannerMode'),

    selectedClipEditor: $('selectedClipEditor'),
    btnPreviewClip: $('btnPreviewClip'),
    editClipName: $('editClipName'),
    editClipTags: $('editClipTags'),
    editClipHook: $('editClipHook'),
    editClipDesc: $('editClipDesc'),
    editClipStart: $('editClipStart'),
    editClipEnd: $('editClipEnd'),
    editClipLen: $('editClipLen'),
    chkSelectAll: $('chkSelectAll'),
    selectedCountLabel: $('selectedCountLabel'),
    btnApplyMetaAll: $('btnApplyMetaAll'),
    btnAddClipSidebar: $('btnAddClipSidebar'),
    clipsList: $('clipsList'),
    outputDirInput: $('outputDirInput'),
    btnBrowseOutput: $('btnBrowseOutput'),
    btnOpenOutput: $('btnOpenOutput'),
    chkAutoPublishExport: $('chkAutoPublishExport'),
    exportProgressWrap: $('exportProgressWrap'),
    exportStatusText: $('exportStatusText'),
    exportPctText: $('exportPctText'),
    exportBar: $('exportBar'),
    btnExportClips: $('btnExportClips'),
    btnCancelExport: $('btnCancelExport'),

    pubAutoAfterExport: $('pubAutoAfterExport'),
    pubYtEnabled: $('pubYtEnabled'),
    pubYtStatus: $('pubYtStatus'),
    pubYtClientId: $('pubYtClientId'),
    pubYtClientSecret: $('pubYtClientSecret'),
    btnYtConnect: $('btnYtConnect'),
    btnYtDisconnect: $('btnYtDisconnect'),
    oauthRedirectText: $('oauthRedirectText'),
    pubYtPrivacy: $('pubYtPrivacy'),
    pubYtCategory: $('pubYtCategory'),
    pubYtSchedule: $('pubYtSchedule'),
    pubYtShortsTag: $('pubYtShortsTag'),
    pubDiscordEnabled: $('pubDiscordEnabled'),
    pubDiscordUrl: $('pubDiscordUrl'),
    pubWebhookEnabled: $('pubWebhookEnabled'),
    pubWebhookUrl: $('pubWebhookUrl'),
    pubWebhookAuth: $('pubWebhookAuth'),
    btnQuickTikTok: $('btnQuickTikTok'),
    btnQuickInstagram: $('btnQuickInstagram'),
    btnQuickYtStudio: $('btnQuickYtStudio'),
    publishProgressWrap: $('publishProgressWrap'),
    publishStatusText: $('publishStatusText'),
    publishPctText: $('publishPctText'),
    publishBar: $('publishBar'),
    btnSavePublishCfg: $('btnSavePublishCfg'),
    btnPublishNow: $('btnPublishNow'),

    toastContainer: $('toastContainer'),
  };

  function toast(message, type = 'info', durationMs = 4000) {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, durationMs);
  }

  function formatTime(sec, withTenths = true) {
    const s = Math.max(0, Number(sec) || 0);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = Math.floor(s % 60);
    const tenths = Math.floor((s - Math.floor(s)) * 10);
    const base =
      hrs > 0
        ? `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
        : `${mins}:${String(rem).padStart(2, '0')}`;
    return withTenths ? `${base}.${tenths}` : base;
  }

  function parseTimeInput(str) {
    if (!str || !str.trim()) return null;
    const raw = str.trim();
    if (/^\d+(\.\d+)?$/.test(raw)) return parseFloat(raw);
    const parts = raw.split(':').map((p) => parseFloat(p));
    if (parts.some((n) => Number.isNaN(n))) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function roundTenth(v) {
    return Math.round(v * 10) / 10;
  }

  function setBusy(show, { title = 'Working...', detail = '', percent = 0, stats = '', cancellable = null } = {}) {
    state.isBusy = show;
    state.busyCancellable = cancellable;
    els.busyOverlay.classList.toggle('hidden', !show);
    if (show) {
      els.busyTitle.textContent = title;
      els.busyDetail.textContent = detail;
      els.busyBar.style.width = `${clamp(percent, 0, 100)}%`;
      els.busyStats.textContent = stats || `${Math.round(percent)}%`;
      els.btnCancelBusy.classList.toggle('hidden', !cancellable);
    }
  }

  function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabName}`);
    });
  }

  async function refreshBinaryStatus() {
    try {
      const st = await api.getBinaryStatus();
      state.binaries = st;

      if (els.pillFfmpeg) {
        if (st.ffmpeg && st.ffmpeg.ok) {
          els.pillFfmpeg.textContent = 'FFmpeg ✓';
          els.pillFfmpeg.className = 'pill pill-ok';
          els.pillFfmpeg.title = st.ffmpeg.version || st.ffmpeg.path;
        } else {
          els.pillFfmpeg.textContent = 'FFmpeg Missing';
          els.pillFfmpeg.className = 'pill pill-warn';
        }
      }

      if (els.pillYtdlp) {
        if (st.ytDlp && st.ytDlp.ok) {
          els.pillYtdlp.textContent = `yt-dlp ✓`;
          els.pillYtdlp.className = 'pill pill-ok pill-btn';
          els.pillYtdlp.title = `yt-dlp ${st.ytDlp.version || ''} — Click to update`;
        } else {
          els.pillYtdlp.textContent = 'Install yt-dlp';
          els.pillYtdlp.className = 'pill pill-warn pill-btn';
          els.pillYtdlp.title = 'Click to download yt-dlp for YouTube/web links';
        }
      }
    } catch (err) {
      toast(`Could not check tools: ${err.message}`, 'error');
    }
  }

  async function installOrUpdateYtDlp() {
    if (state.isBusy) return;
    setBusy(true, {
      title: 'Downloading yt-dlp...',
      detail: 'Fetching latest official yt-dlp release from GitHub',
      percent: 45,
      stats: 'Downloading...',
    });
    try {
      const res = await api.installYtDlp();
      await refreshBinaryStatus();
      toast(`yt-dlp ready (${res.version || 'latest'})`, 'success');
    } catch (err) {
      toast(`Failed to download yt-dlp: ${err.message}`, 'error', 6000);
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadUrl() {
    const url = els.urlInput.value.trim();
    if (!url) {
      toast('Paste a YouTube, Twitch, or video link first.', 'warn');
      els.urlInput.focus();
      return;
    }
    if (state.isBusy) return;

    if (!state.binaries || !state.binaries.ytDlp || !state.binaries.ytDlp.ok) {
      await installOrUpdateYtDlp();
      if (!state.binaries || !state.binaries.ytDlp || !state.binaries.ytDlp.ok) return;
    }

    setBusy(true, {
      title: 'Fetching video info...',
      detail: url,
      percent: 10,
      stats: 'Reading metadata, heatmap & chapters...',
    });

    try {
      const info = await api.fetchUrlInfo(url);
      state.urlInfo = info;

      const maxHeight = parseInt(els.downloadQuality.value, 10) || 1080;
      setBusy(true, {
        title: `Downloading: ${info.title}`,
        detail: `${info.uploader} • ${formatTime(info.duration, false)} • Max ${maxHeight >= 4320 ? 'Best' : maxHeight + 'p'}`,
        percent: 2,
        stats: 'Starting download...',
        cancellable: 'download',
      });

      const downloaded = await api.downloadVideo({
        url,
        title: info.title,
        maxHeight,
        downloadSubtitles: Boolean(info.hasSubtitles),
      });

      await loadVideoIntoStudio(
        {
          ...downloaded,
          title: info.title || downloaded.title,
        },
        info,
        true
      );
    } catch (err) {
      if (String(err.message).toLowerCase().includes('cancel')) {
        toast('Download cancelled.', 'warn');
      } else {
        toast(`Link error: ${err.message}`, 'error', 7000);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenLocal(filePath) {
    if (state.isBusy) return;
    try {
      const chosen = filePath || (await api.openVideoDialog());
      if (!chosen) return;
      setBusy(true, {
        title: 'Loading local video...',
        detail: chosen,
        percent: 25,
        stats: 'Inspecting streams...',
      });
      const probe = await api.probeLocalFile(chosen);
      state.urlInfo = null;
      await loadVideoIntoStudio(probe, null, true);
    } catch (err) {
      toast(`Could not load video: ${err.message}`, 'error', 6000);
    } finally {
      setBusy(false);
    }
  }

  async function loadVideoIntoStudio(videoMeta, urlInfo, autoGenerate = true) {
    state.video = videoMeta;
    state.urlInfo = urlInfo;
    state.energyProfile = null;
    state.sceneTimes = null;
    state.clips = [];
    state.selectedClipId = null;

    els.emptyState.classList.add('hidden');
    els.playerWrap.classList.remove('hidden');

    els.videoEl.src = videoMeta.mediaUrl;
    els.videoEl.load();

    els.videoTitleBadge.textContent = videoMeta.title;
    const hasHeatmap = Boolean(urlInfo && urlInfo.heatmap && urlInfo.heatmap.length > 0);
    const chapterCount = urlInfo && urlInfo.chapters ? urlInfo.chapters.length : 0;

    const metaParts = [
      `${videoMeta.width}×${videoMeta.height}`,
      `${videoMeta.fps || 30}fps`,
      formatTime(videoMeta.duration, false),
    ];
    if (hasHeatmap) metaParts.push('Most Replayed ✓');
    if (chapterCount > 0) metaParts.push(`${chapterCount} Chapters`);
    if (videoMeta.subtitlePath) metaParts.push('Captions ✓');
    els.videoMetaBadge.textContent = metaParts.join(' • ');

    els.legendHeatmap.classList.toggle('hidden', !hasHeatmap);
    els.heatmapAvailText.textContent = hasHeatmap
      ? `Available (${urlInfo.heatmap.length} pts)`
      : 'Not on this video (uses audio)';
    els.chaptersAvailText.textContent =
      chapterCount > 0 ? `${chapterCount} chapters detected` : 'No chapters on this video';

    state.captions = Array.isArray(videoMeta.captions) ? videoMeta.captions.map((c) => ({ ...c })) : [];
    setBurnCaptions(state.captions.length > 0);
    renderCaptionsList();

    [
      els.btnPlayPause,
      els.btnBack5,
      els.btnBack1,
      els.btnFwd1,
      els.btnFwd5,
      els.btnSetIn,
      els.btnSetOut,
      els.btnAddClip,
      els.btnAddCaptionQuick,
      els.btnAddClipSidebar,
      els.btnClearClips,
      els.btnGenerateClips,
      els.btnImportCaptions,
      els.btnTranscribeClips,
      els.btnAddCaption,
    ].forEach((b) => (b.disabled = false));
    els.btnFetchUrlCaptions.disabled = !(urlInfo && urlInfo.webpageUrl);

    els.totTime.textContent = formatTime(videoMeta.duration);
    els.curTime.textContent = formatTime(0);

    setBusy(true, {
      title: 'Analyzing audio energy...',
      detail: 'Scanning loudness peaks & natural silence gaps for crisp clip cuts',
      percent: 10,
      stats: '0%',
    });

    try {
      state.energyProfile = await api.analyzeAudio({
        videoPath: videoMeta.videoPath,
        duration: videoMeta.duration,
      });
    } catch (err) {
      console.warn('Audio analysis fallback:', err);
    }

    updateTimelineLayout();
    updateCropOverlay();

    if (autoGenerate) {
      await runAutoGenerateClips(false);
    } else {
      renderClips();
    }

    if (state.captions.length > 0 && hasCensoredBlanks(state.captions, getSelectedClipRanges())) {
      await runUncensorBlanks(getSelectedClipRanges(), true);
    }

    toast(`Loaded "${videoMeta.title}"`, 'success');
  }

  async function runAutoGenerateClips(showSpinner = true) {
    if (!state.video) return;

    const minDuration = Math.max(3, Number(els.minDur.value) || 30);
    const maxDuration = Math.max(minDuration, Number(els.maxDur.value) || 60);
    const targetDuration = clamp(Number(els.targetDur.value) || 45, minDuration, maxDuration);
    const maxClips = Math.max(0, Number(els.maxClips.value) || 0);
    const snapToSilence = els.snapToSilence.checked;
    const rangeStart = parseTimeInput(els.rangeStart.value) ?? 0;
    const rangeEnd = parseTimeInput(els.rangeEnd.value) ?? state.video.duration;

    try {
      if (state.autoMode === 'scenes' && !state.sceneTimes) {
        setBusy(true, {
          title: 'Detecting visual scene cuts...',
          detail: 'Scanning video frames at 2fps',
          percent: 5,
          stats: '0%',
        });
        state.sceneTimes = await api.detectScenes({
          videoPath: state.video.videoPath,
          threshold: parseFloat(els.sceneThreshold.value) || 0.32,
          duration: state.video.duration,
        });
      } else if (!state.energyProfile && showSpinner) {
        setBusy(true, {
          title: 'Analyzing audio...',
          detail: 'Computing loudness waveform & silences',
          percent: 15,
          stats: '15%',
        });
        state.energyProfile = await api.analyzeAudio({
          videoPath: state.video.videoPath,
          duration: state.video.duration,
        });
      }

      const generated = await api.generateClips({
        mode: state.autoMode,
        duration: state.video.duration,
        minDuration,
        maxDuration,
        targetDuration,
        maxClips: state.autoMode === 'even' ? maxClips : Math.max(1, maxClips || 8),
        snapToSilence,
        rangeStart,
        rangeEnd,
        heatmap: (state.urlInfo && state.urlInfo.heatmap) || [],
        chapters: (state.urlInfo && state.urlInfo.chapters) || [],
        energyProfile: state.energyProfile,
        sceneTimes: state.sceneTimes || [],
      });

      state.clips = generated;
      state.selectedClipId = generated.length ? generated[0].id : null;
      if (state.clips.length > 0) {
        await handleAutoTitleAll(true);
      } else {
        renderClips();
      }
      drawTimelineCanvas();
      switchTab('export');

      if (generated.length > 0) {
        toast(`Generated ${generated.length} clips (${minDuration}s–${maxDuration}s)`, 'success');
      } else {
        toast('No clips matched those settings. Try widening your duration range.', 'warn');
      }
    } catch (err) {
      toast(`Auto-clip error: ${err.message}`, 'error');
    } finally {
      if (showSpinner) setBusy(false);
    }
  }

  function getSelectedClip() {
    return state.clips.find((c) => c.id === state.selectedClipId) || null;
  }

  function addManualClipAtPlayhead() {
    if (!state.video) return;
    const dur = state.video.duration;
    const len = clamp(Number(els.targetDur.value) || 45, 5, dur);
    const start = clamp(els.videoEl.currentTime || 0, 0, Math.max(0, dur - 3));
    const end = clamp(start + len, start + 1, dur);

    const clip = {
      id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: `Clip ${state.clips.length + 1} (${formatTime(start, false)})`,
      start: roundTenth(start),
      end: roundTenth(end),
      duration: roundTenth(end - start),
      score: 100,
      source: 'Manual',
      selected: true,
    };

    state.clips.push(clip);
    state.clips.sort((a, b) => a.start - b.start);
    state.selectedClipId = clip.id;
    renderClips();
    switchTab('export');
  }

  function selectClip(clipId, seekToStart = false) {
    state.selectedClipId = clipId;
    const clip = getSelectedClip();
    if (clip && seekToStart && state.video) {
      els.videoEl.currentTime = clip.start;
      updatePlayheadUI();
    }
    renderClips();
    renderCaptionsList();
  }

  function deleteClip(clipId) {
    state.clips = state.clips.filter((c) => c.id !== clipId);
    if (state.selectedClipId === clipId) {
      state.selectedClipId = state.clips[0] ? state.clips[0].id : null;
    }
    renderClips();
  }

  function updateClipBounds(clip, newStart, newEnd) {
    if (!state.video) return;
    const dur = state.video.duration;
    const s = clamp(roundTenth(newStart), 0, Math.max(0, dur - 1));
    const e = clamp(roundTenth(newEnd), s + 1, dur);
    clip.start = s;
    clip.end = e;
    clip.duration = roundTenth(e - s);
    clip.exportStatus = null;
    renderClips();
  }

  function renderClips() {
    const count = state.clips.length;
    const selectedCount = state.clips.filter((c) => c.selected).length;

    els.clipCountBadge.textContent = String(count);
    els.selectedCountLabel.textContent = `${selectedCount} of ${count} selected`;
    els.chkSelectAll.checked = count > 0 && selectedCount === count;
    els.btnExportClips.disabled = selectedCount === 0 || state.isExporting || !state.video;
    els.btnExportClips.textContent =
      selectedCount > 0 ? `Export ${selectedCount} Selected Clip${selectedCount > 1 ? 's' : ''}` : 'Export Selected Clips';
    els.btnAutoTitleAll.disabled = count === 0;
    els.btnApplyMetaAll.disabled = count === 0 || !state.selectedClipId;

    const activeClip = getSelectedClip();
    if (activeClip) {
      els.selectedClipEditor.classList.remove('hidden');
      if (document.activeElement !== els.editClipName) els.editClipName.value = activeClip.title || activeClip.name || '';
      if (document.activeElement !== els.editClipTags) els.editClipTags.value = activeClip.tags || '#shorts #highlights';
      if (document.activeElement !== els.editClipHook) els.editClipHook.value = activeClip.hookText || '';
      if (document.activeElement !== els.editClipDesc) els.editClipDesc.value = activeClip.description || '';
      if (document.activeElement !== els.editClipStart) els.editClipStart.value = activeClip.start;
      if (document.activeElement !== els.editClipEnd) els.editClipEnd.value = activeClip.end;
      els.editClipLen.textContent = `${activeClip.duration.toFixed(1)}s`;
    } else {
      els.selectedClipEditor.classList.add('hidden');
    }
    updateTitleBannerPreview();

    if (count === 0) {
      els.clipsList.innerHTML =
        '<div class="empty-list">No clips yet. Use <b>Auto-Clip</b> or click <b>+ Add Clip</b> on the timeline.</div>';
    } else {
      els.clipsList.innerHTML = '';
      for (const clip of state.clips) {
        const row = document.createElement('div');
        row.className = `clip-row${clip.id === state.selectedClipId ? ' active' : ''}`;

        const top = document.createElement('div');
        top.className = 'clip-row-top';

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.checked = clip.selected;
        chk.addEventListener('click', (e) => e.stopPropagation());
        chk.addEventListener('change', () => {
          clip.selected = chk.checked;
          renderClips();
        });

        const title = document.createElement('span');
        title.className = 'clip-row-title';
        title.textContent = clip.title || clip.name;

        const btns = document.createElement('div');
        btns.className = 'clip-row-btns';

        const playBtn = document.createElement('button');
        playBtn.className = 'mini-btn';
        playBtn.textContent = '▶';
        playBtn.title = 'Preview this clip';
        playBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          selectClip(clip.id, true);
          els.chkLoopClip.checked = true;
          els.videoEl.play();
        });

        const delBtn = document.createElement('button');
        delBtn.className = 'mini-btn mini-btn-del';
        delBtn.textContent = '✕';
        delBtn.title = 'Remove clip';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deleteClip(clip.id);
        });

        btns.append(playBtn, delBtn);
        top.append(chk, title, btns);

        const meta = document.createElement('div');
        meta.className = 'clip-row-meta';
        const leftMeta = document.createElement('span');
        leftMeta.textContent = `${formatTime(clip.start, false)} – ${formatTime(clip.end, false)} (${clip.duration.toFixed(1)}s) • ${clip.source}`;

        const rightMeta = document.createElement('span');
        if (clip.exportStatus === 'done') {
          rightMeta.className = 'clip-status-done';
          rightMeta.innerHTML = '';
          if (clip.publishedUrl) {
            const ytLinkBtn = document.createElement('button');
            ytLinkBtn.className = 'mini-btn';
            ytLinkBtn.textContent = 'YT ↗';
            ytLinkBtn.title = `Open published video: ${clip.publishedUrl}`;
            ytLinkBtn.style.marginRight = '4px';
            ytLinkBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              api.openExternal(clip.publishedUrl);
            });
            rightMeta.appendChild(ytLinkBtn);
          } else if (clip.publishedOk) {
            const pubTag = document.createElement('span');
            pubTag.textContent = 'Posted • ';
            rightMeta.appendChild(pubTag);
          }
          const openBtn = document.createElement('button');
          openBtn.className = 'mini-btn';
          openBtn.textContent = `✓ ${formatBytes(clip.sizeBytes)}`;
          openBtn.title = 'Show exported clip in Explorer';
          openBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            api.showInFolder(clip.outputPath);
          });
          rightMeta.appendChild(openBtn);
        } else if (clip.exportStatus === 'error') {
          rightMeta.className = 'clip-status-err';
          rightMeta.textContent = 'Failed';
          rightMeta.title = clip.exportError || 'Export failed';
        } else if (clip.exportStatus === 'rendering') {
          rightMeta.textContent = `${clip.exportPct || 0}%`;
        } else {
          rightMeta.textContent = `★ ${clip.score}`;
        }

        meta.append(leftMeta, rightMeta);
        row.append(top, meta);
        row.addEventListener('click', () => selectClip(clip.id, true));
        els.clipsList.appendChild(row);
      }
    }

    renderTimelineClips();
  }

  function updateTimelineLayout() {
    const baseWidth = Math.max(400, els.timelineScroll.clientWidth);
    const zoomedWidth = Math.round(baseWidth * state.timelineZoom);
    els.timelineInner.style.width = `${zoomedWidth}px`;
    drawTimelineCanvas();
    renderTimelineClips();
    updatePlayheadUI();
  }

  function drawTimelineCanvas() {
    const canvas = els.timelineCanvas;
    const width = els.timelineInner.clientWidth;
    const height = els.timelineInner.clientHeight;
    if (!width || !height) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    ctx.fillStyle = '#070707';
    ctx.fillRect(0, 0, width, height);

    const rulerH = 22;
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, width, rulerH);
    ctx.strokeStyle = '#262626';
    ctx.beginPath();
    ctx.moveTo(0, rulerH + 0.5);
    ctx.lineTo(width, rulerH + 0.5);
    ctx.stroke();

    if (!state.video || !state.video.duration) return;
    const dur = state.video.duration;
    const pxPerSec = width / dur;

    const candidates = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200];
    let step = 60;
    for (const c of candidates) {
      if (c * pxPerSec >= 68) {
        step = c;
        break;
      }
    }

    ctx.fillStyle = '#8a8a8a';
    ctx.strokeStyle = '#222222';
    ctx.font = '10.5px Consolas, monospace';
    for (let t = 0; t <= dur; t += step) {
      const x = Math.round(t * pxPerSec) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, rulerH - 6);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.fillText(formatTime(t, false), x + 4, 14);
    }

    const waveTop = rulerH + 8;
    const waveH = height - waveTop - 8;
    const waveBottom = height - 8;

    if (state.energyProfile && state.energyProfile.bins && state.energyProfile.bins.length) {
      const { bins, binSec } = state.energyProfile;
      const barW = Math.max(1, binSec * pxPerSec);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      for (let i = 0; i < bins.length; i++) {
        const val = bins[i];
        const x = i * binSec * pxPerSec;
        const h = Math.max(2, val * waveH * 0.9);
        ctx.fillRect(x, waveBottom - h, Math.max(1, barW - 0.5), h);
      }
    }

    if (state.urlInfo && state.urlInfo.heatmap && state.urlInfo.heatmap.length > 1) {
      const hm = state.urlInfo.heatmap;
      const maxV = Math.max(...hm.map((h) => h.value), 0.01);

      ctx.beginPath();
      ctx.moveTo(0, waveBottom);
      for (const pt of hm) {
        const mid = (pt.start_time + pt.end_time) / 2;
        const x = mid * pxPerSec;
        const y = waveBottom - (pt.value / maxV) * waveH * 0.92;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, waveBottom);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, waveTop, 0, waveBottom);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      hm.forEach((pt, idx) => {
        const mid = (pt.start_time + pt.end_time) / 2;
        const x = mid * pxPerSec;
        const y = waveBottom - (pt.value / maxV) * waveH * 0.92;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  function renderTimelineClips() {
    els.clipsTrack.innerHTML = '';
    if (!state.video || !state.video.duration) return;

    const dur = state.video.duration;
    const width = els.timelineInner.clientWidth;

    for (const clip of state.clips) {
      const leftPct = (clip.start / dur) * 100;
      const widthPct = Math.max(((clip.end - clip.start) / dur) * 100, (14 / width) * 100);

      const block = document.createElement('div');
      block.className = `clip-block${clip.id === state.selectedClipId ? ' selected' : ''}${clip.selected ? '' : ' deselected'}`;
      block.style.left = `${leftPct}%`;
      block.style.width = `${widthPct}%`;
      block.title = `${clip.name} (${formatTime(clip.start)} – ${formatTime(clip.end)}, ${clip.duration.toFixed(1)}s)`;

      const title = document.createElement('div');
      title.className = 'clip-block-title';
      title.textContent = clip.name;

      const durEl = document.createElement('div');
      durEl.className = 'clip-block-dur';
      durEl.textContent = `${clip.duration.toFixed(1)}s`;

      const leftH = document.createElement('div');
      leftH.className = 'clip-handle clip-handle-left';
      const rightH = document.createElement('div');
      rightH.className = 'clip-handle clip-handle-right';

      const startTrim = (edge, downEvt) => {
        downEvt.stopPropagation();
        selectClip(clip.id, false);
        const rect = els.timelineInner.getBoundingClientRect();

        const onMove = (moveEvt) => {
          const ratio = clamp((moveEvt.clientX - rect.left) / rect.width, 0, 1);
          const t = ratio * dur;
          if (edge === 'left') {
            updateClipBounds(clip, Math.min(t, clip.end - 1), clip.end);
            els.videoEl.currentTime = clip.start;
          } else {
            updateClipBounds(clip, clip.start, Math.max(t, clip.start + 1));
            els.videoEl.currentTime = clip.end;
          }
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      };

      leftH.addEventListener('mousedown', (e) => startTrim('left', e));
      rightH.addEventListener('mousedown', (e) => startTrim('right', e));

      block.addEventListener('mousedown', (e) => {
        if (e.target.classList.contains('clip-handle')) return;
        e.stopPropagation();
        selectClip(clip.id, true);
        const startX = e.clientX;
        const origStart = clip.start;
        const origLen = clip.end - clip.start;
        const rect = els.timelineInner.getBoundingClientRect();
        let moved = false;

        const onMove = (moveEvt) => {
          const dx = moveEvt.clientX - startX;
          if (!moved && Math.abs(dx) < 4) return;
          moved = true;
          const dt = (dx / rect.width) * dur;
          const ns = clamp(origStart + dt, 0, Math.max(0, dur - origLen));
          updateClipBounds(clip, ns, ns + origLen);
        };
        const onUp = () => {
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });

      block.append(leftH, title, durEl, rightH);
      els.clipsTrack.appendChild(block);
    }
  }

  function updatePlayheadUI() {
    if (!state.video || !state.video.duration) return;
    const t = els.videoEl.currentTime || 0;
    const pct = clamp((t / state.video.duration) * 100, 0, 100);
    els.playhead.style.left = `${pct}%`;
    els.curTime.textContent = formatTime(t);
    updateCaptionPreview();
    updateTitleBannerPreview();
  }

  function updateTitleBannerPreview() {
    const mode = els.titleBannerMode ? els.titleBannerMode.value : 'off';
    const clip = getSelectedClip();
    if (!state.video || mode === 'off' || !clip) {
      els.titlePreviewLayer.classList.add('hidden');
      return;
    }

    const rawText = (clip.hookText || clip.title || clip.name || '').trim();
    if (!rawText) {
      els.titlePreviewLayer.classList.add('hidden');
      return;
    }

    const t = els.videoEl.currentTime || 0;
    const insideClip = t >= clip.start - 0.1 && t <= clip.end + 0.1;
    if (mode === 'intro' && insideClip && t - clip.start > 4.5) {
      els.titlePreviewLayer.classList.add('hidden');
      return;
    }

    const layer = els.titlePreviewLayer;
    const pill = els.titlePreviewText;
    const targetAr = getTargetAspectNumeric();
    const vw = els.videoEl.clientWidth || 640;
    const vh = els.videoEl.clientHeight || 360;

    let frameW = vw;
    let frameH = vh;
    if (targetAr && state.fitMode === 'crop' && !els.cropOverlay.classList.contains('hidden')) {
      layer.style.left = els.cropBox.style.left;
      layer.style.top = els.cropBox.style.top;
      layer.style.width = els.cropBox.style.width;
      layer.style.height = els.cropBox.style.height;
      layer.style.right = 'auto';
      layer.style.bottom = 'auto';
      frameW = els.cropBox.offsetWidth || vw;
      frameH = els.cropBox.offsetHeight || vh;
    } else {
      layer.style.left = '0';
      layer.style.top = '0';
      layer.style.right = '0';
      layer.style.bottom = '0';
      layer.style.width = 'auto';
      layer.style.height = 'auto';
    }

    const refDim = Math.min(frameW, frameH);
    const px = Math.max(11, Math.round((50 / 1080) * refDim * 0.95));
    pill.style.fontSize = `${px}px`;
    pill.textContent = state.captionStyle.coverSwearWords ? maskSwearWordsClient(rawText) : rawText;
    layer.classList.remove('hidden');
  }

  function setBurnCaptions(enabled) {
    state.burnCaptions = Boolean(enabled);
    els.capEnableBurn.checked = state.burnCaptions;
    els.burnSubtitles.checked = state.burnCaptions;
    const count = state.captions.length;
    els.burnSubtitlesLabel.textContent =
      count > 0
        ? `Burn captions into exported clips (${count} cue${count === 1 ? '' : 's'})`
        : 'Burn captions into exported clips (add/import in Captions tab)';
    updateCaptionPreview();
  }

  function rechunkCuesClient(cues, maxWords) {
    const limit = Number(maxWords) || 0;
    if (limit <= 0) return cues;
    const out = [];
    for (const cue of cues) {
      const words = (cue.text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
      if (words.length <= limit) {
        out.push(cue);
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
        const frac = Math.max(2, chunks[i].length) / totalWeight;
        const end = i === chunks.length - 1 ? cue.end : Math.min(cue.end, cursor + totalDur * frac);
        out.push({ id: `${cue.id}_${i}`, start: cursor, end, text: chunks[i] });
        cursor = end;
      }
    }
    return out;
  }

  function applyCaptionPreset(preset) {
    const presets = {
      shorts: {
        fontFamily: 'Impact',
        fontSize: 56,
        textColor: '#ffffff',
        highlightColor: '#facc15',
        position: 'lower',
        maxWords: 3,
        uppercase: true,
        boxBackground: false,
        karaoke: false,
      },
      yellow: {
        fontFamily: 'Impact',
        fontSize: 58,
        textColor: '#facc15',
        highlightColor: '#ffffff',
        position: 'lower',
        maxWords: 3,
        uppercase: true,
        boxBackground: false,
        karaoke: false,
      },
      boxed: {
        fontFamily: 'Segoe UI',
        fontSize: 44,
        textColor: '#ffffff',
        highlightColor: '#38bdf8',
        position: 'bottom',
        maxWords: 6,
        uppercase: false,
        boxBackground: true,
        karaoke: false,
      },
      karaoke: {
        fontFamily: 'Impact',
        fontSize: 56,
        textColor: '#ffffff',
        highlightColor: '#facc15',
        position: 'lower',
        maxWords: 4,
        uppercase: true,
        boxBackground: false,
        karaoke: true,
      },
      minimal: {
        fontFamily: 'Arial',
        fontSize: 38,
        textColor: '#ffffff',
        highlightColor: '#facc15',
        position: 'bottom',
        maxWords: 0,
        uppercase: false,
        boxBackground: false,
        karaoke: false,
      },
    };

    const cfg = presets[preset] || presets.shorts;
    state.captionStyle = { ...state.captionStyle, ...cfg, preset };

    els.capPresetRow.querySelectorAll('.chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.preset === preset);
    });
    els.capFontFamily.value = cfg.fontFamily;
    els.capFontSize.value = String(cfg.fontSize);
    els.capFontSizeVal.textContent = `${cfg.fontSize} px`;
    els.capTextColor.value = cfg.textColor;
    els.capHighlightColor.value = cfg.highlightColor;
    els.capPosition.value = cfg.position;
    els.capMaxWords.value = String(cfg.maxWords);
    els.capUppercase.checked = cfg.uppercase;
    els.capBoxBg.checked = cfg.boxBackground;

    updateCaptionPreview();
  }

  function syncCaptionStyleFromUI() {
    state.captionStyle.fontFamily = els.capFontFamily.value;
    state.captionStyle.fontSize = Number(els.capFontSize.value) || 54;
    els.capFontSizeVal.textContent = `${state.captionStyle.fontSize} px`;
    state.captionStyle.textColor = els.capTextColor.value;
    state.captionStyle.highlightColor = els.capHighlightColor.value;
    state.captionStyle.position = els.capPosition.value;
    state.captionStyle.maxWords = Number(els.capMaxWords.value) || 0;
    state.captionStyle.uppercase = els.capUppercase.checked;
    state.captionStyle.boxBackground = els.capBoxBg.checked;
    state.captionStyle.coverSwearWords = els.capCoverSwears.checked;
    updateCaptionPreview();
  }

  const SWEAR_WORD_RE =
    /\b(motherfuck(?:er|ers|ing|ed|in)?|fuck(?:er|ers|ing|ed|s|in)?|bullshit(?:ting|ted|s)?|shit(?:ty|ting|ted|s|head|heads)?|bitch(?:es|ing|ed|y)?|asshole(?:s)?|bastard(?:s)?|cunt(?:s)?|dick(?:head|heads|s)?|pussy|pussies|cock(?:sucker|suckers|s)?|whore(?:s)?|slut(?:s)?|damn(?:ed|it)?|goddamn(?:it)?|piss(?:ed|ing)?|crap(?:py)?|wanker(?:s)?|twat(?:s)?|prick(?:s)?)\b/gi;

  function maskSwearWordsClient(text) {
    if (!text) return text;
    return text.replace(SWEAR_WORD_RE, (m) => (m.length <= 2 ? '*'.repeat(m.length) : m[0] + '*'.repeat(m.length - 1)));
  }

  function updateCaptionPreview() {
    if (!state.video || !state.captions.length) {
      els.captionPreviewLayer.classList.add('hidden');
      return;
    }

    const t = els.videoEl.currentTime || 0;
    const style = state.captionStyle;
    const displayCues = rechunkCuesClient(state.captions, style.maxWords);
    const active = displayCues.find((c) => t >= c.start && t <= c.end);

    if (!active || !active.text.trim()) {
      els.captionPreviewLayer.classList.add('hidden');
      return;
    }

    const layer = els.captionPreviewLayer;
    const txtEl = els.captionPreviewText;
    const targetAr = getTargetAspectNumeric();
    const vw = els.videoEl.clientWidth || 640;
    const vh = els.videoEl.clientHeight || 360;

    let frameW = vw;
    let frameH = vh;
    if (targetAr && state.fitMode === 'crop' && !els.cropOverlay.classList.contains('hidden')) {
      layer.style.left = els.cropBox.style.left;
      layer.style.top = els.cropBox.style.top;
      layer.style.width = els.cropBox.style.width;
      layer.style.height = els.cropBox.style.height;
      layer.style.right = 'auto';
      layer.style.bottom = 'auto';
      frameW = els.cropBox.offsetWidth || vw;
      frameH = els.cropBox.offsetHeight || vh;
    } else {
      layer.style.left = '0';
      layer.style.top = '0';
      layer.style.right = '0';
      layer.style.bottom = '0';
      layer.style.width = 'auto';
      layer.style.height = 'auto';
    }

    layer.className = `caption-preview-layer pos-${style.position || 'lower'}`;
    const refDim = Math.min(frameW, frameH);
    const pxSize = Math.max(12, Math.round((style.fontSize / 1080) * refDim * 1.15));

    txtEl.style.fontFamily = `'${style.fontFamily}', Arial, sans-serif`;
    txtEl.style.fontSize = `${pxSize}px`;
    txtEl.style.color = style.textColor;
    txtEl.classList.toggle('boxed', Boolean(style.boxBackground));

    if (!style.boxBackground) {
      const s = Math.max(1.5, pxSize * 0.085);
      txtEl.style.textShadow =
        `${-s}px ${-s}px 0 #000, ${s}px ${-s}px 0 #000, ${-s}px ${s}px 0 #000, ${s}px ${s}px 0 #000, 0 ${s * 1.2}px ${s * 2}px rgba(0,0,0,0.85)`;
    } else {
      txtEl.style.textShadow = 'none';
    }

    const rawText = style.coverSwearWords ? maskSwearWordsClient(active.text) : active.text;
    const displayText = style.uppercase ? rawText.toUpperCase() : rawText;

    if (style.karaoke) {
      const words = displayText.split(/\s+/).filter(Boolean);
      const frac = clamp((t - active.start) / Math.max(0.1, active.end - active.start), 0, 1);
      const activeIdx = Math.min(words.length - 1, Math.floor(frac * words.length));
      txtEl.innerHTML = '';
      words.forEach((w, idx) => {
        const span = document.createElement('span');
        span.textContent = (idx > 0 ? ' ' : '') + w;
        if (idx <= activeIdx) {
          span.style.color = style.highlightColor;
        }
        txtEl.appendChild(span);
      });
    } else {
      txtEl.textContent = displayText;
    }

    layer.classList.remove('hidden');
  }

  const YT_CENSOR_RE = /\[\s*_+\s*\]/g;

  function renderCaptionsList(focusCueId = null) {
    const total = state.captions.length;
    els.captionCountBadge.textContent = String(total);
    els.btnExportSrt.disabled = total === 0;
    els.btnClearCaptions.disabled = total === 0;
    setBurnCaptions(state.burnCaptions);

    const activeClip = getSelectedClip();
    const filterByClip = els.capFilterClip.checked && Boolean(activeClip);
    els.capFilterLabel.textContent = activeClip
      ? `In selected clip (${formatTime(activeClip.start, false)}–${formatTime(activeClip.end, false)})`
      : 'All captions';

    const scoped = filterByClip
      ? state.captions.filter((c) => c.end > activeClip.start && c.start < activeClip.end)
      : state.captions;

    const censoredCount = scoped.filter((c) => YT_CENSOR_RE.test(c.text || '')).length;
    YT_CENSOR_RE.lastIndex = 0;

    if (censoredCount > 0 || state.filterCensoredOnly) {
      els.capCensorBanner.classList.remove('hidden');
      els.capCensorText.innerHTML =
        `YouTube's server sent <b>${censoredCount}</b> auto-caption line${censoredCount === 1 ? '' : 's'} with <code>[ __ ]</code>. Click below to jump to them and restore the real words.`;
      els.btnFilterCensored.textContent = state.filterCensoredOnly
        ? 'Show All Lines'
        : `Show [ __ ] Only (${censoredCount})`;
    } else {
      els.capCensorBanner.classList.add('hidden');
    }

    const visible = state.filterCensoredOnly
      ? scoped.filter((c) => {
          YT_CENSOR_RE.lastIndex = 0;
          return YT_CENSOR_RE.test(c.text || '');
        })
      : scoped;

    if (visible.length === 0) {
      els.captionsList.innerHTML =
        state.filterCensoredOnly
          ? '<div class="empty-list">All <code>[ __ ]</code> blanks cleared! Click <b>Show All Lines</b> above.</div>'
          : total > 0 && filterByClip
          ? '<div class="empty-list">No captions inside the selected clip range. Uncheck <b>In selected clip</b> or click <b>+ Add at Playhead</b>.</div>'
          : '<div class="empty-list">No captions yet. Click <b>+ Add at Playhead</b> (C), <b>Import .SRT / .VTT</b>, or <b>Fetch Captions from Link</b>.</div>';
      return;
    }

    const slice = visible.slice(0, 150);
    els.captionsList.innerHTML = '';

    for (const cue of slice) {
      YT_CENSOR_RE.lastIndex = 0;
      const hasCensor = YT_CENSOR_RE.test(cue.text || '');
      const row = document.createElement('div');
      row.className = `cap-cue-row${hasCensor ? ' has-censor' : ''}`;

      const top = document.createElement('div');
      top.className = 'cap-cue-top';

      const startIn = document.createElement('input');
      startIn.type = 'number';
      startIn.step = '0.1';
      startIn.min = '0';
      startIn.className = 'cap-time-input';
      startIn.value = cue.start;
      startIn.title = 'Start time (seconds)';
      startIn.addEventListener('change', () => {
        const v = Math.max(0, parseFloat(startIn.value) || 0);
        cue.start = Math.round(v * 100) / 100;
        if (cue.end <= cue.start) cue.end = Math.round((cue.start + 1.5) * 100) / 100;
        state.captions.sort((a, b) => a.start - b.start);
        renderCaptionsList();
        updateCaptionPreview();
      });

      const sep = document.createElement('span');
      sep.className = 'cap-cue-sep';
      sep.textContent = '→';

      const endIn = document.createElement('input');
      endIn.type = 'number';
      endIn.step = '0.1';
      endIn.min = '0';
      endIn.className = 'cap-time-input';
      endIn.value = cue.end;
      endIn.title = 'End time (seconds)';
      endIn.addEventListener('change', () => {
        const v = Math.max(cue.start + 0.2, parseFloat(endIn.value) || cue.start + 1.5);
        cue.end = Math.round(v * 100) / 100;
        updateCaptionPreview();
      });

      const actions = document.createElement('div');
      actions.className = 'cap-cue-actions';

      const jumpBtn = document.createElement('button');
      jumpBtn.className = 'mini-btn';
      jumpBtn.textContent = '▶';
      jumpBtn.title = 'Jump video to this caption';
      jumpBtn.addEventListener('click', () => {
        if (!state.video) return;
        els.videoEl.currentTime = cue.start;
        updatePlayheadUI();
      });

      const delBtn = document.createElement('button');
      delBtn.className = 'mini-btn mini-btn-del';
      delBtn.textContent = '✕';
      delBtn.title = 'Delete caption';
      delBtn.addEventListener('click', () => {
        state.captions = state.captions.filter((c) => c.id !== cue.id);
        renderCaptionsList();
        updateCaptionPreview();
      });

      actions.append(jumpBtn, delBtn);
      top.append(startIn, sep, endIn, actions);

      const textIn = document.createElement('input');
      textIn.type = 'text';
      textIn.className = 'cap-text-input';
      textIn.value = cue.text;
      textIn.placeholder = 'Type caption text...';
      textIn.addEventListener('input', () => {
        cue.text = textIn.value;
        updateCaptionPreview();
      });

      row.append(top, textIn);
      els.captionsList.appendChild(row);

      if (focusCueId && cue.id === focusCueId) {
        setTimeout(() => {
          textIn.focus();
          textIn.select();
          row.scrollIntoView({ block: 'nearest' });
        }, 20);
      }
    }

    if (visible.length > slice.length) {
      const more = document.createElement('div');
      more.className = 'empty-list';
      more.textContent = `Showing first ${slice.length} of ${visible.length} captions. Keep "In selected clip" checked to edit clip captions easily.`;
      els.captionsList.appendChild(more);
    }
  }

  function addCaptionAtPlayhead() {
    if (!state.video) return;
    const t = roundTenth(els.videoEl.currentTime || 0);
    const end = roundTenth(Math.min(state.video.duration, t + 2.5));
    const cue = {
      id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      start: t,
      end: Math.max(t + 0.5, end),
      text: 'New caption',
    };
    state.captions.push(cue);
    state.captions.sort((a, b) => a.start - b.start);
    setBurnCaptions(true);
    switchTab('captions');
    renderCaptionsList(cue.id);
    updateCaptionPreview();
  }

  async function handleImportCaptions() {
    try {
      const res = await api.importCaptionsFile();
      if (!res) return;
      if (!res.cues || !res.cues.length) {
        toast('No valid subtitle lines found in that file.', 'warn');
        return;
      }
      state.captions = res.cues;
      setBurnCaptions(true);
      renderCaptionsList();
      updateCaptionPreview();
      toast(`Loaded ${res.cues.length} captions!`, 'success');
    } catch (err) {
      toast(`Import failed: ${err.message}`, 'error');
    }
  }

  async function handleFetchUrlCaptions() {
    if (!state.urlInfo || !state.urlInfo.webpageUrl || state.isBusy) return;
    const lang = els.capFetchLang.value || 'en';
    setBusy(true, {
      title: `Fetching captions (${lang})...`,
      detail: 'Checking available manual and auto-generated captions',
      percent: 40,
      stats: 'Fetching...',
    });
    try {
      const res = await api.fetchCaptionsFromUrl({
        url: state.urlInfo.webpageUrl,
        lang,
      });
      if (!res.cues || !res.cues.length) {
        toast(`No "${lang}" captions found on that link. Click "Auto-Transcribe Clips" to generate uncensored captions from audio!`, 'warn', 6500);
        return;
      }
      state.captions = res.cues;
      setBurnCaptions(true);

      if (hasCensoredBlanks(state.captions, getSelectedClipRanges())) {
        setBusy(true, {
          title: 'Restoring uncensored words from audio...',
          detail: 'Replacing YouTube auto-caption [ __ ] blanks with the actual spoken words',
          percent: 65,
          stats: 'Transcribing...',
        });
        state.captions = await api.uncensorBlanks({
          videoPath: state.video.videoPath,
          cues: state.captions,
          scopeRanges: getSelectedClipRanges(),
        });
      }

      renderCaptionsList();
      updateCaptionPreview();
      toast(`Fetched ${state.captions.length} captions (${lang})!`, 'success');
    } catch (err) {
      toast(`Caption fetch error: ${err.message}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  function getSelectedClipRanges() {
    const selected = state.clips.filter((c) => c.selected);
    if (selected.length > 0) return selected.map((c) => ({ start: c.start, end: c.end }));
    const active = getSelectedClip();
    if (active) return [{ start: active.start, end: active.end }];
    return [];
  }

  function hasCensoredBlanks(cues, ranges) {
    return cues.some((c) => {
      YT_CENSOR_RE.lastIndex = 0;
      if (!YT_CENSOR_RE.test(c.text || '')) return false;
      if (!ranges || ranges.length === 0) return true;
      return ranges.some((r) => c.end > r.start && c.start < r.end);
    });
  }

  async function runUncensorBlanks(scopeRanges = null, silent = false) {
    if (!state.video || !state.captions.length) return;
    if (!silent) {
      setBusy(true, {
        title: 'Uncensoring [ __ ] captions from audio...',
        detail: 'Transcribing the actual spoken words locally',
        percent: 15,
        stats: 'Working...',
      });
    } else {
      setBusy(true, {
        title: 'Restoring YouTube-censored words...',
        detail: 'Replacing [ __ ] blanks directly from video audio',
        percent: 25,
        stats: 'Working...',
      });
    }
    try {
      state.captions = await api.uncensorBlanks({
        videoPath: state.video.videoPath,
        cues: state.captions,
        scopeRanges: scopeRanges || [],
      });
      state.filterCensoredOnly = false;
      renderCaptionsList();
      updateCaptionPreview();
      if (!silent) {
        toast('Restored uncensored words from audio!', 'success');
      }
    } catch (err) {
      if (!silent) toast(`Uncensor failed: ${err.message}`, 'error', 6000);
    } finally {
      if (!silent) setBusy(false);
    }
  }

  async function handleTranscribeClips() {
    if (!state.video || state.isBusy) return;
    let ranges = getSelectedClipRanges();
    if (ranges.length === 0) {
      ranges = [{ start: 0, end: Math.min(state.video.duration, 120) }];
    }

    setBusy(true, {
      title: `Transcribing ${ranges.length} clip${ranges.length > 1 ? 's' : ''} from audio...`,
      detail: 'Generating uncensored captions locally (keeps all words intact)',
      percent: 5,
      stats: '0%',
    });
    try {
      state.captions = await api.transcribeRanges({
        videoPath: state.video.videoPath,
        ranges,
        existingCues: state.captions,
      });
      setBurnCaptions(true);
      state.filterCensoredOnly = false;
      renderCaptionsList();
      updateCaptionPreview();
      toast(`Transcribed ${ranges.length} clip${ranges.length > 1 ? 's' : ''} (${state.captions.length} captions)!`, 'success');
    } catch (err) {
      toast(`Transcription error: ${err.message}`, 'error', 6500);
    } finally {
      setBusy(false);
    }
  }

  async function handleExportSrt() {
    if (!state.captions.length) return;
    try {
      const saved = await api.exportCaptionsSrt({
        cues: state.captions,
        defaultName: (state.video && state.video.title) || 'captions',
      });
      if (saved) toast(`Saved captions to ${saved}`, 'success');
    } catch (err) {
      toast(`Could not save .srt: ${err.message}`, 'error');
    }
  }

  function getTargetAspectNumeric() {
    switch (state.aspectRatio) {
      case '9:16':
        return 9 / 16;
      case '1:1':
        return 1;
      case '4:5':
        return 4 / 5;
      case '16:9':
        return 16 / 9;
      case 'custom': {
        const w = Math.max(16, Number(els.customWidth.value) || 1080);
        const h = Math.max(16, Number(els.customHeight.value) || 1920);
        return w / h;
      }
      default:
        return null;
    }
  }

  function updateCropOverlay() {
    const targetAr = getTargetAspectNumeric();
    if (!state.video || !targetAr) {
      els.cropOverlay.classList.add('hidden');
      els.fitBadge.classList.add('hidden');
      updateCaptionPreview();
      updateTitleBannerPreview();
      return;
    }

    if (state.fitMode !== 'crop') {
      els.cropOverlay.classList.add('hidden');
      els.fitBadge.classList.remove('hidden');
      const modeName = state.fitMode === 'blur' ? 'Blur Background' : 'Fit (Letterbox)';
      els.fitBadge.textContent = `${state.aspectRatio.toUpperCase()} • ${modeName}`;
      updateCaptionPreview();
      updateTitleBannerPreview();
      return;
    }

    els.fitBadge.classList.add('hidden');
    const vw = els.videoEl.clientWidth;
    const vh = els.videoEl.clientHeight;
    if (!vw || !vh) return;

    const srcAr = vw / vh;
    let boxW = vw;
    let boxH = vh;
    if (srcAr > targetAr) {
      boxH = vh;
      boxW = vh * targetAr;
    } else {
      boxW = vw;
      boxH = vw / targetAr;
    }

    const panX = parseFloat(els.panX.value);
    const panY = parseFloat(els.panY.value);
    const left = (vw - boxW) * panX;
    const top = (vh - boxH) * panY;

    els.cropOverlay.classList.remove('hidden');
    els.cropBox.style.left = `${left}px`;
    els.cropBox.style.top = `${top}px`;
    els.cropBox.style.width = `${boxW}px`;
    els.cropBox.style.height = `${boxH}px`;
    els.cropLabel.textContent = `${state.aspectRatio} Crop — Drag to Pan`;

    els.maskTop.style.cssText = `left:0; top:0; width:${vw}px; height:${top}px;`;
    els.maskBottom.style.cssText = `left:0; top:${top + boxH}px; width:${vw}px; height:${Math.max(0, vh - top - boxH)}px;`;
    els.maskLeft.style.cssText = `left:0; top:${top}px; width:${left}px; height:${boxH}px;`;
    els.maskRight.style.cssText = `left:${left + boxW}px; top:${top}px; width:${Math.max(0, vw - left - boxW)}px; height:${boxH}px;`;
    updateCaptionPreview();
    updateTitleBannerPreview();
  }

  function syncPanLabels() {
    const px = Math.round(parseFloat(els.panX.value) * 100);
    const py = Math.round(parseFloat(els.panY.value) * 100);
    els.panXVal.textContent = px === 50 ? 'Center (50%)' : `${px}%`;
    els.panYVal.textContent = py === 50 ? 'Center (50%)' : `${py}%`;
    updateCropOverlay();
  }

  function collectExportSettings() {
    return {
      aspectRatio: state.aspectRatio,
      customWidth: Number(els.customWidth.value) || 1080,
      customHeight: Number(els.customHeight.value) || 1920,
      fitMode: state.fitMode,
      panX: parseFloat(els.panX.value),
      panY: parseFloat(els.panY.value),
      resolution: els.exportResolution.value,
      quality: els.exportQuality.value,
      targetSizeMB: state.targetSizeMB === 'custom' ? Number(els.targetSizeMB.value) || 0 : Number(state.targetSizeMB) || 0,
      normalizeAudio: els.normalizeAudio.checked,
      fadeEffects: els.fadeEffects.checked,
      burnSubtitles: state.burnCaptions && state.captions.length > 0,
      captionStyle: { ...state.captionStyle },
      titleBannerMode: els.titleBannerMode.value || 'off',
    };
  }

  async function handleAutoTitleAll(silent = false) {
    if (!state.clips.length || !state.video) return;
    try {
      const titled = await api.autoTitleClips({
        clips: state.clips,
        videoTitle: state.video.title,
        uploader: (state.urlInfo && state.urlInfo.uploader) || '',
        captions: state.captions,
        style: els.autoTitleStyle.value || 'quote',
        customTemplate: els.customTitleTemplate.value || '',
      });
      state.clips = titled;
      renderClips();
      if (!silent) toast(`Generated highlight titles for ${titled.length} clip${titled.length > 1 ? 's' : ''}!`, 'success');
    } catch (err) {
      if (!silent) toast(`Auto-title error: ${err.message}`, 'error');
    }
  }

  function renderPublishConfigUI(cfg) {
    if (!cfg) return;
    state.publishConfig = cfg;
    els.pubAutoAfterExport.checked = Boolean(cfg.autoPublishAfterExport);
    els.chkAutoPublishExport.checked = Boolean(cfg.autoPublishAfterExport);

    if (cfg.oauthRedirectUri) {
      els.oauthRedirectText.textContent = cfg.oauthRedirectUri;
    }

    const yt = cfg.youtube || {};
    els.pubYtEnabled.checked = Boolean(yt.enabled);
    els.pubYtClientId.value = yt.clientId || '';
    if (yt.hasClientSecret && !els.pubYtClientSecret.value) {
      els.pubYtClientSecret.placeholder = 'Saved (leave blank to keep)';
    }
    els.pubYtPrivacy.value = yt.privacy || 'private';
    els.pubYtCategory.value = yt.categoryId || '22';
    els.pubYtSchedule.value = yt.scheduleAt || '';
    els.pubYtShortsTag.checked = yt.autoAddShortsTag !== false;

    if (yt.connected) {
      els.pubYtStatus.textContent = yt.channelTitle || 'Connected';
      els.pubYtStatus.className = 'pill pill-ok';
      els.btnYtConnect.textContent = 'Reconnect';
      els.btnYtDisconnect.classList.remove('hidden');
    } else {
      els.pubYtStatus.textContent = 'Not Connected';
      els.pubYtStatus.className = 'pill pill-warn';
      els.btnYtConnect.textContent = 'Connect YouTube';
      els.btnYtDisconnect.classList.add('hidden');
    }

    const dc = cfg.discord || {};
    els.pubDiscordEnabled.checked = Boolean(dc.enabled);
    els.pubDiscordUrl.value = dc.webhookUrl || '';

    const wh = cfg.webhook || {};
    els.pubWebhookEnabled.checked = Boolean(wh.enabled);
    els.pubWebhookUrl.value = wh.url || '';
    if (wh.hasAuthHeader && !els.pubWebhookAuth.value) {
      els.pubWebhookAuth.placeholder = 'Saved (leave blank to keep)';
    }
  }

  async function savePublishSettings(showToast = true) {
    const payload = {
      autoPublishAfterExport: els.pubAutoAfterExport.checked,
      youtube: {
        enabled: els.pubYtEnabled.checked,
        clientId: els.pubYtClientId.value.trim(),
        privacy: els.pubYtPrivacy.value,
        categoryId: els.pubYtCategory.value,
        scheduleAt: els.pubYtSchedule.value,
        autoAddShortsTag: els.pubYtShortsTag.checked,
      },
      discord: {
        enabled: els.pubDiscordEnabled.checked,
        webhookUrl: els.pubDiscordUrl.value.trim(),
      },
      webhook: {
        enabled: els.pubWebhookEnabled.checked,
        url: els.pubWebhookUrl.value.trim(),
      },
    };
    if (els.pubYtClientSecret.value.trim()) {
      payload.youtube.clientSecret = els.pubYtClientSecret.value.trim();
    }
    if (els.pubWebhookAuth.value.trim()) {
      payload.webhook.authHeader = els.pubWebhookAuth.value.trim();
    }
    const saved = await api.savePublishConfig(payload);
    renderPublishConfigUI(saved);
    if (showToast) toast('Publish settings saved.', 'success');
    return saved;
  }

  async function handleConnectYouTube() {
    try {
      await savePublishSettings(false);
      setBusy(true, {
        title: 'Connecting YouTube Account...',
        detail: 'Complete Google sign-in in your browser window',
        percent: 50,
        stats: 'Waiting for browser sign-in...',
      });
      const updated = await api.connectYouTube();
      renderPublishConfigUI(updated);
      toast(`Connected YouTube: ${updated.youtube.channelTitle}`, 'success', 5000);
    } catch (err) {
      toast(`YouTube connect failed: ${err.message}`, 'error', 7000);
    } finally {
      setBusy(false);
    }
  }

  async function handleDisconnectYouTube() {
    const updated = await api.disconnectYouTube();
    renderPublishConfigUI(updated);
    toast('Disconnected YouTube account.', 'warn');
  }

  async function handlePublishClips(targetClips = null) {
    if (state.isPublishing) return;
    await savePublishSettings(false);

    const readyClips = (targetClips || state.clips.filter((c) => c.selected)).filter(
      (c) => c.outputPath && c.exportStatus === 'done'
    );

    if (readyClips.length === 0) {
      toast('Export your selected clip(s) first, then publish them (or check "Auto-publish right after export").', 'warn', 6000);
      return;
    }

    state.isPublishing = true;
    els.btnPublishNow.disabled = true;
    els.publishProgressWrap.classList.remove('hidden');
    els.publishBar.style.width = '5%';
    els.publishPctText.textContent = '5%';
    els.publishStatusText.textContent = `Uploading ${readyClips.length} clip(s)...`;

    try {
      const res = await api.publishClips({
        clips: readyClips.map((c) => ({
          id: c.id,
          name: c.name,
          title: c.title || c.name,
          description: c.description || '',
          tags: c.tags || '',
          duration: c.duration,
          outputPath: c.outputPath,
        })),
      });

      let okUploads = 0;
      let errUploads = 0;
      let firstErr = '';

      for (const cr of res.results) {
        const clip = state.clips.find((c) => c.id === cr.clipId);
        for (const u of cr.uploads) {
          if (u.ok) {
            okUploads++;
            if (clip) {
              clip.publishedOk = true;
              if (u.url) clip.publishedUrl = u.url;
            }
          } else {
            errUploads++;
            if (!firstErr) firstErr = `${u.platform}: ${u.error}`;
          }
        }
      }

      renderClips();
      if (errUploads > 0) {
        toast(`Published ${okUploads}, ${errUploads} failed (${firstErr})`, 'warn', 7000);
      } else {
        toast(`Published ${okUploads} upload${okUploads > 1 ? 's' : ''} successfully!`, 'success', 6000);
      }
    } catch (err) {
      toast(`Publish error: ${err.message}`, 'error', 7000);
    } finally {
      state.isPublishing = false;
      els.btnPublishNow.disabled = false;
    }
  }

  async function handleQuickPost(platform) {
    const clip = getSelectedClip() || state.clips.find((c) => c.outputPath);
    if (!clip) {
      toast('Select a clip first.', 'warn');
      return;
    }
    if (!clip.outputPath) {
      toast('Export this clip first so Explorer can highlight the .mp4 file for upload.', 'warn', 5000);
    }
    await api.quickPostClip({
      platform,
      clip: {
        title: clip.title || clip.name,
        description: clip.description || '',
        tags: clip.tags || '',
        outputPath: clip.outputPath || '',
      },
    });
    toast(`Copied highlight title & tags to clipboard and opened ${platform}!`, 'success', 5000);
  }

  async function handleExportClips() {
    if (!state.video || state.isExporting) return;
    const toExport = state.clips.filter((c) => c.selected);
    if (toExport.length === 0) {
      toast('Select at least one clip to export.', 'warn');
      return;
    }

    state.isExporting = true;
    els.btnExportClips.classList.add('hidden');
    els.btnCancelExport.classList.remove('hidden');
    els.exportProgressWrap.classList.remove('hidden');
    els.exportBar.style.width = '0%';
    els.exportPctText.textContent = '0%';
    els.exportStatusText.textContent = `Preparing ${toExport.length} clip(s)...`;

    try {
      const res = await api.exportClipBatch({
        videoPath: state.video.videoPath,
        clips: toExport.map((c) => ({
          id: c.id,
          name: c.name,
          title: c.title || c.name,
          hookText: c.hookText || '',
          start: c.start,
          end: c.end,
        })),
        settings: collectExportSettings(),
        outputDir: state.outputDir,
        subtitlePath: state.video.subtitlePath,
        captions: state.captions,
        sourceWidth: state.video.width,
        sourceHeight: state.video.height,
      });

      const okCount = res.results.filter((r) => r.ok).length;
      const failCount = res.results.filter((r) => !r.ok).length;

      if (res.cancelled) {
        toast(`Export cancelled (${okCount} clip(s) finished).`, 'warn');
      } else if (failCount > 0) {
        toast(`Exported ${okCount} clip(s), ${failCount} failed.`, 'warn', 6000);
      } else {
        toast(`Done! Exported ${okCount} clip${okCount > 1 ? 's' : ''} to ${state.outputDir}`, 'success', 6000);
      }

      if (!res.cancelled && okCount > 0 && els.chkAutoPublishExport.checked) {
        const exportedIds = new Set(res.results.filter((r) => r.ok).map((r) => r.clipId));
        const exportedClips = state.clips.filter((c) => exportedIds.has(c.id));
        await handlePublishClips(exportedClips);
      }
    } catch (err) {
      toast(`Export failed: ${err.message}`, 'error', 6000);
    } finally {
      state.isExporting = false;
      els.btnExportClips.classList.remove('hidden');
      els.btnCancelExport.classList.add('hidden');
      renderClips();
    }
  }

  function wireEvents() {
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    els.btnLoadUrl.addEventListener('click', handleLoadUrl);
    els.urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleLoadUrl();
    });
    els.btnOpenLocal.addEventListener('click', () => handleOpenLocal());
    els.btnEmptyOpenLocal.addEventListener('click', () => handleOpenLocal());
    if (els.pillYtdlp) els.pillYtdlp.addEventListener('click', installOrUpdateYtDlp);

    els.btnCancelBusy.addEventListener('click', () => {
      if (state.busyCancellable === 'download') {
        api.cancelDownload();
      }
    });

    ['dragenter', 'dragover'].forEach((ev) => {
      els.dropZone.addEventListener(ev, (e) => {
        e.preventDefault();
        els.dropZone.classList.add('drag-over');
      });
    });
    ['dragleave', 'drop'].forEach((ev) => {
      els.dropZone.addEventListener(ev, (e) => {
        e.preventDefault();
        els.dropZone.classList.remove('drag-over');
      });
    });
    els.dropZone.addEventListener('drop', (e) => {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) {
        const droppedPath = api.getFilePath(files[0]);
        if (droppedPath) handleOpenLocal(droppedPath);
      }
    });

    els.videoEl.addEventListener('loadedmetadata', () => {
      if (state.video && (!state.video.duration || state.video.duration <= 0)) {
        state.video.duration = els.videoEl.duration;
      }
      els.totTime.textContent = formatTime(els.videoEl.duration);
      updateCropOverlay();
      updateTimelineLayout();
    });

    els.videoEl.addEventListener('timeupdate', () => {
      updatePlayheadUI();
      if (els.chkLoopClip.checked) {
        const clip = getSelectedClip();
        if (clip && els.videoEl.currentTime >= clip.end) {
          els.videoEl.currentTime = clip.start;
        }
      }
    });

    els.videoEl.addEventListener('play', () => {
      els.btnPlayPause.textContent = '⏸';
    });
    els.videoEl.addEventListener('pause', () => {
      els.btnPlayPause.textContent = '▶';
    });

    const togglePlay = () => {
      if (!state.video) return;
      if (els.videoEl.paused) els.videoEl.play();
      else els.videoEl.pause();
    };

    const seekBy = (delta) => {
      if (!state.video) return;
      els.videoEl.currentTime = clamp((els.videoEl.currentTime || 0) + delta, 0, state.video.duration);
      updatePlayheadUI();
    };

    els.btnPlayPause.addEventListener('click', togglePlay);
    els.btnBack5.addEventListener('click', () => seekBy(-5));
    els.btnBack1.addEventListener('click', () => seekBy(-1));
    els.btnFwd1.addEventListener('click', () => seekBy(1));
    els.btnFwd5.addEventListener('click', () => seekBy(5));
    els.playbackRate.addEventListener('change', () => {
      els.videoEl.playbackRate = parseFloat(els.playbackRate.value) || 1;
    });
    els.volumeSlider.addEventListener('input', () => {
      els.videoEl.volume = parseFloat(els.volumeSlider.value);
    });

    els.btnSetIn.addEventListener('click', () => {
      const clip = getSelectedClip();
      if (!clip || !state.video) return;
      const t = els.videoEl.currentTime;
      updateClipBounds(clip, Math.min(t, clip.end - 1), clip.end);
    });

    els.btnSetOut.addEventListener('click', () => {
      const clip = getSelectedClip();
      if (!clip || !state.video) return;
      const t = els.videoEl.currentTime;
      updateClipBounds(clip, clip.start, Math.max(t, clip.start + 1));
    });

    els.btnAddClip.addEventListener('click', addManualClipAtPlayhead);
    els.btnAddClipSidebar.addEventListener('click', addManualClipAtPlayhead);
    els.btnAddCaptionQuick.addEventListener('click', addCaptionAtPlayhead);
    els.btnAddCaption.addEventListener('click', addCaptionAtPlayhead);

    els.capEnableBurn.addEventListener('change', () => setBurnCaptions(els.capEnableBurn.checked));
    els.burnSubtitles.addEventListener('change', () => setBurnCaptions(els.burnSubtitles.checked));
    els.btnTranscribeClips.addEventListener('click', handleTranscribeClips);
    els.btnImportCaptions.addEventListener('click', handleImportCaptions);
    els.btnFetchUrlCaptions.addEventListener('click', handleFetchUrlCaptions);
    els.btnExportSrt.addEventListener('click', handleExportSrt);
    els.btnUncensorFromAudio.addEventListener('click', () => runUncensorBlanks(null, false));
    els.btnClearCaptions.addEventListener('click', () => {
      state.captions = [];
      setBurnCaptions(false);
      renderCaptionsList();
    });
    els.capPresetRow.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (chip) applyCaptionPreset(chip.dataset.preset);
    });
    [
      els.capFontFamily,
      els.capPosition,
      els.capMaxWords,
      els.capTextColor,
      els.capHighlightColor,
      els.capFontSize,
      els.capUppercase,
      els.capBoxBg,
      els.capCoverSwears,
    ].forEach((el) => {
      el.addEventListener('input', syncCaptionStyleFromUI);
      el.addEventListener('change', syncCaptionStyleFromUI);
    });
    els.capFilterClip.addEventListener('change', () => renderCaptionsList());
    els.btnFilterCensored.addEventListener('click', () => {
      state.filterCensoredOnly = !state.filterCensoredOnly;
      renderCaptionsList();
    });

    els.btnClearClips.addEventListener('click', () => {
      state.clips = [];
      state.selectedClipId = null;
      renderClips();
    });

    let scrubbing = false;
    const scrubToClientX = (clientX) => {
      if (!state.video || !state.video.duration) return;
      const rect = els.timelineInner.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      els.videoEl.currentTime = ratio * state.video.duration;
      updatePlayheadUI();
    };

    els.timelineInner.addEventListener('mousedown', (e) => {
      if (e.target.closest('.clip-block')) return;
      scrubbing = true;
      scrubToClientX(e.clientX);
    });
    window.addEventListener('mousemove', (e) => {
      if (scrubbing) scrubToClientX(e.clientX);
    });
    window.addEventListener('mouseup', () => {
      scrubbing = false;
    });

    els.timelineZoom.addEventListener('input', () => {
      state.timelineZoom = parseFloat(els.timelineZoom.value) || 1;
      updateTimelineLayout();
    });

    els.cropBox.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const vw = els.videoEl.clientWidth;
      const vh = els.videoEl.clientHeight;
      const boxW = els.cropBox.offsetWidth;
      const boxH = els.cropBox.offsetHeight;
      const startX = e.clientX;
      const startY = e.clientY;
      const origPanX = parseFloat(els.panX.value);
      const origPanY = parseFloat(els.panY.value);

      const onMove = (moveEvt) => {
        if (vw - boxW > 1) {
          const nx = clamp(origPanX + (moveEvt.clientX - startX) / (vw - boxW), 0, 1);
          els.panX.value = nx.toFixed(3);
        }
        if (vh - boxH > 1) {
          const ny = clamp(origPanY + (moveEvt.clientY - startY) / (vh - boxH), 0, 1);
          els.panY.value = ny.toFixed(3);
        }
        syncPanLabels();
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });

    els.modeGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.mode-card');
      if (!card) return;
      state.autoMode = card.dataset.mode;
      els.modeGrid.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('active', c === card));
    });

    els.durationPresets.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      els.durationPresets.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      els.minDur.value = chip.dataset.min;
      els.targetDur.value = chip.dataset.target;
      els.maxDur.value = chip.dataset.max;
    });

    els.btnGenerateClips.addEventListener('click', () => runAutoGenerateClips(true));

    els.aspectGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.aspect-card');
      if (!card) return;
      state.aspectRatio = card.dataset.aspect;
      els.aspectGrid.querySelectorAll('.aspect-card').forEach((c) => c.classList.toggle('active', c === card));
      els.customDimsRow.classList.toggle('hidden', state.aspectRatio !== 'custom');
      els.framingSection.classList.toggle('hidden', state.aspectRatio === 'original');
      updateCropOverlay();
    });

    els.customWidth.addEventListener('input', updateCropOverlay);
    els.customHeight.addEventListener('input', updateCropOverlay);

    els.fitModeRow.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.fitMode = chip.dataset.fit;
      els.fitModeRow.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      els.panSliders.classList.toggle('hidden', state.fitMode !== 'crop');
      updateCropOverlay();
    });

    els.panX.addEventListener('input', syncPanLabels);
    els.panY.addEventListener('input', syncPanLabels);

    els.sizeCapPresets.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      els.sizeCapPresets.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === chip));
      const val = chip.dataset.mb;
      state.targetSizeMB = val === 'custom' ? 'custom' : Number(val);
      els.customSizeRow.classList.toggle('hidden', val !== 'custom');
    });

    els.autoTitleStyle.addEventListener('change', () => {
      els.customTitleTemplate.classList.toggle('hidden', els.autoTitleStyle.value !== 'custom');
    });
    els.btnAutoTitleAll.addEventListener('click', () => handleAutoTitleAll(false));
    els.titleBannerMode.addEventListener('change', updateTitleBannerPreview);

    els.editClipName.addEventListener('input', () => {
      const clip = getSelectedClip();
      if (!clip) return;
      clip.title = els.editClipName.value;
      clip.name = els.editClipName.value;
      renderClips();
    });
    els.editClipTags.addEventListener('input', () => {
      const clip = getSelectedClip();
      if (!clip) return;
      clip.tags = els.editClipTags.value;
    });
    els.editClipHook.addEventListener('input', () => {
      const clip = getSelectedClip();
      if (!clip) return;
      clip.hookText = els.editClipHook.value;
      updateTitleBannerPreview();
    });
    els.editClipDesc.addEventListener('input', () => {
      const clip = getSelectedClip();
      if (!clip) return;
      clip.description = els.editClipDesc.value;
    });
    els.btnApplyMetaAll.addEventListener('click', () => {
      const active = getSelectedClip();
      if (!active) return;
      for (const c of state.clips) {
        c.tags = active.tags || '';
        if (active.description) c.description = active.description;
      }
      toast(`Applied tags & description to all ${state.clips.length} clips.`, 'success');
    });

    const syncAutoPublish = (val) => {
      els.chkAutoPublishExport.checked = val;
      els.pubAutoAfterExport.checked = val;
      savePublishSettings(false);
    };
    els.chkAutoPublishExport.addEventListener('change', () => syncAutoPublish(els.chkAutoPublishExport.checked));
    els.pubAutoAfterExport.addEventListener('change', () => syncAutoPublish(els.pubAutoAfterExport.checked));
    els.btnSavePublishCfg.addEventListener('click', () => savePublishSettings(true));
    els.btnYtConnect.addEventListener('click', handleConnectYouTube);
    els.btnYtDisconnect.addEventListener('click', handleDisconnectYouTube);
    els.btnPublishNow.addEventListener('click', () => handlePublishClips());
    els.btnQuickTikTok.addEventListener('click', () => handleQuickPost('tiktok'));
    els.btnQuickInstagram.addEventListener('click', () => handleQuickPost('instagram'));
    els.btnQuickYtStudio.addEventListener('click', () => handleQuickPost('youtube'));
    els.editClipStart.addEventListener('change', () => {
      const clip = getSelectedClip();
      if (!clip) return;
      updateClipBounds(clip, parseFloat(els.editClipStart.value), clip.end);
    });
    els.editClipEnd.addEventListener('change', () => {
      const clip = getSelectedClip();
      if (!clip) return;
      updateClipBounds(clip, clip.start, parseFloat(els.editClipEnd.value));
    });
    els.btnPreviewClip.addEventListener('click', () => {
      const clip = getSelectedClip();
      if (!clip || !state.video) return;
      els.chkLoopClip.checked = true;
      els.videoEl.currentTime = clip.start;
      els.videoEl.play();
    });

    els.chkSelectAll.addEventListener('change', () => {
      const val = els.chkSelectAll.checked;
      state.clips.forEach((c) => (c.selected = val));
      renderClips();
    });

    els.btnBrowseOutput.addEventListener('click', async () => {
      const picked = await api.selectFolderDialog(state.outputDir);
      if (picked) {
        state.outputDir = picked;
        els.outputDirInput.value = picked;
      }
    });
    els.btnOpenOutput.addEventListener('click', () => api.openPath(state.outputDir));
    els.btnExportClips.addEventListener('click', handleExportClips);
    els.btnCancelExport.addEventListener('click', () => api.cancelExport());

    window.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!state.video) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        seekBy(e.shiftKey ? -5 : -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        seekBy(e.shiftKey ? 5 : 1);
      } else if (e.key === 'i' || e.key === 'I') {
        els.btnSetIn.click();
      } else if (e.key === 'o' || e.key === 'O') {
        els.btnSetOut.click();
      } else if (e.key === 'n' || e.key === 'N') {
        addManualClipAtPlayhead();
      } else if (e.key === 'c' || e.key === 'C') {
        addCaptionAtPlayhead();
      } else if (e.key === 'Delete' && state.selectedClipId) {
        deleteClip(state.selectedClipId);
      }
    });

    const ro = new ResizeObserver(() => {
      updateTimelineLayout();
      updateCropOverlay();
    });
    ro.observe(els.timelineScroll);
    ro.observe(els.videoViewport);

    api.onDownloadProgress((p) => {
      if (!state.isBusy) return;
      els.busyBar.style.width = `${clamp(p.percent || 0, 0, 100)}%`;
      const parts = [`${Math.round(p.percent || 0)}%`];
      if (p.size) parts.push(p.size);
      if (p.speed) parts.push(p.speed);
      if (p.eta) parts.push(`ETA ${p.eta}`);
      if (p.stage) els.busyTitle.textContent = p.stage;
      els.busyStats.textContent = parts.join(' • ');
    });

    api.onAnalyzeProgress((p) => {
      if (!state.isBusy) return;
      els.busyBar.style.width = `${clamp(p.percent || 0, 0, 100)}%`;
      els.busyStats.textContent = `${Math.round(p.percent || 0)}%`;
    });

    api.onTranscribeProgress((p) => {
      if (!state.isBusy) return;
      els.busyBar.style.width = `${clamp(p.percent || 0, 0, 100)}%`;
      if (p.detail) els.busyDetail.textContent = p.detail;
      els.busyStats.textContent = `${Math.round(p.percent || 0)}%`;
    });

    api.onExportProgress((p) => {
      els.exportBar.style.width = `${clamp(p.overallPercent || 0, 0, 100)}%`;
      els.exportPctText.textContent = `${Math.round(p.overallPercent || 0)}%`;
      els.exportStatusText.textContent = `Clip ${p.clipIndex + 1}/${p.totalClips}: ${p.clipName}${p.speed ? ` (${p.speed})` : ''}`;

      const clip = state.clips.find((c) => c.id === p.clipId);
      if (clip) {
        clip.exportStatus = p.status;
        clip.exportPct = p.clipPercent;
        if (p.outputPath) clip.outputPath = p.outputPath;
        if (p.sizeBytes) clip.sizeBytes = p.sizeBytes;
        if (p.error) clip.exportError = p.error;
        renderClips();
      }
    });

    api.onPublishProgress((p) => {
      els.publishProgressWrap.classList.remove('hidden');
      els.publishBar.style.width = `${clamp(p.percent || 0, 0, 100)}%`;
      els.publishPctText.textContent = `${Math.round(p.percent || 0)}%`;
      els.publishStatusText.textContent = `${p.platform.toUpperCase()}: ${p.clipTitle}${p.clipPercent ? ` (${p.clipPercent}%)` : ''}`;
    });
  }

  async function init() {
    wireEvents();
    const defaults = await api.getDefaults();
    state.outputDir = defaults.outputDir;
    els.outputDirInput.value = defaults.outputDir;
    try {
      const pubCfg = await api.getPublishConfig();
      renderPublishConfigUI(pubCfg);
    } catch (_) {}
    await refreshBinaryStatus();
  }

  init();
})();
