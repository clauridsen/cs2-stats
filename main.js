// CS2 Stats – lokal desktop-app
// Henter data fra Leetify Public API og (valgfrit) Steam Web API.
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const updater = require('./updater');

const LEETIFY = 'https://api-public.cs-prod.leetify.com';
const STEAM = 'https://api.steampowered.com';
const DEFAULT_ID = '76561198025881524';
const DEFAULT_FRIENDS = ['76561199611986763'];
const MOCK = process.env.CS2_MOCK === '1' || process.argv.includes('--demo');

// ---------- indstillinger (gemmes lokalt i brugermappen) ----------
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() {
  let s;
  try { s = { friends: [], leetifyKey: '', steamKey: '', ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; }
  catch { s = { friends: MOCK ? DEFAULT_FRIENDS : [], leetifyKey: '', steamKey: '' }; }
  // Opgradering fra 1.0–1.2: dengang blev sidst viste spiller gemt som lastId
  if (!s.myId && s.lastId) s.myId = s.lastId;
  if (!s.myId && MOCK && !process.env.CS2_FRESH) s.myId = DEFAULT_ID;
  return s;
}
function saveSettings(s) {
  const cur = loadSettings();
  const next = { ...cur, ...s };
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(next, null, 2));
  return next;
}

// ---------- HTTP ----------
async function getJSON(url, headers = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'CS2-Stats-Desktop/1.0', ...headers }, signal: ctrl.signal });
    if (!r.ok) {
      const body = await r.text().catch(() => '');
      const e = new Error(`HTTP ${r.status}`);
      e.status = r.status; e.body = body.slice(0, 300);
      throw e;
    }
    return await r.json();
  } finally { clearTimeout(t); }
}
async function getText(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'CS2-Stats-Desktop/1.0' } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

// ---------- ID-opslag ----------
async function resolveId(input, steamKey) {
  const s = String(input || '').trim();
  if (!s) throw new Error('Skriv et Steam ID eller et profil-link.');
  const m = s.match(/(7656119\d{10})/);
  if (m) return m[1];
  let vanity = s;
  const v = s.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  if (v) vanity = v[1];
  if (/^[A-Za-z0-9_-]{2,32}$/.test(vanity)) {
    // Uden API-nøgle: prøv profilens offentlige XML
    try {
      const xml = await getText(`https://steamcommunity.com/id/${encodeURIComponent(vanity)}/?xml=1`);
      const id = xml.match(/<steamID64>(\d{17})<\/steamID64>/);
      if (id) return id[1];
    } catch {}
    if (steamKey) {
      const j = await getJSON(`${STEAM}/ISteamUser/ResolveVanityURL/v1/?key=${steamKey}&vanityurl=${encodeURIComponent(vanity)}`);
      if (j?.response?.success === 1) return j.response.steamid;
    }
  }
  throw new Error('Kunne ikke finde et Steam ID. Brug dit 17-cifrede Steam64 ID (starter med 7656119…) eller linket til din Steam-profil.');
}

async function steamBasic(id) {
  // Navn + avatar uden API-nøgle
  try {
    const xml = await getText(`https://steamcommunity.com/profiles/${id}/?xml=1`);
    const pick = (tag) => { const m = xml.match(new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]></${tag}>`, 's')) || xml.match(new RegExp(`<${tag}>(.*?)</${tag}>`, 's')); return m ? m[1] : null; };
    return { name: pick('steamID'), avatar: pick('avatarFull') || pick('avatarMedium'), privacy: pick('privacyState') };
  } catch { return null; }
}

// Offentlige CS-stats fra Steam-profilens XML (kræver ingen nøgle, men "Spildetaljer" skal være offentlige)
async function steamStatsXml(id) {
  for (const app of ['730', 'CSGO']) {
    try {
      const xml = await getText(`https://steamcommunity.com/profiles/${id}/stats/${app}/?xml=1`);
      const out = {};
      const re = /<(?:APIName|name)>(?:<!\[CDATA\[)?([a-z0-9_]+)(?:\]\]>)?<\/(?:APIName|name)>\s*<value>(\d+)<\/value>/gi;
      let m; while ((m = re.exec(xml))) out[m[1]] = Number(m[2]);
      if (Object.keys(out).length > 5) return out;
    } catch {}
  }
  return null;
}

