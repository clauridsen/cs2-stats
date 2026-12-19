import { lineChart } from '../charts.js';
import { NEGATIVE_COLOR, POSITIVE_COLOR, competitiveRankName } from '../constants.js';
import {
  emptyState,
  kdClass,
  progressBar,
  sectionTitle,
  signClass,
  winLossBar,
} from '../components.js';
import {
  escapeHtml,
  formatDate,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatSigned,
  mean,
} from '../format.js';
import { mapBackground, mapIconUrl, mapName, mapThumbnail, sameMap } from '../maps.js';
import { filteredMatches, state } from '../state.js';
import { groupByMap, steamMapStats, summarize } from '../stats.js';

const RECENT_MATCHES_ON_MAP = 8;

function competitiveRanks() {
  const ranks = state.data.profile?.ranks?.competitive || [];
  return Object.fromEntries(ranks.map((r) => [r.map_name, r.rank]));
}

const rankSuffix = (rank) => (rank ? ` · ${escapeHtml(competitiveRankName(rank))}` : '');
const findGroup = (groups, map) => Object.keys(groups).find((key) => sameMap(key, map));

function bigStat(label, value, { className = '', sub = '' } = {}) {
  return `<div class="mf-stat">
    <b class="${className}">${value}</b><span>${label}</span>${sub ? `<small>${sub}</small>` : ''}
  </div>`;
}

function matchStats(map, matches) {
  const s = summarize(matches);
  const sideRating = (field) => mean(matches.map((m) => m.player[field])) * state.ratingScale;
  const ctRating = sideRating('ct_leetify_rating');
  const tRating = sideRating('t_leetify_rating');
  const threePlus = s.multiKills[3] + s.multiKills[4] + s.multiKills[5];

  const chart =
    matches.length >= 2
      ? lineChart(
          [...matches].reverse().map((m) => ({
            value: m.rating,
            label: formatShortDate(m.date),
            tooltip: `${formatDate(m.date)} · ${m.teamScore}:${m.enemyScore}`,
          })),
          {
            zeroLine: true,
            height: 170,
            format: (v) => formatSigned(v, 1),
            pointColor: (v) => (v >= 0 ? POSITIVE_COLOR : NEGATIVE_COLOR),
          },
        )
      : '<div class="empty compact">Kun én kamp</div>';

  const recent = matches
    .slice(0, RECENT_MATCHES_ON_MAP)
    .map(
      (m) => `<tr>
        <td class="result-strip ${m.outcome}"></td>
        <td>${formatDate(m.date)}</td>
        <td class="num"><b class="${m.outcome}">${m.teamScore} : ${m.enemyScore}</b></td>
        <td class="num">${m.kills}–${m.deaths}–${m.assists}</td>
        <td class="num">${formatNumber(m.adr)}</td>
        <td class="num ${signClass(m.rating)}">${formatSigned(m.rating)}</td>
      </tr>`,
    )
    .join('');

  return `<div class="mf-wl"><b class="win">${s.wins}</b> sejre · <b class="tie">${s.ties}</b> uafgjort · <b class="loss">${s.losses}</b> tab</div>
    ${winLossBar(s, { large: true })}
    <div class="mf-stats">
      ${bigStat('K/D', formatNumber(s.kd, 2), { className: kdClass(s.kd), sub: `${formatNumber(s.kills)} / ${formatNumber(s.deaths)}` })}
      ${bigStat('ADR', formatNumber(s.adr, 1))}
      ${bigStat('HS %', formatPercent(s.headshotPercent))}
      ${bigStat('Rating', formatSigned(s.rating), { className: signClass(s.rating) })}
      ${bigStat('Kills pr. runde', formatNumber(s.killsPerRound, 2))}
      ${bigStat('CT rating', formatSigned(ctRating), { className: signClass(ctRating) })}
      ${bigStat('T rating', formatSigned(tRating), { className: signClass(tRating) })}
      ${bigStat('3K+', formatNumber(threePlus), { sub: s.multiKills[5] ? `${s.multiKills[5]} ace` : '' })}
    </div>
    <div class="grid g2 align-start spaced">
      <div class="chart-box">
        <div class="chart-head"><h3>Rating pr. kamp på ${escapeHtml(mapName(map))}</h3></div>
        ${chart}
      </div>
      <div class="box table-box">
        <table>
          <thead><tr><th class="result-strip"></th><th>Dato</th><th class="num">Resultat</th><th class="num">K–D–A</th><th class="num">ADR</th><th class="num">Rating</th></tr></thead>
          <tbody>${recent}</tbody>
        </table>
      </div>
    </div>`;
}

