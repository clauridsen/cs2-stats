import { $, escapeHtml } from './format.js';
import { addFriend, loadSavedFriends, refreshFriendsFor, removeFriend } from './friends.js';
import { renderPlayerHeader, updateTopBar } from './header.js';
import { sameMap } from './maps.js';
import { render } from './render.js';
import { state } from './state.js';
import { detectRatingScale, processMatches } from './stats.js';
import { setGoalBracket } from './tabs/stats.js';
import { clearUpdateStatus, initUpdates } from './updates.js';

function setStatus(kind, title = '', message = '') {
  const el = $('#status');
  el.className = kind === 'error' ? 'status error' : 'status';
  if (!kind) {
    el.innerHTML = '';
    return;
  }
  const spinner = kind === 'loading' ? '<div class="spinner"></div>' : '';
  el.innerHTML = `${spinner}<h2>${escapeHtml(title)}</h2><div>${escapeHtml(message)}</div>`;
}

function hidePlayerView() {
  $('#panel').classList.add('hidden');
  $('#playerHeader').classList.add('hidden');
}

function showOnboarding(error = '') {
  hidePlayerView();
  const el = $('#status');
  el.className = 'status';
  el.innerHTML = `<div class="onboard">
    <div class="logo big">CS2</div>
    <h2>Velkommen til CS2 Stats</h2>
    <p class="muted">Indsæt dit Steam ID eller linket til din Steam-profil. Du skal kun gøre det én gang, og bagefter kan det ændres under Indstillinger.</p>
    <form id="onboardForm" class="onboard-form">
      <input id="onboardInput" type="text" spellcheck="false" autocomplete="off" placeholder="7656119… eller https://steamcommunity.com/profiles/…" autofocus>
      <button class="btn primary" type="submit">Kom i gang</button>
    </form>
    ${error ? `<div class="warn-box">${escapeHtml(error)}</div>` : ''}
    <ol class="onboard-help">
      <li>Åbn Steam og klik på dit navn → <b>Profil</b>.</li>
      <li>Højreklik et tomt sted og vælg <b>Kopiér side-URL</b>, og indsæt linket her.</li>
      <li>For at få stats skal du have logget ind på <a href="https://leetify.com" target="_blank">leetify.com</a> med Steam én gang.</li>
    </ol>
  </div>`;
  $('#onboardForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('#onboardInput').value.trim();
    if (input) loadPlayer(input, { setAsMine: true });
  });
}

/** Loads a player by Steam ID or profile link and shows their stats. */
async function loadPlayer(input, { setAsMine = false } = {}) {
  setStatus('loading', 'Henter statistik …', 'Det kan tage et par sekunder.');
  hidePlayerView();
  $('#warnings').textContent = '';

  const result = await window.api.load(input);
  if (!result.ok) {
    if (setAsMine || !state.myId) {
      showOnboarding(result.error);
    } else {
      setStatus('error', 'Kunne ikke hente data', result.error);
      updateTopBar();
    }
    return;
  }

  const data = result.data;
  if (setAsMine) {
    state.myId = data.id;
    await window.api.setSettings({ myId: data.id });
  }
  state.data = data;
  state.ratingScale = detectRatingScale(data.matches);
  state.matches = processMatches(data.matches, data.id, state.ratingScale);
  state.openMatchId = null;
  state.focusedMap = null;
  refreshFriendsFor(data.id);
  loadSavedFriends();

  $('#warnings').textContent = (result.warnings || []).join('  ·  ');
  setStatus(null);
  renderPlayerHeader();
  $('#panel').classList.remove('hidden');
  updateTopBar();
  render();
}

function showOtherPlayer(steamId) {
  state.tab = 'stats';
  state.filters.source = 'all';
  state.filters.map = 'all';
  loadPlayer(steamId);
}

function toggleSort(group, key) {
  const current = state.sort[group] || {};
  const dir = current.key === key ? -current.dir : key === 'name' ? 1 : -1;
  state.sort[group] = { key, dir };
}

