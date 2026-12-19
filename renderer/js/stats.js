import { isNumber, mean, toPercent } from './format.js';

/**
 * Leetify returns ratings either as fractions (0.034) or as display values (+3.4).
 * Returns the factor that converts a match list's ratings to display values.
 */
export function detectRatingScale(rawMatches = []) {
  const ratings = rawMatches
    .flatMap((match) => (match.stats || []).map((p) => p.leetify_rating))
    .filter(isNumber);
  return ratings.length && Math.max(...ratings.map(Math.abs)) <= 1 ? 100 : 1;
}

/** Profile-level relative ratings (opening, clutch, CT/T) use the same 0.034 = +3.4 convention. */
export const relativeRating = (value) =>
  value == null ? NaN : Math.abs(value) < 1 ? value * 100 : value;

export const scaledRating = (value, scale) =>
  isNumber(value) ? (scale === 100 && Math.abs(value) < 1 ? value * 100 : value) : NaN;

export const killDeathRatio = (kills, deaths) => (deaths ? kills / deaths : kills);

/** Leetify calls Time to Damage "reaction_time": seconds per match, milliseconds on the profile. */
export const toMilliseconds = (value) =>
  isNumber(value) && value > 0 ? (value < 10 ? value * 1000 : value) : NaN;

function outcomeOf(teamScore, enemyScore) {
  if (teamScore > enemyScore) return 'win';
  if (teamScore < enemyScore) return 'loss';
  return 'tie';
}

/** Converts raw Leetify matches to the point of view of one player, newest first. */
export function processMatches(rawMatches = [], steamId, ratingScale) {
  return rawMatches
    .map((match) => {
      const lineup = match.stats || [];
      const player = lineup.find((p) => p.steam64_id === steamId);
      if (!player) return null;

      const team = player.initial_team_number;
      const scores = match.team_scores || [];
      const teamScore = scores.find((s) => s.team_number === team)?.score ?? player.rounds_won ?? 0;
      const enemyScore =
        scores.find((s) => s.team_number !== team)?.score ?? player.rounds_lost ?? 0;
      const rounds = player.rounds_count || teamScore + enemyScore || 1;
      const kills = player.total_kills || 0;

      return {
        raw: match,
        id: match.id,
        date: new Date(match.finished_at),
        map: match.map_name,
        source: match.data_source,
        player,
        teammates: lineup.filter((p) => p.initial_team_number === team && p.steam64_id !== steamId),
        opponents: lineup.filter((p) => p.initial_team_number !== team),
        teamScore,
        enemyScore,
        rounds,
        outcome: outcomeOf(teamScore, enemyScore),
        kills,
        deaths: player.total_deaths || 0,
        assists: player.total_assists || 0,
        adr: player.total_damage != null ? player.total_damage / rounds : player.dpr || 0,
        headshotPercent: kills ? ((player.total_hs_kills || 0) / kills) * 100 : 0,
        rating: isNumber(player.leetify_rating) ? player.leetify_rating * ratingScale : NaN,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.date - a.date);
}

export function filterMatches(matches, { source, map, limit }, { ignoreMap = false } = {}) {
  let result = matches;
  if (source !== 'all') result = result.filter((m) => m.source === source);
  if (!ignoreMap && map !== 'all') result = result.filter((m) => m.map === map);
  if (limit !== 'all') result = result.slice(0, Number(limit));
  return result;
}

export function summarize(matches) {
  const sum = {
    matches: matches.length,
    wins: 0,
    losses: 0,
    ties: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    rounds: 0,
    damage: 0,
    headshotKills: 0,
    mvps: 0,
    multiKills: { 2: 0, 3: 0, 4: 0, 5: 0 },
  };
  const ratings = [];

  for (const m of matches) {
    if (m.outcome === 'win') sum.wins++;
    else if (m.outcome === 'loss') sum.losses++;
    else sum.ties++;
    sum.kills += m.kills;
    sum.deaths += m.deaths;
    sum.assists += m.assists;
    sum.rounds += m.rounds;
    sum.damage += m.player.total_damage ?? m.adr * m.rounds;
    sum.headshotKills += m.player.total_hs_kills || 0;
    sum.mvps += m.player.mvps || 0;
    for (const n of [2, 3, 4, 5]) sum.multiKills[n] += m.player[`multi${n}k`] || 0;
    ratings.push(m.rating);
  }

  return {
    ...sum,
    kd: killDeathRatio(sum.kills, sum.deaths),
    adr: sum.rounds ? sum.damage / sum.rounds : NaN,
    headshotPercent: sum.kills ? (sum.headshotKills / sum.kills) * 100 : NaN,
    winRate: sum.matches ? (sum.wins / sum.matches) * 100 : NaN,
    killsPerRound: sum.rounds ? sum.kills / sum.rounds : NaN,
    rating: mean(ratings),
  };
}

/** Aim metrics averaged over the given matches, falling back to the profile averages. */
export function aimStats(matches, profileStats = {}) {
  const players = matches.map((m) => m.player);
  const average = (pick, fallback) => {
    const value = mean(players.map(pick));
    return isNumber(value) ? value : fallback;
  };
  const reactionTime = (p) => toMilliseconds(p.reaction_time ?? p.reaction_time_ms);

  return {
    timeToDamage: average(reactionTime, toMilliseconds(profileStats.reaction_time_ms)),
    crosshairPlacement: average((p) => p.preaim, profileStats.preaim),
    headAccuracy: average((p) => toPercent(p.accuracy_head), toPercent(profileStats.accuracy_head)),
    sprayAccuracy: average(
      (p) => toPercent(p.spray_accuracy),
      toPercent(profileStats.spray_accuracy),
    ),
    counterStrafing: average(
      (p) => toPercent(p.counter_strafing_shots_good_ratio),
      toPercent(profileStats.counter_strafing_good_shots_ratio),
    ),
    spottedAccuracy: average(
      (p) => toPercent(p.accuracy_enemy_spotted),
      toPercent(profileStats.accuracy_enemy_spotted),
    ),
    fromMatches: players.some((p) => isNumber(reactionTime(p))),
  };
}

/** Lifetime rounds and wins per map from Steam stats, most played first. */
export function steamMapStats(steamStats) {
  if (!steamStats) return [];
  const prefix = 'total_rounds_map_';
  return Object.keys(steamStats)
    .filter((key) => key.startsWith(prefix))
    .map((key) => {
      const map = key.slice(prefix.length);
      const rounds = steamStats[key];
      const wins = steamStats[`total_wins_map_${map}`] || 0;
      return { map, rounds, wins, winRate: rounds ? (wins / rounds) * 100 : 0 };
    })
    .filter((row) => row.rounds > 0)
    .sort((a, b) => b.rounds - a.rounds);
}

export function groupByMap(matches) {
  const groups = {};
  for (const m of matches) (groups[m.map] ||= []).push(m);
  return groups;
}
