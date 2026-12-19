import { radarChart } from '../charts.js';
import { PREMIER_BRACKETS, premierColor } from '../constants.js';
import { keyValue, kdClass, progressBar, sectionTitle, signClass, tile } from '../components.js';
import {
  escapeHtml,
  formatNumber,
  formatPercent,
  formatSigned,
  formatUnit,
  isNumber,
  toPercent,
} from '../format.js';
import { mapName } from '../maps.js';
import { filteredMatches, state } from '../state.js';
import { aimStats, relativeRating, summarize } from '../stats.js';

const GOAL_STORAGE_KEY = 'goalBracket';
const OUTCOME_LETTER = { win: 'W', loss: 'L', tie: 'T' };

function defaultGoalBracket() {
  const premier = state.data?.profile?.ranks?.premier;
  const current = PREMIER_BRACKETS.findIndex((b) => premier >= b.min && premier <= b.max);
  if (current < 0) return 2;
  return Math.min(PREMIER_BRACKETS.length - 1, current + 1);
}

function goalBracketIndex() {
  if (state.goalBracket == null) {
    let saved = null;
    try {
      saved = localStorage.getItem(GOAL_STORAGE_KEY);
    } catch {
      // Storage can be unavailable; fall back to the default.
    }
    state.goalBracket = saved == null ? defaultGoalBracket() : Number(saved);
  }
  return state.goalBracket;
}

export function setGoalBracket(index) {
  state.goalBracket = index;
  try {
    localStorage.setItem(GOAL_STORAGE_KEY, String(index));
  } catch {
    // Not persisted; the choice still applies for this session.
  }
}

function recentForm(matches) {
  const badges = matches
    .slice(0, 15)
    .map(
      (m) =>
        `<span class="form-badge ${m.outcome}" title="${escapeHtml(mapName(m.map))} ${m.teamScore}:${m.enemyScore}">${OUTCOME_LETTER[m.outcome]}</span>`,
    )
    .join('');
  return `${sectionTitle('Seneste form')}<div class="form-strip">${badges}</div>`;
}

function performanceCard() {
  const rating = state.data.profile?.rating;
  if (!rating || !isNumber(rating.aim)) return '';

  const bracketIndex = goalBracketIndex();
  const bracket = PREMIER_BRACKETS[bracketIndex] || PREMIER_BRACKETS[2];
  const skills = [
    { key: 'aim', label: 'Aim' },
    { key: 'positioning', label: 'Positioning' },
    { key: 'utility', label: 'Utility Usage' },
  ];
  // Same corner layout as Leetify: Aim on top, Utility bottom right, Positioning bottom left.
  const radarOrder = ['aim', 'utility', 'positioning'];
  const label = (key) => skills.find((s) => s.key === key).label;

  const radar = radarChart(
    [
      {
        name: 'Mål',
        color: '#7c4dcc',
        values: radarOrder.map((k) => bracket.goal[k]),
        fillOpacity: 0.1,
      },
      {
        name: 'Dig',
        color: '#e0567f',
        values: radarOrder.map((k) => rating[k]),
        fillOpacity: 0.16,
        tooltips: radarOrder.map((k) => formatNumber(rating[k])),
      },
    ],
    radarOrder.map(label),
    {
      size: 400,
      width: 600,
      height: 350,
      padding: 44,
      rings: [20, 30, 40, 50, 60, 70, 80, 90, 100],
      ringColor: '#2a2f3d',
      labelOffset: 118,
      labelSize: 15,
      labelColor: '#e6e9f0',
      spokes: false,
      dotRadius: 5,
      background: 'rgba(255,255,255,.015)',
      maxWidth: 640,
    },
  );

  const rows = skills
    .map(({ key, label }) => {
      const value = rating[key];
      const goal = bracket.goal[key];
      const diff = value - goal;
      return `<div class="perf-row">
        <div class="perf-row-top">
          <span>${label}</span>
          <span><b>${formatNumber(value)}</b> <span class="muted">/ mål ${goal}</span>
            <span class="perf-delta ${diff >= 0 ? 'pos' : 'neg'}">${formatSigned(diff, 0)}</span></span>
        </div>
        <div class="perf-track">
          <i class="perf-you" style="width:${Math.max(0, Math.min(100, value))}%"></i>
          <i class="perf-goal" style="left:${Math.min(100, goal)}%" title="Mål: ${goal}"></i>
        </div>
      </div>`;
    })
    .join('');

  const reached = skills.filter(({ key }) => rating[key] >= bracket.goal[key]).length;
  const summary =
    reached === skills.length
      ? `Du er på eller over målet i alle tre kategorier for <b>${bracket.label}</b>.`
      : `Du når målet for <b>${bracket.label}</b> i ${reached} af 3 kategorier.`;
  const premier = state.data.profile?.ranks?.premier;
  const options = PREMIER_BRACKETS.map(
    (b, i) => `<option value="${i}"${i === bracketIndex ? ' selected' : ''}>${b.label}</option>`,
  ).join('');

  return `<div class="perf-card">
    <div class="perf-head">
      <h3>Performance <span class="perf-q" title="Aim, Positioning og Utility er Leetifys 0–100-score for dine seneste kampe. Målet er et vejledende skøn for spillere i det valgte Premier-interval.">?</span></h3>
      <div class="perf-legend">
        <span><i class="you"></i>DIG</span><span><i class="goal"></i>MÅL</span>
        <label class="perf-select">
          <span class="premier-mini" style="color:${premierColor(bracket.min || 1)}">▮▮</span>
          <select id="goalSel">${options}</select>
        </label>
      </div>
    </div>
    <div class="perf-body">
      <div class="perf-radar">${radar}</div>
      <div class="perf-side">
        ${rows}
        <div class="perf-summary">${summary}
          ${premier ? `<br><span class="muted">Din Premier rating: <b style="color:${premierColor(premier)}">${formatNumber(premier)}</b></span>` : ''}
        </div>
        <p class="note small">Målværdierne er vejledende skøn, ikke Leetifys officielle tal.</p>
      </div>
    </div>
  </div>`;
}

