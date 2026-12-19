import { radarChart } from '../charts.js';
import { PLAYER_COLORS } from '../constants.js';
import { kdClass, playerLink, sectionTitle, swatch } from '../components.js';
import {
  escapeHtml,
  formatDate,
  formatNumber,
  formatSigned,
  isNumber,
  ratio,
  toPercent,
} from '../format.js';
import { mapName } from '../maps.js';
import { filteredMatches, state } from '../state.js';
import { aimStats, killDeathRatio, relativeRating, scaledRating, summarize } from '../stats.js';
import { favouriteWeapon } from './weapons.js';

const RECENT_SHARED_MATCHES = 6;

/** "Me" first, then friends, each with a fixed colour. */
function comparedPlayers() {
  const me = {
    id: state.data.id,
    me: true,
    status: 'ok',
    color: PLAYER_COLORS[0],
    data: state.data,
    matches: state.matches,
    ratingScale: state.ratingScale,
  };
  const friends = state.friends.map((f, i) => ({
    ...f,
    color: PLAYER_COLORS[(i + 1) % PLAYER_COLORS.length],
  }));
  return [me, ...friends];
}

const displayName = (p) =>
  p.data
    ? p.data.profile?.name || p.data.basic?.name || p.data.summaries?.[p.id]?.name || p.id
    : p.id;

function playerChip(p) {
  let name = displayName(p);
  if (p.status === 'loading') name = 'Henter …';
  if (p.status === 'error') name = p.id;

  let label = escapeHtml(name);
  if (p.me) label = `<b>${escapeHtml(name)}</b> (dig)`;
  else if (p.status === 'ok') label = playerLink(p.id, name);

  return `<span class="chip" style="border-color:${p.color}">
    ${swatch(p.color)}${label}
    ${p.status === 'error' ? `<span class="flag" title="${escapeHtml(p.error)}">⚠ fejl</span>` : ''}
    ${p.steamOnly ? '<span class="src-tag" title="Ingen Leetify-profil – viser Steam-tal og fælles kampe">Steam + fælles kampe</span>' : ''}
    ${p.me ? '' : `<button class="chip-x" data-removefriend="${escapeHtml(p.id)}" title="Fjern">×</button>`}
  </span>`;
}

function notices(players) {
  const errors = players
    .filter((p) => p.status === 'error')
    .map((p) => `<div class="warn-box"><b>${escapeHtml(p.id)}:</b> ${escapeHtml(p.error)}</div>`);
  const steamOnly = players
    .filter((p) => p.steamOnly)
    .map((p) => {
      const steamNote = p.data.steamStats
        ? ''
        : ' (ikke tilgængelige – kræver Steam API-nøgle og offentlige spildetaljer)';
      return `<div class="info-box"><b>${escapeHtml(displayName(p))}</b> bruger ikke Leetify. Sammenligningen bygger derfor på <b>Steams livstidstal</b>${steamNote} og på <b>${p.matches.length} fælles kampe</b> fra dine egne Leetify-data.</div>`;
    });
  return [...errors, ...steamOnly].join('');
}

