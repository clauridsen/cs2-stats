const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const STEAM_ID = /^7656119\d{10}$/;
const MAX_FRIENDS = 8;
const DEFAULTS = { myId: null, friends: [], leetifyKey: '', steamKey: '' };

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');

function readSettings() {
  let stored = {};
  try {
    stored = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
  } catch {
    // First run or unreadable file: start from the defaults.
  }
  const settings = { ...DEFAULTS, ...stored };
  // Versions before 1.3 stored the last viewed player as "lastId".
  if (!settings.myId && settings.lastId) settings.myId = settings.lastId;
  return settings;
}

function writeSettings(changes) {
  const settings = { ...readSettings(), ...changes };
  fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
  fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  return settings;
}

/** Applies only the known, valid fields from the renderer. */
function updateSettings(input = {}) {
  const changes = {};
  if ('leetifyKey' in input) changes.leetifyKey = String(input.leetifyKey || '').trim();
  if ('steamKey' in input) changes.steamKey = String(input.steamKey || '').trim();
  if ('myId' in input && STEAM_ID.test(String(input.myId))) changes.myId = String(input.myId);
  return writeSettings(changes);
}

function updateFriends(ids) {
  const friends = (Array.isArray(ids) ? ids : [])
    .filter((id) => STEAM_ID.test(id))
    .slice(0, MAX_FRIENDS);
  return writeSettings({ friends }).friends;
}

module.exports = { readSettings, updateSettings, updateFriends };
