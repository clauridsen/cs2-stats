// Opdateringer via GitHub Releases (offentligt repo, ingen login)
// 1) Spørger GitHub om seneste udgivelse  2) sammenligner med app-versionen
// 3) henter installationsfilen, tjekker størrelse og SHA-256  4) kører den stille og genstarter appen
const { app, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');

const REPO = 'clauridsen/cs2-stats';
const LATEST = `https://api.github.com/repos/${REPO}/releases/latest`;
const DOWNLOAD_PREFIX = `https://github.com/${REPO}/releases/download/`;
const ASSET_RE = /^CS2-Stats-Setup-[\d.]+\.exe$/i;
const MOCK = process.env.CS2_MOCK === '1';

const parts = (v) => String(v).replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map((n) => parseInt(n, 10) || 0);
function newer(a, b) { // er a nyere end b?
  const x = parts(a), y = parts(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

let lastInfo = null;
let busy = false;

async function check() {
  const current = app.getVersion();
  if (MOCK) {
    lastInfo = process.env.CS2_MOCK_UPDATE === '1'
      ? { current, latest: '9.9.9', available: true, notes: '## Nyt i 9.9.9\n- Demo af opdatering\n- Endnu en forbedring', url: 'https://github.com/' + REPO + '/releases', asset: { name: 'CS2-Stats-Setup-9.9.9.exe', size: 1000, url: DOWNLOAD_PREFIX + 'v9.9.9/CS2-Stats-Setup-9.9.9.exe' } }
      : { current, latest: current, available: false };
    return { ok: true, ...lastInfo };
  }
  const r = await fetch(LATEST, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CS2-Stats-Desktop' } });
  if (r.status === 404) return { ok: true, current, latest: null, available: false, note: 'Der blev ikke fundet nogen udgivelser på GitHub. Prøv igen senere.' };
  if (r.status === 403 || r.status === 429) throw new Error('GitHub begrænser antallet af opslag lige nu. Prøv igen om lidt.');
  if (!r.ok) throw new Error(`GitHub svarede med fejl ${r.status}.`);
  const j = await r.json();
  const latest = String(j.tag_name || '').replace(/^v/i, '');
  const a = (j.assets || []).find((x) => ASSET_RE.test(x.name));
  const asset = a && String(a.browser_download_url).startsWith(DOWNLOAD_PREFIX)
    ? { name: a.name, size: a.size, url: a.browser_download_url, digest: a.digest || null }
    : null;
  lastInfo = { current, latest, available: !!asset && newer(latest, current), notes: String(j.body || '').slice(0, 4000), url: j.html_url, asset };
  return { ok: true, ...lastInfo };
}

async function downloadAndInstall(send) {
  if (busy) return { ok: false, error: 'En opdatering er allerede i gang.' };
  const info = lastInfo;
  if (!info?.available || !info.asset) return { ok: false, error: 'Der er ingen opdatering at installere.' };
  if (process.platform !== 'win32' && !MOCK) { shell.openExternal(info.url); return { ok: true, opened: true }; }
  busy = true;
  try {
    if (MOCK) { // demo: falsk fremdrift
      for (let p = 0; p <= 100; p += 20) { send({ phase: 'download', percent: p }); await new Promise((r) => setTimeout(r, 120)); }
      send({ phase: 'install' });
      return { ok: true, demo: true };
    }
    const dir = path.join(os.tmpdir(), 'cs2-stats-update');
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) { try { fs.unlinkSync(path.join(dir, f)); } catch {} }
    const file = path.join(dir, info.asset.name);

    const r = await fetch(info.asset.url, { headers: { 'User-Agent': 'CS2-Stats-Desktop' }, redirect: 'follow' });
    if (!r.ok || !r.body) throw new Error(`Kunne ikke hente opdateringen (fejl ${r.status}).`);
    const total = Number(r.headers.get('content-length')) || info.asset.size || 0;
    const hash = crypto.createHash('sha256');
    const out = fs.createWriteStream(file);
    let got = 0, lastPct = -1;
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value); got += value.length;
      if (!out.write(Buffer.from(value))) await new Promise((res) => out.once('drain', res));
      const pct = total ? Math.floor((got / total) * 100) : 0;
      if (pct !== lastPct) { lastPct = pct; send({ phase: 'download', percent: pct }); }
    }
    await new Promise((res, rej) => out.end((e) => (e ? rej(e) : res())));

    // Kontrol: størrelse og SHA-256 (GitHub angiver checksum for filer i udgivelser)
    if (info.asset.size && got !== info.asset.size) throw new Error('Filen blev ikke hentet helt. Prøv igen.');
    const sha = hash.digest('hex');
    if (info.asset.digest && /^sha256:/i.test(info.asset.digest) && info.asset.digest.slice(7).toLowerCase() !== sha) {
      fs.unlinkSync(file);
      throw new Error('Den hentede fil matcher ikke GitHubs checksum og er slettet.');
    }

    send({ phase: 'install' });
    // "start" bruger Windows' ShellExecute, så UAC-prompten virker ved installation i Program Files.
    // /S = stille installation, /RELAUNCH = start appen igen bagefter.
    spawn('cmd.exe', ['/d', '/c', `start "" "${file}" /S /RELAUNCH`], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true, windowsHide: true }).unref();
    setTimeout(() => app.quit(), 800);
    return { ok: true };
  } catch (e) {
    busy = false;
    return { ok: false, error: e.message || String(e) };
  }
}

module.exports = { check, downloadAndInstall, newer };
