# VidClip Studio

Desktop video clipping studio for Windows PC — download links or drop local videos, auto-detect highlights, add styled uncensored captions, title your clips, resize for any platform, and auto-publish straight from one app.

---

## Quick Start

1. Double-click **`VidClip Studio.exe`** (or run `npm start` in this folder).
2. Paste a link from **YouTube, Twitch, Vimeo, X/Twitter, TikTok, Reddit**, or 1,000+ other sites and click **Download & Load** — or drag & drop a local video (`MP4`, `MKV`, `MOV`, `WebM`, `AVI`) onto the window.
3. Review or adjust your auto-generated highlights on the timeline, customize size/captions/titles, and click **Export Selected Clips** (or enable **Auto-publish right after export**).

---

## Features

### 1. Video Link Downloader & Local Files
- **Multi-site link downloads** powered by bundled `yt-dlp` (with automatic Node.js runtime support) and bundled `FFmpeg` / `FFprobe`.
- Choose download quality (`480p`, `720p`, `1080p`, or `Best`) with live progress, speed, ETA, and cancel support.
- Drag & drop or browse local video files directly from your PC.

### 2. Automatic Highlight Detection (`Auto` Tab)
- **Auto Best**: Combines YouTube's built-in *Most Replayed* heatmap with audio loudness & energy spike detection.
- **Audio Peaks**: Finds the loudest/highest-energy moments (reactions, laughs, big plays, drops) using fast raw-PCM loudness and onset analysis.
- **Most Replayed**: Clips directly around YouTube's viewer replay spikes.
- **Even Split**: Cuts back-to-back sequential clips (30s, 45s, 60s, or any custom length).
- **Scene Cuts**: Detects visual shot changes and groups them into clips matching your length window.
- **Chapters**: Builds highlights from YouTube chapter markers.
- **Flexible Length & Range Controls**: Presets (`15–30s`, `30–60s`, `45–60s`, `60–90s`) or custom **Min / Target / Max** seconds, max clip count, optional **From–To** source range, and **Snap cuts to natural silence pauses** so clips don't cut mid-sentence.

### 3. Interactive Preview & Timeline
- Live video monitor with **draggable crop frame**, **live caption preview**, and **live on-video title banner preview**.
- Zoomable (`1x`–`8x`) canvas timeline displaying the **audio energy waveform**, **YouTube Most Replayed curve**, and draggable/resizable clip blocks.
- Frame-accurate transport controls, playback speed (`0.5x`–`2x`), volume slider, and **Loop Clip** playback.

### 4. Frame Size, Aspect Ratio & File Size Controls (`Size` Tab)
- **Aspect Ratios / Frame Sizes**: `Original`, `9:16` (Shorts / TikTok / Reels), `1:1` (Square), `4:5` (Portrait Feed), `16:9` (Landscape), and **Custom Width × Height**.
- **Framing Modes**:
  - **Crop & Fill** — drag the crop box directly on the video preview or use the Horizontal/Vertical Pan sliders.
  - **Blur Background** — fills vertical/square frames with a blurred background behind the full video.
  - **Fit (Black Bars)** — preserves the entire frame with clean letterboxing.
- **Resolution & Encoding**: `Source`, `1080p`, `720p`, `480p`; `Balanced (Fast MP4)`, `High Quality (CRF 18)`, `Compact (CRF 27)`, or `Instant Copy` (lossless stream copy when keeping original framing).
- **Max File Size Cap**: Optional `8 MB`, `25 MB`, `50 MB`, or **Custom MB** cap per clip for Discord and platform upload limits.
- **Audio & Polish**: Audio loudness normalization (`-16 LUFS`) and smooth `0.35s` fade in/out.

### 5. Captions Studio (`Captions` Tab)
- **Uncensored by Default**:
  - Prefers manual/human-uploaded subtitles first, and automatically deduplicates YouTube's rolling auto-captions.
  - Automatically replaces YouTube's server-side `[ __ ]` censored blanks using the bundled local offline speech engine (`whisper-cli.exe`) so spoken swear words come through intact.
  - **Optional swear cover**: Check **`Cover swear words (f***) — optional`** whenever you *want* profanity masked in preview and export (unchecked by default).
