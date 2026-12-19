const fs = require('fs');
const path = require('path');
const https = require('https');

const BIN_DIR = path.join(__dirname, '..', 'bin');
const TARGET = path.join(BIN_DIR, process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
const DOWNLOAD_URL =
  process.platform === 'win32'
    ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
    : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';

function downloadFile(url, dest, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 8) {
      return reject(new Error('Too many redirects while downloading yt-dlp'));
    }

    https
      .get(
        url,
        {
          headers: { 'User-Agent': 'VidClip-Studio/1.0' },
        },
        (res) => {
          if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
            res.resume();
            return resolve(downloadFile(res.headers.location, dest, redirectCount + 1));
          }
          if (res.statusCode !== 200) {
            res.resume();
            return reject(new Error(`HTTP ${res.statusCode} downloading yt-dlp`));
          }

          fs.mkdirSync(path.dirname(dest), { recursive: true });
          const tempPath = `${dest}.tmp`;
          const file = fs.createWriteStream(tempPath);
          const total = parseInt(res.headers['content-length'] || '0', 10);
          let received = 0;

          res.on('data', (chunk) => {
            received += chunk.length;
            if (total > 0) {
              const pct = ((received / total) * 100).toFixed(1);
              process.stdout.write(`\rDownloading yt-dlp... ${pct}% (${(received / 1048576).toFixed(1)} MB)`);
            }
          });

          res.pipe(file);

          file.on('finish', () => {
            file.close(() => {
              try {
                if (fs.existsSync(dest)) fs.unlinkSync(dest);
                fs.renameSync(tempPath, dest);
                if (process.platform !== 'win32') {
                  fs.chmodSync(dest, 0o755);
                }
                console.log(`\nSaved yt-dlp to ${dest}`);
                resolve(dest);
              } catch (err) {
                reject(err);
              }
            });
          });

          file.on('error', (err) => {
            fs.unlink(tempPath, () => {});
            reject(err);
          });
        }
      )
      .on('error', reject);
  });
}

if (require.main === module) {
  downloadFile(DOWNLOAD_URL, TARGET).catch((err) => {
    console.error('Failed to download yt-dlp:', err.message);
    process.exit(1);
  });
}

module.exports = { downloadFile, TARGET, DOWNLOAD_URL };