function aimSection(matches, profileStats) {
  const aim = aimStats(matches, profileStats);
  const note = aim.fromMatches
    ? 'gennemsnit for de valgte kampe'
    : 'Leetify-gennemsnit for dine seneste kampe';
  const percent = (v) => formatPercent(v, 1);
  return `${sectionTitle('Aim', note)}
    <div class="grid g6">
      ${tile('Time to Damage', formatUnit(aim.timeToDamage, 0, 'ms'), { sub: 'Lavere er bedre', hint: 'Tid fra en fjende bliver synlig, til du gør skade' })}
      ${tile('Crosshair placement', isNumber(aim.crosshairPlacement) ? `${formatNumber(aim.crosshairPlacement, 1)}°` : '–', { sub: 'Lavere er bedre', hint: 'Hvor mange grader du skal flytte sigtet, når en fjende dukker op' })}
      ${tile('Headshot-præcision', percent(aim.headAccuracy), { sub: 'Træf i hovedet', hint: 'Andel af dine træf, der rammer hovedet' })}
      ${tile('Spray-præcision', percent(aim.sprayAccuracy), { sub: 'Efter første skud', hint: 'Træfprocent i sprays' })}
      ${tile('Counter-strafing', percent(aim.counterStrafing), { sub: 'Skud stillestående', hint: 'Andel af skud, hvor du stod stille' })}
      ${tile('Præcision (fjende set)', percent(aim.spottedAccuracy), { sub: 'Når fjenden er synlig', hint: 'Træfprocent, når en fjende er synlig' })}
    </div>`;
}

function skillBar(label, value) {
  const level = value >= 60 ? 'good' : value >= 40 ? 'ok' : 'low';
  return `<div class="skill">
    <div class="skill-top"><span>${label}</span><b>${formatNumber(value)}</b></div>
    ${progressBar(value, level)}
  </div>`;
}

const signedValue = (value) => `<span class="${signClass(value)}">${formatSigned(value)}</span>`;

