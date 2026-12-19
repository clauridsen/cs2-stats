import { competitiveRankName, faceitColor, premierColor } from './constants.js';
import { signClass } from './components.js';
import {
  $,
  escapeHtml,
  formatDate,
  formatNumber,
  formatPercent,
  formatSigned,
  isNumber,
  toPercent,
} from './format.js';
import { state } from './state.js';
import { scaledRating } from './stats.js';

const rankBox = (label, value, className = '') =>
  `<div class="rank-box"><div class="lbl">${label}</div><div class="val ${className}">${value}</div></div>`;

function rankBoxes(profile) {
  const ranks = profile?.ranks || {};
  const boxes = [];
  if (ranks.premier) {
    boxes.push(
      rankBox(
        'Premier',
        `<span class="premier" style="color:${premierColor(ranks.premier)}"><span>${formatNumber(ranks.premier)}</span></span>`,
      ),
    );
  }
  if (ranks.faceit) {
    const elo = ranks.faceit_elo ? formatNumber(ranks.faceit_elo) : '';
    boxes.push(
      rankBox(
        'FACEIT',
        `<span class="faceit-lvl" style="color:${faceitColor(ranks.faceit)}">${ranks.faceit}</span>${elo}`,
      ),
    );
  }
  if (ranks.wingman) {
    boxes.push(rankBox('Wingman', escapeHtml(competitiveRankName(ranks.wingman)), 'text'));
  }
  if (isNumber(ranks.leetify)) {
    const rating = scaledRating(ranks.leetify, state.ratingScale);
    boxes.push(rankBox('Leetify rating', formatSigned(rating), signClass(rating)));
  }
  if (isNumber(profile?.winrate)) {
    boxes.push(rankBox('Win rate', formatPercent(toPercent(profile.winrate), 0)));
  }
  return boxes.join('');
}

export function renderPlayerHeader() {
  const { profile, basic, id, summaries } = state.data;
  const name = profile?.name || basic?.name || summaries?.[id]?.name || id;
  const avatarUrl = summaries?.[id]?.avatarFull || basic?.avatar;
  const bans = (profile?.bans || [])
    .map(
      (ban) =>
        `<span class="ban-tag" title="${escapeHtml(ban.platform)} siden ${escapeHtml(ban.banned_since)}">${escapeHtml(ban.platform)}-ban</span>`,
    )
    .join(' ');

  const header = $('#playerHeader');
  header.innerHTML = `
    ${avatarUrl ? `<img class="avatar" src="${escapeHtml(avatarUrl)}" alt="">` : `<span class="avatar">${escapeHtml(name.charAt(0).toUpperCase())}</span>`}
    <div class="ph-main">
      <div class="ph-name">${escapeHtml(name)} ${bans}</div>
      <div class="ph-sub">
        <span>${escapeHtml(id)}</span>
        ${profile?.total_matches ? `<span>${formatNumber(profile.total_matches)} kampe i alt</span>` : ''}
        ${profile?.first_match_date ? `<span>Første kamp ${formatDate(new Date(profile.first_match_date))}</span>` : ''}
        <a href="https://steamcommunity.com/profiles/${escapeHtml(id)}" target="_blank">Steam ↗</a>
        <a href="https://leetify.com/app/profile/${escapeHtml(id)}" target="_blank">Leetify ↗</a>
      </div>
    </div>
    <div class="ranks">${rankBoxes(profile)}</div>`;
  header.classList.remove('hidden');
}

export function updateTopBar() {
  const showingMine = Boolean(state.myId && state.data?.id === state.myId);
  $('#refreshBtn').classList.toggle('hidden', !state.data);
  $('#backBtn').classList.toggle('hidden', !state.myId || !state.data || showingMine);

  const viewing = $('#viewing');
  if (state.data && !showingMine) {
    const name = state.data.profile?.name || state.data.basic?.name || state.data.id;
    viewing.innerHTML = `Du ser stats for <b>${escapeHtml(name)}</b>`;
    viewing.classList.remove('hidden');
  } else {
    viewing.classList.add('hidden');
  }
}
