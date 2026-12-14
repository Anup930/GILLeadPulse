import { renderDonutChart, renderTrendChart } from '../charts.js';
import { CHANNELS, formatINR, formatNum, getChannelColor, STAGE_BADGE } from '../data.js';
import { getFilteredLeads, state } from '../store.js';
import { escapeHtml, openLeadDrawer } from '../ui.js';

export function renderOverview(container) {
  const leads = getFilteredLeads();
  const total = leads.length;
  const won = leads.filter(l => l.stage === 'Closed Won');
  const lost = leads.filter(l => l.stage === 'Closed Lost');
  const pipeline = leads.filter(l => !['Closed Won', 'Closed Lost', 'Nurture'].includes(l.stage));

  const wonValue = won.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const pipelineValue = pipeline.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const weightedForecast = pipeline.reduce((s, l) => s + ((Number(l.deal_value) || 0) * ((Number(l.probability) || 30) / 100)), 0);
  const convRate = total ? ((won.length / total) * 100).toFixed(1) : '0.0';
  const winLossRatio = lost.length ? (won.length / lost.length).toFixed(2) : won.length.toFixed(1);

  const contacted = leads.filter(l => Number(l.response_time_mins) > 0);
  const avgSla = contacted.length
    ? Math.round(contacted.reduce((s, l) => s + Number(l.response_time_mins), 0) / contacted.length)
    : 0;

  const totalSpend = (state.campaigns || [])
    .filter(c => state.filters.channel === 'all' || c.channel === state.filters.channel)
    .reduce((s, c) => s + (Number(c.spend_inr) || 0), 0);
  const blendedCac = won.length ? Math.round(totalSpend / won.length) : 0;

  // Channel summary rows with spend & unit economics
  const channelStats = CHANNELS.map(ch => {
    const chLeads = leads.filter(l => l.source === ch.name);
    const chWon = chLeads.filter(l => l.stage === 'Closed Won');
    const chLost = chLeads.filter(l => l.stage === 'Closed Lost');
    const chPipe = chLeads.filter(l => !['Closed Won', 'Closed Lost', 'Nurture'].includes(l.stage));
    const chSpend = (state.campaigns || []).filter(c => c.channel === ch.name).reduce((s, c) => s + (Number(c.spend_inr) || 0), 0);
    const wonRev = chWon.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    return {
      ...ch,
      total: chLeads.length,
      won: chWon.length,
      lost: chLost.length,
      pipeline: chPipe.length,
      spend: chSpend,
      cpl: chLeads.length ? Math.round(chSpend / chLeads.length) : 0,
      roas: chSpend > 0 ? (wonRev / chSpend).toFixed(1) : '0.0',
      wonRev,
      conv: chLeads.length ? ((chWon.length / chLeads.length) * 100).toFixed(1) : '0.0',
    };
  }).filter(c => c.total > 0).sort((a, b) => b.wonRev - a.wonRev);

  // Top cities by revenue
  const cityMap = new Map();
  leads.forEach(l => {
    const c = l.city || 'Other';
    if (!cityMap.has(c)) cityMap.set(c, { city: c, leads: 0, won: 0, rev: 0 });
    const entry = cityMap.get(c);
    entry.leads += 1;
    if (l.stage === 'Closed Won') {
      entry.won += 1;
      entry.rev += Number(l.deal_value) || 0;
    }
  });
  const topCities = [...cityMap.values()].sort((a, b) => b.rev - a.rev).slice(0, 6);

  // Recent high-value active leads
  const hotDeals = [...pipeline]
    .sort((a, b) => (Number(b.deal_value) || 0) - (Number(a.deal_value) || 0))
    .slice(0, 5);

  container.innerHTML = `
    <section class="kpi-grid" aria-label="Executive Intelligence KPIs">
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Total Leads Captured</span><span class="kpi-icon">⚡</span></div>
        <div class="kpi-value">${formatNum(total)}</div>
        <div class="kpi-foot"><span class="badge badge-indigo">${channelStats.length} channels</span><span>Spend ${formatINR(totalSpend, true)}</span></div>
      </article>

      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Closed Won Revenue</span><span class="kpi-icon" style="color:var(--accent-emerald)">₹</span></div>
        <div class="kpi-value">${formatINR(wonValue, true)}</div>
        <div class="kpi-foot"><span class="badge badge-emerald">${formatNum(won.length)} won (${convRate}%)</span><span>Avg ${formatINR(won.length ? wonValue / won.length : 0, true)}</span></div>
      </article>

      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Weighted Forecast</span><span class="kpi-icon" style="color:var(--accent-cyan)">◈</span></div>
        <div class="kpi-value">${formatINR(weightedForecast, true)}</div>
        <div class="kpi-foot"><span class="badge badge-cyan">${formatNum(pipeline.length)} in pipe</span><span>Gross ${formatINR(pipelineValue, true)}</span></div>
      </article>

      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Win / Loss &amp; CAC</span><span class="kpi-icon" style="color:var(--accent-amber)">⚖</span></div>
        <div class="kpi-value">${winLossRatio}x</div>
        <div class="kpi-foot"><span class="badge badge-rose">${formatNum(lost.length)} lost</span><span>CAC ${formatINR(blendedCac, true)}</span></div>
      </article>

      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Median Response SLA</span><span class="kpi-icon">⏱</span></div>
        <div class="kpi-value">${avgSla}m</div>
        <div class="kpi-foot"><span class="badge badge-amber">First touch</span><span>ROAS ${totalSpend ? (wonValue / totalSpend).toFixed(1) : '0.0'}x</span></div>
      </article>
    </section>

    <section class="grid-3-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Lead Inflow vs Closed Won Velocity</h2>
            <p class="card-subtitle">Hover bars for daily/bucketed conversion &amp; revenue breakdown</p>
          </div>
          <div style="display:flex;gap:12px;font-size:0.75rem;color:var(--text-secondary)">
            <span style="display:inline-flex;align-items:center;gap:5px"><span style="width:9px;height:9px;border-radius:2px;background:var(--accent-primary);opacity:0.4"></span>Leads</span>
            <span style="display:inline-flex;align-items:center;gap:5px"><span style="width:9px;height:9px;border-radius:2px;background:var(--accent-emerald)"></span>Closed Won</span>
          </div>
        </div>
        <div id="overview-trend-chart"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Channel Distribution</h2>
            <p class="card-subtitle">Acquisition share across all platforms</p>
          </div>
        </div>
        <div id="overview-donut-chart"></div>
      </article>
    </section>

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Channel Unit Economics &amp; Conversion Matrix</h2>
          <p class="card-subtitle">End-to-end funnel: Spend → Leads → Pipeline → Won vs Lost → CPL &amp; ROAS</p>
        </div>
        <a href="#campaigns" class="btn btn-sm btn-secondary">Campaign ROI Lab →</a>
      </div>
      <div class="table-wrapper" tabindex="0" role="region" aria-label="Channel unit economics matrix">
        <table class="data-table is-responsive">
          <thead>
            <tr>
              <th>Channel</th>
              <th>Spend</th>
              <th>Leads</th>
              <th>Pipeline</th>
              <th>Won</th>
              <th>Lost</th>
              <th>Win %</th>
              <th>CPL</th>
              <th>ROAS</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            ${channelStats.map(c => `
              <tr>
                <td data-label="Channel">
                  <span style="display:inline-flex;align-items:center;gap:8px;font-weight:600">
                    <span style="width:9px;height:9px;border-radius:50%;background:${c.color}"></span>
                    ${escapeHtml(c.name)}
                  </span>
                </td>
                <td data-label="Spend" class="mono">${formatINR(c.spend, true)}</td>
                <td data-label="Leads" class="mono">${formatNum(c.total)}</td>
                <td data-label="Pipeline" class="mono">${formatNum(c.pipeline)}</td>
                <td data-label="Won" class="mono" style="color:var(--accent-emerald);font-weight:600">${formatNum(c.won)}</td>
                <td data-label="Lost" class="mono" style="color:var(--accent-rose)">${formatNum(c.lost)}</td>
                <td data-label="Win %"><span class="badge badge-indigo">${c.conv}%</span></td>
                <td data-label="CPL" class="mono">${formatINR(c.cpl)}</td>
                <td data-label="ROAS"><span class="badge badge-emerald">${c.roas}x</span></td>
                <td data-label="Revenue" class="mono" style="font-weight:700">${formatINR(c.wonRev, true)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </article>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Top Performing Geo Hubs</h2>
            <p class="card-subtitle">Cities ranked by Closed Won revenue</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${topCities.map(c => {
            const pct = wonValue ? Math.round((c.rev / wonValue) * 100) : 0;
            return `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-bottom:4px">
                  <span style="font-weight:600">${escapeHtml(c.city)} <span style="color:var(--text-secondary);font-weight:400">(${c.won}/${c.leads} won)</span></span>
                  <span class="mono" style="font-weight:600">${formatINR(c.rev, true)}</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${Math.max(4, pct)}%"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">High-Value Active Pipeline</h2>
            <p class="card-subtitle">Top open deals — click any deal to inspect</p>
          </div>
          <a href="#pipeline" class="btn btn-sm btn-secondary">Pipeline →</a>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px">
          ${hotDeals.length ? hotDeals.map(d => `
            <div class="kanban-card hot-deal-row" data-lead-id="${escapeHtml(d.lead_id)}" style="display:flex;align-items:center;justify-content:space-between;gap:12px">
              <div style="min-width:0">
                <div style="font-weight:600;font-size:0.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(d.company)}</div>
                <div style="font-size:0.75rem;color:var(--text-secondary)">
                  <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${getChannelColor(d.source)};margin-right:4px"></span>
                  ${escapeHtml(d.lead_name)} • ${escapeHtml(d.assigned_agent)}
                </div>
              </div>
              <div style="text-align:right;flex-shrink:0">
                <div class="mono" style="font-weight:700;font-size:0.86rem">${formatINR(d.deal_value, true)}</div>
                <span class="badge ${STAGE_BADGE[d.stage] || 'badge-neutral'}" style="margin-top:3px">${escapeHtml(d.stage)}</span>
              </div>
            </div>
          `).join('') : '<div style="color:var(--text-secondary);font-size:0.85rem">No open pipeline deals in current filter.</div>'}
        </div>
      </article>
    </section>
  `;

  renderTrendChart(container.querySelector('#overview-trend-chart'), leads);
  renderDonutChart(
    container.querySelector('#overview-donut-chart'),
    channelStats.map(c => ({ label: c.name, value: c.total, color: c.color })),
    'Leads'
  );

  container.querySelectorAll('.hot-deal-row').forEach(el => {
    el.addEventListener('click', () => openLeadDrawer(el.dataset.leadId));
  });
}
