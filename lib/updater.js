// Updates are published as GitHub Releases by .github/workflows/release.yml.
// The app downloads the installer, verifies it and runs it silently.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { Readable, Transform } = require('stream');
const { pipeline } = require('stream/promises');
const { app, shell } = require('electron');
const { USER_AGENT } = require('./http');

const REPO = 'clauridsen/cs2-stats';
const LATEST_RELEASE_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const DOWNLOAD_PREFIX = `https://github.com/${REPO}/releases/download/`;
const INSTALLER_NAME = /^CS2-Stats-Setup-[\d.]+\.exe$/i;
const MAX_NOTES_LENGTH = 4000;

let latestRelease = null;
let installing = false;

const versionParts = (version) =>
  String(version)
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .slice(0, 3)
    .map((n) => parseInt(n, 10) || 0);

/** True if version a is newer than version b (major.minor.patch). */
function isNewer(a, b) {
  const [x, y] = [versionParts(a), versionParts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

async function checkForUpdate() {
  const current = app.getVersion();
  const response = await fetch(LATEST_RELEASE_URL, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': USER_AGENT },
  });
  if (response.status === 404) {
    return {
      current,
      available: false,
      note: 'Der blev ikke fundet nogen udgivelser på GitHub. Prøv igen senere.',
    };
  }
  if (response.status === 403 || response.status === 429) {
    throw new Error('GitHub begrænser antallet af opslag lige nu. Prøv igen om lidt.');
  }
  if (!response.ok) throw new Error(`GitHub svarede med fejl ${response.status}.`);

  const release = await response.json();
  const latest = String(release.tag_name || '').replace(/^v/i, '');
  const asset = (release.assets || []).find(
    (a) => INSTALLER_NAME.test(a.name) && a.browser_download_url.startsWith(DOWNLOAD_PREFIX),
  );

  latestRelease = {
    current,
    latest,
    available: Boolean(asset) && isNewer(latest, current),
    notes: String(release.body || '').slice(0, MAX_NOTES_LENGTH),
    url: release.html_url,
    installer: asset && {
      name: asset.name,
      size: asset.size,
      url: asset.browser_download_url,
      sha256: /^sha256:/i.test(asset.digest || '') ? asset.digest.slice(7).toLowerCase() : null,
    },
  };
  return latestRelease;
}

/** Downloads to the temp folder while hashing and reporting progress (0–100). */
async function download(installer, onProgress) {
  const dir = path.join(os.tmpdir(), 'cs2-stats-update');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, installer.name);

  const response = await fetch(installer.url, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok || !response.body) {
    throw new Error(`Kunne ikke hente opdateringen (fejl ${response.status}).`);
  }

  const total = Number(response.headers.get('content-length')) || installer.size || 0;
  const hash = crypto.createHash('sha256');
  let received = 0;
  let lastPercent = -1;
  const track = new Transform({
    transform(chunk, _encoding, callback) {
      hash.update(chunk);
      received += chunk.length;
      const percent = total ? Math.floor((received / total) * 100) : 0;
      if (percent !== lastPercent) {
        lastPercent = percent;
        onProgress({ phase: 'download', percent });
      }
      callback(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(response.body), track, fs.createWriteStream(file));

  if (installer.size && received !== installer.size) {
    throw new Error('Filen blev ikke hentet helt. Prøv igen.');
  }
  if (installer.sha256 && hash.digest('hex') !== installer.sha256) {
    fs.rmSync(file, { force: true });
    throw new Error('Den hentede fil matcher ikke GitHubs checksum og er slettet.');
  }
  return file;
}

/** Runs the installer silently and quits; the installer restarts the app (/RELAUNCH). */
function runInstaller(file) {
  // `start` goes through ShellExecute, so the UAC prompt works for Program Files installs.
  spawn('cmd.exe', ['/d', '/c', `start "" "${file}" /S /RELAUNCH`], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    windowsVerbatimArguments: true,
  }).unref();
  setTimeout(() => app.quit(), 800);
}

async function downloadAndInstall(onProgress) {
  const release = latestRelease;
  if (installing) return { ok: false, error: 'En opdatering er allerede i gang.' };
  if (!release?.available) return { ok: false, error: 'Der er ingen opdatering at installere.' };

  if (process.platform !== 'win32') {
    shell.openExternal(release.url);
    return { ok: true, opened: true };
  }

  installing = true;
  try {
    const file = await download(release.installer, onProgress);
    onProgress({ phase: 'install' });
    runInstaller(file);
    return { ok: true };
  } catch (error) {
    installing = false;
    return { ok: false, error: error.message || String(error) };
  }
}

module.exports = { checkForUpdate, downloadAndInstall, isNewer };
