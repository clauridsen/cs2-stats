import { barChart } from '../charts.js';
import { WEAPON_CATEGORY_COLORS, WEAPONS } from '../constants.js';
import { sortableHeader, sortRows, swatch, tile } from '../components.js';
import { escapeHtml, formatNumber, formatPercent, formatUnit, ratio } from '../format.js';
import { state } from '../state.js';

const missingKeyMessage = `<div class="empty">
  <h3>Våbenstatistik kræver en Steam Web API-nøgle</h3>
  Leetify giver ikke statistik pr. våben, men det gør Steam. Sådan slår du det til:
  <ol>
    <li>Hent en gratis nøgle på <a href="https://steamcommunity.com/dev/apikey" target="_blank">steamcommunity.com/dev/apikey</a> (skriv fx <code>localhost</code> som domæne)</li>
    <li>Sæt nøglen ind under <b>Indstillinger</b> (tandhjulet øverst til højre)</li>
    <li>På din Steam-profil: <b>Rediger profil → Privatliv → Spildetaljer: Offentlig</b></li>
  </ol>
  <button class="btn primary" data-action="settings">Åbn indstillinger</button>
</div>`;

function weaponRows(steamStats) {
  const rows = Object.entries(WEAPONS)
    .map(([key, { name, category }]) => {
      const kills = steamStats[`total_kills_${key}`] || 0;
      const shots = steamStats[`total_shots_${key}`] || 0;
      const hits = steamStats[`total_hits_${key}`] || 0;
      return { name, category, kills, shots, hits, accuracy: ratio(hits, shots) * 100 };
    })
    .filter((row) => row.kills > 0);
  const totalKills = rows.reduce((sum, row) => sum + row.kills, 0) || 1;
  for (const row of rows) row.share = (row.kills / totalKills) * 100;
  return rows;
}

/** Name of the weapon with most kills, e.g. "AK-47 (15.200)". */
export function favouriteWeapon(steamStats = {}) {
  const [key, kills] =
    Object.keys(WEAPONS)
      .map((k) => [k, steamStats[`total_kills_${k}`] || 0])
      .sort((a, b) => b[1] - a[1])[0] || [];
  return kills ? `${WEAPONS[key].name} (${formatNumber(kills)})` : '';
}

export function renderWeaponsTab() {
  const steam = state.data.steamStats;
  if (!steam) return missingKeyMessage;

  const sort = state.sort.weapons || { key: 'kills', dir: -1 };
  const rows = sortRows(weaponRows(steam), sort);
  const topTen = [...rows]
    .sort((a, b) => b.kills - a.kills)
    .slice(0, 10)
    .map((r) => ({ label: r.name, value: r.kills, color: WEAPON_CATEGORY_COLORS[r.category] }));
  const header = (key, label, numeric = true) =>
    sortableHeader('weapons', key, label, sort, { numeric });
  const legend = Object.entries(WEAPON_CATEGORY_COLORS)
    .map(([category, color]) => `<span>${swatch(color)}${category}</span>`)
    .join('');

  return `
    <div class="grid g6">
      ${tile('Kills i alt', formatNumber(steam.total_kills), { sub: 'Livstid' })}
      ${tile('K/D (livstid)', formatNumber(ratio(steam.total_kills, steam.total_deaths), 2), { sub: `${formatNumber(steam.total_deaths)} deaths` })}
      ${tile('HS %', formatPercent(ratio(steam.total_kills_headshot, steam.total_kills) * 100))}
      ${tile('Træfprocent', formatPercent(ratio(steam.total_shots_hit, steam.total_shots_fired) * 100))}
      ${tile('Spilletid', formatUnit(ratio(steam.total_time_played, 3600), 0, 't'))}
      ${tile('MVP', formatNumber(steam.total_mvps))}
    </div>
    <p class="note">Livstidstal fra Steam. De kan omfatte CS:GO-tiden og kan ikke filtreres pr. kamp.</p>
    <div class="grid g2 align-start spaced">
      <div class="box">
        <h3>Top 10 våben (kills)</h3>
        ${barChart(topTen, { format: (v) => formatNumber(v) })}
        <div class="legend">${legend}</div>
      </div>
      <div class="box table-box">
        <table>
          <thead><tr>
            ${header('name', 'Våben', false)}${header('kills', 'Kills')}${header('share', 'Andel')}
            ${header('shots', 'Skud')}${header('hits', 'Træf')}${header('accuracy', 'Præcision')}
          </tr></thead>
          <tbody>${rows
            .map(
              (r) => `<tr>
                <td>${swatch(WEAPON_CATEGORY_COLORS[r.category])}${escapeHtml(r.name)}</td>
                <td class="num">${formatNumber(r.kills)}</td>
                <td class="num">${formatPercent(r.share)}</td>
                <td class="num">${formatNumber(r.shots)}</td>
                <td class="num">${formatNumber(r.hits)}</td>
                <td class="num">${formatPercent(r.accuracy)}</td>
              </tr>`,
            )
            .join('')}</tbody>
        </table>
      </div>
    </div>`;
}
