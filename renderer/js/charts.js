// Small dependency-free SVG charts. All functions return markup strings.
import { escapeHtml, isNumber, mean } from './format.js';

let gradientId = 0;

function paddedRange(min, max) {
  if (min === max) return [min - 1, max + 1];
  const pad = (max - min) * 0.1;
  return [min - pad, max + pad];
}

/**
 * @param {{value: number, label: string, tooltip?: string}[]} points
 * @param {object} options color, height, format, clamp: [min, max], zeroLine, showAverage, pointColor(value)
 */
export function lineChart(points, options = {}) {
  const {
    color = '#3b82f6',
    height = 220,
    format = (v) => v.toFixed(2),
    clamp,
    zeroLine = false,
    showAverage = true,
    pointColor = () => color,
  } = options;
  const width = 800;
  const margin = { left: 56, right: 12, top: 12, bottom: 24 };

  const values = points.map((p) => p.value).filter(isNumber);
  if (values.length < 2) return '<div class="empty compact">For få kampe til en graf</div>';

  let [min, max] = paddedRange(Math.min(...values), Math.max(...values));
  if (zeroLine) [min, max] = [Math.min(min, 0), Math.max(max, 0)];
  if (clamp) [min, max] = [Math.max(min, clamp[0]), Math.min(max, clamp[1])];

  const x = (i) =>
    margin.left + (i * (width - margin.left - margin.right)) / Math.max(1, points.length - 1);
  const y = (v) =>
    margin.top + (1 - (v - min) / (max - min)) * (height - margin.top - margin.bottom);
  const right = width - margin.right;

  const gridLines = [0, 1, 2, 3, 4]
    .map((step) => {
      const value = min + ((max - min) * step) / 4;
      const yy = y(value);
      return `<line class="grid-line" x1="${margin.left}" x2="${right}" y1="${yy}" y2="${yy}"/>
        <text class="axis-txt" x="${margin.left - 6}" y="${yy + 4}" text-anchor="end">${escapeHtml(format(value))}</text>`;
    })
    .join('');

  const labelEvery = Math.ceil(points.length / 8);
  const xLabels = points
    .map((p, i) => {
      const last = i === points.length - 1;
      if (i % labelEvery !== 0 && !last) return '';
      const anchor = last ? 'end' : i === 0 ? 'start' : 'middle';
      return `<text class="axis-txt" x="${x(i)}" y="${height - 6}" text-anchor="${anchor}">${escapeHtml(p.label)}</text>`;
    })
    .join('');

  const plotted = points.map((p, i) => [i, p.value]).filter(([, v]) => isNumber(v));
  const line = plotted
    .map(([i, v], n) => `${n ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join('');
  const baseline = zeroLine ? y(0) : height - margin.bottom;
  const firstX = x(plotted[0][0]).toFixed(1);
  const lastX = x(plotted[plotted.length - 1][0]).toFixed(1);
  const area = `${line}L${lastX},${baseline}L${firstX},${baseline}Z`;

  const average = showAverage
    ? `<line class="avg-line" x1="${margin.left}" x2="${right}" y1="${y(mean(values))}" y2="${y(mean(values))}"><title>Gennemsnit: ${escapeHtml(format(mean(values)))}</title></line>`
    : '';
  const zero = zeroLine
    ? `<line class="zero-line" x1="${margin.left}" x2="${right}" y1="${y(0)}" y2="${y(0)}"/>`
    : '';
  const dots = plotted
    .map(([i, v]) => {
      const tooltip = [points[i].tooltip, format(v)].filter(Boolean).join('\n');
      return `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="${pointColor(v)}" stroke="#0b0d12" stroke-width="1"><title>${escapeHtml(tooltip)}</title></circle>`;
    })
    .join('');

  const id = `area-${++gradientId}`;
  return `<svg class="chart" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    ${gridLines}${xLabels}${zero}
    <path d="${area}" fill="url(#${id})"/>
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>
    ${average}${dots}
  </svg>`;
}

/** @param {{label: string, value: number, color?: string}[]} bars */
export function barChart(bars, { format = String } = {}) {
  const width = 800;
  const rowHeight = 30;
  const labelWidth = 130;
  const valueWidth = 60;
  const max = Math.max(...bars.map((b) => b.value), 1);

  const rows = bars
    .map((bar, i) => {
      const barWidth = ((width - labelWidth - valueWidth) * bar.value) / max;
      const top = i * rowHeight + 4;
      const label = escapeHtml(bar.label);
      const value = escapeHtml(format(bar.value));
      return `<text class="bar-label" x="${labelWidth - 8}" y="${top + 18}" text-anchor="end">${label}</text>
        <rect x="${labelWidth}" y="${top + 3}" width="${Math.max(2, barWidth)}" height="${rowHeight - 12}" rx="3" fill="${bar.color || '#3b82f6'}"><title>${label}: ${value}</title></rect>
        <text class="bar-value" x="${labelWidth + barWidth + 6}" y="${top + 18}">${value}</text>`;
    })
    .join('');
  return `<svg class="chart" viewBox="0 0 ${width} ${bars.length * rowHeight + 6}">${rows}</svg>`;
}

/**
 * @param {{name: string, color: string, values: number[], tooltips?: string[], fillOpacity?: number}[]} series
 *   values are on a 0–100 scale, one per axis
 * @param {string[]} axes
 */
export function radarChart(series, axes, options = {}) {
  const {
    size = 360,
    width = size,
    height = size,
    padding = 58,
    rings = [25, 50, 75, 100],
    ringColor = '#232a38',
    labelOffset = 122,
    labelSize = 12,
    labelColor = '#9aa3b5',
    spokes = true,
    dotRadius = 3.5,
    strokeWidth = 2,
    background = 'none',
    maxWidth = width + 40,
  } = options;
  const centerX = width / 2;
  const centerY = size / 2;
  const radius = size / 2 - padding;

  const point = (axis, value) => {
    const angle = -Math.PI / 2 + (axis * 2 * Math.PI) / axes.length;
    const r = (radius * Math.max(0, Math.min(100, value))) / 100;
    return [centerX + r * Math.cos(angle), centerY + r * Math.sin(angle)];
  };
  const polygon = (values) => values.map((v, i) => point(i, v).join(',')).join(' ');

  const grid = rings
    .map(
      (level) =>
        `<polygon points="${polygon(axes.map(() => level))}" fill="${level === 100 ? background : 'none'}" stroke="${ringColor}" stroke-width="1"/>`,
    )
    .join('');

  const labels = axes
    .map((label, i) => {
      const [edgeX, edgeY] = point(i, 100);
      const [lx, ly] = point(i, labelOffset);
      const anchor = Math.abs(lx - centerX) < 8 ? 'middle' : lx > centerX ? 'start' : 'end';
      const dy = ly > centerY + 10 ? labelSize + 4 : 4;
      const spoke = spokes
        ? `<line x1="${centerX}" y1="${centerY}" x2="${edgeX}" y2="${edgeY}" stroke="${ringColor}"/>`
        : '';
      return `${spoke}<text x="${lx}" y="${ly + dy}" text-anchor="${anchor}" fill="${labelColor}" font-size="${labelSize}" font-weight="600">${escapeHtml(label)}</text>`;
    })
    .join('');

  const shapes = series
    .map((s) => {
      const dots = s.values
        .map((v, i) => {
          const [cx, cy] = point(i, v);
          const tooltip = `${s.name} – ${axes[i]}: ${s.tooltips?.[i] ?? Math.round(v)}`;
          return `<circle cx="${cx}" cy="${cy}" r="${dotRadius}" fill="${s.color}"><title>${escapeHtml(tooltip)}</title></circle>`;
        })
        .join('');
      return `<polygon points="${polygon(s.values)}" fill="${s.color}" fill-opacity="${s.fillOpacity ?? 0.14}" stroke="${s.color}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>${dots}`;
    })
    .join('');

  return `<svg class="chart radar" viewBox="0 0 ${width} ${height}" style="max-width:${maxWidth}px">${grid}${labels}${shapes}</svg>`;
}
