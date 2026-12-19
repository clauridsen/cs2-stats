const { getJson } = require('./http');
const { readSettings } = require('./settings');
const {
  resolveSteamId,
  fetchProfileBasics,
  fetchGameStats,
  fetchPlayerSummaries,
} = require('./steam');

const LEETIFY_API = 'https://api-public.cs-prod.leetify.com';

const LEETIFY_ERRORS = {
  404: 'Leetify har ingen data for denne spiller. Spilleren skal have logget ind på leetify.com med Steam én gang, så Leetify kan begynde at hente kampe.',
  429: 'For mange forespørgsler til Leetify lige nu. Vent et øjeblik, eller indsæt en gratis Leetify API-nøgle under Indstillinger.',
  401: 'Leetify afviste forespørgslen. Tjek din Leetify API-nøgle under Indstillinger.',
  403: 'Leetify afviste forespørgslen. Tjek din Leetify API-nøgle under Indstillinger.',
};

/** Resolves to { value } or { error } so parallel requests can fail independently. */
const settle = (promise) =>
  promise.then(
    (value) => ({ value }),
    (error) => ({ error }),
  );

function leetify(path, steamId, apiKey) {
  const headers = apiKey ? { _leetify_key: apiKey } : {};
  return getJson(`${LEETIFY_API}${path}?steam64_id=${steamId}`, headers);
}

/**
 * Collects everything the UI needs for one player.
 * Friends without a Leetify profile are returned with `leetifyMissing` so the UI can
 * compare them using Steam stats and the matches they share with the user.
 */
async function loadPlayerData(input, { isFriend = false } = {}) {
  const { steamKey, leetifyKey } = readSettings();
  const steamId = await resolveSteamId(input, steamKey);

  const [profile, matches, basic, steamStats] = await Promise.all([
    settle(leetify('/v3/profile', steamId, leetifyKey)),
    settle(leetify('/v3/profile/matches', steamId, leetifyKey)),
    fetchProfileBasics(steamId),
    fetchGameStats(steamId, steamKey),
  ]);

  if (profile.error) {
    const status = profile.error.status;
    if (status === 404 && isFriend) {
      return {
        id: steamId,
        profile: null,
        matches: [],
        basic,
        steamStats,
        summaries: steamKey ? await fetchPlayerSummaries([steamId], steamKey) : {},
        leetifyMissing: true,
        warnings: [],
      };
    }
    throw new Error(
      LEETIFY_ERRORS[status] ||
        `Kunne ikke hente profil fra Leetify (${profile.error.message}). Tjek din internetforbindelse.`,
    );
  }

  const warnings = [];
  let matchList = [];
  if (matches.error) {
    warnings.push('Kunne ikke hente kamphistorik fra Leetify – kun profiloversigten vises.');
  } else {
    const body = matches.value;
    matchList = Array.isArray(body) ? body : body?.matches || body?.data || [];
  }
  if (!steamStats && steamKey) {
    warnings.push(
      'Steam-statistik (våben) kunne ikke hentes. Under Privatliv på din Steam-profil skal "Spildetaljer" stå til Offentlig.',
    );
  }

  let summaries = {};
  if (steamKey) {
    const ids = isFriend
      ? [steamId]
      : [steamId, ...matchList.flatMap((m) => (m.stats || []).map((p) => p.steam64_id))];
    summaries = await fetchPlayerSummaries(ids, steamKey);
  }

  return {
    id: steamId,
    profile: profile.value,
    matches: matchList,
    basic,
    steamStats,
    summaries,
    warnings,
  };
}

module.exports = { loadPlayerData };