function steamOnlyStats(map, steam) {
  const losses = steam ? steam.rounds - steam.wins : 0;
  const stats = steam
    ? `<div class="mf-stats four">
        ${bigStat('Runder spillet', formatNumber(steam.rounds))}
        ${bigStat('Runder vundet', formatNumber(steam.wins), { className: 'pos' })}
        ${bigStat('Runder tabt', formatNumber(losses), { className: 'neg' })}
        ${bigStat('Vundne runder', formatPercent(steam.winRate), { className: steam.winRate >= 50 ? 'pos' : 'neg' })}
      </div>
      ${winLossBar({ wins: steam.wins, losses }, { large: true })}`
    : '';
  return `${stats}<p class="note">Ingen Leetify-kampe på ${escapeHtml(mapName(map))} med de valgte filtre. Tallene ovenfor er dine livstidstal fra Steam (runder, ikke kampe).</p>`;
}

function focusPanel(map, matches, ranks) {
  const s = summarize(matches);
  const steam = steamMapStats(state.data.steamStats).find((r) => sameMap(r.map, map));
  const icon = mapIconUrl(map);

  let subtitle = 'Ingen data for dette map';
  if (s.matches) subtitle = `${s.matches} kampe`;
  else if (steam) subtitle = `${formatNumber(steam.rounds)} runder spillet (Steam)`;

  let headline = '';
  if (s.matches) {
    headline = `<div class="mf-wr"><b>${formatPercent(s.winRate, 0)}</b><span>win rate</span></div>`;
  } else if (steam) {
    headline = `<div class="mf-wr"><b>${formatPercent(steam.winRate, 0)}</b><span>vundne runder (Steam)</span></div>`;
  }

  const lifetime =
    steam && s.matches
      ? `<div class="mf-steam">Livstid på Steam: <b>${formatNumber(steam.rounds)}</b> runder spillet · <b>${formatNumber(steam.wins)}</b> vundet · <b>${formatPercent(steam.winRate)}</b> vundne runder</div>`
      : '';

  return `<div class="map-focus">
    <div class="mf-banner" style="background:${mapBackground(map, { shade: 0.15 })}">
      <button class="mf-close" data-mapfocus="" title="Luk">×</button>
      <div class="mf-title">
        ${icon ? `<img src="${escapeHtml(icon)}" alt="">` : ''}
        <div><h2>${escapeHtml(mapName(map))}</h2><div class="mf-sub">${subtitle}${rankSuffix(ranks[map])}</div></div>
      </div>
      ${headline}
    </div>
    <div class="mf-body">
      ${s.matches ? matchStats(map, matches) : steamOnlyStats(map, steam)}
      ${lifetime}
    </div>
  </div>`;
}

