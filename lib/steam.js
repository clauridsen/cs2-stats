const { getJson, getText } = require('./http');

const STEAM_API = 'https://api.steampowered.com';
const COMMUNITY = 'https://steamcommunity.com';
const CS2_APP_ID = 730;
const SUMMARIES_PER_REQUEST = 100;
const MAX_SUMMARIES = 500;

const STEAM_ID_IN_TEXT = /(7656119\d{10})/;
const VANITY_NAME = /^[A-Za-z0-9_-]{2,32}$/;

/** Reads a tag from Steam's community XML, with or without CDATA. */
function xmlValue(xml, tag) {
  const match =
    xml.match(new RegExp(`<${tag}><!\\[CDATA\\[(.*?)\\]\\]></${tag}>`, 's')) ||
    xml.match(new RegExp(`<${tag}>(.*?)</${tag}>`, 's'));
  return match ? match[1] : null;
}

/**
 * Accepts a SteamID64, a profile URL or a custom URL name and returns the SteamID64.
 * Custom names are resolved through the public profile XML, or the Web API if a key is set.
 */
async function resolveSteamId(input, apiKey) {
  const text = String(input || '').trim();
  if (!text) throw new Error('Skriv et Steam ID eller et profil-link.');

  const direct = text.match(STEAM_ID_IN_TEXT);
  if (direct) return direct[1];

  const vanity = text.match(/steamcommunity\.com\/id\/([^/?#]+)/i)?.[1] ?? text;
  if (VANITY_NAME.test(vanity)) {
    try {
      const xml = await getText(`${COMMUNITY}/id/${encodeURIComponent(vanity)}/?xml=1`);
      const id = xmlValue(xml, 'steamID64');
      if (id) return id;
    } catch {
      // Fall through to the Web API.
    }
    if (apiKey) {
      const url = `${STEAM_API}/ISteamUser/ResolveVanityURL/v1/?key=${apiKey}&vanityurl=${encodeURIComponent(vanity)}`;
      const { response } = await getJson(url);
      if (response?.success === 1) return response.steamid;
    }
  }

  throw new Error(
    'Kunne ikke finde et Steam ID. Brug dit 17-cifrede Steam64 ID (starter med 7656119…) eller linket til din Steam-profil.',
  );
}

/** Name and avatar from the public profile; works without an API key. */
async function fetchProfileBasics(steamId) {
  try {
    const xml = await getText(`${COMMUNITY}/profiles/${steamId}/?xml=1`);
    return {
      name: xmlValue(xml, 'steamID'),
      avatar: xmlValue(xml, 'avatarFull') || xmlValue(xml, 'avatarMedium'),
    };
  } catch {
    return null;
  }
}

/** CS2 lifetime stats as a flat { name: value } object, or null if unavailable. */
async function fetchGameStats(steamId, apiKey) {
  if (apiKey) {
    try {
      const url = `${STEAM_API}/ISteamUserStats/GetUserStatsForGame/v2/?appid=${CS2_APP_ID}&key=${apiKey}&steamid=${steamId}`;
      const { playerstats } = await getJson(url);
      return Object.fromEntries((playerstats?.stats || []).map((s) => [s.name, s.value]));
    } catch {
      // Fall back to the public stats page below.
    }
  }

  // The public stats page needs no key, but "Game details" must be public.
  for (const game of [CS2_APP_ID, 'CSGO']) {
    try {
      const xml = await getText(`${COMMUNITY}/profiles/${steamId}/stats/${game}/?xml=1`);
      const stats = {};
      const pattern =
        /<(?:APIName|name)>(?:<!\[CDATA\[)?([a-z0-9_]+)(?:\]\]>)?<\/(?:APIName|name)>\s*<value>(\d+)<\/value>/gi;
      for (const [, name, value] of xml.matchAll(pattern)) stats[name] = Number(value);
      if (Object.keys(stats).length > 5) return stats;
    } catch {
      // Try the next page.
    }
  }
  return null;
}

/** Names and avatars for up to MAX_SUMMARIES players, keyed by SteamID64. */
async function fetchPlayerSummaries(steamIds, apiKey) {
  const ids = [...new Set(steamIds)].slice(0, MAX_SUMMARIES);
  const summaries = {};
  for (let i = 0; i < ids.length; i += SUMMARIES_PER_REQUEST) {
    const batch = ids.slice(i, i + SUMMARIES_PER_REQUEST).join(',');
    try {
      const { response } = await getJson(
        `${STEAM_API}/ISteamUser/GetPlayerSummaries/v2/?key=${apiKey}&steamids=${batch}`,
      );
      for (const p of response?.players || []) {
        summaries[p.steamid] = {
          name: p.personaname,
          avatar: p.avatarmedium || p.avatar,
          avatarFull: p.avatarfull,
        };
      }
    } catch {
      // Names fall back to the ones in the match data.
    }
  }
  return summaries;
}

module.exports = { resolveSteamId, fetchProfileBasics, fetchGameStats, fetchPlayerSummaries };
