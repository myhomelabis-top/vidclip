const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFileSync } = require('child_process');

const WHISPER_DIR = path.join(__dirname, '..', 'bin', 'whisper');
const MODEL_FILENAME = 'ggml-base.en-q5_1.bin';
const MODEL_URL = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/${MODEL_FILENAME}`;
const RELEASE_API = 'https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=5';

function httpsGetJson(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url,
        { headers: { 'User-Agent': 'VidClip-Studio/1.0', Accept: 'application/vnd.github+json' } },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            return reject(new Error(`HTTP ${res.statusCode} fetching ${url}`));
          }
          let body = '';
          res.on('data', (d) => (body += d));
          res.on('end', () => {
            try {
              resolve(JSON.parse(body));
            } catch (err) {
              reject(err);
            }
          });
        }
      )
      .on('error', reject);
  });
}

function downloadFile(url, dest, label = 'file', redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 10) return reject(new Error('Too many redirects'));
    https
      .get(url, { headers: { 'User-Agent': 'VidClip-Studio/1.0' } }, (res) => {
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
          res.resume();
          const next = res.headers.location.startsWith('http')
            ? res.headers.location
            : new URL(res.headers.location, url).href;
          return resolve(downloadFile(next, dest, label, redirects + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} downloading ${label}`));
        }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        const tmp = `${dest}.tmp`;
        const out = fs.createWriteStream(tmp);
        const total = parseInt(res.headers['content-length'] || '0', 10);
        let received = 0;
        let lastLog = 0;

        res.on('data', (chunk) => {
          received += chunk.length;
          const now = Date.now();
          if (total > 0 && now - lastLog > 400) {
            lastLog = now;
            const pct = ((received / total) * 100).toFixed(0);
            console.log(`Downloading ${label}... ${pct}% (${(received / 1048576).toFixed(1)} MB)`);
          }
        });

        res.pipe(out);
        out.on('finish', () => {
          out.close(() => {
            if (fs.existsSync(dest)) fs.unlinkSync(dest);
            fs.renameSync(tmp, dest);
            console.log(`Saved ${label} -> ${dest}`);
            resolve(dest);
          });
        });
        out.on('error', (err) => {
          fs.unlink(tmp, () => {});
          reject(err);
        });
      })
      .on('error', reject);
  });
}

function findFileRecursive(dir, filename) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFileRecursive(full, filename);
      if (found) return found;
    } else if (entry.name.toLowerCase() === filename.toLowerCase()) {
      return full;
    }
  }
  return null;
}

async function setupWhisper() {
  fs.mkdirSync(WHISPER_DIR, { recursive: true });

  let exe = findFileRecursive(WHISPER_DIR, 'whisper-cli.exe');
  if (!exe) {
    console.log('Fetching whisper.cpp release metadata...');
    const releases = await httpsGetJson(RELEASE_API);
    const list = Array.isArray(releases) ? releases : [releases];
    let asset = null;
    for (const rel of list) {
      const assets = rel.assets || [];
      asset =
        assets.find((a) => /^whisper-bin-x64\.zip$/i.test(a.name)) ||
        assets.find((a) => /whisper.*bin.*x64.*\.zip$/i.test(a.name) && !/cublas|cuda|vulkan|sycl/i.test(a.name)) ||
        assets.find((a) => /win.*x64.*\.zip$/i.test(a.name) && !/cublas|cuda|vulkan|sycl/i.test(a.name));
      if (asset) break;
    }
    if (!asset) {
      const names = list.flatMap((r) => (r.assets || []).map((a) => a.name));
      throw new Error(`No Windows x64 zip found. Available: ${names.slice(0, 15).join(', ')}`);
    }
    const zipPath = path.join(WHISPER_DIR, asset.name);
    await downloadFile(asset.browser_download_url, zipPath, asset.name);
    console.log('Extracting whisper-bin-x64.zip...');
    execFileSync('tar', ['-xf', zipPath, '-C', WHISPER_DIR], { stdio: 'inherit', windowsHide: true });
    fs.unlinkSync(zipPath);
    exe = findFileRecursive(WHISPER_DIR, 'whisper-cli.exe');
    if (!exe) throw new Error('whisper-cli.exe not found after extracting archive');
  } else {
    console.log(`whisper-cli.exe already present at ${exe}`);
  }

  const modelPath = path.join(WHISPER_DIR, MODEL_FILENAME);
  if (!fs.existsSync(modelPath)) {
    await downloadFile(MODEL_URL, modelPath, MODEL_FILENAME);
  } else {
    console.log(`Speech model already present at ${modelPath}`);
  }

  return { exePath: exe, modelPath };
}

if (require.main === module) {
  setupWhisper()
    .then((res) => {
      console.log('WHISPER_READY:', JSON.stringify(res));
    })
    .catch((err) => {
      console.error('Setup whisper failed:', err.message);
      process.exit(1);
    });
}

module.exports = { setupWhisper, WHISPER_DIR, MODEL_FILENAME, findFileRecursive };
