import { formatINR, formatNum } from './data.js';

export function renderTrendChart(container, leads) {
  if (!container) return;

  // Group leads by day (or week if > 35 days)
  const byDate = new Map();
  leads.forEach(l => {
    const d = String(l.created_at || '').slice(0, 10);
    if (!d) return;
    if (!byDate.has(d)) byDate.set(d, { date: d, total: 0, won: 0, value: 0 });
    const entry = byDate.get(d);
    entry.total += 1;
    if (l.stage === 'Closed Won') {
      entry.won += 1;
      entry.value += Number(l.deal_value) || 0;
    }
  });

  let points = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (points.length === 0) {
    container.innerHTML = '<div style="padding:40px;text-align:center;color:var(--text-secondary)">No trend data in this range</div>';
    return;
  }

  // Bucket into ~18 bars if too many days for crisp readability
  if (points.length > 22) {
    const step = Math.ceil(points.length / 18);
    const bucketed = [];
    for (let i = 0; i < points.length; i += step) {
      const slice = points.slice(i, i + step);
      bucketed.push({
        date: slice[0].date + (slice.length > 1 ? ` → ${slice[slice.length - 1].date.slice(5)}` : ''),
        total: slice.reduce((a, b) => a + b.total, 0),
        won: slice.reduce((a, b) => a + b.won, 0),
        value: slice.reduce((a, b) => a + b.value, 0),
      });
    }
    points = bucketed;
  }

  const W = 680;
  const H = 240;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxTotal = Math.max(4, ...points.map(p => p.total));
  const barSlot = plotW / points.length;
  const barW = Math.max(8, Math.min(26, barSlot * 0.56));

  // Grid lines
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map(ratio => {
    const y = padT + plotH * (1 - ratio);
    const val = Math.round(maxTotal * ratio);
    return `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--border-subtle)" stroke-dasharray="3 3" />
      <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--text-muted)" font-family="var(--font-mono)">${val}</text>
    `;
  }).join('');

  const bars = points.map((p, idx) => {
    const x = padL + idx * barSlot + (barSlot - barW) / 2;
    const hTotal = (p.total / maxTotal) * plotH;
    const hWon = (p.won / maxTotal) * plotH;
    const yTotal = padT + plotH - hTotal;
    const yWon = padT + plotH - hWon;
    const showLabel = points.length <= 12 || idx % Math.ceil(points.length / 7) === 0;
    const shortLabel = p.date.slice(5, 10);

    return `
      <g class="chart-bar-group" data-idx="${idx}" style="cursor:pointer">
        <rect x="${x}" y="${yTotal}" width="${barW}" height="${Math.max(2, hTotal)}" rx="4" fill="var(--accent-primary)" opacity="0.28" />
        <rect x="${x}" y="${yWon}" width="${barW}" height="${Math.max(p.won ? 2 : 0, hWon)}" rx="4" fill="var(--accent-emerald)" />
        ${showLabel ? `<text x="${x + barW / 2}" y="${H - 10}" text-anchor="middle" font-size="10" fill="var(--text-muted)">${shortLabel}</text>` : ''}
      </g>
    `;
  }).join('');

  container.innerHTML = `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${W} ${H}" width="100%" height="240" role="img" aria-label="Lead inflow and closed won trend">
        ${gridLines}
        ${bars}
      </svg>
      <div class="chart-tooltip" id="trend-tooltip"></div>
    </div>
  `;

  const tooltip = container.querySelector('#trend-tooltip');
  const wrap = container.querySelector('.chart-wrap');
  container.querySelectorAll('.chart-bar-group').forEach(g => {
    g.addEventListener('mouseenter', (e) => {
      const p = points[Number(g.dataset.idx)];
      tooltip.innerHTML = `
        <div style="font-weight:600;margin-bottom:3px">${p.date}</div>
        <div>Total Leads: <strong>${formatNum(p.total)}</strong></div>
        <div style="color:var(--accent-emerald)">Closed Won: <strong>${formatNum(p.won)}</strong> (${formatINR(p.value, true)})</div>
      `;
      tooltip.style.opacity = '1';
      const rect = wrap.getBoundingClientRect();
      const gRect = g.getBoundingClientRect();
      tooltip.style.left = Math.min(rect.width - 170, Math.max(8, gRect.left - rect.left - 30)) + 'px';
      tooltip.style.top = '8px';
    });
    g.addEventListener('mouseleave', () => {
      tooltip.style.opacity = '0';
    });
  });
}

export function renderDonutChart(container, slices, centerLabel = 'Leads') {
  if (!container) return;
  const total = slices.reduce((a, s) => a + s.value, 0);
  if (total === 0) {
    container.innerHTML = '<div style="padding:30px;text-align:center;color:var(--text-secondary)">No data</div>';
    return;
  }

  const size = 180;
  const r = 64;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const circles = slices.map(s => {
    const pct = s.value / total;
    const dash = pct * circ;
    const seg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="20" stroke-dasharray="${dash} ${circ - dash}" stroke-dashoffset="${-offset}" />`;
    offset += dash;
    return seg;
  }).join('');

  const legend = slices.map(s => {
    const pct = ((s.value / total) * 100).toFixed(1);
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:0.8rem">
        <span style="display:flex;align-items:center;gap:7px">
          <span style="width:9px;height:9px;border-radius:3px;background:${s.color};flex-shrink:0"></span>
          <span>${s.label}</span>
        </span>
        <span class="mono" style="color:var(--text-secondary)">${formatNum(s.value)} (${pct}%)</span>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0;transform:rotate(-90deg)">
        ${circles}
        <g transform="rotate(90 ${cx} ${cy})">
          <text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="22" font-weight="700" fill="var(--text-primary)">${formatNum(total)}</text>
          <text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${centerLabel}</text>
        </g>
      </svg>
      <div style="flex:1;min-width:170px;display:flex;flex-direction:column;gap:8px">
        ${legend}
      </div>
    </div>
  `;
}
