import { sourceLabel } from './constants.js';
import { $, escapeHtml } from './format.js';
import { mapName } from './maps.js';
import { filteredMatches, state } from './state.js';
import { renderCompareTab } from './tabs/compare.js';
import { renderGraphsTab } from './tabs/graphs.js';
import { renderMapsTab } from './tabs/maps.js';
import { renderMatchesTab } from './tabs/matches.js';
import { renderPlayedWithTab } from './tabs/played-with.js';
import { renderStatsTab } from './tabs/stats.js';
import { renderWeaponsTab } from './tabs/weapons.js';

const TABS = {
  stats: renderStatsTab,
  graphs: renderGraphsTab,
  weapons: renderWeaponsTab,
  maps: renderMapsTab,
  matches: renderMatchesTab,
  played: renderPlayedWithTab,
  compare: renderCompareTab,
};
const TABS_WITHOUT_MAP_FILTER = ['maps', 'weapons'];

const option = (value, label, selected) =>
  `<option value="${escapeHtml(value)}"${selected ? ' selected' : ''}>${escapeHtml(label)}</option>`;

function renderFilters() {
  const { filters, matches } = state;

  const sources = ['all', ...new Set(matches.map((m) => m.source).filter(Boolean))];
  if (!sources.includes(filters.source)) filters.source = 'all';
  $('#sourceSel').innerHTML = sources
    .map((s) => option(s, sourceLabel(s), s === filters.source))
    .join('');

  const maps = ['all', ...[...new Set(matches.map((m) => m.map))].sort()];
  if (!maps.includes(filters.map)) filters.map = 'all';
  $('#mapSel').innerHTML = maps
    .map((m) => option(m, m === 'all' ? 'Alle maps' : mapName(m), m === filters.map))
    .join('');
  $('#mapSel').parentElement.classList.toggle(
    'hidden',
    TABS_WITHOUT_MAP_FILTER.includes(state.tab),
  );

  $('#limitSel').value = filters.limit;
  $('#filterInfo').textContent = matches.length
    ? `Viser ${filteredMatches().length} af ${matches.length} kampe`
    : 'Ingen kampdata';
}

export function render() {
  if (!state.data) return;
  renderFilters();
  for (const button of document.querySelectorAll('#tabs button')) {
    button.classList.toggle('active', button.dataset.tab === state.tab);
  }
  try {
    $('#tabContent').innerHTML = TABS[state.tab]();
  } catch (error) {
    console.error(error);
    $('#tabContent').innerHTML =
      `<div class="empty"><h3>Fejl i visningen</h3>${escapeHtml(error.message)}</div>`;
  }
}
