// Generated data for demo mode (`npm run demo`), so the app can be tried without API access.
// The data has the same shape as the Leetify and Steam responses the app normally receives.

const DEMO_PLAYER_ID = '76561198000000001';
/** A friend without a Leetify profile, to show comparison via shared matches. */
const DEMO_FRIEND_ID = '76561198000000002';

const KNOWN_PLAYERS = {
  [DEMO_PLAYER_ID]: 'DemoSpiller',
  [DEMO_FRIEND_ID]: 'Makker',
  '76561198000000101': 'Lollo',
  '76561198000000102': 'NordicAim',
  '76561198000000103': 'sk1nny',
};
const RANDOM_NAMES = [
  'Frosty',
  'kasperdk',
  'zyrex',
  'Moose',
  'HeadHunter',
  'Viking',
  'dr4gon',
  'pingu',
  'Sn1per',
  'Banan',
];
const MAPS = [
  'de_mirage',
  'de_inferno',
  'de_dust2',
  'de_nuke',
  'de_ancient',
  'de_anubis',
  'de_train',
];
const WEAPON_KILLS = {
  ak47: 15200,
  m4a1: 9800,
  awp: 4200,
  deagle: 3100,
  glock: 2900,
  hkp2000: 2100,
  famas: 1200,
  galilar: 1300,
  p250: 900,
  mp9: 800,
  mac10: 700,
  ssg08: 650,
  hegrenade: 610,
  ump45: 600,
  sg556: 500,
  aug: 450,
  knife: 420,
  p90: 400,
  tec9: 380,
  fiveseven: 300,
  molotov: 230,
  nova: 200,
  xm1014: 180,
  elite: 120,
  taser: 40,
};
const MATCH_COUNT = 60;
const DAY_MS = 86_400_000;