function focusMap(map) {
  const isOpen = state.focusedMap && sameMap(state.focusedMap, map);
  state.focusedMap = map && !isOpen ? map : null;
  render();
  if (state.focusedMap) {
    $('#main').scrollTo({ top: $('#panel').offsetTop - 10, behavior: 'smooth' });
  }
}

// Click actions for elements rendered inside a tab, checked in order.
// Links have no action so that clicking one inside a match row doesn't toggle the row.
const TAB_ACTIONS = [
  ['[data-player]', (el) => showOtherPlayer(el.dataset.player)],
  [
    '[data-sort]',
    (el) => {
      const [group, key] = el.dataset.sort.split(':');
      toggleSort(group, key);
      render();
    },
  ],
  ['[data-mapfocus]', (el) => focusMap(el.dataset.mapfocus)],
  ['[data-addfriend]', (el) => addFriend(el.dataset.addfriend)],
  ['[data-removefriend]', (el) => removeFriend(el.dataset.removefriend)],
  [
    '[data-played]',
    (el) => {
      state.playedWithMode = el.dataset.played;
      render();
    },
  ],
  ['[data-action="settings"]', () => openSettings()],
  ['a', () => {}],
  [
    'tr.row[data-match]',
    (el) => {
      const id = el.dataset.match;
      state.openMatchId = state.openMatchId === id ? null : id;
      render();
    },
  ],
];

function handleTabClick(event) {
  for (const [selector, action] of TAB_ACTIONS) {
    const el = event.target.closest(selector);
    if (el) {
      action(el);
      return;
    }
  }
}

async function openSettings() {
  const settings = await window.api.getSettings();
  $('#myIdInput').value = settings.myId || '';
  $('#leetifyKey').value = settings.leetifyKey || '';
  $('#steamKey').value = settings.steamKey || '';
  clearUpdateStatus();
  $('#settingsDlg').showModal();
}

async function saveSettings() {
  await window.api.setSettings({
    leetifyKey: $('#leetifyKey').value.trim(),
    steamKey: $('#steamKey').value.trim(),
  });
  const newId = $('#myIdInput').value.trim();
  if (newId && newId !== state.myId) {
    state.tab = 'stats';
    loadPlayer(newId, { setAsMine: true });
  } else if (state.data || state.myId) {
    loadPlayer(state.data?.id || state.myId);
  }
}

function bindEvents() {
  const onFilterChange = (key) => (event) => {
    state.filters[key] = event.target.value;
    render();
  };
  $('#sourceSel').addEventListener('change', onFilterChange('source'));
  $('#limitSel').addEventListener('change', onFilterChange('limit'));
  $('#mapSel').addEventListener('change', onFilterChange('map'));

  $('#tabs').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-tab]');
    if (!button) return;
    state.tab = button.dataset.tab;
    render();
  });

  const content = $('#tabContent');
  content.addEventListener('click', handleTabClick);
  content.addEventListener('change', (event) => {
    if (event.target.id !== 'goalSel') return;
    setGoalBracket(Number(event.target.value));
    render();
  });
  content.addEventListener('submit', (event) => {
    if (event.target.id !== 'friendForm') return;
    event.preventDefault();
    const input = $('#friendInput').value.trim();
    if (input) addFriend(input);
  });

  $('#refreshBtn').addEventListener('click', () => state.data && loadPlayer(state.data.id));
  $('#backBtn').addEventListener('click', () => {
    if (!state.myId) return;
    state.tab = 'stats';
    loadPlayer(state.myId);
  });
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#settingsDlg').addEventListener('close', () => {
    if ($('#settingsDlg').returnValue === 'save') saveSettings();
  });
}

async function start() {
  bindEvents();
  initUpdates();
  const settings = await window.api.getSettings();
  state.myId = settings.myId || null;
  if (state.myId) loadPlayer(state.myId);
  else showOnboarding();
}

start();