/** Compact picker with every map from Leetify matches and Steam, shown while a map is focused. */
function mapPicker(groups) {
  const steam = steamMapStats(state.data.steamStats);
  const maps = [];
  const add = (map) => {
    if (!maps.some((m) => sameMap(m, map))) maps.push(map);
  };
  Object.keys(groups)
    .sort((a, b) => groups[b].length - groups[a].length)
    .forEach(add);
  steam.forEach((row) => add(row.map));

  const items = maps.map((map) => {
    const played = groups[findGroup(groups, map)]?.length || 0;
    const steamRow = steam.find((row) => sameMap(row.map, map));
    let sub = '';
    if (played) sub = `${played} kampe`;
    else if (steamRow) sub = `${formatNumber(steamRow.rounds)} runder`;
    const active = sameMap(state.focusedMap, map) ? ' active' : '';
    return `<button class="ms-item${active}" data-mapfocus="${escapeHtml(map)}" title="${escapeHtml(mapName(map))}">
      <span class="ms-img" style="background:${mapBackground(map)}"></span>
      <span class="ms-name">${escapeHtml(mapName(map))}</span><span class="ms-sub">${sub}</span>
    </button>`;
  });
  return `<div class="map-strip">${items.join('')}</div>`;
}

function mapCard(map, matches, ranks) {
  const s = summarize(matches);
  return `<div class="map-card" data-mapfocus="${escapeHtml(map)}">
    <div class="map-banner" style="background:${mapBackground(map, { shade: 0.35 })}">
      <span>${escapeHtml(mapName(map))}</span><small>${s.matches} kampe${rankSuffix(ranks[map])}</small>
    </div>
    <div class="map-body">
      <div class="split-row">
        <span><b class="win">${s.wins}</b> V · <b class="tie">${s.ties}</b> U · <b class="loss">${s.losses}</b> T</span>
        <b>${formatPercent(s.winRate, 0)}</b>
      </div>
      ${winLossBar(s)}
      <div class="mini-stats">
        <div><b class="${kdClass(s.kd)}">${formatNumber(s.kd, 2)}</b><span>K/D</span></div>
        <div><b>${formatNumber(s.adr)}</b><span>ADR</span></div>
        <div><b>${formatNumber(s.headshotPercent)}%</b><span>HS</span></div>
        <div><b class="${signClass(s.rating)}">${formatSigned(s.rating, 1)}</b><span>Rating</span></div>
      </div>
    </div>
  </div>`;
}

function steamLifetimeTable(rows) {
  const body = rows
    .map((row) => {
      const selected = sameMap(state.focusedMap, row.map) ? ' sel' : '';
      const barClass = row.winRate >= 50 ? 'good' : 'bad';
      return `<tr class="row${selected}" data-mapfocus="${escapeHtml(row.map)}">
        <td><div class="map-cell">${mapThumbnail(row.map)}${escapeHtml(mapName(row.map))}</div></td>
        <td class="num">${formatNumber(row.rounds)}</td>
        <td class="num">${formatNumber(row.wins)}</td>
        <td class="num">${formatPercent(row.winRate)}</td>
        <td class="bar-cell">${progressBar(row.winRate, barClass)}</td>
      </tr>`;
    })
    .join('');
  return `${sectionTitle('Livstid pr. map (Steam – runder)')}
    <div class="box table-box">
      <table>
        <thead><tr><th>Map</th><th class="num">Runder spillet</th><th class="num">Runder vundet</th><th class="num">Vundne runder %</th><th class="bar-cell"></th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </div>`;
}

export function renderMapsTab() {
  const groups = groupByMap(filteredMatches({ ignoreMap: true }));
  const ranks = competitiveRanks();
  const steamRows = steamMapStats(state.data.steamStats);
  const cards = Object.entries(groups).sort((a, b) => b[1].length - a[1].length);

  let html = '';
  if (state.focusedMap) {
    const key = findGroup(groups, state.focusedMap) || state.focusedMap;
    html += mapPicker(groups) + focusPanel(key, groups[key] || [], ranks);
  } else {
    if (cards.length || steamRows.length) {
      html += '<p class="note intro">Klik på et map for at se det stort med flere detaljer.</p>';
    }
    html += cards.length
      ? `<div class="grid g3">${cards.map(([map, matches]) => mapCard(map, matches, ranks)).join('')}</div>`
      : emptyState('Ingen kampe med de valgte filtre.');
  }
  if (steamRows.length) html += steamLifetimeTable(steamRows);
  return html;
}
