import { sourceLabel } from '../constants.js';
import { avatar, emptyState, kdClass, playerLink, signClass } from '../components.js';
import {
  escapeHtml,
  formatDate,
  formatNumber,
  formatSigned,
  formatTime,
  isNumber,
} from '../format.js';
import { mapName, mapThumbnail } from '../maps.js';
import { filteredMatches, playerName, state } from '../state.js';
import { killDeathRatio } from '../stats.js';

function scoreboardTeam(match, players, score, label) {
  const me = state.data.id;
  const rows = [...players]
    .sort((a, b) => (b.total_kills || 0) - (a.total_kills || 0))
    .map((p) => {
      const rounds = p.rounds_count || match.rounds;
      const adr = p.total_damage != null ? p.total_damage / rounds : p.dpr;
      const rating = isNumber(p.leetify_rating) ? p.leetify_rating * state.ratingScale : NaN;
      const headshots = p.total_kills ? ((p.total_hs_kills || 0) / p.total_kills) * 100 : 0;
      const name = playerName(p.steam64_id, p.name);
      const isMe = p.steam64_id === me;
      return `<tr class="${isMe ? 'me' : ''}">
        <td><div class="map-cell">${avatar(p.steam64_id, name)}${isMe ? `<b>${escapeHtml(name)}</b>` : playerLink(p.steam64_id, name)}</div></td>
        <td class="num">${p.total_kills ?? '–'}</td>
        <td class="num">${p.total_deaths ?? '–'}</td>
        <td class="num">${p.total_assists ?? '–'}</td>
        <td class="num">${formatNumber(adr)}</td>
        <td class="num">${formatNumber(headshots)}</td>
        <td class="num">${p.mvps ?? '–'}</td>
        <td class="num ${signClass(rating)}">${formatSigned(rating)}</td>
      </tr>`;
    })
    .join('');

  return `<div>
    <div class="team-head"><span>${label}</span><span>${score}</span></div>
    <table>
      <thead><tr><th>Spiller</th><th class="num">K</th><th class="num">D</th><th class="num">A</th><th class="num">ADR</th><th class="num">HS %</th><th class="num">MVP</th><th class="num">Rating</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`;
}

function scoreboard(match) {
  const banned = match.raw.has_banned_player
    ? '<span class="flag">⚠ En spiller i kampen er senere blevet bannet</span>'
    : '';
  return `<div class="scoreboard">
      ${scoreboardTeam(match, [match.player, ...match.teammates], match.teamScore, 'Dit hold')}
      ${scoreboardTeam(match, match.opponents, match.enemyScore, 'Modstandere')}
    </div>
    <div class="match-footer">
      ${banned}
      <a href="https://leetify.com/app/match-details/${escapeHtml(match.id)}/overview" target="_blank">Se kampen på Leetify ↗</a>
    </div>`;
}

function matchRow(m) {
  const kd = killDeathRatio(m.kills, m.deaths);
  const diff = m.kills - m.deaths;
  const banned = m.raw.has_banned_player
    ? ' <span class="flag" title="Spiller i kampen er bannet">⚠</span>'
    : '';
  const row = `<tr class="row" data-match="${escapeHtml(m.id)}">
    <td class="result-strip ${m.outcome}"></td>
    <td><div class="map-cell">${mapThumbnail(m.map)}${escapeHtml(mapName(m.map))}${banned}</div></td>
    <td>${formatDate(m.date)} <span class="muted">${formatTime(m.date)}</span></td>
    <td><span class="src-tag">${escapeHtml(sourceLabel(m.source))}</span></td>
    <td class="num"><b class="${m.outcome}">${m.teamScore} : ${m.enemyScore}</b></td>
    <td class="num">${m.kills}</td>
    <td class="num">${m.deaths}</td>
    <td class="num">${m.assists}</td>
    <td class="num ${signClass(diff)}">${diff > 0 ? '+' : ''}${diff}</td>
    <td class="num ${kdClass(kd)}">${formatNumber(kd, 2)}</td>
    <td class="num">${formatNumber(m.adr)}</td>
    <td class="num">${formatNumber(m.headshotPercent)}</td>
    <td class="num ${signClass(m.rating)}">${formatSigned(m.rating)}</td>
  </tr>`;
  const details =
    state.openMatchId === m.id
      ? `<tr class="detail-row"><td colspan="13">${scoreboard(m)}</td></tr>`
      : '';
  return row + details;
}

export function renderMatchesTab() {
  const matches = filteredMatches();
  if (!matches.length) return emptyState('Ingen kampe med de valgte filtre.');

  return `<table>
      <thead><tr>
        <th class="result-strip"></th><th>Map</th><th>Dato</th><th>Kilde</th><th class="num">Resultat</th>
        <th class="num">K</th><th class="num">D</th><th class="num">A</th><th class="num">+/-</th>
        <th class="num">K/D</th><th class="num">ADR</th><th class="num">HS %</th><th class="num">Rating</th>
      </tr></thead>
      <tbody>${matches.map(matchRow).join('')}</tbody>
    </table>
    <p class="note">Klik på en kamp for at se hele scoreboardet. Klik på et navn for at se den spillers stats.</p>`;
}