function overviewRadar(players) {
  const allHaveLeetify = players.every((p) => isNumber(p.profile.rating?.aim));
  const kdScore = (kd) => Math.min(100, (kd / 2) * 100);

  if (allHaveLeetify) {
    const axes = ['Aim', 'Utility', 'Positioning', 'K/D', 'HS %', 'Win rate'];
    const series = players.map(({ profile, summary: s, color, ...p }) => {
      const r = profile.rating;
      return {
        name: displayName(p),
        color,
        values: [
          r.aim,
          r.utility || 0,
          r.positioning || 0,
          kdScore(s.kd),
          s.headshotPercent || 0,
          s.winRate || 0,
        ],
        tooltips: [
          formatNumber(r.aim),
          formatNumber(r.utility),
          formatNumber(r.positioning),
          formatNumber(s.kd, 2),
          `${formatNumber(s.headshotPercent, 1)} %`,
          `${formatNumber(s.winRate)} %`,
        ],
      };
    });
    return {
      chart: radarChart(series, axes),
      note: 'Aim, Utility og Positioning er Leetifys 0–100-score. K/D vises på en skala, hvor 2,0 er yderkanten.',
    };
  }

  const axes = ['K/D', 'ADR', 'HS %', 'Win rate', 'Kills/runde', 'Overlevelse'];
  const series = players.map(({ summary: s, color, ...p }) => {
    const killsPerRound = s.killsPerRound || 0;
    const survival = s.rounds ? (1 - s.deaths / s.rounds) * 100 : 0;
    return {
      name: displayName(p),
      color,
      values: [
        kdScore(s.kd),
        Math.min(100, ((s.adr || 0) / 150) * 100),
        s.headshotPercent || 0,
        s.winRate || 0,
        Math.min(100, (killsPerRound / 1.2) * 100),
        survival,
      ],
      tooltips: [
        formatNumber(s.kd, 2),
        formatNumber(s.adr, 1),
        `${formatNumber(s.headshotPercent, 1)} %`,
        `${formatNumber(s.winRate)} %`,
        formatNumber(killsPerRound, 2),
        `${formatNumber(survival)} %`,
      ],
    };
  });
  return {
    chart: radarChart(series, axes),
    note: 'Beregnet ud fra kampene (for venner uden Leetify: jeres fælles kampe). Yderkant: K/D 2,0 · ADR 150 · 1,2 kills pr. runde.',
  };
}

/**
 * Table rows: a group heading is { group }, a metric is
 * { label, value(player), format(value), better: 'high' | 'low' | null } and
 * a text row is { label, text(player) }.
 */