- **One-Click `Auto-Transcribe Clips`**: Generate fresh, uncensored captions directly from the audio for selected clips (works even on local videos or links with no subtitles).
- **Import / Export & Inline Editor**: Import `.SRT`/`.VTT` files, save edited captions to `.SRT`, press **`C`** (or click **+ Add at Playhead**) to add captions manually, edit timestamps & text inline, and filter to **In selected clip**.
- **Styling & Short-Form Chunking**:
  - **5 Presets**: `Bold Shorts`, `Yellow Pop`, `Boxed Clean`, `Karaoke` (word-by-word highlight), and `Minimal`.
  - **Short-Form Word Chunker**: Splits long lines into punchy `3 words`, `4 words`, or `6 words` TikTok/Shorts chunks (or keeps original lines).
  - Customize **Font** (`Impact`, `Arial`, `Segoe UI`, `Trebuchet MS`, `Verdana`, `Consolas`), **Text Size**, **Text & Pop Colors**, **Position** (`Lower-Third`, `Bottom`, `Center`, `Top`), **ALL CAPS**, and **Dark Box BG** — burned cleanly into exported MP4s via `libass`.

### 6. Highlight Titling & On-Video Title Banners (`Clips` Tab)
- **Auto-Title All**: Automatically names highlights using:
  - **Spoken Quote + Video Title** (pulls the punchiest line from each clip's captions)
  - **Video Name + Part #**
  - **Timestamp Highlight**
  - **Custom Template** with tokens: `{title}`, `{channel}`, `{n}`, `{quote}`, `{time}`, `{duration}`
- **Per-Clip Metadata**: Edit each clip's **Highlight Title**, **Hashtags/Tags**, **Description**, and optional **Banner Text**, plus **Apply Tags All** to copy metadata across every clip.
- **On-Video Title Banner**: Optionally burn a crisp top title banner onto exported clips for the **First 4.5s** or **Full Clip**, with live preview on the video monitor.

### 7. Auto-Publish & Quick Post (`Publish` Tab)
- **Auto-Publish After Export**: Toggle **`Auto-publish clips immediately after export`** to upload clips automatically as soon as rendering finishes, or click **Publish Exported Clips Now** anytime.
- **YouTube / YouTube Shorts (Direct OAuth 2.0 Upload)**:
  - Connects directly to your YouTube channel via local OAuth loopback (`http://127.0.0.1:48921/oauth2callback`), saves your refresh token locally, and uploads via resumable transfer with live progress.
  - Supports **Private / Unlisted / Public**, **Category**, **Optional Scheduled Publish Time**, **Auto-add `#Shorts`**, and displays a clickable **`YT ↗`** link on uploaded clips.
- **Discord Webhook**: Instant automated MP4 uploads to any Discord channel with clip title, description, and tags (no OAuth required).
- **Custom Webhook**: Sends `multipart/form-data` (`video`, `title`, `description`, `tags`, `duration`) with an optional `Authorization` header for **n8n, Make, Zapier**, or multi-platform pipelines (TikTok / Instagram Reels).
- **Quick Manual Post (`TikTok`, `Instagram`, `YT Studio`)**: Copies the clip's formatted title, description, and hashtags to your clipboard, highlights the exported `.mp4` in Explorer, and opens the platform's uploader in your browser.

---

## Keyboard Shortcuts

- `Space` — Play / Pause
- `Left` / `Right` — Step ±1 second (`Shift` for ±5 seconds)
- `I` / `O` — Set selected clip Start / End to current playhead
- `N` — Add a new clip at current playhead
- `C` — Add a new caption at current playhead
- `Delete` — Remove selected clip

---

## Scripts & Commands

- `npm start` — Launch VidClip Studio
- `npm run setup:electron` — Download and extract the Electron desktop runtime
- `npm run setup:ytdlp` — Download or update `bin/yt-dlp.exe`
- `npm run setup:whisper` — Download or reinstall `bin/whisper/` local speech engine & model
- `npm run test:core` — Run automated end-to-end verification of FFmpeg, analyzer, captions, and exporter
- `npm run build:win` — Package a standalone portable Windows `.exe` into `dist/`
