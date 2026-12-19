// Testdata til demo-tilstand (CS2_MOCK=1). Bruges ikke ved normal kørsel.
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function build(me) {
  const r = rng(Number(String(me).slice(-6)) || 42);
  const isMain = me === '76561198025881524';
  const maps = ['de_mirage', 'de_inferno', 'de_dust2', 'de_nuke', 'de_ancient', 'de_anubis', 'de_train'];
  const names = ['christianlanzo', 'Lollo', 'NordicAim', 'sk1nny', 'B4ndit', 'Frosty', 'kasperdk', 'zyrex', 'Moose', 'HeadHunter', 'Viking', 'dr4gon', 'pingu', 'Sn1per', 'Ole', 'Banan'];
  const friends = [isMain ? '76561199611986763' : '76561198025881524', '76561198000000102', '76561198000000103', '76561198000000104'];
  const fn = { '76561199611986763': 'ML', '76561198025881524': 'christianlanzo', '76561198000000101': 'Lollo', '76561198000000102': 'NordicAim', '76561198000000103': 'sk1nny', '76561198000000104': 'B4ndit' };
  const matches = [];
  let premier = 14200;
  const now = Date.now();
  for (let i = 0; i < 60; i++) {
    const map = maps[Math.floor(r() * maps.length)];
    const src = r() < 0.75 ? 'matchmaking' : 'faceit';
    const myTeam = r() < 0.5 ? 2 : 3;
    const a = 13, b = Math.floor(r() * 12);
    const won = r() < 0.54;
    const tie = !won && r() < 0.05;
    const myScore = tie ? 12 : won ? a : b, opScore = tie ? 12 : won ? b : a;
    const rounds = myScore + opScore;
    const team_scores = [{ team_number: myTeam, score: myScore }, { team_number: myTeam === 2 ? 3 : 2, score: opScore }];
    const stats = [];
    const mates = friends.filter(() => r() < 0.45).slice(0, 4);
    const oppFriend = !mates.includes(friends[0]) && r() < 0.15;
    for (let p = 0; p < 10; p++) {
      const isMe = p === 0;
      const team = p < 5 ? myTeam : (myTeam === 2 ? 3 : 2);
      let sid, name;
      if (isMe) { sid = me; name = isMain ? 'christianlanzo' : 'ML'; }
      else if (p >= 1 && p <= mates.length) { sid = mates[p - 1]; name = fn[sid]; }
      else if (p === 5 && oppFriend) { sid = friends[0]; name = fn[sid]; }
      else { sid = '7656119' + String(9000000000 + Math.floor(r() * 99999999)); name = names[1 + Math.floor(r() * (names.length - 1))] + Math.floor(r() * 99); }
      const k = Math.max(2, Math.round(rounds * (0.55 + r() * 0.5) + (isMe ? 2 : 0)));
      const d = Math.max(3, Math.round(rounds * (0.55 + r() * 0.35)));
      const hs = Math.round(k * (0.35 + r() * 0.3));
      const dmg = Math.round(k * (88 + r() * 25) + r() * 300);
      stats.push({
        steam64_id: sid, name, mvps: Math.floor(r() * 5), preaim: 8 + r() * 8, reaction_time: 0.5 + r() * 0.3, spray_accuracy: 0.25 + r() * 0.2, counter_strafing_shots_good_ratio: 0.65 + r() * 0.25,
        accuracy: 0.15 + r() * 0.1, accuracy_enemy_spotted: 0.25 + r() * 0.15, accuracy_head: 0.15 + r() * 0.15,
        shots_fired: 300 + Math.floor(r() * 300), shots_hit_foe: 80, shots_hit_foe_head: 20, flashbang_thrown: Math.floor(r() * 12),
        flashbang_hit_foe: Math.floor(r() * 10), flash_assist: Math.floor(r() * 3), he_thrown: Math.floor(r() * 6), smoke_thrown: Math.floor(r() * 10), molotov_thrown: Math.floor(r() * 6),
        score: k * 2 + Math.floor(r() * 10), initial_team_number: team, total_kills: k, total_deaths: d, total_assists: Math.floor(r() * 7),
        kd_ratio: k / d, total_damage: dmg, dpr: dmg / rounds, total_hs_kills: hs, rounds_count: rounds,
        rounds_won: team === myTeam ? myScore : opScore, rounds_lost: team === myTeam ? opScore : myScore,
        leetify_rating: (r() - 0.45) * 0.12 + (isMe ? 0.01 : 0), ct_leetify_rating: (r() - 0.5) * 0.1, t_leetify_rating: (r() - 0.5) * 0.1,
        multi1k: Math.floor(r() * 6), multi2k: Math.floor(r() * 4), multi3k: Math.floor(r() * 2), multi4k: r() < 0.15 ? 1 : 0, multi5k: r() < 0.03 ? 1 : 0,
        trade_kills_success_percentage: r(), traded_deaths_success_percentage: r(),
      });
    }
    premier += won ? Math.round(150 + r() * 200) : -Math.round(120 + r() * 200);
    matches.push({
      id: 'mock-' + i, finished_at: new Date(now - i * 86400000 * 0.8 - r() * 3600000).toISOString(),
      data_source: src, data_source_match_id: 'x' + i, map_name: map, has_banned_player: r() < 0.03, team_scores, stats,
    });
  }
  const recent = matches.slice(0, 30).map((m, i) => {
    const me_ = m.stats[0];
    return { id: m.id, finished_at: m.finished_at, data_source: m.data_source, outcome: me_.rounds_won > me_.rounds_lost ? 'win' : me_.rounds_won < me_.rounds_lost ? 'loss' : 'tie', rank: 15900 - i * 37 + Math.round(r() * 300), rank_type: 11, map_name: m.map_name, leetify_rating: me_.leetify_rating, score: [me_.rounds_won, me_.rounds_lost] };
  });
  const profile = {
    privacy_mode: 'public', winrate: isMain ? 0.54 : 0.49, total_matches: isMain ? 412 : 288, first_match_date: '2023-09-27T18:00:00Z', name: isMain ? 'christianlanzo' : 'ML', bans: [], steam64_id: me,
    ranks: { leetify: isMain ? 0.012 : -0.004, premier: isMain ? 15947 : 12480, faceit: isMain ? 6 : 4, faceit_elo: isMain ? 1312 : 980, wingman: 12, renown: null, competitive: [{ map_name: 'de_mirage', rank: 14 }, { map_name: 'de_inferno', rank: 12 }, { map_name: 'de_nuke', rank: 9 }] },
    rating: { aim: isMain ? 72 : 64, positioning: isMain ? 48 : 58, utility: isMain ? 53 : 41, clutch: 0.1069, opening: -0.0205, ct_leetify: 0.0516, t_leetify: 0.0255 },
    stats: {
      accuracy_enemy_spotted: 31.2, accuracy_head: 22.4, counter_strafing_good_shots_ratio: 78.1, ct_opening_aggression_success_rate: 48.0, ct_opening_duel_success_percentage: 52.1,
      flashbang_hit_foe_avg_duration: 2.31, flashbang_hit_foe_per_flashbang: 0.62, flashbang_hit_friend_per_flashbang: 0.21, flashbang_leading_to_kill: 0.08, flashbang_thrown: 4.2,
      he_foes_damage_avg: 11.3, he_friends_damage_avg: 1.2, preaim: isMain ? 9.8 : 11.2, reaction_time_ms: isMain ? 612 : 574, spray_accuracy: 34.5, t_opening_aggression_success_rate: 44.2,
      t_opening_duel_success_percentage: 47.9, traded_deaths_success_percentage: 38.0, trade_kill_opportunities_per_round: 0.21, trade_kills_success_percentage: 41.3, utility_on_death_avg: 312,
    },
    recent_matches: recent,
    recent_teammates: friends.map((f, i) => ({ steam64_id: f, recent_matches_count: 20 - i * 4 })),
  };
  const steamStats = {
    total_kills: 48211, total_deaths: 41005, total_time_played: 3600 * 2140, total_wins: 5120, total_mvps: 6230, total_kills_headshot: 19100, total_shots_fired: 912000, total_shots_hit: 191000, total_damage_done: 6100000, total_matches_won: 1650, total_matches_played: 3180, total_rounds_played: 78000,
  };
  const w = { ak47: 15200, m4a1: 9800, awp: 4200, deagle: 3100, glock: 2900, hkp2000: 2100, p250: 900, famas: 1200, galilar: 1300, mp9: 800, mac10: 700, ump45: 600, sg556: 500, aug: 450, ssg08: 650, p90: 400, tec9: 380, fiveseven: 300, elite: 120, nova: 200, xm1014: 180, knife: 420, hegrenade: 610, molotov: 230, taser: 40 };
  for (const [k, v] of Object.entries(w)) { steamStats['total_kills_' + k] = v; steamStats['total_shots_' + k] = Math.round(v * (5 + r() * 4)); steamStats['total_hits_' + k] = Math.round(v * (1.3 + r())); }
  for (const m of maps) { const rds = Math.round(3000 + r() * 9000); steamStats['total_rounds_map_' + m] = rds; steamStats['total_wins_map_' + m] = Math.round(rds * (0.47 + r() * 0.08)); }
  steamStats.total_rounds_map_cs_office = 790; steamStats.total_wins_map_cs_office = 455;
  const summaries = {};
  for (const f of friends) summaries[f] = { name: fn[f], avatar: null };
  return { id: me, profile, matches, basic: { name: isMain ? 'christianlanzo' : 'ML', avatar: null }, steamStats, summaries, hasSteamKey: true };
}
function buildSteamOnly(id) {
  const full = build(id);
  return { id, profile: null, matches: [], basic: { name: 'ML', avatar: null }, steamStats: full.steamStats, summaries: {}, hasSteamKey: true, leetifyMissing: true };
}
module.exports = { build, buildSteamOnly };