function metricRows(players) {
  const percent = (decimals) => (v) => `${formatNumber(v, decimals)} %`;
  const fixed = (decimals) => (v) => formatNumber(v, decimals);
  const stats = (p) => p.profile.stats || {};
  const rating = (p) => p.profile.rating || {};
  const steam = (p) => p.data.steamStats || {};

  const rows = [
    { group: 'Rangering' },
    {
      label: 'Premier',
      value: (p) => p.profile.ranks?.premier || NaN,
      format: fixed(0),
      better: 'high',
    },
    {
      label: 'FACEIT Elo',
      value: (p) => p.profile.ranks?.faceit_elo || NaN,
      format: fixed(0),
      better: 'high',
    },
    {
      label: 'Leetify rating (samlet)',
      value: (p) => scaledRating(p.profile.ranks?.leetify, p.ratingScale),
      format: (v) => formatSigned(v),
      better: 'high',
    },

    { group: 'Resultater (valgte kampe)' },
    { label: 'Kampe', value: (p) => p.summary.matches, format: fixed(0), better: null },
    { label: 'Win rate', value: (p) => p.summary.winRate, format: percent(0), better: 'high' },
    { label: 'K/D', value: (p) => p.summary.kd, format: fixed(2), better: 'high' },
    { label: 'ADR', value: (p) => p.summary.adr, format: fixed(1), better: 'high' },
    { label: 'HS %', value: (p) => p.summary.headshotPercent, format: percent(1), better: 'high' },
    {
      label: 'Leetify rating pr. kamp',
      value: (p) => p.summary.rating,
      format: (v) => formatSigned(v),
      better: 'high',
    },
    {
      label: 'Kills pr. runde',
      value: (p) => p.summary.killsPerRound,
      format: fixed(2),
      better: 'high',
    },
    {
      label: 'Deaths pr. runde',
      value: (p) => ratio(p.summary.deaths, p.summary.rounds),
      format: fixed(2),
      better: 'low',
    },
    {
      label: 'MVP pr. kamp',
      value: (p) => ratio(p.summary.mvps, p.summary.matches),
      format: fixed(2),
      better: 'high',
    },
    {
      label: '3K+ pr. 10 kampe',
      value: (p) => {
        const { 3: three, 4: four, 5: five } = p.summary.multiKills;
        return ratio(three + four + five, p.summary.matches) * 10;
      },
      format: fixed(1),
      better: 'high',
    },

    { group: 'Spillestil (Leetify)' },
    { label: 'Aim', value: (p) => rating(p).aim, format: fixed(0), better: 'high' },
    { label: 'Utility', value: (p) => rating(p).utility, format: fixed(0), better: 'high' },
    { label: 'Positioning', value: (p) => rating(p).positioning, format: fixed(0), better: 'high' },
    {
      label: 'Opening duels',
      value: (p) => relativeRating(rating(p).opening),
      format: (v) => formatSigned(v),
      better: 'high',
    },
    {
      label: 'Clutching',
      value: (p) => relativeRating(rating(p).clutch),
      format: (v) => formatSigned(v),
      better: 'high',
    },

    { group: 'Skydning' },
    {
      label: 'Præcision (fjende set)',
      value: (p) => toPercent(stats(p).accuracy_enemy_spotted),
      format: percent(1),
      better: 'high',
    },
    {
      label: 'Headshot-præcision',
      value: (p) => toPercent(stats(p).accuracy_head),
      format: percent(1),
      better: 'high',
    },
    {
      label: 'Spray-præcision',
      value: (p) => toPercent(stats(p).spray_accuracy),
      format: percent(1),
      better: 'high',
    },
    {
      label: 'Counter-strafing',
      value: (p) => toPercent(stats(p).counter_strafing_good_shots_ratio),
      format: percent(1),
      better: 'high',
    },
    {
      label: 'Crosshair placement',
      value: (p) => stats(p).preaim,
      format: (v) => `${formatNumber(v, 1)}°`,
      better: 'low',
    },
    {
      label: 'Time to Damage',
      value: (p) => aimStats(filteredMatches({ matches: p.matches }), stats(p)).timeToDamage,
      format: (v) => `${formatNumber(v)} ms`,
      better: 'low',
    },

    { group: 'Utility & trades' },
    {
      label: 'Fjender blindet pr. flash',
      value: (p) => stats(p).flashbang_hit_foe_per_flashbang,
      format: fixed(2),
      better: 'high',
    },
    {
      label: 'HE-skade (gns.)',
      value: (p) => stats(p).he_foes_damage_avg,
      format: fixed(1),
      better: 'high',
    },
    {
      label: 'Utility ubrugt ved død',
      value: (p) => stats(p).utility_on_death_avg,
      format: (v) => `$${formatNumber(v)}`,
      better: 'low',
    },
    {
      label: 'Trade kills lykkedes',
      value: (p) => toPercent(stats(p).trade_kills_success_percentage),
      format: percent(0),
      better: 'high',
    },
  ];

  if (players.some((p) => p.data.steamStats)) {
    rows.push(
      { group: 'Livstid (Steam)' },
      {
        label: 'Kills i alt',
        value: (p) => steam(p).total_kills ?? NaN,
        format: fixed(0),
        better: null,
      },
      {
        label: 'K/D',
        value: (p) => ratio(steam(p).total_kills, steam(p).total_deaths),
        format: fixed(2),
        better: 'high',
      },
      {
        label: 'HS %',
        value: (p) => ratio(steam(p).total_kills_headshot, steam(p).total_kills) * 100,
        format: percent(1),
        better: 'high',
      },
      {
        label: 'Træfprocent',
        value: (p) => ratio(steam(p).total_shots_hit, steam(p).total_shots_fired) * 100,
        format: percent(1),
        better: 'high',
      },
      {
        label: 'Vundne kampe',
        value: (p) => ratio(steam(p).total_matches_won, steam(p).total_matches_played) * 100,
        format: percent(0),
        better: 'high',
      },
      {
        label: 'Vundne runder',
        value: (p) => ratio(steam(p).total_wins, steam(p).total_rounds_played) * 100,
        format: percent(0),
        better: 'high',
      },
      {
        label: 'MVP pr. kamp',
        value: (p) => ratio(steam(p).total_mvps, steam(p).total_matches_played),
        format: fixed(2),
        better: 'high',
      },
      {
        label: 'Skade pr. runde',
        value: (p) => ratio(steam(p).total_damage_done, steam(p).total_rounds_played),
        format: fixed(1),
        better: 'high',
      },
      {
        label: 'Timer spillet',
        value: (p) => ratio(steam(p).total_time_played, 3600),
        format: (v) => `${formatNumber(v)} t`,
        better: null,
      },
      { label: 'Favoritvåben', text: (p) => favouriteWeapon(steam(p)) },
    );
  }
  return rows;
}