function playstyleSection(rating, stats) {
  const percent = (v) => formatPercent(toPercent(v), 0);
  return `${sectionTitle('Spillestil', 'Leetify-gennemsnit for dine seneste kampe')}
    <div class="grid g3">
      <div class="box"><h3>Skills (0–100)</h3>
        ${skillBar('Aim', rating.aim)}
        ${skillBar('Utility', rating.utility)}
        ${skillBar('Positioning', rating.positioning)}
        ${keyValue('Opening duels', signedValue(relativeRating(rating.opening)))}
        ${keyValue('Clutching', signedValue(relativeRating(rating.clutch)))}
        ${keyValue('CT rating', signedValue(relativeRating(rating.ct_leetify)))}
        ${keyValue('T rating', signedValue(relativeRating(rating.t_leetify)))}
      </div>
      <div class="box"><h3>Dueller</h3>
        ${keyValue('Opening duel vundet (CT)', percent(stats.ct_opening_duel_success_percentage))}
        ${keyValue('Opening duel vundet (T)', percent(stats.t_opening_duel_success_percentage))}
        ${keyValue('Aggressive openings lykkedes (CT)', percent(stats.ct_opening_aggression_success_rate))}
        ${keyValue('Aggressive openings lykkedes (T)', percent(stats.t_opening_aggression_success_rate))}
        ${keyValue('Trade-muligheder pr. runde', formatNumber(stats.trade_kill_opportunities_per_round, 2))}
        ${keyValue('Flash førte til kill', percent(stats.flashbang_leading_to_kill))}
      </div>
      <div class="box"><h3>Utility & trades</h3>
        ${keyValue('Flashes kastet pr. kamp', formatNumber(stats.flashbang_thrown, 1))}
        ${keyValue('Fjender blindet pr. flash', formatNumber(stats.flashbang_hit_foe_per_flashbang, 2))}
        ${keyValue('Holdkammerater blindet pr. flash', formatNumber(stats.flashbang_hit_friend_per_flashbang, 2))}
        ${keyValue('Gns. blindtid', formatUnit(stats.flashbang_hit_foe_avg_duration, 2, 's'))}
        ${keyValue('HE-skade på fjender (gns.)', formatNumber(stats.he_foes_damage_avg, 1))}
        ${keyValue('Utility ubrugt ved død', isNumber(stats.utility_on_death_avg) ? `$${formatNumber(stats.utility_on_death_avg)}` : '–')}
        ${keyValue('Trade kills lykkedes', percent(stats.trade_kills_success_percentage))}
        ${keyValue('Død blev tradet', percent(stats.traded_deaths_success_percentage))}
      </div>
    </div>`;
}

export function renderStatsTab() {
  const matches = filteredMatches();
  const s = summarize(matches);
  const profile = state.data.profile || {};

  return `
    <div class="grid g6">
      ${tile('K/D', formatNumber(s.kd, 2), { sub: `${formatNumber(s.kills)} kills / ${formatNumber(s.deaths)} deaths`, className: kdClass(s.kd) })}
      ${tile('ADR', formatNumber(s.adr, 1), { sub: 'Skade pr. runde' })}
      ${tile('HS %', formatPercent(s.headshotPercent), { sub: `${formatNumber(s.headshotKills)} headshot-kills` })}
      ${tile('Win rate', formatPercent(s.winRate, 0), { sub: `${s.wins} V · ${s.ties} U · ${s.losses} T` })}
      ${tile('Leetify rating', formatSigned(s.rating), { sub: 'Gns. pr. kamp', className: signClass(s.rating) })}
      ${tile('Kampe', formatNumber(s.matches), { sub: `${formatNumber(s.rounds)} runder` })}
    </div>
    ${matches.length ? recentForm(matches) : ''}
    ${performanceCard()}
    ${aimSection(matches, profile.stats || {})}
    ${playstyleSection(profile.rating || {}, profile.stats || {})}
    ${sectionTitle('Multi-kills og totaler (valgte kampe)')}
    <div class="grid g6">
      ${tile('2K', formatNumber(s.multiKills[2]))}
      ${tile('3K', formatNumber(s.multiKills[3]))}
      ${tile('4K', formatNumber(s.multiKills[4]))}
      ${tile('ACE', formatNumber(s.multiKills[5]), { className: s.multiKills[5] ? 'pos' : '' })}
      ${tile('Assists', formatNumber(s.assists))}
      ${tile('MVP', formatNumber(s.mvps))}
    </div>`;
}
