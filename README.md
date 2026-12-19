# VidClip Studio

Fast, 100% local, **non-AI** PC video clipping software for YouTube, Twitch, Vimeo, X, TikTok, and local video files.

## Quick Start

1. Double-click **`VidClip Studio.exe`** (or run `npm start` in this folder).
2. Paste any video link (YouTube, Twitch, Vimeo, X/Twitter, Reddit, etc.) into the top bar and click **Download & Load**, or drag & drop a local video file onto the window.
3. Choose your **Clip Length** (`30–60s` by default, or any custom min/target/max seconds) and **Detection Mode** (no AI required):
   - **Auto Best**: Combines YouTube's built-in *Most Replayed* heatmap with audio hype/loudness spikes.
   - **Audio Peaks**: Finds the loudest/highest-energy moments (laughs, reactions, big plays) using fast raw-PCM loudness analysis.
   - **Most Replayed**: Uses YouTube's viewer replay heatmap directly.
   - **Even Split**: Splits the video sequentially into 30s / 45s / 60s / custom parts, optionally snapping cuts to silence pauses so speech isn't cut mid-sentence.
   - **Scene Cuts**: Groups visual shot changes into clips matching your length range.
   - **Chapters**: Clips from YouTube chapter markers.
4. Pick your **Size & Format** in the second tab:
   - **Aspect Ratio / Frame Size**: Original, `9:16` (Shorts/TikTok/Reels), `1:1` (Square), `4:5`, `16:9`, or **Custom Width × Height**.
   - **Framing Mode**: **Crop & Fill** (drag the crop box live on the video preview to pan!), **Blur Background**, or **Fit (Black Bars)**.
   - **Resolution & Quality**: Source / 1080p / 720p / 480p, Balanced / High / Compact / Instant Lossless Copy.
   - **Max File Size Cap**: Optional 8 MB / 25 MB / 50 MB / Custom MB cap for Discord or upload limits.
5. Open the **Clips** tab, fine-tune any clip on the timeline, and click **Export Selected Clips**.

## Keyboard Shortcuts

- `Space` — Play / Pause
- `Left` / `Right` — Step ±1 second (`Shift` for ±5 seconds)
- `I` / `O` — Set selected clip Start / End to current playhead
- `N` — Add a new clip at current playhead
- `Delete` — Remove selected clip

## Commands

- `npm start` — Launch VidClip Studio
- `npm run setup:ytdlp` — Download or update `bin/yt-dlp.exe`
- `npm run test:core` — Run automated end-to-end verification of FFmpeg, analyzer, and exporter
- `npm run build:win` — Package a standalone portable Windows `.exe` into `dist/`
