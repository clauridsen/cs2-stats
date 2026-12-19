import { lineChart } from '../charts.js';
import { NEGATIVE_COLOR, POSITIVE_COLOR, premierColor } from '../constants.js';
import { emptyState } from '../components.js';
import {
  formatDate,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatSigned,
  isNumber,
} from '../format.js';
import { mapName } from '../maps.js';
import { filteredMatches, state } from '../state.js';
import { aimStats, killDeathRatio, summarize, toMilliseconds } from '../stats.js';

const ROLLING_WINDOW = 10;

const chartBox = (title, headline, chart) => `<div class="chart-box">
    <div class="chart-head"><h3>${title}</h3><span class="big">${headline}</span></div>
    ${chart}
  </div>`;

function rollingWinRate(matches) {
  return matches.map((m, i) => {
    const window = matches.slice(Math.max(0, i - ROLLING_WINDOW + 1), i + 1);
    const wins = window.filter((w) => w.outcome === 'win').length;
    return {
      value: (wins / window.length) * 100,
      label: formatShortDate(m.date),
      tooltip: `Seneste ${window.length} kampe`,
    };
  });
}

function premierHistory() {
  return (state.data.profile?.recent_matches || [])
    .filter((m) => m.rank >= 1000)
    .reverse()
    .map((m) => {
      const date = new Date(m.finished_at);
      return {
        value: m.rank,
        label: formatShortDate(date),
        tooltip: `${formatDate(date)} · ${mapName(m.map_name)}`,
      };
    });
}

export function renderGraphsTab() {
  const matches = filteredMatches().slice().reverse();
  if (matches.length < 2) {
    return emptyState('Der skal mindst være 2 kampe med de valgte filtre.', 'For få kampe');
  }

  const s = summarize(matches);
  const series = (pick) =>
    matches.map((m) => ({
      value: pick(m),
      label: formatShortDate(m.date),
      tooltip: `${formatDate(m.date)} · ${mapName(m.map)} · ${m.teamScore}:${m.enemyScore}`,
    }));
  const positiveOrNegative = (v) => (v >= 0 ? POSITIVE_COLOR : NEGATIVE_COLOR);

  const timeToDamage = series((m) =>
    toMilliseconds(m.player.reaction_time ?? m.player.reaction_time_ms),
  );
  const hasTimeToDamage = timeToDamage.filter((p) => isNumber(p.value)).length >= 2;
  const premier = premierHistory();
  const latestPremier = premier.at(-1)?.value;

  return `<div class="grid g2">
    ${chartBox(
      'Leetify rating',
      formatSigned(s.rating),
      lineChart(
        series((m) => m.rating),
        { zeroLine: true, format: (v) => formatSigned(v, 1), pointColor: positiveOrNegative },
      ),
    )}
    ${chartBox(
      'K/D',
      formatNumber(s.kd, 2),
      lineChart(
        series((m) => killDeathRatio(m.kills, m.deaths)),
        { color: '#a855f7' },
      ),
    )}
    ${chartBox(
      'ADR',
      formatNumber(s.adr, 1),
      lineChart(
        series((m) => m.adr),
        { color: '#f59e0b', format: (v) => v.toFixed(0) },
      ),
    )}
    ${chartBox(
      'HS %',
      formatPercent(s.headshotPercent),
      lineChart(
        series((m) => m.headshotPercent),
        { color: '#06b6d4', format: (v) => `${v.toFixed(0)}%`, clamp: [0, 100] },
      ),
    )}
    ${hasTimeToDamage ? chartBox('Time to Damage (lavere er bedre)', `${formatNumber(aimStats(matches).timeToDamage)} ms`, lineChart(timeToDamage, { color: '#f472b6', format: (v) => `${v.toFixed(0)} ms` })) : ''}
    ${chartBox(`Win rate (rullende, ${ROLLING_WINDOW} kampe)`, formatPercent(s.winRate, 0), lineChart(rollingWinRate(matches), { color: POSITIVE_COLOR, format: (v) => `${v.toFixed(0)}%`, showAverage: false, clamp: [0, 100] }))}
    ${premier.length >= 2 ? chartBox('Premier rating', formatNumber(latestPremier), lineChart(premier, { color: premierColor(latestPremier), format: (v) => formatNumber(v), showAverage: false })) : ''}
  </div>`;
}
