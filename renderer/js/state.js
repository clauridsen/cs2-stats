import { filterMatches } from './stats.js';

export const state = {
  myId: null,
  /** Data for the player currently shown (from the main process). */
  data: null,
  matches: [],
  ratingScale: 1,
  friends: [],
  tab: 'stats',
  filters: { source: 'all', limit: 'all', map: 'all' },
  sort: {},
  playedWithMode: 'teammates',
  openMatchId: null,
  focusedMap: null,
  goalBracket: null,
};

/** Matches for the current filters. Defaults to the shown player's matches. */
export const filteredMatches = ({ matches = state.matches, ignoreMap = false } = {}) =>
  filterMatches(matches, state.filters, { ignoreMap });

export const playerName = (steamId, fallback) =>
  state.data?.summaries?.[steamId]?.name || fallback || steamId;

export const playerAvatar = (steamId) => state.data?.summaries?.[steamId]?.avatar || null;