// ---------- hovedopslag ----------
async function loadAll(input, { friend = false } = {}) {
  const settings = loadSettings();
  if (MOCK) {
    const mock = require('./mock');
    if (friend && String(input).includes('76561199611986763')) return { ok: true, data: mock.buildSteamOnly('76561199611986763'), warnings: [] };
    return { ok: true, data: mock.build(String(input).match(/\d{17}/)?.[0] || DEFAULT_ID), warnings: ['Demo-tilstand: data er opdigtede testdata.'] };
  }
  const steamKey = (settings.steamKey || '').trim();
  const lkey = (settings.leetifyKey || '').trim();
  const lh = lkey ? { _leetify_key: lkey } : {};
  const id = await resolveId(input, steamKey);

  const warnings = [];
  const [profile, matches, basic, steamStats] = await Promise.all([
    getJSON(`${LEETIFY}/v3/profile?steam64_id=${id}`, lh).catch((e) => ({ __error: e })),
    getJSON(`${LEETIFY}/v3/profile/matches?steam64_id=${id}`, lh).catch((e) => ({ __error: e })),
    steamBasic(id),
    steamKey
      ? getJSON(`${STEAM}/ISteamUserStats/GetUserStatsForGame/v2/?appid=730&key=${steamKey}&steamid=${id}`).catch((e) => ({ __error: e }))
      : Promise.resolve(null),
  ]);

  // Ven uden Leetify: brug Steam-tal + fælles kampe (beregnes i brugerfladen)
  if (profile?.__error && profile.__error.status === 404 && friend) {
    let stats = null;
    if (steamStats && !steamStats.__error) { stats = {}; for (const s of steamStats?.playerstats?.stats || []) stats[s.name] = s.value; }
    if (!stats) stats = await steamStatsXml(id);
    let summaries = {};
    if (steamKey) {
      try {
        const j = await getJSON(`${STEAM}/ISteamUser/GetPlayerSummaries/v2/?key=${steamKey}&steamids=${id}`);
        for (const p of j?.response?.players || []) summaries[p.steamid] = { name: p.personaname, avatar: p.avatarmedium || p.avatar, avatarFull: p.avatarfull };
      } catch {}
    }
    return { ok: true, data: { id, profile: null, matches: [], basic, steamStats: stats, summaries, hasSteamKey: !!steamKey, leetifyMissing: true }, warnings: [] };
  }
  if (profile?.__error) {
    const st = profile.__error.status;
    if (st === 404) throw new Error('Leetify har ingen data for denne spiller. Spilleren skal have logget ind på leetify.com med Steam én gang, så Leetify kan begynde at hente kampe.');
    if (st === 429) throw new Error('For mange forespørgsler til Leetify lige nu. Vent et øjeblik, eller indsæt en gratis Leetify API-nøgle under Indstillinger.');
    if (st === 401 || st === 403) throw new Error('Leetify afviste forespørgslen. Tjek din Leetify API-nøgle under Indstillinger.');
    throw new Error(`Kunne ikke hente profil fra Leetify (${profile.__error.message}). Tjek din internetforbindelse.`);
  }
  let matchList = Array.isArray(matches) ? matches : (matches?.matches || matches?.data || []);
  if (matches?.__error) { warnings.push('Kunne ikke hente kamphistorik fra Leetify – kun profiloversigten vises.'); matchList = []; }

  let stats = null;
  if (steamStats && !steamStats.__error) {
    stats = {};
    for (const s of steamStats?.playerstats?.stats || []) stats[s.name] = s.value;
  } else if (!steamKey) {
    stats = await steamStatsXml(id);
  } else if (steamStats?.__error) {
    warnings.push('Steam-statistik (våben) kunne ikke hentes. Under Privatliv på din Steam-profil skal "Spildetaljer" stå til Offentlig.');
  }

  // Navne/avatarer for medspillere (kun med Steam-nøgle)
  let summaries = {};
  if (steamKey && friend) {
    try {
      const j = await getJSON(`${STEAM}/ISteamUser/GetPlayerSummaries/v2/?key=${steamKey}&steamids=${id}`);
      for (const p of j?.response?.players || []) summaries[p.steamid] = { name: p.personaname, avatar: p.avatarmedium || p.avatar, avatarFull: p.avatarfull };
    } catch {}
  } else if (steamKey) {
    const ids = new Set([id]);
    for (const m of matchList) for (const p of m.stats || []) ids.add(p.steam64_id);
    const arr = [...ids];
    for (let i = 0; i < arr.length && i < 500; i += 100) {
      try {
        const j = await getJSON(`${STEAM}/ISteamUser/GetPlayerSummaries/v2/?key=${steamKey}&steamids=${arr.slice(i, i + 100).join(',')}`);
        for (const p of j?.response?.players || []) summaries[p.steamid] = { name: p.personaname, avatar: p.avatarmedium || p.avatar, avatarFull: p.avatarfull };
      } catch {}
    }
  }

  return { ok: true, data: { id, profile, matches: matchList, basic, steamStats: stats, summaries, hasSteamKey: !!steamKey }, warnings };
}

// ---------- vindue ----------
function createWindow() {
  const win = new BrowserWindow({
    width: 1320, height: 900, minWidth: 980, minHeight: 640,
    backgroundColor: '#0b0d12', title: 'CS2 Stats', autoHideMenuBar: true,
    icon: path.join(__dirname, 'renderer', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  if (process.env.CS2_SHOTS) require('./dev-shots')(win, process.env.CS2_SHOTS);
  // Links åbnes i din almindelige browser – aldrig inde i appen
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
}

ipcMain.handle('settings:get', () => loadSettings());
ipcMain.handle('settings:set', (_e, s) => {
  const upd = {};
  if ('leetifyKey' in s) upd.leetifyKey = String(s.leetifyKey || '');
  if ('steamKey' in s) upd.steamKey = String(s.steamKey || '');
  if ('myId' in s && /^7656119\d{10}$/.test(String(s.myId))) upd.myId = String(s.myId);
  return saveSettings(upd);
});
ipcMain.handle('friends:set', (_e, list) => saveSettings({ friends: (Array.isArray(list) ? list : []).filter((x) => /^7656119\d{10}$/.test(x)).slice(0, 8) }).friends);
ipcMain.handle('friend:load', async (_e, input) => {
  try { return await loadAll(input, { friend: true }); }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
});
ipcMain.handle('stats:load', async (_e, input) => {
  try { return await loadAll(input); }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
});
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('update:check', async () => {
  try { return await updater.check(); }
  catch (e) { return { ok: false, error: e.message || String(e) }; }
});
ipcMain.handle('update:install', (e) => updater.downloadAndInstall((p) => { if (!e.sender.isDestroyed()) e.sender.send('update:progress', p); }));
ipcMain.handle('open:external', (_e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
