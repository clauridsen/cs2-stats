// CS2 Stats – brugerflade
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, d = 0) => (Number.isFinite(v) ? v.toLocaleString('da-DK', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
  const pctv = (v) => (v == null || !Number.isFinite(+v) ? NaN : Math.abs(v) <= 1 ? v * 100 : +v);
  const pct = (v, d = 1) => (Number.isFinite(pctv(v)) ? num(pctv(v), d) + ' %' : '–');
  const rel = (v) => (v == null ? NaN : Math.abs(v) < 1 ? v * 100 : v); // Leetify-ratings: 0.0339 → +3.39
  const lr = (v, f) => (Number.isFinite(v) ? (f === 100 && Math.abs(v) < 1 ? v * 100 : v) : NaN); // samlet Leetify-rating
  const signed = (v, d = 2) => (Number.isFinite(v) ? (v > 0 ? '+' : '') + num(v, d) : '–');
  const dateFmt = (d) => d.toLocaleDateString('da-DK', { day: '2-digit', month: 'short', year: 'numeric' });
  const shortDate = (d) => d.toLocaleDateString('da-DK', { day: '2-digit', month: '2-digit' });

  const state = { friends: [], data: null, matches: [], rFactor: 1, tab: 'stats', source: 'all', limit: 'all', map: 'all', sort: {}, playedMode: 'mates', openMatch: null };

  // ---------- opslagstabeller ----------
  const SOURCES = { all: 'Alle kilder', matchmaking: 'Matchmaking', premier: 'Premier', matchmaking_competitive: 'Competitive', matchmaking_wingman: 'Wingman', faceit: 'FACEIT', renown: 'Renown', gamersclub: 'Gamers Club' };
  const srcName = (s) => SOURCES[s] || (s ? s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Ukendt');
  const MAPCOL = { mirage: '#b5813f', inferno: '#a5452a', dust2: '#c4a05a', nuke: '#3b7a8b', ancient: '#4b7b3e', anubis: '#3d7f9e', train: '#6b6f78', overpass: '#5c8a4b', vertigo: '#4e6c9e', cache: '#7a8a55', office: '#5d6b80', italy: '#a86a3c' };
  const mapKey = (m) => String(m || '').replace(/^(de|cs|ar)_/, '');
  const mapName = (m) => { const k = mapKey(m); return k === 'dust2' ? 'Dust II' : k.charAt(0).toUpperCase() + k.slice(1); };
  const mapColor = (m) => MAPCOL[mapKey(m)] || '#4b5563';
  const mapBg = (m) => `linear-gradient(120deg, ${mapColor(m)}, #1b2030 110%)`;
  const COMP = ['', 'Silver I', 'Silver II', 'Silver III', 'Silver IV', 'Silver Elite', 'Silver Elite Master', 'Gold Nova I', 'Gold Nova II', 'Gold Nova III', 'Gold Nova Master', 'Master Guardian I', 'Master Guardian II', 'Master Guardian Elite', 'Distinguished Master Guardian', 'Legendary Eagle', 'Legendary Eagle Master', 'Supreme Master First Class', 'Global Elite'];
  const premierColor = (r) => (r < 5000 ? '#b0c3d9' : r < 10000 ? '#5e98d9' : r < 15000 ? '#4b69ff' : r < 20000 ? '#8847ff' : r < 25000 ? '#d32ce6' : r < 30000 ? '#eb4b4b' : '#e4ae39');
  const faceitColor = (l) => (l <= 1 ? '#eeeeee' : l <= 3 ? '#1ce400' : l <= 7 ? '#ffc800' : l <= 9 ? '#ff6309' : '#fe1f00');
  const WEAPONS = {
    ak47: ['AK-47', 'Rifle'], m4a1: ['M4A4 / M4A1-S', 'Rifle'], awp: ['AWP', 'Sniper'], deagle: ['Desert Eagle', 'Pistol'], glock: ['Glock-18', 'Pistol'], hkp2000: ['P2000 / USP-S', 'Pistol'],
    p250: ['P250', 'Pistol'], elite: ['Dual Berettas', 'Pistol'], fiveseven: ['Five-SeveN', 'Pistol'], tec9: ['Tec-9', 'Pistol'], cz75a: ['CZ75-Auto', 'Pistol'], revolver: ['R8 Revolver', 'Pistol'],
    famas: ['FAMAS', 'Rifle'], galilar: ['Galil AR', 'Rifle'], aug: ['AUG', 'Rifle'], sg556: ['SG 553', 'Rifle'], ssg08: ['SSG 08', 'Sniper'], scar20: ['SCAR-20', 'Sniper'], g3sg1: ['G3SG1', 'Sniper'],
    mac10: ['MAC-10', 'SMG'], mp9: ['MP9', 'SMG'], mp7: ['MP7 / MP5-SD', 'SMG'], ump45: ['UMP-45', 'SMG'], p90: ['P90', 'SMG'], bizon: ['PP-Bizon', 'SMG'],
    nova: ['Nova', 'Heavy'], xm1014: ['XM1014', 'Heavy'], mag7: ['MAG-7', 'Heavy'], sawedoff: ['Sawed-Off', 'Heavy'], m249: ['M249', 'Heavy'], negev: ['Negev', 'Heavy'],
    knife: ['Kniv', 'Andet'], hegrenade: ['HE-granat', 'Andet'], molotov: ['Molotov / Incendiary', 'Andet'], taser: ['Zeus x27', 'Andet'],
  };
  const CATCOL = { Rifle: '#3b82f6', Sniper: '#a855f7', Pistol: '#22c55e', SMG: '#f59e0b', Heavy: '#ef4444', Andet: '#64748b' };

  // ---------- databehandling ----------
  function processMatches(raw, me, rFactor = state.rFactor) {
    return (raw || []).map((m) => {
      const stats = m.stats || [];
      const my = stats.find((s) => s.steam64_id === me);
      if (!my) return null;
      const team = my.initial_team_number;
      const ts = m.team_scores || [];
      const myS = ts.find((t) => t.team_number === team)?.score ?? my.rounds_won ?? 0;
      const opS = ts.find((t) => t.team_number !== team)?.score ?? my.rounds_lost ?? 0;
      const rounds = my.rounds_count || myS + opS || 1;
      const k = my.total_kills || 0;
      return {
        raw: m, id: m.id, date: new Date(m.finished_at), map: m.map_name, source: m.data_source, my, team, myS, opS, rounds,
        outcome: myS > opS ? 'win' : myS < opS ? 'loss' : 'tie',
        k, d: my.total_deaths || 0, a: my.total_assists || 0,
        adr: my.total_damage != null ? my.total_damage / rounds : my.dpr || 0,
        hs: k ? ((my.total_hs_kills || 0) / k) * 100 : 0,
        rating: Number.isFinite(my.leetify_rating) ? my.leetify_rating * rFactor : NaN,
        mates: stats.filter((s) => s.initial_team_number === team && s.steam64_id !== me),
        opps: stats.filter((s) => s.initial_team_number !== team),
      };
    }).filter(Boolean).sort((a, b) => b.date - a.date);
  }

  function filtered({ ignoreMap = false, list = state.matches } = {}) {
    let l = list;
    if (state.source !== 'all') l = l.filter((m) => m.source === state.source);
    if (!ignoreMap && state.map !== 'all') l = l.filter((m) => m.map === state.map);
    if (state.limit !== 'all') l = l.slice(0, +state.limit);
    return l;
  }

  function agg(list) {
    const a = { n: list.length, w: 0, l: 0, t: 0, k: 0, d: 0, as: 0, dmg: 0, rounds: 0, hsk: 0, rsum: 0, rn: 0, mvp: 0, m2: 0, m3: 0, m4: 0, m5: 0 };
    for (const m of list) {
      a[m.outcome === 'win' ? 'w' : m.outcome === 'loss' ? 'l' : 't']++;
      a.k += m.k; a.d += m.d; a.as += m.a; a.rounds += m.rounds; a.hsk += m.my.total_hs_kills || 0; a.mvp += m.my.mvps || 0;
      a.dmg += m.my.total_damage != null ? m.my.total_damage : m.adr * m.rounds;
      if (Number.isFinite(m.rating)) { a.rsum += m.rating; a.rn++; }
      a.m2 += m.my.multi2k || 0; a.m3 += m.my.multi3k || 0; a.m4 += m.my.multi4k || 0; a.m5 += m.my.multi5k || 0;
    }
    a.kd = a.d ? a.k / a.d : a.k; a.adr = a.rounds ? a.dmg / a.rounds : NaN; a.hs = a.k ? (a.hsk / a.k) * 100 : NaN;
    a.wr = a.n ? (a.w / a.n) * 100 : NaN; a.rating = a.rn ? a.rsum / a.rn : NaN;
    return a;
  }

  const nameOf = (sid, fallback) => state.data?.summaries?.[sid]?.name || fallback || sid;
  const avatarOf = (sid) => state.data?.summaries?.[sid]?.avatar || null;
  const avatarHtml = (sid, name, cls = 'sm') => {
    const url = avatarOf(sid);
    return url ? `<img class="avatar ${cls}" src="${esc(url)}" alt="">` : `<span class="avatar ${cls}">${esc((name || '?').charAt(0).toUpperCase())}</span>`;
  };
  const playerLink = (sid, name) => `<a class="player-link" data-player="${esc(sid)}" title="Vis stats for ${esc(name)}">${esc(name)}</a>`;
  const kdClass = (v) => (v >= 1.1 ? 'pos' : v < 0.9 ? 'neg' : '');
  const ratingCls = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');

  // ---------- spiller-header ----------
  function renderHeader() {
    const { profile: p, basic, id, summaries } = state.data;
    const name = p?.name || basic?.name || summaries?.[id]?.name || id;
    const av = summaries?.[id]?.avatarFull || basic?.avatar;
    const r = p?.ranks || {};
    const boxes = [];
    if (r.premier) boxes.push(`<div class="rank-box"><div class="lbl">Premier</div><div class="val"><span class="premier" style="color:${premierColor(r.premier)}"><span>${num(r.premier)}</span></span></div></div>`);
    if (r.faceit) boxes.push(`<div class="rank-box"><div class="lbl">FACEIT</div><div class="val"><span class="faceit-lvl" style="color:${faceitColor(r.faceit)}">${r.faceit}</span>${r.faceit_elo ? num(r.faceit_elo) : ''}</div></div>`);
    if (r.wingman) boxes.push(`<div class="rank-box"><div class="lbl">Wingman</div><div class="val" style="font-size:14px;padding-top:5px">${esc(COMP[r.wingman] || r.wingman)}</div></div>`);
    if (Number.isFinite(r.leetify)) boxes.push(`<div class="rank-box"><div class="lbl">Leetify rating</div><div class="val ${ratingCls(r.leetify)}">${signed(lr(r.leetify, state.rFactor))}</div></div>`);
    if (Number.isFinite(p?.winrate)) boxes.push(`<div class="rank-box"><div class="lbl">Win rate</div><div class="val">${pct(p.winrate, 0)}</div></div>`);
    const bans = (p?.bans || []).map((b) => `<span class="ban-tag" title="${esc(b.platform)} siden ${esc(b.banned_since)}">${esc(b.platform)}-ban</span>`).join(' ');
    $('#playerHeader').innerHTML = `
      ${av ? `<img class="avatar" src="${esc(av)}" alt="">` : `<span class="avatar">${esc(name.charAt(0).toUpperCase())}</span>`}
      <div class="ph-main">
        <div class="ph-name">${esc(name)} ${bans}</div>
        <div class="ph-sub">
          <span>${esc(id)}</span>
          ${p?.total_matches ? `<span>${num(p.total_matches)} kampe i alt</span>` : ''}
          ${p?.first_match_date ? `<span>Første kamp ${dateFmt(new Date(p.first_match_date))}</span>` : ''}
          <a href="https://steamcommunity.com/profiles/${esc(id)}" target="_blank">Steam ↗</a>
          <a href="https://leetify.com/app/profile/${esc(id)}" target="_blank">Leetify ↗</a>
        </div>
      </div>
      <div class="ranks">${boxes.join('')}</div>`;
    $('#playerHeader').classList.remove('hidden');
  }

  function renderFilters() {
    const srcs = ['all', ...new Set(state.matches.map((m) => m.source).filter(Boolean))];
    if (!srcs.includes(state.source)) state.source = 'all';
    $('#sourceSel').innerHTML = srcs.map((s) => `<option value="${esc(s)}" ${s === state.source ? 'selected' : ''}>${esc(srcName(s))}</option>`).join('');
    const maps = ['all', ...[...new Set(state.matches.map((m) => m.map))].sort()];
    if (!maps.includes(state.map)) state.map = 'all';
    $('#mapSel').innerHTML = maps.map((m) => `<option value="${esc(m)}" ${m === state.map ? 'selected' : ''}>${m === 'all' ? 'Alle maps' : esc(mapName(m))}</option>`).join('');
    $('#limitSel').value = state.limit;
    const f = filtered();
    $('#filterInfo').textContent = state.matches.length ? `Viser ${f.length} af ${state.matches.length} kampe` : 'Ingen kampdata';
  }

  // ---------- PERFORMANCE (radar: dig mod mål) ----------
  // Vejledende mål pr. Premier-interval (Aim, Positioning, Utility på Leetifys 0–100-skala).
  // Leetify offentliggør ikke deres benchmarks, så disse værdier er skøn.
  const BRACKETS = [
    { label: '< 5.000', min: 0, max: 4999, goal: [30, 35, 30] },
    { label: '5.000 – 9.999', min: 5000, max: 9999, goal: [40, 42, 38] },
    { label: '10.000 – 14.999', min: 10000, max: 14999, goal: [50, 48, 46] },
    { label: '15.000 – 19.999', min: 15000, max: 19999, goal: [60, 55, 55] },
    { label: '20.000 – 24.999', min: 20000, max: 24999, goal: [68, 61, 63] },
    { label: '25.000 – 29.999', min: 25000, max: 29999, goal: [76, 67, 70] },
    { label: '30.000+', min: 30000, max: 1e9, goal: [85, 74, 78] },
  ];
  function defaultBracket() {
    const r = state.data?.profile?.ranks?.premier;
    if (!r) return 2;
    const i = BRACKETS.findIndex((b) => r >= b.min && r <= b.max);
    return Math.min(BRACKETS.length - 1, (i < 0 ? 2 : i) + 1); // næste niveau som mål
  }
  function perfCard() {
    const rt = state.data.profile?.rating;
    if (!rt || !Number.isFinite(rt.aim)) return '';
    if (state.goal == null) { try { const g = localStorage.getItem('goalBracket'); state.goal = g == null ? defaultBracket() : +g; } catch { state.goal = defaultBracket(); } }
    const b = BRACKETS[state.goal] || BRACKETS[2];
    const you = [rt.aim, rt.positioning, rt.utility];
    const axes = ['Aim', 'Positioning', 'Utility Usage'];
    // Radar i Leetify-rækkefølge: Aim øverst, Utility nederst til højre, Positioning nederst til venstre
    const ord = [0, 2, 1], goalR = ord.map((i) => b.goal[i]), youR = ord.map((i) => you[i]);
    const radar = Charts.radar([
      { name: 'Mål', color: '#7c4dcc', values: goalR, fill: 0.10, tips: goalR.map((v) => num(v, 0)) },
      { name: 'Dig', color: '#e0567f', values: youR, fill: 0.16, tips: youR.map((v) => num(v, 0)) },
    ], ord.map((i) => axes[i]), { size: 400, width: 600, height: 350, pad: 44, shiftY: 0, rings: [20, 30, 40, 50, 60, 70, 80, 90, 100], ringColor: '#2a2f3d', labelAt: 118, labelSize: 15, labelColor: '#e6e9f0', noSpokes: true, dot: 5, stroke: 2, bg: 'rgba(255,255,255,.015)', maxWidth: 640 });
    const current = state.data.profile?.ranks?.premier;
    const rows = axes.map((a, i) => {
      const v = you[i], g = b.goal[i], d = v - g;
      return `<div class="perf-row">
        <div class="perf-row-top"><span>${a}</span><span><b>${num(v, 0)}</b> <span class="muted">/ mål ${g}</span> <span class="${d >= 0 ? 'pos' : 'neg'}" style="font-weight:700;margin-left:6px">${d >= 0 ? '+' : ''}${num(d, 0)}</span></span></div>
        <div class="perf-track"><i class="perf-you" style="width:${Math.max(0, Math.min(100, v))}%"></i><i class="perf-goal" style="left:${Math.min(100, g)}%" title="Mål: ${g}"></i></div>
      </div>`;
    }).join('');
    const reached = you.filter((v, i) => v >= b.goal[i]).length;
    return `<div class="perf-card">
      <div class="perf-head">
        <h3>Performance <span class="perf-q" title="Aim, Positioning og Utility er Leetifys 0–100-score for dine seneste kampe. Målet er et vejledende skøn for spillere i det valgte Premier-interval.">?</span></h3>
        <div class="perf-legend"><span><i style="background:#e0567f"></i>DIG</span><span><i style="background:#7c4dcc"></i>MÅL</span>
          <label class="perf-select"><span class="premier-mini" style="color:${premierColor(b.min || 1)}">▮▮</span><select id="goalSel">${BRACKETS.map((x, i) => `<option value="${i}" ${i === state.goal ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
        </div>
      </div>
      <div class="perf-body">
        <div class="perf-radar">${radar}</div>
        <div class="perf-side">
          ${rows}
          <div class="perf-summary">${reached === 3 ? `Du er på eller over målet i alle tre kategorier for <b>${b.label}</b>.` : `Du når målet for <b>${b.label}</b> i ${reached} af 3 kategorier.`}
          ${current ? `<br><span class="muted">Din Premier rating: <b style="color:${premierColor(current)}">${num(current)}</b></span>` : ''}</div>
          <p class="muted" style="font-size:11px;margin:10px 0 0">Målværdierne er vejledende skøn, ikke Leetifys officielle tal.</p>
        </div>
      </div>
    </div>`;
  }

  // ---------- AIM ----------
  // Time to Damage = Leetifys reaction_time (API'et leverer sekunder pr. kamp og ms i profilen)
  const ttdMs = (v) => (Number.isFinite(v) && v > 0 ? (v < 10 ? v * 1000 : v) : NaN);
  const meanOf = (arr) => { const f = arr.filter(Number.isFinite); return f.length ? f.reduce((x, y) => x + y, 0) / f.length : NaN; };
  function aimStats(list, profileStats = {}) {
    const rows = list.map((m) => m.my);
    const pick = (fn, fallback) => { const v = meanOf(rows.map(fn)); return Number.isFinite(v) ? v : fallback; };
    return {
      ttd: pick((r) => ttdMs(r.reaction_time ?? r.reaction_time_ms), ttdMs(profileStats.reaction_time_ms)),
      preaim: pick((r) => r.preaim, profileStats.preaim),
      head: pick((r) => pctv(r.accuracy_head), pctv(profileStats.accuracy_head)),
      spray: pick((r) => pctv(r.spray_accuracy), pctv(profileStats.spray_accuracy)),
      strafe: pick((r) => pctv(r.counter_strafing_shots_good_ratio), pctv(profileStats.counter_strafing_good_shots_ratio)),
      spotted: pick((r) => pctv(r.accuracy_enemy_spotted), pctv(profileStats.accuracy_enemy_spotted)),
      fromMatches: rows.some((r) => Number.isFinite(r.reaction_time ?? r.reaction_time_ms)),
    };
  }

  // ---------- STATS ----------
  function tabStats() {
    const list = filtered();
    const a = agg(list);
    const p = state.data.profile || {};
    const rt = p.rating || {}, st = p.stats || {};
    const tile = (lbl, val, sub = '', cls = '') => `<div class="tile"><div class="lbl">${lbl}</div><div class="val ${cls}">${val}</div><div class="sub">${sub}</div></div>`;
    const skill = (lbl, v) => `<div class="skill"><div class="skill-top"><span>${lbl}</span><b>${Number.isFinite(v) ? num(v, 0) : '–'}</b></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${v >= 60 ? '#22c55e' : v >= 40 ? '#3b82f6' : '#f59e0b'}"></i></div></div>`;
    const kv = (k, v) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`;
    const form = list.slice(0, 15).map((m) => `<span title="${esc(mapName(m.map))} ${m.myS}:${m.opS}" style="display:inline-grid;place-items:center;width:24px;height:24px;border-radius:4px;font-size:11px;font-weight:800;color:#0b0d12;background:var(--${m.outcome})">${m.outcome === 'win' ? 'W' : m.outcome === 'loss' ? 'L' : 'T'}</span>`).join(' ');
    return `
      <div class="grid g6">
        ${tile('K/D', num(a.kd, 2), `${num(a.k)} kills / ${num(a.d)} deaths`, kdClass(a.kd))}
        ${tile('ADR', num(a.adr, 1), 'Skade pr. runde')}
        ${tile('HS %', Number.isFinite(a.hs) ? num(a.hs, 1) + ' %' : '–', `${num(a.hsk)} headshot-kills`)}
        ${tile('Win rate', Number.isFinite(a.wr) ? num(a.wr, 0) + ' %' : '–', `${a.w} V · ${a.t} U · ${a.l} T`)}
        ${tile('Leetify rating', signed(a.rating), 'Gns. pr. kamp', ratingCls(a.rating))}
        ${tile('Kampe', num(a.n), `${num(a.rounds)} runder`)}
      </div>
      ${list.length ? `<div class="section-title">Seneste form</div><div>${form}</div>` : ''}
      ${perfCard()}
      ${(() => {
        const am = aimStats(list, st);
        const atile = (lbl, val, sub, hint) => `<div class="tile" title="${esc(hint)}"><div class="lbl">${lbl}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
        return `<div class="section-title">Aim <span style="text-transform:none;letter-spacing:0;font-weight:400">– ${am.fromMatches ? 'gennemsnit for de valgte kampe' : 'Leetify-gennemsnit for dine seneste kampe'}</span></div>
        <div class="grid g6">
          ${atile('Time to Damage', Number.isFinite(am.ttd) ? num(am.ttd, 0) + ' ms' : '–', 'Lavere er bedre', 'Tid fra en fjende bliver synlig, til du gør skade')}
          ${atile('Crosshair placement', Number.isFinite(am.preaim) ? num(am.preaim, 1) + '°' : '–', 'Lavere er bedre', 'Hvor mange grader du skal flytte sigtet, når en fjende dukker op')}
          ${atile('Headshot-præcision', Number.isFinite(am.head) ? num(am.head, 1) + ' %' : '–', 'Træf i hovedet', 'Andel af dine træf, der rammer hovedet')}
          ${atile('Spray-præcision', Number.isFinite(am.spray) ? num(am.spray, 1) + ' %' : '–', 'Efter første skud', 'Træfprocent i sprays')}
          ${atile('Counter-strafing', Number.isFinite(am.strafe) ? num(am.strafe, 1) + ' %' : '–', 'Skud stillestående', 'Andel af skud, hvor du stod stille')}
          ${atile('Præcision (fjende set)', Number.isFinite(am.spotted) ? num(am.spotted, 1) + ' %' : '–', 'Når fjenden er synlig', 'Træfprocent, når en fjende er synlig')}
        </div>`;
      })()}
      <div class="section-title">Spillestil <span style="text-transform:none;letter-spacing:0;font-weight:400">– Leetify-gennemsnit for dine seneste kampe</span></div>
      <div class="grid g3">
        <div class="box"><h3>Skills (0–100)</h3>
          ${skill('Aim', rt.aim)}${skill('Utility', rt.utility)}${skill('Positioning', rt.positioning)}
          ${kv('Opening duels', `<span class="${ratingCls(rel(rt.opening))}">${signed(rel(rt.opening))}</span>`)}
          ${kv('Clutching', `<span class="${ratingCls(rel(rt.clutch))}">${signed(rel(rt.clutch))}</span>`)}
          ${kv('CT rating', `<span class="${ratingCls(rel(rt.ct_leetify))}">${signed(rel(rt.ct_leetify))}</span>`)}
          ${kv('T rating', `<span class="${ratingCls(rel(rt.t_leetify))}">${signed(rel(rt.t_leetify))}</span>`)}
        </div>
        <div class="box"><h3>Dueller</h3>
          ${kv('Opening duel vundet (CT)', pct(st.ct_opening_duel_success_percentage, 0))}
          ${kv('Opening duel vundet (T)', pct(st.t_opening_duel_success_percentage, 0))}
          ${kv('Aggressive openings lykkedes (CT)', pct(st.ct_opening_aggression_success_rate, 0))}
          ${kv('Aggressive openings lykkedes (T)', pct(st.t_opening_aggression_success_rate, 0))}
          ${kv('Trade-muligheder pr. runde', num(st.trade_kill_opportunities_per_round, 2))}
          ${kv('Flash førte til kill', pct(st.flashbang_leading_to_kill, 0))}
        </div>
        <div class="box"><h3>Utility & trades</h3>
          ${kv('Flashes kastet pr. kamp', num(st.flashbang_thrown, 1))}
          ${kv('Fjender blindet pr. flash', num(st.flashbang_hit_foe_per_flashbang, 2))}
          ${kv('Holdkammerater blindet pr. flash', num(st.flashbang_hit_friend_per_flashbang, 2))}
          ${kv('Gns. blindtid', Number.isFinite(st.flashbang_hit_foe_avg_duration) ? num(st.flashbang_hit_foe_avg_duration, 2) + ' s' : '–')}
          ${kv('HE-skade på fjender (gns.)', num(st.he_foes_damage_avg, 1))}
          ${kv('Utility ubrugt ved død', Number.isFinite(st.utility_on_death_avg) ? '$' + num(st.utility_on_death_avg, 0) : '–')}
          ${kv('Trade kills lykkedes', pct(st.trade_kills_success_percentage, 0))}
          ${kv('Død blev tradet', pct(st.traded_deaths_success_percentage, 0))}
        </div>
      </div>
      <div class="section-title">Multi-kills og totaler (valgte kampe)</div>
      <div class="grid g6">
        ${tile('2K', num(a.m2))}${tile('3K', num(a.m3))}${tile('4K', num(a.m4))}${tile('ACE', num(a.m5), '', a.m5 ? 'pos' : '')}
        ${tile('Assists', num(a.as))}${tile('MVP', num(a.mvp))}
      </div>`;
  }

  // ---------- GRAPHS ----------
  function tabGraphs() {
    const list = filtered().slice().reverse();
    if (list.length < 2) return `<div class="empty"><h3>For få kampe</h3>Der skal mindst være 2 kampe med de valgte filtre.</div>`;
    const pts = (fn) => list.map((m) => ({ v: fn(m), label: shortDate(m.date), tip: `${dateFmt(m.date)} · ${mapName(m.map)} · ${m.myS}:${m.opS}` }));
    const roll = list.map((m, i) => { const w = list.slice(Math.max(0, i - 9), i + 1); return { v: (w.filter((x) => x.outcome === 'win').length / w.length) * 100, label: shortDate(m.date), tip: `Seneste ${w.length} kampe` }; });
    const box = (title, big, svg) => `<div class="chart-box"><div class="chart-head"><h3>${title}</h3><span class="big">${big}</span></div>${svg}</div>`;
    const a = agg(list);
    const prem = (state.data.profile?.recent_matches || []).filter((m) => m.rank >= 1000).slice().reverse()
      .map((m) => ({ v: m.rank, label: shortDate(new Date(m.finished_at)), tip: `${dateFmt(new Date(m.finished_at))} · ${mapName(m.map_name)}` }));
    return `<div class="grid g2">
      ${box('Leetify rating', signed(a.rating), Charts.lineChart(pts((m) => m.rating), { zero: true, fmt: (v) => signed(v, 1), colorFn: (v) => (v >= 0 ? '#22c55e' : '#ef4444') }))}
      ${box('K/D', num(a.kd, 2), Charts.lineChart(pts((m) => (m.d ? m.k / m.d : m.k)), { color: '#a855f7', fmt: (v) => v.toFixed(2) }))}
      ${box('ADR', num(a.adr, 1), Charts.lineChart(pts((m) => m.adr), { color: '#f59e0b', fmt: (v) => v.toFixed(0) }))}
      ${box('HS %', num(a.hs, 1) + ' %', Charts.lineChart(pts((m) => m.hs), { color: '#06b6d4', fmt: (v) => v.toFixed(0) + '%', clamp: [0, 100] }))}
      ${(() => { const p = pts((m) => ttdMs(m.my.reaction_time ?? m.my.reaction_time_ms)); return p.filter((x) => Number.isFinite(x.v)).length >= 2 ? box('Time to Damage (lavere er bedre)', num(aimStats(list).ttd, 0) + ' ms', Charts.lineChart(p, { color: '#f472b6', fmt: (v) => v.toFixed(0) + ' ms' })) : ''; })()}
      ${box('Win rate (rullende, 10 kampe)', num(a.wr, 0) + ' %', Charts.lineChart(roll, { color: '#22c55e', fmt: (v) => v.toFixed(0) + '%', avg: false, clamp: [0, 100] }))}
      ${prem.length >= 2 ? box('Premier rating', num(prem[prem.length - 1].v), Charts.lineChart(prem, { color: premierColor(prem[prem.length - 1].v), fmt: (v) => num(v), avg: false })) : ''}
    </div>`;
  }

  // ---------- WEAPONS ----------
  function tabWeapons() {
    const s = state.data.steamStats;
    if (!s) {
      return `<div class="empty"><h3>Våbenstatistik kræver en Steam Web API-nøgle</h3>
        Leetify giver ikke statistik pr. våben, men det gør Steam. Sådan slår du det til:
        <ol>
          <li>Hent en gratis nøgle på <a href="https://steamcommunity.com/dev/apikey" target="_blank">steamcommunity.com/dev/apikey</a> (skriv fx <code>localhost</code> som domæne)</li>
          <li>Sæt nøglen ind under <b>Indstillinger</b> (tandhjulet øverst til højre)</li>
          <li>På din Steam-profil: <b>Rediger profil → Privatliv → Spildetaljer: Offentlig</b></li>
        </ol><br><button class="btn primary" data-action="settings">Åbn indstillinger</button></div>`;
    }
    const rows = Object.entries(WEAPONS).map(([k, [name, cat]]) => {
      const kills = s['total_kills_' + k] || 0, shots = s['total_shots_' + k] || 0, hits = s['total_hits_' + k] || 0;
      return { k, name, cat, kills, shots, hits, acc: shots ? (hits / shots) * 100 : NaN };
    }).filter((r) => r.kills > 0);
    const total = rows.reduce((t, r) => t + r.kills, 0) || 1;
    rows.forEach((r) => (r.share = (r.kills / total) * 100));
    const sort = state.sort.weapons || { key: 'kills', dir: -1 };
    rows.sort((a, b) => ((a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0) * sort.dir));
    const top = rows.slice().sort((a, b) => b.kills - a.kills).slice(0, 10).map((r) => ({ label: r.name, v: r.kills, color: CATCOL[r.cat] }));
    const th = (key, lbl, cls = '') => `<th class="sortable ${cls}" data-sort="weapons:${key}">${lbl}${sort.key === key ? (sort.dir < 0 ? ' ▾' : ' ▴') : ''}</th>`;
    const tk = s.total_kills, td = s.total_deaths;
    const tile = (lbl, val, sub = '') => `<div class="tile"><div class="lbl">${lbl}</div><div class="val">${val}</div><div class="sub">${sub}</div></div>`;
    return `
      <div class="grid g6">
        ${tile('Kills i alt', num(tk), 'Livstid')}
        ${tile('K/D (livstid)', td ? num(tk / td, 2) : '–', `${num(td)} deaths`)}
        ${tile('HS %', tk ? num((s.total_kills_headshot / tk) * 100, 1) + ' %' : '–')}
        ${tile('Træfprocent', s.total_shots_fired ? num((s.total_shots_hit / s.total_shots_fired) * 100, 1) + ' %' : '–')}
        ${tile('Spilletid', s.total_time_played ? num(s.total_time_played / 3600, 0) + ' t' : '–')}
        ${tile('MVP', num(s.total_mvps))}
      </div>
      <p class="muted" style="font-size:12px;margin:8px 0 0">Livstidstal fra Steam. De kan omfatte CS:GO-tiden og kan ikke filtreres pr. kamp.</p>
      <div class="grid g2" style="margin-top:16px;align-items:start">
        <div class="box"><h3>Top 10 våben (kills)</h3>${Charts.barChart(top, { fmt: (v) => num(v) })}
          <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:11px;color:var(--muted);margin-top:6px">${Object.entries(CATCOL).map(([c, col]) => `<span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${col};margin-right:4px"></i>${c}</span>`).join('')}</div>
        </div>
        <div class="box" style="padding:6px 6px 0"><table>
          <thead><tr>${th('name', 'Våben')}${th('kills', 'Kills', 'num')}${th('share', 'Andel', 'num')}${th('shots', 'Skud', 'num')}${th('hits', 'Træf', 'num')}${th('acc', 'Præcision', 'num')}</tr></thead>
          <tbody>${rows.map((r) => `<tr><td><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${CATCOL[r.cat]};margin-right:8px"></i>${esc(r.name)}</td><td class="num">${num(r.kills)}</td><td class="num">${num(r.share, 1)} %</td><td class="num">${num(r.shots)}</td><td class="num">${num(r.hits)}</td><td class="num">${Number.isFinite(r.acc) ? num(r.acc, 1) + ' %' : '–'}</td></tr>`).join('')}</tbody>
        </table></div>
      </div>`;
  }

  // ---------- MAPS ----------
  // Kortbilleder hentes ved visning fra MurkyYT/cs2-map-icons (opdateres automatisk fra Valves spilfiler).
  // Billederne er Valves; de ligger ikke i appen. Mangler et billede, vises farvefladen i stedet.
  const MAPIMG = 'https://raw.githubusercontent.com/MurkyYT/cs2-map-icons/main/images';
  const HAS_IMG = new Set('ar_baggage ar_pool_day ar_shoots_night ar_shoots cs_agency cs_alpine cs_italy cs_office cs_shelter de_ancient_night de_ancient de_anubis de_assembly de_basalt de_boulder de_brewery de_cache de_canals de_cbble de_debris de_dogtown de_dust2 de_dust de_edin de_eldorado de_fachwerk de_golden de_grail de_inferno de_jura de_lake de_memento de_mills de_mirage de_nuke de_overpass de_palacio de_palais de_poseidon de_rooftop de_sanctum de_stronghold de_sugarcane de_thera de_train de_transit de_vertigo de_warden de_whistle'.split(' '));
  const mapFull = (m) => { const k = String(m || '').toLowerCase(); if (HAS_IMG.has(k)) return k; for (const p of ['de_', 'cs_', 'ar_']) if (HAS_IMG.has(p + k)) return p + k; return null; };
  const mapPic = (m) => { const f = mapFull(m); return f ? `${MAPIMG}/thumbs/${f}_png.png` : null; };
  const mapIco = (m) => { const f = mapFull(m); return f ? `${MAPIMG}/${f}.png` : null; };
  // Billede med farveflade bagved (vises hvis billedet ikke kan hentes)
  const mapBgImg = (m, shade = 0.35) => { const u = mapPic(m); return u ? `linear-gradient(rgba(10,12,18,${shade}),rgba(10,12,18,${shade + 0.3})), url('${u}') center/cover, ${mapBg(m)}` : mapBg(m); };
  const mapThumb = (m) => `<span class="map-thumb${mapPic(m) ? ' has-img' : ''}" style="background:${mapPic(m) ? `url('${mapPic(m)}') center/cover, ${mapBg(m)}` : mapBg(m)}"></span>`;

  function steamMapRows() {
    const s = state.data.steamStats;
    if (!s) return [];
    return Object.keys(s).filter((k) => k.startsWith('total_rounds_map_')).map((k) => {
      const m = k.replace('total_rounds_map_', ''), rounds = s[k], wins = s['total_wins_map_' + m] || 0;
      return { m, rounds, wins, wr: rounds ? (wins / rounds) * 100 : 0 };
    }).filter((r) => r.rounds > 0).sort((a, b) => b.rounds - a.rounds);
  }
  const sameMap = (a, b) => mapKey(a) === mapKey(b);

  function mapFocusPanel(map, ms, comp) {
    const a = agg(ms);
    const ico = mapIco(map);
    const steam = steamMapRows().find((r) => sameMap(r.m, map));
    const ctR = ms.map((m) => m.my.ct_leetify_rating).filter(Number.isFinite), tR = ms.map((m) => m.my.t_leetify_rating).filter(Number.isFinite);
    const avg = (l) => (l.length ? (l.reduce((x, y) => x + y, 0) / l.length) * state.rFactor : NaN);
    const big = (lbl, val, cls = '', sub = '') => `<div class="mf-stat"><b class="${cls}">${val}</b><span>${lbl}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
    const recent = ms.slice(0, 8);
    const chart = ms.length >= 2 ? Charts.lineChart(ms.slice().reverse().map((m) => ({ v: m.rating, label: shortDate(m.date), tip: `${dateFmt(m.date)} · ${m.myS}:${m.opS}` })), { zero: true, height: 170, fmt: (v) => signed(v, 1), colorFn: (v) => (v >= 0 ? '#22c55e' : '#ef4444') }) : '';
    return `<div class="map-focus">
      <div class="mf-banner" style="background:${mapBgImg(map, 0.15)}">
        <button class="mf-close" data-mapfocus="" title="Luk">×</button>
        <div class="mf-title">${ico ? `<img src="${esc(ico)}" alt="">` : ''}<div><h2>${esc(mapName(map))}</h2>
          <div class="mf-sub">${a.n ? `${a.n} kampe` : steam ? `${num(steam.rounds)} runder spillet (Steam)` : 'Ingen data for dette map'}${comp[map] ? ' · ' + esc(COMP[comp[map]] || comp[map]) : ''}</div></div></div>
        ${a.n ? `<div class="mf-wr"><b>${num(a.wr, 0)} %</b><span>win rate</span></div>` : steam ? `<div class="mf-wr"><b>${num(steam.wr, 0)} %</b><span>vundne runder (Steam)</span></div>` : ''}
      </div>
      ${a.n ? `<div class="mf-body">
        <div class="mf-wl"><span><b class="win">${a.w}</b> sejre · <b class="tie">${a.t}</b> uafgjort · <b class="loss">${a.l}</b> tab</span></div>
        <div class="wl-bar big"><i class="w" style="width:${(a.w / a.n) * 100}%"></i><i class="t" style="width:${(a.t / a.n) * 100}%"></i><i class="l" style="width:${(a.l / a.n) * 100}%"></i></div>
        <div class="mf-stats">
          ${big('K/D', num(a.kd, 2), kdClass(a.kd), `${num(a.k)} / ${num(a.d)}`)}
          ${big('ADR', num(a.adr, 1))}
          ${big('HS %', num(a.hs, 1) + ' %')}
          ${big('Rating', signed(a.rating), ratingCls(a.rating))}
          ${big('Kills pr. runde', num(a.rounds ? a.k / a.rounds : NaN, 2))}
          ${big('CT rating', signed(avg(ctR)), ratingCls(avg(ctR)))}
          ${big('T rating', signed(avg(tR)), ratingCls(avg(tR)))}
          ${big('3K+', num(a.m3 + a.m4 + a.m5), '', a.m5 ? `${a.m5} ace` : '')}
        </div>
        <div class="grid g2" style="margin-top:16px;align-items:start">
          <div class="chart-box"><div class="chart-head"><h3>Rating pr. kamp på ${esc(mapName(map))}</h3></div>${chart || '<div class="empty" style="padding:30px">Kun én kamp</div>'}</div>
          <div class="box" style="padding:6px 6px 0"><table><thead><tr><th class="result-strip"></th><th>Dato</th><th class="num">Resultat</th><th class="num">K–D–A</th><th class="num">ADR</th><th class="num">Rating</th></tr></thead><tbody>
            ${recent.map((m) => `<tr><td class="result-strip ${m.outcome}"></td><td>${dateFmt(m.date)}</td><td class="num"><b class="${m.outcome}">${m.myS} : ${m.opS}</b></td><td class="num">${m.k}–${m.d}–${m.a}</td><td class="num">${num(m.adr, 0)}</td><td class="num ${ratingCls(m.rating)}">${signed(m.rating)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>` : `<div class="mf-body">
        ${steam ? `<div class="mf-stats four">
          ${big('Runder spillet', num(steam.rounds))}
          ${big('Runder vundet', num(steam.wins), 'pos')}
          ${big('Runder tabt', num(steam.rounds - steam.wins), 'neg')}
          ${big('Vundne runder', num(steam.wr, 1) + ' %', steam.wr >= 50 ? 'pos' : 'neg')}
        </div>
        <div class="wl-bar big" style="margin-top:14px"><i class="w" style="width:${steam.wr}%"></i><i class="l" style="width:${100 - steam.wr}%"></i></div>` : ''}
        <p class="muted" style="font-size:12px;margin:10px 0 0">Ingen Leetify-kampe på ${esc(mapName(map))} med de valgte filtre. Tallene ovenfor er dine livstidstal fra Steam (runder, ikke kampe).</p>`}
        ${steam && a.n ? `<div class="mf-steam">Livstid på Steam: <b>${num(steam.rounds)}</b> runder spillet · <b>${num(steam.wins)}</b> vundet · <b>${num(steam.wr, 1)} %</b> vundne runder</div>` : ''}
      </div>
    </div>`;
  }

  // Smal vælger med alle maps (Leetify-kampe + Steam), vises når et map er valgt
  function mapStrip(by) {
    const steam = steamMapRows();
    const keys = [];
    const push = (m) => { if (!keys.some((k) => sameMap(k, m))) keys.push(m); };
    Object.keys(by).sort((x, y) => by[y].length - by[x].length).forEach(push);
    steam.forEach((r) => push(r.m));
    return `<div class="map-strip">${keys.map((m) => {
      const n = (by[Object.keys(by).find((k) => sameMap(k, m))] || []).length;
      const st = steam.find((r) => sameMap(r.m, m));
      const sub = n ? `${n} kampe` : st ? `${num(st.rounds)} runder` : '';
      return `<button class="ms-item${sameMap(state.focusMap, m) ? ' active' : ''}" data-mapfocus="${esc(m)}" title="${esc(mapName(m))}">
        <span class="ms-img" style="background:${mapPic(m) ? `url('${mapPic(m)}') center/cover, ${mapBg(m)}` : mapBg(m)}"></span>
        <span class="ms-name">${esc(mapName(m))}</span><span class="ms-sub">${sub}</span></button>`;
    }).join('')}</div>`;
  }

  function tabMaps() {
    const list = filtered({ ignoreMap: true });
    const by = {};
    for (const m of list) (by[m.map] ||= []).push(m);
    const comp = Object.fromEntries((state.data.profile?.ranks?.competitive || []).map((c) => [c.map_name, c.rank]));
    const cards = Object.entries(by).map(([map, ms]) => ({ map, a: agg(ms) })).sort((x, y) => y.a.n - x.a.n);
    let html = '';
    if (state.focusMap) {
      const key = Object.keys(by).find((m) => sameMap(m, state.focusMap)) || state.focusMap;
      html += mapStrip(by) + mapFocusPanel(key, by[key] || [], comp);
    } else if (cards.length || steamMapRows().length) {
      html += `<p class="muted" style="font-size:12px;margin:0 0 12px">Klik på et map for at se det stort med flere detaljer.</p>`;
    }
    if (!state.focusMap) html += cards.length ? `<div class="grid g3">${cards.map(({ map, a }) => `
      <div class="map-card${state.focusMap && sameMap(state.focusMap, map) ? ' selected' : ''}" data-mapfocus="${esc(map)}">
        <div class="map-banner" style="background:${mapBgImg(map)}"><span>${esc(mapName(map))}</span><small>${a.n} kampe${comp[map] ? ' · ' + esc(COMP[comp[map]] || comp[map]) : ''}</small></div>
        <div class="map-body">
          <div style="display:flex;justify-content:space-between;font-size:13px"><span><b class="win">${a.w}</b> V · <b class="tie">${a.t}</b> U · <b class="loss">${a.l}</b> T</span><b>${num(a.wr, 0)} %</b></div>
          <div class="wl-bar"><i class="w" style="width:${(a.w / a.n) * 100}%"></i><i class="t" style="width:${(a.t / a.n) * 100}%"></i><i class="l" style="width:${(a.l / a.n) * 100}%"></i></div>
          <div class="mini-stats">
            <div><b class="${kdClass(a.kd)}">${num(a.kd, 2)}</b><span>K/D</span></div>
            <div><b>${num(a.adr, 0)}</b><span>ADR</span></div>
            <div><b>${num(a.hs, 0)}%</b><span>HS</span></div>
            <div><b class="${ratingCls(a.rating)}">${signed(a.rating, 1)}</b><span>Rating</span></div>
          </div>
        </div>
      </div>`).join('')}</div>` : `<div class="empty">Ingen kampe med de valgte filtre.</div>`;
    const rows = steamMapRows();
    if (rows.length) html += `<div class="section-title">Livstid pr. map (Steam – runder)</div>
        <div class="box" style="padding:6px"><table><thead><tr><th>Map</th><th class="num">Runder spillet</th><th class="num">Runder vundet</th><th class="num">Vundne runder %</th><th style="width:35%"></th></tr></thead>
        <tbody>${rows.map((r) => `<tr class="row${state.focusMap && sameMap(state.focusMap, r.m) ? ' sel' : ''}" data-mapfocus="${esc(r.m)}"><td><div class="map-cell">${mapThumb(r.m)}${esc(mapName(r.m))}</div></td><td class="num">${num(r.rounds)}</td><td class="num">${num(r.wins)}</td><td class="num">${num(r.wr, 1)} %</td><td><div class="bar" style="margin:0"><i style="width:${r.wr}%;background:${r.wr >= 50 ? '#22c55e' : '#ef4444'}"></i></div></td></tr>`).join('')}</tbody></table></div>`;
    return html;
  }

  // ---------- MATCHES ----------
  function scoreboard(m) {
    const me = state.data.id, r = state.rFactor;
    const team = (players, score, label) => {
      const ps = players.slice().sort((x, y) => (y.total_kills || 0) - (x.total_kills || 0));
      return `<div><div class="team-head"><span>${label}</span><span>${score}</span></div><table>
        <thead><tr><th>Spiller</th><th class="num">K</th><th class="num">D</th><th class="num">A</th><th class="num">ADR</th><th class="num">HS %</th><th class="num">MVP</th><th class="num">Rating</th></tr></thead>
        <tbody>${ps.map((p) => {
          const rounds = p.rounds_count || m.rounds, adr = p.total_damage != null ? p.total_damage / rounds : p.dpr;
          const rt = Number.isFinite(p.leetify_rating) ? p.leetify_rating * r : NaN;
          const nm = nameOf(p.steam64_id, p.name);
          return `<tr class="${p.steam64_id === me ? 'me' : ''}"><td><div class="map-cell">${avatarHtml(p.steam64_id, nm)}${p.steam64_id === me ? `<b>${esc(nm)}</b>` : playerLink(p.steam64_id, nm)}</div></td>
            <td class="num">${p.total_kills ?? '–'}</td><td class="num">${p.total_deaths ?? '–'}</td><td class="num">${p.total_assists ?? '–'}</td>
            <td class="num">${num(adr, 0)}</td><td class="num">${p.total_kills ? num(((p.total_hs_kills || 0) / p.total_kills) * 100, 0) : 0}</td><td class="num">${p.mvps ?? '–'}</td>
            <td class="num ${ratingCls(rt)}">${signed(rt)}</td></tr>`;
        }).join('')}</tbody></table></div>`;
    };
    return `<div class="scoreboard">${team([m.my, ...m.mates], m.myS, 'Dit hold')}${team(m.opps, m.opS, 'Modstandere')}</div>
      <div style="margin-top:10px;font-size:12px;display:flex;gap:16px;align-items:center">
        ${m.raw.has_banned_player ? '<span class="flag">⚠ En spiller i kampen er senere blevet bannet</span>' : ''}
        <a href="https://leetify.com/app/match-details/${esc(m.id)}/overview" target="_blank">Se kampen på Leetify ↗</a></div>`;
  }

  function tabMatches() {
    const list = filtered();
    if (!list.length) return `<div class="empty">Ingen kampe med de valgte filtre.</div>`;
    return `<table><thead><tr><th class="result-strip"></th><th>Map</th><th>Dato</th><th>Kilde</th><th class="num">Resultat</th><th class="num">K</th><th class="num">D</th><th class="num">A</th><th class="num">+/-</th><th class="num">K/D</th><th class="num">ADR</th><th class="num">HS %</th><th class="num">Rating</th></tr></thead><tbody>
      ${list.map((m) => {
        const kd = m.d ? m.k / m.d : m.k, diff = m.k - m.d;
        const open = state.openMatch === m.id;
        return `<tr class="row" data-match="${esc(m.id)}"><td class="result-strip ${m.outcome}"></td>
          <td><div class="map-cell">${mapThumb(m.map)}${esc(mapName(m.map))}${m.raw.has_banned_player ? ' <span class="flag" title="Spiller i kampen er bannet">⚠</span>' : ''}</div></td>
          <td>${dateFmt(m.date)} <span class="muted">${m.date.toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' })}</span></td>
          <td><span class="src-tag">${esc(srcName(m.source))}</span></td>
          <td class="num"><b class="${m.outcome}">${m.myS} : ${m.opS}</b></td>
          <td class="num">${m.k}</td><td class="num">${m.d}</td><td class="num">${m.a}</td>
          <td class="num ${diff > 0 ? 'pos' : diff < 0 ? 'neg' : ''}">${diff > 0 ? '+' : ''}${diff}</td>
          <td class="num ${kdClass(kd)}">${num(kd, 2)}</td><td class="num">${num(m.adr, 0)}</td><td class="num">${num(m.hs, 0)}</td>
          <td class="num ${ratingCls(m.rating)}">${signed(m.rating)}</td></tr>
          ${open ? `<tr class="detail-row"><td colspan="13">${scoreboard(m)}</td></tr>` : ''}`;
      }).join('')}</tbody></table>
      <p class="muted" style="font-size:12px">Klik på en kamp for at se hele scoreboardet. Klik på et navn for at se den spillers stats.</p>`;
  }

  // ---------- PLAYED WITH ----------
  function tabPlayed() {
    const list = filtered();
    const mode = state.playedMode;
    const by = {};
    for (const m of list) {
      for (const p of mode === 'mates' ? m.mates : m.opps) {
        const e = (by[p.steam64_id] ||= { sid: p.steam64_id, name: p.name, n: 0, w: 0, t: 0, k: 0, d: 0, rs: 0, rn: 0, last: m.date });
        e.n++; if (m.outcome === 'win') e.w++; if (m.outcome === 'tie') e.t++;
        e.k += p.total_kills || 0; e.d += p.total_deaths || 0;
        if (Number.isFinite(p.leetify_rating)) { e.rs += p.leetify_rating * state.rFactor; e.rn++; }
        if (m.date > e.last) { e.last = m.date; e.name = p.name; }
      }
    }
    let rows = Object.values(by).map((e) => ({ ...e, name: nameOf(e.sid, e.name), wr: (e.w / e.n) * 100, kd: e.d ? e.k / e.d : e.k, rating: e.rn ? e.rs / e.rn : NaN }));
    const minGames = mode === 'mates' ? 2 : 1;
    const hidden = rows.filter((r) => r.n < minGames).length;
    rows = rows.filter((r) => r.n >= minGames);
    const sort = state.sort.played || { key: 'n', dir: -1 };
    rows.sort((a, b) => ((a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0) * sort.dir));
    const th = (key, lbl, cls = '') => `<th class="sortable ${cls}" data-sort="played:${key}">${lbl}${sort.key === key ? (sort.dir < 0 ? ' ▾' : ' ▴') : ''}</th>`;
    const toggle = `<div style="display:flex;gap:8px;margin-bottom:12px">
      <button class="btn ${mode === 'mates' ? 'primary' : ''}" data-played="mates">Holdkammerater</button>
      <button class="btn ${mode === 'opps' ? 'primary' : ''}" data-played="opps">Modstandere</button></div>`;
    if (!rows.length) return toggle + `<div class="empty">${mode === 'mates' ? 'Ingen holdkammerater med mindst 2 fælles kampe i de valgte kampe.' : 'Ingen modstandere fundet.'}</div>`;
    return toggle + `<table><thead><tr>${th('name', 'Spiller')}${th('n', 'Kampe sammen', 'num')}${th('wr', mode === 'mates' ? 'Win rate sammen' : 'Din win rate mod', 'num')}${th('kd', 'Deres K/D', 'num')}${th('rating', 'Deres rating', 'num')}${th('last', 'Sidst set', 'num')}<th></th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td><div class="map-cell">${avatarHtml(r.sid, r.name)}${playerLink(r.sid, r.name)}</div></td>
        <td class="num">${r.n}</td><td class="num"><span class="${r.wr >= 50 ? 'pos' : 'neg'}">${num(r.wr, 0)} %</span> <span class="muted">(${r.w}–${r.n - r.w - r.t}${r.t ? '–' + r.t : ''})</span></td>
        <td class="num ${kdClass(r.kd)}">${num(r.kd, 2)}</td><td class="num ${ratingCls(r.rating)}">${signed(r.rating)}</td><td class="num">${dateFmt(r.last)}</td>
        <td class="num">${state.friends.some((f) => f.id === r.sid) ? '<span class="muted" style="font-size:12px">I sammenligning</span>' : `<button class="btn" style="padding:4px 10px" data-addfriend="${esc(r.sid)}">+ Sammenlign</button>`}</td></tr>`).join('')}</tbody></table>
      ${hidden ? `<p class="muted" style="font-size:12px">${hidden} spillere med kun én fælles kamp er skjult.</p>` : ''}`;
  }

  // ---------- render ----------
    // ---------- SAMMENLIGN ----------
  const PCOL = ['#3b82f6', '#f59e0b', '#22c55e', '#ec4899', '#a855f7', '#06b6d4', '#ef4444', '#14b8a6', '#eab308'];

  async function addFriend(input, { persist = true } = {}) {
    const raw = String(input || '').trim();
    if (!raw) return;
    const guess = raw.match(/7656119\d{10}/)?.[0];
    if (guess && (guess === state.data?.id || state.friends.some((f) => f.id === guess))) { flash('Spilleren er allerede med i sammenligningen.'); return; }
    if (state.friends.length >= 8) { flash('Du kan højst sammenligne med 8 venner ad gangen.'); return; }
    const f = { id: guess || raw, status: 'loading' };
    state.friends.push(f); render();
    const res = await window.api.loadFriend(raw);
    if (!res.ok) { f.status = 'error'; f.error = res.error; render(); return; }
    const d = res.data;
    if (d.id === state.data?.id || state.friends.some((x) => x !== f && x.id === d.id)) { state.friends.splice(state.friends.indexOf(f), 1); flash('Spilleren er allerede med i sammenligningen.'); render(); return; }
    if (d.leetifyMissing) {
      // Ingen Leetify-profil: brug vennens rækker fra dine egne kampe
      f.steamOnly = true; f.rFactor = state.rFactor;
      Object.assign(f, { id: d.id, status: 'ok', data: d, matches: processMatches(state.data.matches, d.id, state.rFactor) });
    } else {
      const rs = (d.matches || []).flatMap((m) => (m.stats || []).map((x) => x.leetify_rating)).filter(Number.isFinite);
      f.rFactor = rs.length && Math.max(...rs.map(Math.abs)) <= 1 ? 100 : 1;
      Object.assign(f, { id: d.id, status: 'ok', data: d, matches: processMatches(d.matches, d.id, f.rFactor) });
    }
    if (persist) saveFriends();
    render();
  }
  function saveFriends() { window.api.setFriends(state.friends.filter((f) => f.status !== 'error' && /^7656119\d{10}$/.test(f.id)).map((f) => f.id)); }
  function flash(msg) { const el = $('#compareMsg'); if (el) { el.textContent = msg; setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 4000); } }

  function playerSet() {
    const me = { id: state.data.id, color: PCOL[0], data: state.data, matches: state.matches, me: true };
    const fr = state.friends.map((f, i) => ({ ...f, color: PCOL[(i + 1) % PCOL.length] }));
    return [me, ...fr];
  }
  const pName = (P) => P.data ? (P.data.profile?.name || P.data.basic?.name || P.data.summaries?.[P.id]?.name || P.id) : P.id;

  function tabCompare() {
    const players = playerSet();
    const ok = players.filter((P) => P.me || P.status === 'ok');
    ok.forEach((P) => { P.a = agg(filtered({ list: P.matches })); P.p = P.data.profile || {}; });
    const chips = players.map((P) => {
      const name = P.status === 'loading' ? 'Henter …' : P.status === 'error' ? P.id : pName(P);
      return `<span class="chip" style="border-color:${P.color}">
        <i style="background:${P.color}"></i>${P.me ? '<b>' + esc(name) + '</b> (dig)' : P.status === 'ok' ? playerLink(P.id, name) : esc(name)}
        ${P.status === 'error' ? `<span class="flag" title="${esc(P.error)}">⚠ fejl</span>` : ''}
        ${P.steamOnly ? '<span class="src-tag" title="Ingen Leetify-profil – viser Steam-tal og fælles kampe">Steam + fælles kampe</span>' : ''}
        ${P.me ? '' : `<button class="chip-x" data-removefriend="${esc(P.id)}" title="Fjern">×</button>`}</span>`;
    }).join('');
    const errs = players.filter((P) => P.status === 'error').map((P) => `<div class="warn-box"><b>${esc(P.id)}:</b> ${esc(P.error)}</div>`).join('')
      + players.filter((P) => P.steamOnly).map((P) => `<div class="info-box"><b>${esc(pName(P))}</b> bruger ikke Leetify. Sammenligningen bygger derfor på <b>Steams livstidstal</b>${P.data.steamStats ? '' : ' (ikke tilgængelige – kræver Steam API-nøgle og offentlige spildetaljer)'} og på <b>${P.matches.length} fælles kampe</b> fra dine egne Leetify-data.</div>`).join('');
    const head = `<form id="friendForm" class="friend-form">
        <input id="friendInput" type="text" spellcheck="false" autocomplete="off" placeholder="Tilføj ven: Steam ID eller link til Steam-profil">
        <button class="btn primary" type="submit">+ Tilføj</button>
        <span id="compareMsg" class="muted" style="font-size:12px"></span>
      </form>
      <div class="chips">${chips}</div>${errs}`;
    if (ok.length < 2) {
      return head + `<div class="empty"><h3>Sammenlign dine stats med venner</h3>Indsæt en vens Steam ID eller profil-link ovenfor. Du kan også trykke <b>+ Sammenlign</b> ud for en spiller under <b>Played With</b>.<br><br>
        <span style="font-size:12px">Vennen skal have logget ind på leetify.com én gang, ellers har Leetify ingen data om dem.</span></div>`;
    }

    // radar
    const kd = (P) => P.a.kd;
    const allLeetify = ok.every((P) => P.p.rating && Number.isFinite(P.p.rating.aim));
    const axes = allLeetify ? ['Aim', 'Utility', 'Positioning', 'K/D', 'HS %', 'Win rate'] : ['K/D', 'ADR', 'HS %', 'Win rate', 'Kills/runde', 'Overlevelse'];
    const radar = allLeetify ? Charts.radar(ok.map((P) => ({
      name: pName(P), color: P.color,
      values: [P.p.rating?.aim || 0, P.p.rating?.utility || 0, P.p.rating?.positioning || 0, Math.min(100, (kd(P) / 2) * 100), P.a.hs || 0, P.a.wr || 0],
      tips: [num(P.p.rating?.aim, 0), num(P.p.rating?.utility, 0), num(P.p.rating?.positioning, 0), num(kd(P), 2), num(P.a.hs, 1) + ' %', num(P.a.wr, 0) + ' %'],
    })), axes) : Charts.radar(ok.map((P) => {
      const kpr = P.a.rounds ? P.a.k / P.a.rounds : 0, surv = P.a.rounds ? (1 - P.a.d / P.a.rounds) * 100 : 0;
      return { name: pName(P), color: P.color,
        values: [Math.min(100, (kd(P) / 2) * 100), Math.min(100, ((P.a.adr || 0) / 150) * 100), P.a.hs || 0, P.a.wr || 0, Math.min(100, (kpr / 1.2) * 100), surv],
        tips: [num(kd(P), 2), num(P.a.adr, 1), num(P.a.hs, 1) + ' %', num(P.a.wr, 0) + ' %', num(kpr, 2), num(surv, 0) + ' %'] };
    }), axes);
    const radarNote = allLeetify ? 'Aim, Utility og Positioning er Leetifys 0–100-score. K/D vises på en skala, hvor 2,0 er yderkanten.'
      : 'Beregnet ud fra kampene (for venner uden Leetify: jeres fælles kampe). Yderkant: K/D 2,0 · ADR 150 · 1,2 kills pr. runde.';

    // tabel
    const st = (P) => P.p.stats || {}, rt = (P) => P.p.rating || {};
    const rows = [
      ['Rangering'],
      ['Premier', (P) => P.p.ranks?.premier || NaN, (v) => num(v), 'high'],
      ['FACEIT Elo', (P) => P.p.ranks?.faceit_elo || NaN, (v) => num(v), 'high'],
      ['Leetify rating (samlet)', (P) => lr(P.p.ranks?.leetify, P.me ? state.rFactor : P.rFactor), (v) => signed(v), 'high'],
      ['Resultater (valgte kampe)'],
      ['Kampe', (P) => P.a.n, (v) => num(v), null],
      ['Win rate', (P) => P.a.wr, (v) => num(v, 0) + ' %', 'high'],
      ['K/D', (P) => P.a.kd, (v) => num(v, 2), 'high'],
      ['ADR', (P) => P.a.adr, (v) => num(v, 1), 'high'],
      ['HS %', (P) => P.a.hs, (v) => num(v, 1) + ' %', 'high'],
      ['Leetify rating pr. kamp', (P) => P.a.rating, (v) => signed(v), 'high'],
      ['Kills pr. runde', (P) => (P.a.rounds ? P.a.k / P.a.rounds : NaN), (v) => num(v, 2), 'high'],
      ['Deaths pr. runde', (P) => (P.a.rounds ? P.a.d / P.a.rounds : NaN), (v) => num(v, 2), 'low'],
      ['MVP pr. kamp', (P) => (P.a.n ? P.a.mvp / P.a.n : NaN), (v) => num(v, 2), 'high'],
      ['3K+ pr. 10 kampe', (P) => (P.a.n ? ((P.a.m3 + P.a.m4 + P.a.m5) / P.a.n) * 10 : NaN), (v) => num(v, 1), 'high'],
      ['Spillestil (Leetify)'],
      ['Aim', (P) => rt(P).aim, (v) => num(v, 0), 'high'],
      ['Utility', (P) => rt(P).utility, (v) => num(v, 0), 'high'],
      ['Positioning', (P) => rt(P).positioning, (v) => num(v, 0), 'high'],
      ['Opening duels', (P) => rel(rt(P).opening), (v) => signed(v), 'high'],
      ['Clutching', (P) => rel(rt(P).clutch), (v) => signed(v), 'high'],
      ['Skydning'],
      ['Præcision (fjende set)', (P) => pctv(st(P).accuracy_enemy_spotted), (v) => num(v, 1) + ' %', 'high'],
      ['Headshot-præcision', (P) => pctv(st(P).accuracy_head), (v) => num(v, 1) + ' %', 'high'],
      ['Spray-præcision', (P) => pctv(st(P).spray_accuracy), (v) => num(v, 1) + ' %', 'high'],
      ['Counter-strafing', (P) => pctv(st(P).counter_strafing_good_shots_ratio), (v) => num(v, 1) + ' %', 'high'],
      ['Crosshair placement', (P) => st(P).preaim, (v) => num(v, 1) + '°', 'low'],
      ['Time to Damage', (P) => aimStats(filtered({ list: P.matches }), st(P)).ttd, (v) => num(v, 0) + ' ms', 'low'],
      ['Utility & trades'],
      ['Fjender blindet pr. flash', (P) => st(P).flashbang_hit_foe_per_flashbang, (v) => num(v, 2), 'high'],
      ['HE-skade (gns.)', (P) => st(P).he_foes_damage_avg, (v) => num(v, 1), 'high'],
      ['Utility ubrugt ved død', (P) => st(P).utility_on_death_avg, (v) => '$' + num(v, 0), 'low'],
      ['Trade kills lykkedes', (P) => pctv(st(P).trade_kills_success_percentage), (v) => num(v, 0) + ' %', 'high'],
    ];
    const ss = (P) => P.data.steamStats || {};
    const ratio = (a, b) => (Number.isFinite(a) && b ? a / b : NaN);
    if (ok.some((P) => P.data.steamStats)) rows.push(['Livstid (Steam)'],
      ['Kills i alt', (P) => ss(P).total_kills ?? NaN, (v) => num(v), null],
      ['K/D', (P) => ratio(ss(P).total_kills, ss(P).total_deaths), (v) => num(v, 2), 'high'],
      ['HS %', (P) => ratio(ss(P).total_kills_headshot, ss(P).total_kills) * 100, (v) => num(v, 1) + ' %', 'high'],
      ['Træfprocent', (P) => ratio(ss(P).total_shots_hit, ss(P).total_shots_fired) * 100, (v) => num(v, 1) + ' %', 'high'],
      ['Vundne kampe', (P) => ratio(ss(P).total_matches_won, ss(P).total_matches_played) * 100, (v) => num(v, 0) + ' %', 'high'],
      ['Vundne runder', (P) => ratio(ss(P).total_wins, ss(P).total_rounds_played) * 100, (v) => num(v, 0) + ' %', 'high'],
      ['MVP pr. kamp', (P) => ratio(ss(P).total_mvps, ss(P).total_matches_played), (v) => num(v, 2), 'high'],
      ['Skade pr. runde', (P) => ratio(ss(P).total_damage_done, ss(P).total_rounds_played), (v) => num(v, 1), 'high'],
      ['Timer spillet', (P) => ratio(ss(P).total_time_played, 3600), (v) => num(v, 0) + ' t', null],
      ['Favoritvåben', (P) => { const best = Object.keys(WEAPONS).map((k) => [k, ss(P)['total_kills_' + k] || 0]).sort((a, b) => b[1] - a[1])[0]; return best && best[1] ? `${WEAPONS[best[0]][0]} (${num(best[1])})` : ''; }, null, 'text']);
    const body = rows.map((r) => {
      if (r.length === 1) return `<tr class="grp"><td colspan="${ok.length + 1}">${esc(r[0])}</td></tr>`;
      const [lbl, get, fmt, better] = r;
      if (better === 'text') return `<tr><td class="muted">${esc(lbl)}</td>${ok.map((P) => `<td class="num">${esc(get(P) || '–')}</td>`).join('')}</tr>`;
      const vals = ok.map((P) => { const v = get(P); return Number.isFinite(v) ? +fmt(v).replace(/[^\d,+-]/g, '').replace(',', '.') : NaN; });
      const fin = vals.filter(Number.isFinite);
      const best = better && fin.length > 1 ? (better === 'high' ? Math.max(...fin) : Math.min(...fin)) : null;
      const span = fin.length ? Math.max(...fin.map(Math.abs)) || 1 : 1;
      return `<tr><td class="muted">${esc(lbl)}</td>${vals.map((v, i) => {
        const isBest = best !== null && v === best && fin.filter((x) => x === best).length < fin.length;
        const w = Number.isFinite(v) && better ? Math.max(3, (Math.abs(v) / span) * 100) : 0;
        return `<td class="num cmp-cell ${isBest ? 'best' : ''}">${Number.isFinite(v) ? fmt(v) : '–'}${w ? `<div class="cmp-bar"><i style="width:${w}%;background:${ok[i].color}"></i></div>` : ''}</td>`;
      }).join('')}</tr>`;
    }).join('');
    const wins = ok.map(() => 0);
    rows.forEach((r) => { if (r.length < 4 || !r[3] || r[3] === 'text') return; const vals = ok.map((P) => { const v = r[1](P); return Number.isFinite(v) ? +r[2](v).replace(/[^\d,+-]/g, '').replace(',', '.') : NaN; }); const fin = vals.filter(Number.isFinite); if (fin.length < 2) return; const b = r[3] === 'high' ? Math.max(...fin) : Math.min(...fin); if (fin.filter((x) => x === b).length === 1) wins[vals.indexOf(b)]++; });
    const table = `<table class="cmp-table"><thead><tr><th></th>${ok.map((P, i) => `<th class="num"><div class="cmp-head"><i style="background:${P.color}"></i>${esc(pName(P))}</div><div class="muted" style="font-weight:400;text-transform:none;letter-spacing:0">${wins[i]} kategorier vundet${P.steamOnly ? `<br>kampe: kun ${P.a.n} fælles` : ''}</div></th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;

    // indbyrdes kampe (fra dine egne kampe)
    const mine = filtered({ ignoreMap: true });
    const h2h = ok.filter((P) => !P.me).map((P) => {
      const together = mine.filter((m) => m.mates.some((x) => x.steam64_id === P.id));
      const against = mine.filter((m) => m.opps.some((x) => x.steam64_id === P.id));
      const wl = (l) => `${l.filter((m) => m.outcome === 'win').length}–${l.filter((m) => m.outcome === 'loss').length}${l.some((m) => m.outcome === 'tie') ? '–' + l.filter((m) => m.outcome === 'tie').length : ''}`;
      const recent = [...together.map((m) => [m, 'Sammen']), ...against.map((m) => [m, 'Mod'])].sort((x, y) => y[0].date - x[0].date).slice(0, 6);
      const theirRow = (m) => [...m.mates, ...m.opps].find((x) => x.steam64_id === P.id) || {};
      return `<div class="box"><h3 style="display:flex;align-items:center;gap:8px"><i style="width:10px;height:10px;border-radius:2px;background:${P.color};display:inline-block"></i>Dig og ${esc(pName(P))}</h3>
        <div class="grid g2" style="gap:10px;margin-bottom:10px">
          <div class="tile" style="padding:10px 12px"><div class="lbl">Som holdkammerater</div><div class="val" style="font-size:22px">${together.length} <span class="muted" style="font-size:13px">kampe</span></div><div class="sub">V–T: ${wl(together)}</div></div>
          <div class="tile" style="padding:10px 12px"><div class="lbl">Mod hinanden</div><div class="val" style="font-size:22px">${against.length} <span class="muted" style="font-size:13px">kampe</span></div><div class="sub">Din V–T: ${wl(against)}</div></div>
        </div>
        ${recent.length ? `<table><thead><tr><th></th><th>Map</th><th>Dato</th><th class="num">Resultat</th><th class="num">Din K/D</th><th class="num">Deres K/D</th></tr></thead><tbody>${recent.map(([m, kind]) => { const t = theirRow(m); const tkd = t.total_deaths ? t.total_kills / t.total_deaths : t.total_kills; return `<tr><td><span class="src-tag">${kind}</span></td><td>${esc(mapName(m.map))}</td><td>${dateFmt(m.date)}</td><td class="num"><b class="${m.outcome}">${m.myS} : ${m.opS}</b></td><td class="num ${kdClass(m.d ? m.k / m.d : m.k)}">${num(m.d ? m.k / m.d : m.k, 2)}</td><td class="num ${kdClass(tkd)}">${num(tkd, 2)}</td></tr>`; }).join('')}</tbody></table>`
        : '<div class="muted" style="font-size:13px">Ingen fælles kampe blandt dine hentede kampe.</div>'}</div>`;
    }).join('');

    return head + `
      <div class="grid" style="grid-template-columns:minmax(320px,420px) 1fr;gap:16px;align-items:start;margin-top:14px">
        <div class="box"><h3>Profil-overblik</h3>${radar}
          <div class="chips" style="justify-content:center;margin-top:4px">${ok.map((P) => `<span style="font-size:12px;color:var(--muted)"><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${P.color};margin-right:5px"></i>${esc(pName(P))}</span>`).join('')}</div>
          <p class="muted" style="font-size:11px;margin:10px 0 0">${radarNote}</p>
        </div>
        <div class="box" style="padding:6px 6px 0;overflow-x:auto">${table}</div>
      </div>
      ${h2h ? `<div class="section-title">Indbyrdes kampe (fra dine hentede kampe)</div><div class="grid g2">${h2h}</div>` : ''}
      <p class="muted" style="font-size:12px;margin-top:14px">Filtrene øverst (kilde, antal kampe, map) gælder for alle spillere, så I sammenlignes på samme grundlag. Bedste værdi i hver række er fremhævet.</p>`;
  }

  const TABS = { stats: tabStats, graphs: tabGraphs, weapons: tabWeapons, maps: tabMaps, matches: tabMatches, played: tabPlayed, compare: tabCompare };
  function render() {
    if (!state.data) return;
    renderFilters();
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
    $('#mapSel').parentElement.classList.toggle('hidden', ['maps', 'weapons'].includes(state.tab));
    try { $('#tabContent').innerHTML = TABS[state.tab](); }
    catch (e) { console.error(e); $('#tabContent').innerHTML = `<div class="empty"><h3>Fejl i visningen</h3>${esc(e.message)}</div>`; }
  }

  function setStatus(kind, title, msg) {
    const el = $('#status');
    if (!kind) { el.innerHTML = ''; el.className = 'status'; return; }
    el.className = 'status' + (kind === 'error' ? ' error' : '');
    el.innerHTML = (kind === 'loading' ? '<div class="spinner"></div>' : '') + `<h2>${esc(title)}</h2><div>${esc(msg || '')}</div>`;
  }

  let friendsLoaded = false;
  // Topbjælke: knapper afhængigt af om man ser sin egen profil
  function updateTopbar() {
    const mine = state.myId && state.data && state.data.id === state.myId;
    $('#refreshBtn').classList.toggle('hidden', !state.data);
    $('#backBtn').classList.toggle('hidden', !state.myId || mine || !state.data);
    const v = $('#viewing');
    if (state.data && !mine) {
      const p = state.data.profile, nm = p?.name || state.data.basic?.name || state.data.id;
      v.innerHTML = `Du ser stats for <b>${esc(nm)}</b>`; v.classList.remove('hidden');
    } else v.classList.add('hidden');
  }

  function showOnboarding(errMsg) {
    $('#panel').classList.add('hidden'); $('#playerHeader').classList.add('hidden');
    const el = $('#status'); el.className = 'status';
    el.innerHTML = `<div class="onboard">
      <div class="logo big">CS2</div>
      <h2>Velkommen til CS2 Stats</h2>
      <p class="muted">Indsæt dit Steam ID eller linket til din Steam-profil. Du skal kun gøre det én gang, og bagefter kan det ændres under Indstillinger.</p>
      <form id="onboardForm" class="onboard-form">
        <input id="onboardInput" type="text" spellcheck="false" autocomplete="off" placeholder="7656119… eller https://steamcommunity.com/profiles/…" autofocus>
        <button class="btn primary" type="submit">Kom i gang</button>
      </form>
      ${errMsg ? `<div class="warn-box" style="text-align:left">${esc(errMsg)}</div>` : ''}
      <ol class="onboard-help">
        <li>Åbn Steam og klik på dit navn → <b>Profil</b>.</li>
        <li>Højreklik et tomt sted og vælg <b>Kopiér side-URL</b>, og indsæt linket her.</li>
        <li>For at få stats skal du have logget ind på <a href="https://leetify.com" target="_blank">leetify.com</a> med Steam én gang.</li>
      </ol></div>`;
    $('#onboardForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const v = $('#onboardInput').value.trim();
      if (v) load(v, { setMine: true });
    });
  }

  async function load(input, { setMine = false } = {}) {
    setStatus('loading', 'Henter statistik …', 'Det kan tage et par sekunder.');
    $('#panel').classList.add('hidden'); $('#playerHeader').classList.add('hidden');
    $('#warnings').textContent = '';
    const res = await window.api.load(input);
    if (!res.ok) {
      if (setMine || !state.myId) { showOnboarding(res.error); return; }
      setStatus('error', 'Kunne ikke hente data', res.error); updateTopbar(); return;
    }
    if (setMine) { state.myId = res.data.id; await window.api.setSettings({ myId: res.data.id }); }
    const d = res.data;
    state.data = d;
    // Skaler Leetify-rating, hvis API'et leverer brøker (0.034 = +3.4)
    const rs = (d.matches || []).flatMap((m) => (m.stats || []).map((s) => s.leetify_rating)).filter(Number.isFinite);
    state.rFactor = rs.length && Math.max(...rs.map(Math.abs)) <= 1 ? 100 : 1;
    state.matches = processMatches(d.matches, d.id);
    if (state.friends.some((f) => f.id === d.id)) state.friends = state.friends.filter((f) => f.id !== d.id);
    state.friends.forEach((f) => { if (f.steamOnly) f.matches = processMatches(d.matches, f.id, state.rFactor); });
    if (!friendsLoaded) { friendsLoaded = true; const saved = (await window.api.getSettings()).friends || []; for (const fid of saved) if (fid !== d.id) addFriend(fid, { persist: false }); }
    state.openMatch = null;
    state.focusMap = null;
    $('#warnings').textContent = (res.warnings || []).join('  ·  ');
    setStatus(null);
    renderHeader();
    $('#panel').classList.remove('hidden');
    updateTopbar();
    render();
  }

  // ---------- events ----------
  $('#tabContent').addEventListener('change', (e) => {
    if (e.target.id === 'goalSel') { state.goal = +e.target.value; try { localStorage.setItem('goalBracket', state.goal); } catch {} render(); }
  });
  $('#tabContent').addEventListener('submit', (e) => {
    if (e.target.id === 'friendForm') { e.preventDefault(); const v = $('#friendInput').value.trim(); if (v) addFriend(v); }
  });
  $('#refreshBtn').addEventListener('click', () => { if (state.data) load(state.data.id); });
  $('#backBtn').addEventListener('click', () => { if (state.myId) { state.tab = 'stats'; load(state.myId); } });
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) { state.tab = b.dataset.tab; render(); } });
  $('#sourceSel').addEventListener('change', (e) => { state.source = e.target.value; render(); });
  $('#limitSel').addEventListener('change', (e) => { state.limit = e.target.value; render(); });
  $('#mapSel').addEventListener('change', (e) => { state.map = e.target.value; render(); });
  $('#tabContent').addEventListener('click', (e) => {
    const pl = e.target.closest('[data-player]');
    if (pl) { e.stopPropagation(); state.tab = 'stats'; state.source = 'all'; state.map = 'all'; load(pl.dataset.player); return; }
    const srt = e.target.closest('[data-sort]');
    if (srt) {
      const [grp, key] = srt.dataset.sort.split(':');
      const cur = state.sort[grp] || {};
      state.sort[grp] = { key, dir: cur.key === key ? -cur.dir : key === 'name' ? 1 : -1 };
      render(); return;
    }
    const mf = e.target.closest('[data-mapfocus]');
    if (mf) {
      const v = mf.dataset.mapfocus;
      state.focusMap = v && !(state.focusMap && sameMap(state.focusMap, v)) ? v : null;
      render();
      if (state.focusMap) $('#main').scrollTo({ top: $('#panel').offsetTop - 10, behavior: 'smooth' });
      return;
    }
    const af = e.target.closest('[data-addfriend]');
    if (af) { e.stopPropagation(); addFriend(af.dataset.addfriend); return; }
    const rf = e.target.closest('[data-removefriend]');
    if (rf) { state.friends = state.friends.filter((f) => f.id !== rf.dataset.removefriend); saveFriends(); render(); return; }
    const pm = e.target.closest('[data-played]');
    if (pm) { state.playedMode = pm.dataset.played; render(); return; }
    if (e.target.closest('[data-action="settings"]')) { openSettings(); return; }
    if (e.target.closest('a')) return;
    const row = e.target.closest('tr.row[data-match]');
    if (row) { state.openMatch = state.openMatch === row.dataset.match ? null : row.dataset.match; render(); }
  });

  async function openSettings() {
    const s = await window.api.getSettings();
    $('#myIdInput').value = s.myId || '';
    $('#updStatus').textContent = '';
    $('#leetifyKey').value = s.leetifyKey || '';
    $('#steamKey').value = s.steamKey || '';
    $('#settingsDlg').showModal();
  }
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#settingsDlg').addEventListener('close', async () => {
    if ($('#settingsDlg').returnValue !== 'save') return;
    await window.api.setSettings({ leetifyKey: $('#leetifyKey').value.trim(), steamKey: $('#steamKey').value.trim() });
    const newId = $('#myIdInput').value.trim();
    if (newId && newId !== state.myId) { state.tab = 'stats'; load(newId, { setMine: true }); }
    else if (state.data) load(state.data.id);
    else if (state.myId) load(state.myId);
  });

  // ---------- opdateringer ----------
  const upd = { info: null, dismissed: false, installing: false };
  const notesHtml = (t) => esc(String(t || '').trim()).replace(/^#+\s*/gm, '').replace(/^[-*]\s+/gm, '• ');
  function renderUpdateBanner() {
    const el = $('#updateBanner'), i = upd.info;
    if (!i?.available || upd.dismissed) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    el.innerHTML = `<div class="ub-icon">⬆</div>
      <div class="ub-text"><b>Version ${esc(i.latest)} er klar</b> <span class="muted">– du har ${esc(i.current)}</span>
        ${i.notes ? `<details><summary>Se hvad der er nyt</summary><div class="ub-notes">${notesHtml(i.notes)}</div></details>` : ''}
        <div class="ub-progress hidden"><div class="bar"><i id="ubBar" style="width:0%"></i></div><span id="ubText"></span></div>
      </div>
      <div class="ub-actions">
        <button class="btn primary" data-upd="install">Opdater nu</button>
        <button class="btn" data-upd="later">Senere</button>
      </div>`;
  }
  async function checkUpdates(manual) {
    const st = $('#updStatus');
    if (manual) { st.textContent = 'Søger efter opdateringer …'; $('#checkUpdBtn').disabled = true; }
    const r = await window.api.checkUpdate();
    if (manual) $('#checkUpdBtn').disabled = false;
    if (!r.ok) { if (manual) st.textContent = r.error; return; }
    upd.info = r;
    if (r.available) {
      upd.dismissed = false; renderUpdateBanner();
      if (manual) st.innerHTML = `Version <b>${esc(r.latest)}</b> er klar. Tryk <b>Opdater nu</b> i banneret øverst.`;
    } else if (manual) st.textContent = r.note || `Du har den nyeste version (${r.current}).`;
  }
  async function installUpdate() {
    if (upd.installing) return;
    upd.installing = true;
    const box = $('#updateBanner');
    box.querySelectorAll('button').forEach((b) => (b.disabled = true));
    box.querySelector('.ub-progress')?.classList.remove('hidden');
    const off = window.api.onUpdateProgress((p) => {
      if (p.phase === 'download') { $('#ubBar').style.width = p.percent + '%'; $('#ubText').textContent = `Henter opdatering … ${p.percent} %`; }
      if (p.phase === 'install') { $('#ubBar').style.width = '100%'; $('#ubText').textContent = 'Installerer … appen lukker og starter igen om et øjeblik. Godkend, hvis Windows spørger.'; }
    });
    const r = await window.api.installUpdate();
    if (!r.ok) {
      off(); upd.installing = false;
      box.querySelectorAll('button').forEach((b) => (b.disabled = false));
      $('#ubText').textContent = 'Fejl: ' + r.error;
    } else if (r.opened) { off(); upd.installing = false; $('#ubText').textContent = 'Udgivelsessiden er åbnet i din browser.'; }
  }
  $('#updateBanner').addEventListener('click', (e) => {
    const b = e.target.closest('[data-upd]');
    if (!b) return;
    if (b.dataset.upd === 'install') installUpdate();
    if (b.dataset.upd === 'later') { upd.dismissed = true; renderUpdateBanner(); }
  });
  $('#checkUpdBtn').addEventListener('click', () => checkUpdates(true));
  window.api.version().then((v) => { $('#verLabel').textContent = v; });
  setTimeout(() => checkUpdates(false), 2500);

  // ---------- start ----------
  window.api.getSettings().then((s) => {
    state.myId = s.myId || null;
    if (state.myId) load(state.myId); else showOnboarding();
  });
})();
