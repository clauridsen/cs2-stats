// Små SVG-grafer uden eksterne biblioteker
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function niceRange(min, max) {
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.1;
    return [min - pad, max + pad];
  }

  // points: [{v, label, tip}]
  function lineChart(points, opts = {}) {
    const W = 800, H = opts.height || 220, L = 56, R = 12, T = 12, B = 24;
    const color = opts.color || '#3b82f6';
    const fmt = opts.fmt || ((v) => v.toFixed(2));
    const vals = points.map((p) => p.v).filter((v) => Number.isFinite(v));
    if (vals.length < 2) return `<div class="empty" style="padding:30px">For få kampe til en graf</div>`;
    let [mn, mx] = niceRange(Math.min(...vals, opts.min ?? Infinity), Math.max(...vals, opts.max ?? -Infinity));
    if (opts.zero) { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
    if (opts.clamp) { mn = Math.max(mn, opts.clamp[0]); mx = Math.min(mx, opts.clamp[1]); }
    const x = (i) => L + (i * (W - L - R)) / Math.max(1, points.length - 1);
    const y = (v) => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
    let grid = '';
    for (let k = 0; k <= 4; k++) {
      const v = mn + ((mx - mn) * k) / 4, yy = y(v);
      grid += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="axis-txt" x="${L - 6}" y="${yy + 4}" text-anchor="end">${esc(fmt(v))}</text>`;
    }
    const step = Math.ceil(points.length / 8);
    let xl = '';
    points.forEach((p, i) => { if (i % step === 0 || i === points.length - 1) xl += `<text class="axis-txt" x="${x(i)}" y="${H - 6}" text-anchor="${i === points.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'}">${esc(p.label)}</text>`; });
    const valid = points.map((p, i) => [i, p.v]).filter(([, v]) => Number.isFinite(v));
    const path = valid.map(([i, v], k) => `${k ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const base = opts.zero ? y(0) : H - B;
    const area = `${path}L${x(valid[valid.length - 1][0]).toFixed(1)},${base}L${x(valid[0][0]).toFixed(1)},${base}Z`;
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    let avg = '';
    if (opts.avg !== false) {
      const a = vals.reduce((s, v) => s + v, 0) / vals.length;
      avg = `<line class="avg-line" x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}"><title>Gennemsnit: ${esc(fmt(a))}</title></line>`;
    }
    let zero = '';
    if (opts.zero) zero = `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="#374151" stroke-width="1"/>`;
    const dots = valid.map(([i, v]) => {
      const c = opts.colorFn ? opts.colorFn(v, points[i]) : color;
      return `<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3" fill="${c}" stroke="#0b0d12" stroke-width="1"><title>${esc(points[i].tip || '')}${points[i].tip ? '\n' : ''}${esc(fmt(v))}</title></circle>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
      ${grid}${xl}${zero}<path d="${area}" fill="url(#${id})"/><path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>${avg}${dots}</svg>`;
  }

  // bars: [{label, v, color}]
  function barChart(bars, opts = {}) {
    const W = 800, rowH = 30, L = 130, R = 60, H = bars.length * rowH + 6;
    const mx = Math.max(...bars.map((b) => b.v), 1);
    const fmt = opts.fmt || ((v) => String(v));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}">${bars.map((b, i) => {
      const w = ((W - L - R) * b.v) / mx, yy = i * rowH + 4;
      return `<text class="axis-txt" x="${L - 8}" y="${yy + 18}" text-anchor="end" style="fill:#c5cad6;font-size:14px">${esc(b.label)}</text>
        <rect x="${L}" y="${yy + 3}" width="${Math.max(2, w)}" height="${rowH - 12}" rx="3" fill="${b.color || '#3b82f6'}"><title>${esc(b.label)}: ${esc(fmt(b.v))}</title></rect>
        <text class="axis-txt" x="${L + w + 6}" y="${yy + 18}" style="fill:#c5cad6">${esc(fmt(b.v))}</text>`;
    }).join('')}</svg>`;
  }

  // series: [{name, color, values:[0..100], tips:[...]}], axes: [labels]
  function radar(series, axes, opts = {}) {
    const S = opts.size || 360, W = opts.width || S, cx = W / 2, c = S / 2 + (opts.shiftY || 0), R = S / 2 - (opts.pad || 58), n = axes.length;
    const rings = opts.rings || [25, 50, 75, 100];
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n, r = (R * Math.max(0, Math.min(100, v))) / 100; return [cx + r * Math.cos(a), c + r * Math.sin(a)]; };
    let g = '';
    for (const lvl of rings) g += `<polygon points="${axes.map((_, i) => pt(i, lvl).join(',')).join(' ')}" fill="${lvl === 100 && opts.bg ? opts.bg : 'none'}" stroke="${opts.ringColor || '#232a38'}" stroke-width="1"/>`;
    axes.forEach((lbl, i) => {
      const [x, y] = pt(i, 100), [lx, ly] = pt(i, opts.labelAt || 122);
      const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
      const dy = ly > c + 10 ? (opts.labelSize || 12) + 4 : 4;
      if (!opts.noSpokes) g += `<line x1="${cx}" y1="${c}" x2="${x}" y2="${y}" stroke="${opts.ringColor || '#232a38'}"/>`;
      g += `<text x="${lx}" y="${ly + dy}" text-anchor="${anchor}" style="fill:${opts.labelColor || '#9aa3b5'};font-size:${opts.labelSize || 12}px;font-weight:600">${esc(lbl)}</text>`;
    });
    const polys = series.map((s) => `<polygon points="${s.values.map((v, i) => pt(i, v).join(',')).join(' ')}" fill="${s.color}" fill-opacity="${s.fill ?? 0.14}" stroke="${s.color}" stroke-width="${opts.stroke || 2}" stroke-linejoin="round"/>` +
      s.values.map((v, i) => { const [x, y] = pt(i, v); return `<circle cx="${x}" cy="${y}" r="${opts.dot || 3.5}" fill="${s.color}"><title>${esc(s.name)} – ${esc(axes[i])}: ${esc(s.tips?.[i] ?? Math.round(v))}</title></circle>`; }).join('')).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${opts.height || S}" style="max-width:${opts.maxWidth || W + 40}px;margin:0 auto">${g}${polys}</svg>`;
  }

  window.Charts = { lineChart, barChart, radar };
})();
