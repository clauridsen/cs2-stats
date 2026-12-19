import { escapeHtml, isNumber } from './format.js';
import { playerAvatar } from './state.js';

export const kdClass = (kd) => (kd >= 1.1 ? 'pos' : kd < 0.9 ? 'neg' : '');
export const signClass = (value) => (value > 0 ? 'pos' : value < 0 ? 'neg' : '');

export function tile(label, value, { sub = '', className = '', hint = '' } = {}) {
  const title = hint ? ` title="${escapeHtml(hint)}"` : '';
  return `<div class="tile"${title}>
    <div class="lbl">${label}</div>
    <div class="val ${className}">${value}</div>
    <div class="sub">${sub}</div>
  </div>`;
}

export const keyValue = (label, value) =>
  `<div class="kv"><span>${label}</span><span>${value}</span></div>`;

export function sectionTitle(title, note = '') {
  return `<div class="section-title">${title}${note ? ` <span class="section-note">– ${note}</span>` : ''}</div>`;
}

export const emptyState = (body, title = '') =>
  `<div class="empty">${title ? `<h3>${title}</h3>` : ''}${body}</div>`;

export const swatch = (color) => `<i class="swatch" style="background:${color}"></i>`;

export function avatar(steamId, name) {
  const url = playerAvatar(steamId);
  if (url) return `<img class="avatar sm" src="${escapeHtml(url)}" alt="">`;
  return `<span class="avatar sm">${escapeHtml((name || '?').charAt(0).toUpperCase())}</span>`;
}

export const playerLink = (steamId, name) =>
  `<a class="player-link" data-player="${escapeHtml(steamId)}" title="Vis stats for ${escapeHtml(name)}">${escapeHtml(name)}</a>`;

export function winLossBar({ wins, ties = 0, losses }, { large = false } = {}) {
  const total = wins + ties + losses || 1;
  const width = (n) => `${(n / total) * 100}%`;
  return `<div class="wl-bar${large ? ' big' : ''}">
    <i class="w" style="width:${width(wins)}"></i><i class="t" style="width:${width(ties)}"></i><i class="l" style="width:${width(losses)}"></i>
  </div>`;
}

export function progressBar(percent, className = '') {
  const width = isNumber(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  return `<div class="bar"><i class="${className}" style="width:${width}%"></i></div>`;
}

export function sortableHeader(group, key, label, sort, { numeric = false } = {}) {
  const arrow = sort.key === key ? (sort.dir < 0 ? ' ▾' : ' ▴') : '';
  return `<th class="sortable${numeric ? ' num' : ''}" data-sort="${group}:${key}">${label}${arrow}</th>`;
}

export function sortRows(rows, { key, dir }) {
  return rows.sort((a, b) => (a[key] > b[key] ? 1 : a[key] < b[key] ? -1 : 0) * dir);
}
