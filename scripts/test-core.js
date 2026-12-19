const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const binaries = require('../src/main/services/binaries');
const downloader = require('../src/main/services/downloader');
const analyzer = require('../src/main/services/analyzer');
const clipper = require('../src/main/services/clipper');
const captions = require('../src/main/services/captions');

async function main() {
  console.log('=== VidClip Studio Core Verification ===');

  const status = await binaries.getBinaryStatus();
  console.log('FFmpeg:', status.ffmpeg.ok ? status.ffmpeg.version : 'MISSING');
  console.log('FFprobe:', status.ffprobe.ok ? status.ffprobe.version : 'MISSING');
  console.log('yt-dlp:', status.ytDlp.ok ? status.ytDlp.version : 'MISSING');

  if (!status.ffmpeg.ok || !status.ffprobe.ok) {
    throw new Error('FFmpeg / FFprobe binaries are not ready!');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vidclip-test-'));
  const sampleVideo = path.join(tmpDir, 'sample_input.mp4');
  const outDir = path.join(tmpDir, 'clips');

  console.log('\n1) Generating synthetic 95s test video with 2 hype bursts...');
  const audioExpr =
    "0.04*sin(2*PI*220*t)*(1-between(t,44,46)-between(t,82,84)) + 0.75*sin(2*PI*440*t)*between(t,18,26) + 0.85*sin(2*PI*520*t)*between(t,62,72)";

  execFileSync(
    status.ffmpeg.path,
    [
      '-y',
      '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=24:duration=95',
      '-f', 'lavfi', '-i', `aevalsrc='${audioExpr}':s=44100:d=95`,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '30', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '96k',
      sampleVideo,
    ],
    { stdio: 'pipe', windowsHide: true }
  );

  const probe = await downloader.probeLocalFile(sampleVideo);
  console.log(`   Probed: ${probe.width}x${probe.height}, ${probe.duration.toFixed(1)}s, fps=${probe.fps}`);

  console.log('\n2) Running non-AI audio energy & silence analyzer...');
  const energy = await analyzer.analyzeAudioEnergy(sampleVideo, probe.duration);
  console.log(`   Bins: ${energy.bins.length}, Silences found: ${energy.silences.length}, hasAudio: ${energy.hasAudioData}`);

  console.log('\n3) Generating 30s-60s clips (Audio Peaks mode)...');
  const autoClips = analyzer.generateClips({
    mode: 'audio',
    duration: probe.duration,
    minDuration: 30,
    maxDuration: 60,
    targetDuration: 35,
    maxClips: 2,
    snapToSilence: true,
    energyProfile: energy,
  });
  console.log('   Generated clips:', autoClips.map((c) => `${c.name}: ${c.start}s-${c.end}s (${c.duration}s, score=${c.score})`));
  if (autoClips.length < 2) throw new Error('Expected 2 auto clips from 95s video');

  console.log('\n4) Generating Even Split clips (30s)...');
  const evenClips = analyzer.generateClips({
    mode: 'even',
    duration: probe.duration,
    minDuration: 25,
    maxDuration: 40,
    targetDuration: 30,
    maxClips: 0,
    snapToSilence: true,
    energyProfile: energy,
  });
  console.log('   Even clips:', evenClips.map((c) => `${c.name}: ${c.start}s-${c.end}s (${c.duration}s)`));
  if (evenClips.length < 3) throw new Error('Expected 3 even-split clips');

  console.log('\n5) Testing VTT/SRT caption parser, rolling dedup & 3-word Shorts chunker...');
  const sampleVtt = `WEBVTT

00:00:10.000 --> 00:00:14.000
Welcome to VidClip Studio this is a test

00:00:14.000 --> 00:00:14.030
Welcome to VidClip Studio this is a test
and watch this huge play right now

00:00:14.030 --> 00:00:20.000
Welcome to VidClip Studio this is a test
and watch this huge play right now

00:00:46.000 --> 00:00:54.000
Second hype moment with styled boxed captions
`;
  const parsedCues = captions.parseSubtitleText(sampleVtt);
  const chunkedCues = captions.rechunkCues(parsedCues, 3);
  console.log(`   Parsed ${parsedCues.length} deduplicated cues -> ${chunkedCues.length} short-form chunks`);
  if (parsedCues.length !== 3) throw new Error(`Expected 3 deduped cues, got ${parsedCues.length}`);
  if (chunkedCues.length < 6) throw new Error(`Expected >=6 rechunked 3-word cues, got ${chunkedCues.length}`);

  console.log('\n6) Exporting Clip 1 as 9:16 Vertical (720x1280) Crop + 8MB cap + Karaoke ASS Captions...');
  const res1 = await clipper.exportClipBatch({
    videoPath: sampleVideo,
    clips: [autoClips[0]],
    captions: parsedCues,
    sourceWidth: probe.width,
    sourceHeight: probe.height,
    settings: {
      aspectRatio: '9:16',
      fitMode: 'crop',
      panX: 0.5,
      panY: 0.5,
      resolution: '720p',
      quality: 'balanced',
      targetSizeMB: 8,
      normalizeAudio: true,
      fadeEffects: true,
      burnSubtitles: true,
      captionStyle: {
        preset: 'karaoke',
        fontFamily: 'Impact',
        fontSize: 56,
        textColor: '#ffffff',
        highlightColor: '#facc15',
        position: 'lower',
        maxWords: 3,
        uppercase: true,
        karaoke: true,
      },
    },
    outputDir: outDir,
  });
  if (!res1.results[0].ok) throw new Error(res1.results[0].error);
  const p1 = await downloader.probeLocalFile(res1.results[0].outputPath);
  console.log(`   Exported 9:16 Crop + Captions: ${p1.width}x${p1.height}, ${p1.duration.toFixed(1)}s, ${(p1.sizeBytes / 1048576).toFixed(2)} MB`);
  if (p1.width !== 720 || p1.height !== 1280) throw new Error(`Expected 720x1280, got ${p1.width}x${p1.height}`);

  console.log('\n7) Exporting Clip 2 as Custom 500x500 Blur BG + Boxed Clean Captions...');
  const res2 = await clipper.exportClipBatch({
    videoPath: sampleVideo,
    clips: [autoClips[1]],
    captions: parsedCues,
    sourceWidth: probe.width,
    sourceHeight: probe.height,
    settings: {
      aspectRatio: 'custom',
      customWidth: 500,
      customHeight: 500,
      fitMode: 'blur',
      resolution: 'source',
      quality: 'balanced',
      targetSizeMB: 0,
      burnSubtitles: true,
      captionStyle: {
        preset: 'boxed',
        fontFamily: 'Segoe UI',
        fontSize: 44,
        textColor: '#ffffff',
        position: 'bottom',
        maxWords: 4,
        boxBackground: true,
      },
    },
    outputDir: outDir,
  });
  if (!res2.results[0].ok) throw new Error(res2.results[0].error);
  const p2 = await downloader.probeLocalFile(res2.results[0].outputPath);
  console.log(`   Exported Custom 500x500 Blur BG + Captions: ${p2.width}x${p2.height}, ${p2.duration.toFixed(1)}s, ${(p2.sizeBytes / 1048576).toFixed(2)} MB`);
  if (p2.width !== 500 || p2.height !== 500) throw new Error(`Expected 500x500, got ${p2.width}x${p2.height}`);

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('\nALL CORE VERIFICATION TESTS PASSED!');
}

main().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
