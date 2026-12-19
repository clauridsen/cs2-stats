import { MAX_FRIENDS } from './constants.js';
import { $ } from './format.js';
import { render } from './render.js';
import { state } from './state.js';
import { detectRatingScale, processMatches } from './stats.js';

const STEAM_ID = /7656119\d{10}/;
const MESSAGE_DURATION_MS = 4000;

function showMessage(text) {
  const el = $('#compareMsg');
  if (!el) return;
  el.textContent = text;
  setTimeout(() => {
    if (el.textContent === text) el.textContent = '';
  }, MESSAGE_DURATION_MS);
}

const isCompared = (steamId) =>
  steamId === state.data?.id || state.friends.some((f) => f.id === steamId);

export function saveFriends() {
  const ids = state.friends
    .filter((f) => f.status !== 'error' && STEAM_ID.test(f.id))
    .map((f) => f.id);
  window.api.setFriends(ids);
}

/** Friends without Leetify data are compared using their rows in my own matches. */
function friendMatches(friend) {
  return friend.steamOnly
    ? processMatches(state.data.matches, friend.id, state.ratingScale)
    : processMatches(friend.data.matches, friend.id, friend.ratingScale);
}

export async function addFriend(input, { persist = true } = {}) {
  const query = String(input || '').trim();
  if (!query) return;

  const steamId = query.match(STEAM_ID)?.[0];
  if (steamId && isCompared(steamId)) {
    showMessage('Spilleren er allerede med i sammenligningen.');
    return;
  }
  if (state.friends.length >= MAX_FRIENDS) {
    showMessage(`Du kan højst sammenligne med ${MAX_FRIENDS} venner ad gangen.`);
    return;
  }

  const friend = { id: steamId || query, status: 'loading' };
  state.friends.push(friend);
  render();

  const result = await window.api.loadFriend(query);
  if (!result.ok) {
    Object.assign(friend, { status: 'error', error: result.error });
    render();
    return;
  }

  const data = result.data;
  if (data.id === state.data?.id || state.friends.some((f) => f !== friend && f.id === data.id)) {
    state.friends.splice(state.friends.indexOf(friend), 1);
    showMessage('Spilleren er allerede med i sammenligningen.');
    render();
    return;
  }

  Object.assign(friend, {
    id: data.id,
    status: 'ok',
    data,
    steamOnly: Boolean(data.leetifyMissing),
    ratingScale: data.leetifyMissing ? state.ratingScale : detectRatingScale(data.matches),
  });
  friend.matches = friendMatches(friend);
  if (persist) saveFriends();
  render();
}

export function removeFriend(steamId) {
  state.friends = state.friends.filter((f) => f.id !== steamId);
  saveFriends();
  render();
}

/** Called when the shown player changes: drop them from the list and refresh shared matches. */
export function refreshFriendsFor(steamId) {
  state.friends = state.friends.filter((f) => f.id !== steamId);
  for (const friend of state.friends) {
    if (friend.steamOnly) friend.matches = friendMatches(friend);
  }
}

let savedFriendsLoaded = false;

export async function loadSavedFriends() {
  if (savedFriendsLoaded) return;
  savedFriendsLoaded = true;
  const { friends = [] } = await window.api.getSettings();
  for (const id of friends) {
    if (id !== state.data.id) addFriend(id, { persist: false });
  }
}
