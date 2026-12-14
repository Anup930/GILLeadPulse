import { CHANNELS, formatINR, formatNum, getChannelColor } from '../data.js';
import { getFilteredLeads, state } from '../store.js';
import { escapeHtml } from '../ui.js';

let decompChannel = null;
let decompTeam = null;

export function renderDeepAnalysis(container) {
  const leads = getFilteredLeads();

  container.innerHTML = `
    <article class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <div>
          <h2 class="card-title">1. Interactive Decomposition Tree (Root-Cause Drilldown)</h2>
          <p class="card-subtitle">Click any Channel node to decompose by Regional Team, then click a Team to decompose by Stage</p>
        </div>
        <span class="badge badge-indigo">Interactive Hierarchy</span>
      </div>
      <div id="da-decomp-tree"></div>
    </article>

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">2. Sankey Flow &amp; Conversion Diagram</h2>
          <p class="card-subtitle">End-to-end lead flow: Acquisition Channel → Qualification Tier → Final Outcome</p>
        </div>
        <span class="badge badge-cyan">Multi-Stage Flow</span>
      </div>
      <div id="da-sankey"></div>
    </article>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">3. Marimekko Chart (2D Volume × Quality Mosaic)</h2>
            <p class="card-subtitle">Column width = Lead Share % • Vertical stack = Won / Pipeline / Lost %</p>
          </div>
        </div>
        <div id="da-marimekko"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">4. Waterfall Chart (Revenue Bridge Analysis)</h2>
            <p class="card-subtitle">How Gross Lead Potential bridges to Net Closed Won Revenue</p>
          </div>
        </div>
        <div id="da-waterfall"></div>
      </article>
    </section>

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">5. Bullet Charts (Compact Target Tracking)</h2>
          <p class="card-subtitle">Actual Closed Won Revenue (bar) vs Monthly/Quarterly Target (vertical marker) across performance bands</p>
        </div>
      </div>
      <div id="da-bullets"></div>
    </article>

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">6. Sparklines &amp; Small Multiples (Channel Micro-Trends)</h2>
          <p class="card-subtitle">Normalized 12-bucket velocity curves across every acquisition platform</p>
        </div>
      </div>
      <div id="da-small-multiples" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px"></div>
    </article>
  `;

  renderDecompositionTree(container.querySelector('#da-decomp-tree'), leads);
  renderSankeyDiagram(container.querySelector('#da-sankey'), leads);
  renderMarimekkoChart(container.querySelector('#da-marimekko'), leads);
  renderWaterfallChart(container.querySelector('#da-waterfall'), leads);
  renderBulletCharts(container.querySelector('#da-bullets'), leads);
  renderSmallMultiples(container.querySelector('#da-small-multiples'), leads);
}

/* ============================================================================
 * 1. INTERACTIVE DECOMPOSITION TREE
 * ============================================================================ */