/** Small seeded random generator so each player gets stable demo data. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function playerRow(random, { steamId, name, team, rounds, teamScore, enemyScore, isMe }) {
  const kills = Math.max(2, Math.round(rounds * (0.55 + random() * 0.5) + (isMe ? 2 : 0)));
  const deaths = Math.max(3, Math.round(rounds * (0.55 + random() * 0.35)));
  const damage = Math.round(kills * (88 + random() * 25) + random() * 300);
  return {
    steam64_id: steamId,
    name,
    initial_team_number: team,
    total_kills: kills,
    total_deaths: deaths,
    total_assists: Math.floor(random() * 7),
    total_damage: damage,
    dpr: damage / rounds,
    total_hs_kills: Math.round(kills * (0.35 + random() * 0.3)),
    rounds_count: rounds,
    rounds_won: teamScore,
    rounds_lost: enemyScore,
    mvps: Math.floor(random() * 5),
    leetify_rating: (random() - 0.45) * 0.12 + (isMe ? 0.01 : 0),
    ct_leetify_rating: (random() - 0.5) * 0.1,
    t_leetify_rating: (random() - 0.5) * 0.1,
    reaction_time: 0.5 + random() * 0.3,
    preaim: 8 + random() * 8,
    accuracy_head: 0.15 + random() * 0.15,
    accuracy_enemy_spotted: 0.25 + random() * 0.15,
    spray_accuracy: 0.25 + random() * 0.2,
    counter_strafing_shots_good_ratio: 0.65 + random() * 0.25,
    multi2k: Math.floor(random() * 4),
    multi3k: Math.floor(random() * 2),
    multi4k: random() < 0.15 ? 1 : 0,
    multi5k: random() < 0.03 ? 1 : 0,
  };
}

function generateMatches(random, steamId, friendIds) {
  const matches = [];
  const now = Date.now();

  for (let i = 0; i < MATCH_COUNT; i++) {
    const myTeam = random() < 0.5 ? 2 : 3;
    const enemyTeam = myTeam === 2 ? 3 : 2;
    const won = random() < 0.54;
    const tie = !won && random() < 0.05;
    const loserScore = Math.floor(random() * 12);
    const myScore = tie ? 12 : won ? 13 : loserScore;
    const enemyScore = tie ? 12 : won ? loserScore : 13;
    const rounds = myScore + enemyScore;

    const teammates = friendIds.filter(() => random() < 0.45).slice(0, 4);
    const friendAgainstMe = !teammates.includes(friendIds[0]) && random() < 0.15;

    const lineup = [];
    for (let slot = 0; slot < 10; slot++) {
      const onMyTeam = slot < 5;
      let id;
      if (slot === 0) id = steamId;
      else if (onMyTeam && slot <= teammates.length) id = teammates[slot - 1];
      else if (slot === 5 && friendAgainstMe) id = friendIds[0];
      else id = `7656119${9000000000 + Math.floor(random() * 99999999)}`;

      const name =
        KNOWN_PLAYERS[id] ||
        `${RANDOM_NAMES[Math.floor(random() * RANDOM_NAMES.length)]}${Math.floor(random() * 99)}`;
      lineup.push(
        playerRow(random, {
          steamId: id,
          name,
          team: onMyTeam ? myTeam : enemyTeam,
          rounds,
          teamScore: onMyTeam ? myScore : enemyScore,
          enemyScore: onMyTeam ? enemyScore : myScore,
          isMe: slot === 0,
        }),
      );
    }

    matches.push({
      id: `demo-${i}`,
      finished_at: new Date(now - i * DAY_MS * 0.8 - random() * 3_600_000).toISOString(),
      data_source: random() < 0.75 ? 'matchmaking' : 'faceit',
      map_name: MAPS[Math.floor(random() * MAPS.length)],
      has_banned_player: random() < 0.03,
      team_scores: [
        { team_number: myTeam, score: myScore },
        { team_number: enemyTeam, score: enemyScore },
      ],
      stats: lineup,
    });
  }
  return matches;
}

function generateProfile(random, steamId, matches, isMain) {
  const recentMatches = matches.slice(0, 30).map((m, i) => ({
    id: m.id,
    finished_at: m.finished_at,
    data_source: m.data_source,
    map_name: m.map_name,
    rank: 15900 - i * 37 + Math.round(random() * 300),
    leetify_rating: m.stats[0].leetify_rating,
  }));

  return {
    name: KNOWN_PLAYERS[steamId],
    steam64_id: steamId,
    winrate: isMain ? 0.54 : 0.49,
    total_matches: isMain ? 412 : 288,
    first_match_date: '2023-09-27T18:00:00Z',
    bans: [],
    ranks: {
      leetify: isMain ? 0.012 : -0.004,
      premier: isMain ? 15947 : 12480,
      faceit: isMain ? 6 : 4,
      faceit_elo: isMain ? 1312 : 980,
      wingman: 12,
      competitive: [
        { map_name: 'de_mirage', rank: 14 },
        { map_name: 'de_inferno', rank: 12 },
        { map_name: 'de_nuke', rank: 9 },
      ],
    },
    rating: {
      aim: isMain ? 72 : 64,
      positioning: isMain ? 48 : 58,
      utility: isMain ? 53 : 41,
      clutch: 0.1069,
      opening: -0.0205,
      ct_leetify: 0.0516,
      t_leetify: 0.0255,
    },
    stats: {
      accuracy_enemy_spotted: 31.2,
      accuracy_head: 22.4,
      counter_strafing_good_shots_ratio: 78.1,
      spray_accuracy: 34.5,
      preaim: isMain ? 9.8 : 11.2,
      reaction_time_ms: isMain ? 612 : 574,
      ct_opening_aggression_success_rate: 48.0,
      ct_opening_duel_success_percentage: 52.1,
      t_opening_aggression_success_rate: 44.2,
      t_opening_duel_success_percentage: 47.9,
      flashbang_thrown: 4.2,
      flashbang_hit_foe_per_flashbang: 0.62,
      flashbang_hit_friend_per_flashbang: 0.21,
      flashbang_hit_foe_avg_duration: 2.31,
      flashbang_leading_to_kill: 0.08,
      he_foes_damage_avg: 11.3,
      utility_on_death_avg: 312,
      trade_kill_opportunities_per_round: 0.21,
      trade_kills_success_percentage: 41.3,
      traded_deaths_success_percentage: 38.0,
    },
    recent_matches: recentMatches,
  };
}

function generateSteamStats(random) {
  const stats = {
    total_kills: 48211,
    total_deaths: 41005,
    total_kills_headshot: 19100,
    total_shots_fired: 912000,
    total_shots_hit: 191000,
    total_damage_done: 6100000,
    total_time_played: 3600 * 2140,
    total_mvps: 6230,
    total_wins: 5120,
    total_rounds_played: 78000,
    total_matches_won: 1650,
    total_matches_played: 3180,
  };
  for (const [weapon, kills] of Object.entries(WEAPON_KILLS)) {
    stats[`total_kills_${weapon}`] = kills;
    stats[`total_shots_${weapon}`] = Math.round(kills * (5 + random() * 4));
    stats[`total_hits_${weapon}`] = Math.round(kills * (1.3 + random()));
  }
  for (const map of [...MAPS, 'cs_office']) {
    const rounds = Math.round(3000 + random() * 9000);
    stats[`total_rounds_map_${map}`] = rounds;
    stats[`total_wins_map_${map}`] = Math.round(rounds * (0.47 + random() * 0.08));
  }
  return stats;
}

/** Same shape as the main process returns for a real player. */
function demoPlayer(steamId = DEMO_PLAYER_ID) {
  const random = seededRandom(Number(steamId.slice(-6)) || 42);
  const isMain = steamId === DEMO_PLAYER_ID;
  const friendIds = [
    isMain ? DEMO_FRIEND_ID : DEMO_PLAYER_ID,
    '76561198000000101',
    '76561198000000102',
    '76561198000000103',
  ];
  const matches = generateMatches(random, steamId, friendIds);
  const summaries = Object.fromEntries(friendIds.map((id) => [id, { name: KNOWN_PLAYERS[id] }]));

  if (steamId === DEMO_FRIEND_ID) {
    return {
      id: steamId,
      profile: null,
      matches: [],
      basic: { name: KNOWN_PLAYERS[steamId] },
      steamStats: generateSteamStats(random),
      summaries: {},
      leetifyMissing: true,
    };
  }

  return {
    id: steamId,
    profile: generateProfile(random, steamId, matches, isMain),
    matches,
    basic: { name: KNOWN_PLAYERS[steamId] || steamId },
    steamStats: generateSteamStats(random),
    summaries,
  };
}

module.exports = { DEMO_PLAYER_ID, DEMO_FRIEND_ID, demoPlayer };