/** Values as shown (rounded), so players that display the same number tie. */
function displayedValues(row, players) {
  return players.map((p) => {
    const value = row.value(p);
    if (!isNumber(value)) return NaN;
    return Number(
      row
        .format(value)
        .replace(/[^\d,+-]/g, '')
        .replace(',', '.'),
    );
  });
}

/** Index of the single best player for a row, or -1 if there is no clear winner. */
function bestIndex(row, values) {
  const finite = values.filter(isNumber);
  if (!row.better || finite.length < 2) return -1;
  const best = row.better === 'high' ? Math.max(...finite) : Math.min(...finite);
  return finite.filter((v) => v === best).length === 1 ? values.indexOf(best) : -1;
}

function comparisonTable(players) {
  const rows = metricRows(players);
  const wins = players.map(() => 0);

  const body = rows
    .map((row) => {
      if (row.group)
        return `<tr class="grp"><td colspan="${players.length + 1}">${escapeHtml(row.group)}</td></tr>`;
      if (row.text) {
        const cells = players.map((p) => `<td class="num">${escapeHtml(row.text(p) || '–')}</td>`);
        return `<tr><td class="muted">${escapeHtml(row.label)}</td>${cells.join('')}</tr>`;
      }

      const values = displayedValues(row, players);
      const best = bestIndex(row, values);
      if (best >= 0) wins[best]++;
      const scale = Math.max(...values.filter(isNumber).map(Math.abs), 0) || 1;
      const cells = values.map((value, i) => {
        const bar =
          isNumber(value) && row.better
            ? `<div class="cmp-bar"><i style="width:${Math.max(3, (Math.abs(value) / scale) * 100)}%;background:${players[i].color}"></i></div>`
            : '';
        return `<td class="num cmp-cell${i === best ? ' best' : ''}">${isNumber(value) ? row.format(value) : '–'}${bar}</td>`;
      });
      return `<tr><td class="muted">${escapeHtml(row.label)}</td>${cells.join('')}</tr>`;
    })
    .join('');

  const head = players
    .map(
      (p, i) => `<th class="num">
        <div class="cmp-head">${swatch(p.color)}${escapeHtml(displayName(p))}</div>
        <div class="cmp-sub">${wins[i]} kategorier vundet${p.steamOnly ? `<br>kampe: kun ${p.summary.matches} fælles` : ''}</div>
      </th>`,
    )
    .join('');
  return `<table class="cmp-table"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function record(matches) {
  const count = (outcome) => matches.filter((m) => m.outcome === outcome).length;
  const ties = count('tie');
  return `${count('win')}–${count('loss')}${ties ? `–${ties}` : ''}`;
}

function headToHead(friend, myMatches) {
  const has = (list) => list.some((p) => p.steam64_id === friend.id);
  const together = myMatches.filter((m) => has(m.teammates));
  const against = myMatches.filter((m) => has(m.opponents));
  const recent = [
    ...together.map((m) => ({ match: m, kind: 'Sammen' })),
    ...against.map((m) => ({ match: m, kind: 'Mod' })),
  ]
    .sort((a, b) => b.match.date - a.match.date)
    .slice(0, RECENT_SHARED_MATCHES);

  const rows = recent
    .map(({ match: m, kind }) => {
      const theirs = [...m.teammates, ...m.opponents].find((p) => p.steam64_id === friend.id) || {};
      const myKd = killDeathRatio(m.kills, m.deaths);
      const theirKd = killDeathRatio(theirs.total_kills, theirs.total_deaths);
      return `<tr>
        <td><span class="src-tag">${kind}</span></td>
        <td>${escapeHtml(mapName(m.map))}</td>
        <td>${formatDate(m.date)}</td>
        <td class="num"><b class="${m.outcome}">${m.teamScore} : ${m.enemyScore}</b></td>
        <td class="num ${kdClass(myKd)}">${formatNumber(myKd, 2)}</td>
        <td class="num ${kdClass(theirKd)}">${formatNumber(theirKd, 2)}</td>
      </tr>`;
    })
    .join('');

  const table = rows
    ? `<table>
        <thead><tr><th></th><th>Map</th><th>Dato</th><th class="num">Resultat</th><th class="num">Din K/D</th><th class="num">Deres K/D</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>`
    : '<div class="note">Ingen fælles kampe blandt dine hentede kampe.</div>';

  const countTile = (label, matches, sub) => `<div class="tile compact">
      <div class="lbl">${label}</div>
      <div class="val">${matches.length} <span class="muted">kampe</span></div>
      <div class="sub">${sub}: ${record(matches)}</div>
    </div>`;

  return `<div class="box">
    <h3 class="h2h-title">${swatch(friend.color)}Dig og ${escapeHtml(displayName(friend))}</h3>
    <div class="grid g2 tight">
      ${countTile('Som holdkammerater', together, 'V–T')}
      ${countTile('Mod hinanden', against, 'Din V–T')}
    </div>
    ${table}
  </div>`;
}

const addFriendForm = `<form id="friendForm" class="friend-form">
  <input id="friendInput" type="text" spellcheck="false" autocomplete="off" placeholder="Tilføj ven: Steam ID eller link til Steam-profil">
  <button class="btn primary" type="submit">+ Tilføj</button>
  <span id="compareMsg" class="note inline"></span>
</form>`;

export function renderCompareTab() {
  const everyone = comparedPlayers();
  const header = `${addFriendForm}
    <div class="chips">${everyone.map(playerChip).join('')}</div>
    ${notices(everyone)}`;

  const players = everyone
    .filter((p) => p.status === 'ok')
    .map((p) => ({
      ...p,
      profile: p.data.profile || {},
      summary: summarize(filteredMatches({ matches: p.matches })),
    }));

  if (players.length < 2) {
    return `${header}<div class="empty">
      <h3>Sammenlign dine stats med venner</h3>
      Indsæt en vens Steam ID eller profil-link ovenfor. Du kan også trykke <b>+ Sammenlign</b> ud for en spiller under <b>Played With</b>.
      <p class="note">Vennen skal have logget ind på leetify.com én gang, ellers har Leetify ingen data om dem.</p>
    </div>`;
  }

  const radar = overviewRadar(players);
  const legend = players
    .map((p) => `<span>${swatch(p.color)}${escapeHtml(displayName(p))}</span>`)
    .join('');
  const myMatches = filteredMatches({ ignoreMap: true });
  const friendsSection = players
    .filter((p) => !p.me)
    .map((p) => headToHead(p, myMatches))
    .join('');

  return `${header}
    <div class="compare-layout">
      <div class="box">
        <h3>Profil-overblik</h3>
        ${radar.chart}
        <div class="legend centered">${legend}</div>
        <p class="note small">${radar.note}</p>
      </div>
      <div class="box table-box scroll-x">${comparisonTable(players)}</div>
    </div>
    ${friendsSection ? `${sectionTitle('Indbyrdes kampe (fra dine hentede kampe)')}<div class="grid g2">${friendsSection}</div>` : ''}
    <p class="note">Filtrene øverst (kilde, antal kampe, map) gælder for alle spillere, så I sammenlignes på samme grundlag. Bedste værdi i hver række er fremhævet.</p>`;
}
