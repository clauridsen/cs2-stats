import {
  avatar,
  emptyState,
  kdClass,
  playerLink,
  signClass,
  sortableHeader,
  sortRows,
} from '../components.js';
import {
  escapeHtml,
  formatDate,
  formatNumber,
  formatPercent,
  formatSigned,
  isNumber,
  mean,
} from '../format.js';
import { filteredMatches, playerName, state } from '../state.js';
import { killDeathRatio } from '../stats.js';

const MIN_SHARED_MATCHES = { teammates: 2, opponents: 1 };

function collectPlayers(matches, mode) {
  const players = {};
  for (const m of matches) {
    for (const p of mode === 'teammates' ? m.teammates : m.opponents) {
      const entry = (players[p.steam64_id] ||= {
        steamId: p.steam64_id,
        name: p.name,
        matches: 0,
        wins: 0,
        ties: 0,
        kills: 0,
        deaths: 0,
        ratings: [],
        lastSeen: m.date,
      });
      entry.matches++;
      if (m.outcome === 'win') entry.wins++;
      if (m.outcome === 'tie') entry.ties++;
      entry.kills += p.total_kills || 0;
      entry.deaths += p.total_deaths || 0;
      if (isNumber(p.leetify_rating)) entry.ratings.push(p.leetify_rating * state.ratingScale);
      if (m.date > entry.lastSeen) {
        entry.lastSeen = m.date;
        entry.name = p.name;
      }
    }
  }
  return Object.values(players).map((p) => ({
    ...p,
    name: playerName(p.steamId, p.name),
    winRate: (p.wins / p.matches) * 100,
    kd: killDeathRatio(p.kills, p.deaths),
    rating: mean(p.ratings),
  }));
}

function compareCell(steamId) {
  if (state.friends.some((f) => f.id === steamId)) {
    return '<span class="note inline">I sammenligning</span>';
  }
  return `<button class="btn small" data-addfriend="${escapeHtml(steamId)}">+ Sammenlign</button>`;
}

export function renderPlayedWithTab() {
  const mode = state.playedWithMode;
  const all = collectPlayers(filteredMatches(), mode);
  const minimum = MIN_SHARED_MATCHES[mode];
  const hidden = all.filter((p) => p.matches < minimum).length;
  const sort = state.sort.played || { key: 'matches', dir: -1 };
  const rows = sortRows(
    all.filter((p) => p.matches >= minimum),
    sort,
  );

  const toggle = `<div class="toggle-group">
    <button class="btn ${mode === 'teammates' ? 'primary' : ''}" data-played="teammates">Holdkammerater</button>
    <button class="btn ${mode === 'opponents' ? 'primary' : ''}" data-played="opponents">Modstandere</button>
  </div>`;

  if (!rows.length) {
    const message =
      mode === 'teammates'
        ? 'Ingen holdkammerater med mindst 2 fælles kampe i de valgte kampe.'
        : 'Ingen modstandere fundet.';
    return toggle + emptyState(message);
  }

  const header = (key, label, numeric = true) =>
    sortableHeader('played', key, label, sort, { numeric });
  const body = rows
    .map((p) => {
      const losses = p.matches - p.wins - p.ties;
      const record = `${p.wins}–${losses}${p.ties ? `–${p.ties}` : ''}`;
      return `<tr>
        <td><div class="map-cell">${avatar(p.steamId, p.name)}${playerLink(p.steamId, p.name)}</div></td>
        <td class="num">${p.matches}</td>
        <td class="num"><span class="${p.winRate >= 50 ? 'pos' : 'neg'}">${formatPercent(p.winRate, 0)}</span> <span class="muted">(${record})</span></td>
        <td class="num ${kdClass(p.kd)}">${formatNumber(p.kd, 2)}</td>
        <td class="num ${signClass(p.rating)}">${formatSigned(p.rating)}</td>
        <td class="num">${formatDate(p.lastSeen)}</td>
        <td class="num">${compareCell(p.steamId)}</td>
      </tr>`;
    })
    .join('');

  return `${toggle}
    <table>
      <thead><tr>
        ${header('name', 'Spiller', false)}${header('matches', 'Kampe sammen')}
        ${header('winRate', mode === 'teammates' ? 'Win rate sammen' : 'Din win rate mod')}
        ${header('kd', 'Deres K/D')}${header('rating', 'Deres rating')}${header('lastSeen', 'Sidst set')}<th></th>
      </tr></thead>
      <tbody>${body}</tbody>
    </table>
    ${hidden ? `<p class="note">${hidden} spillere med kun én fælles kamp er skjult.</p>` : ''}`;
}
