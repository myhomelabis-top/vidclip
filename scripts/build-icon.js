const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const { getFfmpegPath } = require('../src/main/services/binaries');

function buildIco() {
  const rootDir = path.join(__dirname, '..');
  const srcPng = path.join(rootDir, 'icon.png');
  const outIco = path.join(rootDir, 'assets', 'icon.ico');
  if (!fs.existsSync(srcPng)) {
    throw new Error(`Source icon not found at ${srcPng}`);
  }
  const ffmpeg = getFfmpegPath();
  const sizes = [16, 32, 48, 64, 128, 256];
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vidclip-ico-'));
  try {
    const pngBuffers = sizes.map((sz) => {
      const outPng = path.join(tmpDir, `icon_${sz}.png`);
      execFileSync(
        ffmpeg,
        [
          '-y',
          '-v', 'error',
          '-i', srcPng,
          '-vf', `scale=${sz}:${sz}:force_original_aspect_ratio=decrease,pad=${sz}:${sz}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
          '-frames:v', '1',
          outPng,
        ],
        { windowsHide: true }
      );
      return { size: sz, data: fs.readFileSync(outPng) };
    });
    const header = Buffer.alloc(6);
    header.writeUInt16LE(0, 0);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(pngBuffers.length, 4);
    let offset = 6 + pngBuffers.length * 16;
    const entries = [];

    for (const img of pngBuffers) {
      const entry = Buffer.alloc(16);
      entry.writeUInt8(img.size >= 256 ? 0 : img.size, 0);
      entry.writeUInt8(img.size >= 256 ? 0 : img.size, 1);
      entry.writeUInt8(0, 2);
      entry.writeUInt8(0, 3);
      entry.writeUInt16LE(1, 4);
      entry.writeUInt16LE(32, 6);
      entry.writeUInt32LE(img.data.length, 8);
      entry.writeUInt32LE(offset, 12);
      entries.push(entry);
      offset += img.data.length;
    }
    fs.mkdirSync(path.dirname(outIco), { recursive: true });
    const ico = Buffer.concat([header, ...entries, ...pngBuffers.map((p) => p.data)]);
    fs.writeFileSync(outIco, ico);
    console.log(`Built ${outIco} (${ico.length} bytes, sizes: ${sizes.join(', ')}px)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
buildIco();