function renderDecompositionTree(el, leads) {
  const totalVal = leads.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);

  const byChannel = CHANNELS.map(ch => {
    const items = leads.filter(l => l.source === ch.name);
    return {
      name: ch.name,
      color: ch.color,
      count: items.length,
      val: items.reduce((s, l) => s + (Number(l.deal_value) || 0), 0),
    };
  }).filter(c => c.count > 0).sort((a, b) => b.count - a.count);

  if (!decompChannel || !byChannel.some(c => c.name === decompChannel)) {
    decompChannel = byChannel[0]?.name || null;
  }

  const chLeads = leads.filter(l => l.source === decompChannel);
  const teamNames = [...new Set(chLeads.map(l => l.team || 'Other'))];
  const byTeam = teamNames.map(t => {
    const items = chLeads.filter(l => (l.team || 'Other') === t);
    return {
      name: t,
      count: items.length,
      val: items.reduce((s, l) => s + (Number(l.deal_value) || 0), 0),
    };
  }).sort((a, b) => b.count - a.count);

  if (!decompTeam || !byTeam.some(t => t.name === decompTeam)) {
    decompTeam = byTeam[0]?.name || null;
  }

  const teamLeads = chLeads.filter(l => (l.team || 'Other') === decompTeam);
  const stageMap = new Map();
  teamLeads.forEach(l => {
    stageMap.set(l.stage, (stageMap.get(l.stage) || 0) + 1);
  });
  const byStage = [...stageMap.entries()].sort((a, b) => b[1] - a[1]);

  el.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;align-items:start">
      <!-- Root -->
      <div style="background:var(--accent-primary-soft);border:1px solid var(--accent-primary);border-radius:12px;padding:14px">
        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--accent-primary);font-weight:700">Root Metric</div>
        <div style="font-size:1.15rem;font-weight:700;margin-top:4px">All Leads: ${formatNum(leads.length)}</div>
        <div class="mono" style="font-size:0.8rem;color:var(--text-secondary);margin-top:2px">${formatINR(totalVal, true)} total value</div>
      </div>

      <!-- Level 1: Channel -->
      <div style="display:flex;flex-direction:column;gap:6px">
        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--text-secondary);font-weight:600">Level 1 • Channel (Click to drill)</div>
        ${byChannel.map(c => `
          <button type="button" class="decomp-ch-btn" data-ch="${escapeHtml(c.name)}" style="text-align:left;padding:8px 10px;border-radius:8px;border:1px solid ${c.name === decompChannel ? 'var(--accent-primary)' : 'var(--border-subtle)'};background:${c.name === decompChannel ? 'var(--accent-primary-soft)' : 'var(--bg-subtle)'};color:var(--text-primary);cursor:pointer;display:flex;justify-content:space-between;align-items:center;font-size:0.8rem">
            <span style="display:flex;align-items:center;gap:6px;font-weight:600">
              <span style="width:8px;height:8px;border-radius:50%;background:${c.color}"></span>
              ${escapeHtml(c.name)}
            </span>
            <span class="mono">${c.count} (${leads.length ? Math.round((c.count / leads.length) * 100) : 0}%)</span>
          </button>
        `).join('')}
      </div>

      <!-- Level 2: Team -->
      <div style="display:flex;flex-direction:column;gap:6px">
        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--text-secondary);font-weight:600">Level 2 • ${escapeHtml(decompChannel || '')} by Team</div>
        ${byTeam.map(t => `
          <button type="button" class="decomp-tm-btn" data-tm="${escapeHtml(t.name)}" style="text-align:left;padding:8px 10px;border-radius:8px;border:1px solid ${t.name === decompTeam ? 'var(--accent-cyan)' : 'var(--border-subtle)'};background:${t.name === decompTeam ? 'var(--accent-cyan-soft)' : 'var(--bg-subtle)'};color:var(--text-primary);cursor:pointer;display:flex;justify-content:space-between;align-items:center;font-size:0.8rem">
            <span style="font-weight:600">${escapeHtml(t.name)} Desk</span>
            <span class="mono">${t.count} • ${formatINR(t.val, true)}</span>
          </button>
        `).join('')}
      </div>

      <!-- Level 3: Stage -->
      <div style="display:flex;flex-direction:column;gap:6px">
        <div style="font-size:0.72rem;text-transform:uppercase;color:var(--text-secondary);font-weight:600">Level 3 • ${escapeHtml(decompTeam || '')} Stage Split</div>
        ${byStage.map(([stage, count]) => `
          <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-subtle);display:flex;justify-content:space-between;font-size:0.8rem">
            <span style="font-weight:500">${escapeHtml(stage)}</span>
            <span class="mono">${count} (${teamLeads.length ? Math.round((count / teamLeads.length) * 100) : 0}%)</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  el.querySelectorAll('.decomp-ch-btn').forEach(b => {
    b.addEventListener('click', () => {
      decompChannel = b.dataset.ch;
      decompTeam = null;
      renderDecompositionTree(el, leads);
    });
  });
  el.querySelectorAll('.decomp-tm-btn').forEach(b => {
    b.addEventListener('click', () => {
      decompTeam = b.dataset.tm;
      renderDecompositionTree(el, leads);
    });
  });
}

/* ============================================================================
 * 2. SANKEY DIAGRAM (CHANNEL -> QUALIFICATION -> OUTCOME)
 * ============================================================================ */
function renderSankeyDiagram(el, leads) {
  if (!leads.length) {
    el.innerHTML = '<div style="padding:30px;text-align:center;color:var(--text-secondary)">No data</div>';
    return;
  }

  const W = 880;
  const H = 310;
  const colX = [24, 380, 740];
  const nodeW = 16;

  // Left: Channels
  const chNodes = CHANNELS.map(ch => ({
    id: ch.name,
    label: ch.name,
    color: ch.color,
    count: leads.filter(l => l.source === ch.name).length,
  })).filter(n => n.count > 0);

  // Middle: Qualification Tier
  const isQual = l => ['Qualified', 'Proposal Sent', 'Negotiation', 'Closed Won'].includes(l.stage);
  const midNodes = [
    { id: 'Qualified', label: 'Qualified Funnel', color: '#6366f1', count: leads.filter(isQual).length },
    { id: 'Early', label: 'Early / Unqualified', color: '#64748b', count: leads.filter(l => !isQual(l)).length },
  ].filter(n => n.count > 0);

  // Right: Final Outcome
  const getOutcome = l => l.stage === 'Closed Won' ? 'Won' : l.stage === 'Closed Lost' ? 'Lost' : 'Pipeline';
  const outNodes = [
    { id: 'Won', label: 'Closed Won', color: '#10b981', count: leads.filter(l => getOutcome(l) === 'Won').length },
    { id: 'Pipeline', label: 'Active Pipeline', color: '#0ea5e9', count: leads.filter(l => getOutcome(l) === 'Pipeline').length },
    { id: 'Lost', label: 'Closed Lost', color: '#f43f5e', count: leads.filter(l => getOutcome(l) === 'Lost').length },
  ].filter(n => n.count > 0);

  const layoutCol = (nodes, x) => {
    const gap = 10;
    const availH = H - 30 - gap * Math.max(0, nodes.length - 1);
    const total = Math.max(1, nodes.reduce((s, n) => s + n.count, 0));
    let y = 15;
    return nodes.map(n => {
      const h = Math.max(14, (n.count / total) * availH);
      const out = { ...n, x, y, h, offsetOut: 0, offsetIn: 0 };
      y += h + gap;
      return out;
    });
  };

  const L = layoutCol(chNodes, colX[0]);
  const M = layoutCol(midNodes, colX[1]);
  const R = layoutCol(outNodes, colX[2]);

  const paths = [];
  const addRibbon = (src, dst, count, color) => {
    if (!count) return;
    const srcH = (count / src.count) * src.h;
    const dstH = (count / dst.count) * dst.h;
    const y0 = src.y + src.offsetOut;
    const y1 = dst.y + dst.offsetIn;
    src.offsetOut += srcH;
    dst.offsetIn += dstH;

    const x0 = src.x + nodeW;
    const x1 = dst.x;
    const mx = (x0 + x1) / 2;
    const d = `M ${x0} ${y0} C ${mx} ${y0}, ${mx} ${y1}, ${x1} ${y1} L ${x1} ${y1 + dstH} C ${mx} ${y1 + dstH}, ${mx} ${y0 + srcH}, ${x0} ${y0 + srcH} Z`;
    paths.push(`<path d="${d}" fill="${color}" opacity="0.28"><title>${src.label} → ${dst.label}: ${count} leads</title></path>`);
  };

  // L -> M links
  L.forEach(src => {
    M.forEach(dst => {
      const c = leads.filter(l => l.source === src.id && (dst.id === 'Qualified' ? isQual(l) : !isQual(l))).length;
      addRibbon(src, dst, c, src.color);
    });
  });

  // M -> R links
  M.forEach(src => {
    R.forEach(dst => {
      const c = leads.filter(l => (src.id === 'Qualified' ? isQual(l) : !isQual(l)) && getOutcome(l) === dst.id).length;
      addRibbon(src, dst, c, dst.color);
    });
  });

  const renderNodes = (nodes, alignRight = false) => nodes.map(n => `
    <g>
      <rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${n.h}" rx="4" fill="${n.color}" />
      <text x="${alignRight ? n.x - 8 : n.x + nodeW + 8}" y="${n.y + n.h / 2 + 4}" text-anchor="${alignRight ? 'end' : 'start'}" font-size="11" font-weight="600" fill="var(--text-primary)">
        ${escapeHtml(n.label)} (${n.count})
      </text>
    </g>
  `).join('');

  el.innerHTML = `
    <div style="overflow-x:auto">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:680px;height:auto" role="img" aria-label="Sankey conversion flow diagram">
        ${paths.join('')}
        ${renderNodes(L, false)}
        ${renderNodes(M, false)}
        ${renderNodes(R, true)}
      </svg>
    </div>
  `;
}

/* ============================================================================
 * 3. MARIMEKKO CHART (2D STACKED MOSAIC)
 * ============================================================================ */
function renderMarimekkoChart(el, leads) {
  const chData = CHANNELS.map(ch => {
    const items = leads.filter(l => l.source === ch.name);
    const won = items.filter(l => l.stage === 'Closed Won').length;
    const lost = items.filter(l => l.stage === 'Closed Lost').length;
    const pipe = items.length - won - lost;
    return { ...ch, total: items.length, won, pipe, lost };
  }).filter(c => c.total > 0);

  const total = Math.max(1, chData.reduce((s, c) => s + c.total, 0));
  const W = 520;
  const H = 220;
  const plotH = 175;
  let curX = 6;
  const gap = 3;
  const availW = W - 12 - gap * (chData.length - 1);

  const cols = chData.map(c => {
    const w = Math.max(18, (c.total / total) * availW);
    const hWon = (c.won / c.total) * plotH;
    const hPipe = (c.pipe / c.total) * plotH;
    const hLost = (c.lost / c.total) * plotH;
    const x = curX;
    curX += w + gap;
    return `
      <g>
        <rect x="${x}" y="8" width="${w}" height="${hLost}" fill="#f43f5e" opacity="0.85"><title>${c.name} Lost: ${c.lost}</title></rect>
        <rect x="${x}" y="${8 + hLost}" width="${w}" height="${hPipe}" fill="#0ea5e9" opacity="0.85"><title>${c.name} Pipeline: ${c.pipe}</title></rect>
        <rect x="${x}" y="${8 + hLost + hPipe}" width="${w}" height="${hWon}" fill="#10b981" opacity="0.92"><title>${c.name} Won: ${c.won}</title></rect>
        <text x="${x + w / 2}" y="${H - 12}" text-anchor="middle" font-size="9.5" fill="var(--text-secondary)">${c.short}</text>
      </g>
    `;
  }).join('');

  el.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="220" role="img" aria-label="Marimekko 2D stacked chart">
      ${cols}
    </svg>
    <div style="display:flex;gap:14px;font-size:0.75rem;color:var(--text-secondary);margin-top:4px">
      <span><span style="color:#10b981">■</span> Closed Won</span>
      <span><span style="color:#0ea5e9">■</span> Active Pipeline</span>
      <span><span style="color:#f43f5e">■</span> Closed Lost</span>
    </div>
  `;
}

/* ============================================================================
 * 4. WATERFALL CHART (REVENUE BRIDGE ANALYSIS)
 * ============================================================================ */
function renderWaterfallChart(el, leads) {
  const gross = leads.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const lostVal = leads.filter(l => l.stage === 'Closed Lost').reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const nurtureVal = leads.filter(l => l.stage === 'Nurture').reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const earlyVal = leads.filter(l => ['New', 'Contacted'].includes(l.stage)).reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const midPipeVal = leads.filter(l => ['Qualified', 'Proposal Sent', 'Negotiation'].includes(l.stage)).reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const wonVal = leads.filter(l => l.stage === 'Closed Won').reduce((s, l) => s + (Number(l.deal_value) || 0), 0);

  const steps = [
    { label: 'Gross', start: 0, end: gross, color: '#6366f1', val: gross },
    { label: 'Lost', start: gross - lostVal, end: gross, color: '#f43f5e', val: -lostVal },
    { label: 'Nurture', start: gross - lostVal - nurtureVal, end: gross - lostVal, color: '#f59e0b', val: -nurtureVal },
    { label: 'Early', start: gross - lostVal - nurtureVal - earlyVal, end: gross - lostVal - nurtureVal, color: '#94a3b8', val: -earlyVal },
    { label: 'Active Pipe', start: wonVal, end: wonVal + midPipeVal, color: '#0ea5e9', val: -midPipeVal },
    { label: 'Net Won', start: 0, end: wonVal, color: '#10b981', val: wonVal },
  ];

  const W = 520;
  const H = 220;
  const plotH = 165;
  const topPad = 20;
  const maxV = Math.max(1, gross);
  const slot = (W - 20) / steps.length;
  const barW = slot * 0.58;

  const bars = steps.map((st, i) => {
    const x = 10 + i * slot + (slot - barW) / 2;
    const yTop = topPad + plotH * (1 - st.end / maxV);
    const yBot = topPad + plotH * (1 - st.start / maxV);
    const h = Math.max(4, yBot - yTop);
    return `
      <g>
        <rect x="${x}" y="${yTop}" width="${barW}" height="${h}" rx="4" fill="${st.color}" opacity="0.9">
          <title>${st.label}: ${formatINR(st.val, true)}</title>
        </rect>
        <text x="${x + barW / 2}" y="${yTop - 5}" text-anchor="middle" font-size="9.5" font-weight="600" fill="var(--text-primary)" font-family="var(--font-mono)">${formatINR(Math.abs(st.val), true)}</text>
        <text x="${x + barW / 2}" y="${H - 10}" text-anchor="middle" font-size="9.5" fill="var(--text-secondary)">${st.label}</text>
      </g>
    `;
  }).join('');

  el.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" width="100%" height="220" role="img" aria-label="Waterfall revenue bridge chart">
      ${bars}
    </svg>
  `;
}

/* ============================================================================
 * 5. BULLET CHARTS (COMPACT TARGET TRACKING)
 * ============================================================================ */
function renderBulletCharts(el, leads) {
  const teams = ['North', 'West', 'South', 'Enterprise'].map(t => {
    const tAgents = (state.agents || []).filter(a => a.team === t);
    const target = tAgents.reduce((s, a) => s + (Number(a.monthly_target_inr) || 2000000), 0) || 5000000;
    const wonRev = leads.filter(l => l.team === t && l.stage === 'Closed Won')
      .reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    return { team: t, actual: wonRev, target };
  });

  const maxScale = Math.max(1, ...teams.map(t => Math.max(t.actual, t.target) * 1.15));

  el.innerHTML = `
    <div style="display:grid;gap:14px">
      ${teams.map(t => {
        const actualPct = Math.min(100, (t.actual / maxScale) * 100);
        const targetPct = Math.min(98, (t.target / maxScale) * 100);
        const att = t.target ? Math.round((t.actual / t.target) * 100) : 0;
        return `
          <div style="display:grid;grid-template-columns:130px 1fr 130px;align-items:center;gap:14px">
            <div style="font-weight:600;font-size:0.85rem">${escapeHtml(t.team)} Desk</div>
            <div style="position:relative;height:24px;background:var(--bg-subtle);border-radius:6px;overflow:hidden">
              <div style="position:absolute;inset:0;width:60%;background:rgba(148,163,184,0.12)"></div>
              <div style="position:absolute;inset:0;width:85%;background:rgba(148,163,184,0.08)"></div>
              <div style="position:absolute;top:6px;bottom:6px;left:0;width:${actualPct}%;background:var(--accent-primary);border-radius:3px"></div>
              <div style="position:absolute;top:2px;bottom:2px;left:${targetPct}%;width:3px;background:var(--accent-emerald);border-radius:2px" title="Target: ${formatINR(t.target, true)}"></div>
            </div>
            <div class="mono" style="font-size:0.78rem;text-align:right">
              <strong>${formatINR(t.actual, true)}</strong> <span style="color:var(--text-secondary)">(${att}%)</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/* ============================================================================
 * 6. SPARKLINES & SMALL MULTIPLES
 * ============================================================================ */
function renderSmallMultiples(el, leads) {
  const now = Date.now();
  const buckets = 10;
  const spanDays = 90;

  el.innerHTML = CHANNELS.map(ch => {
    const chLeads = leads.filter(l => l.source === ch.name);
    const won = chLeads.filter(l => l.stage === 'Closed Won');
    const rev = won.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    const conv = chLeads.length ? ((won.length / chLeads.length) * 100).toFixed(1) : '0.0';

    const series = Array(buckets).fill(0);
    chLeads.forEach(l => {
      const ageDays = Math.max(0, Math.min(spanDays - 1, (now - Date.parse(l.created_at)) / 86400000));
      const idx = Math.min(buckets - 1, Math.floor(((spanDays - ageDays) / spanDays) * buckets));
      if (!Number.isNaN(idx)) series[idx] += 1;
    });

    const maxS = Math.max(1, ...series);
    const pts = series.map((v, i) => `${(i / (buckets - 1)) * 180},${38 - (v / maxS) * 32}`).join(' ');

    return `
      <div style="background:var(--bg-subtle);border:1px solid var(--border-subtle);border-radius:12px;padding:12px 14px;display:grid;gap:8px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span style="font-weight:600;font-size:0.84rem;display:inline-flex;align-items:center;gap:6px">
            <span style="width:8px;height:8px;border-radius:50%;background:${ch.color}"></span>
            ${escapeHtml(ch.name)}
          </span>
          <span class="mono" style="font-size:0.75rem;color:var(--accent-emerald);font-weight:600">${conv}% win</span>
        </div>
        <svg viewBox="0 0 180 42" width="100%" height="42">
          <polyline fill="none" stroke="${ch.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
        </svg>
        <div style="display:flex;justify-content:space-between;font-size:0.76rem;color:var(--text-secondary)">
          <span class="mono">${formatNum(chLeads.length)} leads</span>
          <span class="mono" style="font-weight:600;color:var(--text-primary)">${formatINR(rev, true)}</span>
        </div>
      </div>
    `;
  }).join('');
}
