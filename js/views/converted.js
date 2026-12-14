import { renderDonutChart } from '../charts.js';
import { CHANNELS, formatDateShort, formatINR, formatNum, getChannelColor } from '../data.js';
import { getFilteredLeads } from '../store.js';
import { escapeHtml, openLeadDrawer } from '../ui.js';

export function renderConverted(container) {
  const leads = getFilteredLeads();
  const won = leads.filter(l => l.stage === 'Closed Won');
  const totalRev = won.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const avgDeal = won.length ? Math.round(totalRev / won.length) : 0;
  const convRate = leads.length ? ((won.length / leads.length) * 100).toFixed(1) : '0.0';
  const contactedWon = won.filter(l => Number(l.response_time_mins) > 0);
  const avgSlaWon = contactedWon.length
    ? Math.round(contactedWon.reduce((s, l) => s + Number(l.response_time_mins), 0) / contactedWon.length)
    : 0;

  // Channel breakdown for won deals
  const byChannel = CHANNELS.map(ch => {
    const chAll = leads.filter(l => l.source === ch.name);
    const chWon = won.filter(l => l.source === ch.name);
    const rev = chWon.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    return {
      ...ch,
      total: chAll.length,
      won: chWon.length,
      rev,
      conv: chAll.length ? ((chWon.length / chAll.length) * 100).toFixed(1) : '0.0',
    };
  }).filter(c => c.won > 0).sort((a, b) => b.rev - a.rev);

  // Deal size buckets
  const buckets = [
    { label: 'Under ₹1.5L', min: 0, max: 150000 },
    { label: '₹1.5L – ₹3L', min: 150000, max: 300000 },
    { label: '₹3L – ₹5L', min: 300000, max: 500000 },
    { label: '₹5L+ Enterprise', min: 500000, max: Infinity },
  ].map(b => {
    const items = won.filter(l => {
      const v = Number(l.deal_value) || 0;
      return v >= b.min && v < b.max;
    });
    return {
      label: b.label,
      count: items.length,
      rev: items.reduce((s, l) => s + (Number(l.deal_value) || 0), 0),
    };
  });

  // Top campaigns by won revenue
  const cmpMap = new Map();
  won.forEach(l => {
    const k = l.campaign_name || 'Direct';
    if (!cmpMap.has(k)) cmpMap.set(k, { name: k, channel: l.source, count: 0, rev: 0 });
    const entry = cmpMap.get(k);
    entry.count += 1;
    entry.rev += Number(l.deal_value) || 0;
  });
  const topCampaigns = [...cmpMap.values()].sort((a, b) => b.rev - a.rev).slice(0, 6);

  const sortedWon = [...won].sort((a, b) => (Number(b.deal_value) || 0) - (Number(a.deal_value) || 0));

  container.innerHTML = `
    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Total Converted Revenue</span><span class="kpi-icon" style="color:var(--accent-emerald)">₹</span></div>
        <div class="kpi-value">${formatINR(totalRev, true)}</div>
        <div class="kpi-foot"><span class="badge badge-emerald">${formatNum(won.length)} Closed Won</span><span>${convRate}% overall win rate</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Average Won Deal Size</span><span class="kpi-icon">◈</span></div>
        <div class="kpi-value">${formatINR(avgDeal, true)}</div>
        <div class="kpi-foot"><span>Top deal ${formatINR(sortedWon[0]?.deal_value || 0, true)}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Top Revenue Channel</span><span class="kpi-icon" style="color:var(--accent-cyan)">★</span></div>
        <div class="kpi-value" style="font-size:1.25rem">${escapeHtml(byChannel[0]?.name || '—')}</div>
        <div class="kpi-foot"><span class="badge badge-indigo">${formatINR(byChannel[0]?.rev || 0, true)}</span><span>${byChannel[0]?.conv || 0}% win rate</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Won Lead Avg SLA</span><span class="kpi-icon">⏱</span></div>
        <div class="kpi-value">${avgSlaWon} mins</div>
        <div class="kpi-foot"><span class="badge badge-emerald">Fast response</span><span>First touch speed</span></div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Won Revenue Share by Channel</h2>
            <p class="card-subtitle">Which channels drive actual closed-won deals</p>
          </div>
        </div>
        <div id="converted-donut"></div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Deal Size Distribution (Ticket Buckets)</h2>
            <p class="card-subtitle">Volume &amp; revenue concentration across deal tiers</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${buckets.map(b => {
            const pct = totalRev ? Math.round((b.rev / totalRev) * 100) : 0;
            return `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:0.84rem;margin-bottom:5px">
                  <span style="font-weight:600">${b.label} <span style="color:var(--text-secondary);font-weight:400">(${b.count} deals)</span></span>
                  <span class="mono" style="font-weight:600">${formatINR(b.rev, true)} (${pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${Math.max(4, pct)}%;background:var(--accent-emerald)"></div></div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>

    <section class="grid-3-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Closed Won Deals Ledger (${sortedWon.length})</h2>
            <p class="card-subtitle">Sorted by deal value — click any deal to inspect</p>
          </div>
        </div>
        <div class="table-wrapper" tabindex="0" role="region" aria-label="Converted leads table">
          <table class="data-table is-responsive">
            <thead>
              <tr>
                <th>Lead &amp; Company</th>
                <th>Channel</th>
                <th>Agent</th>
                <th>Deal Value</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              ${sortedWon.slice(0, 60).map(l => `
                <tr data-lead-id="${escapeHtml(l.lead_id)}">
                  <td data-label="Lead & Company">
                    <div style="font-weight:600">${escapeHtml(l.company)}</div>
                    <div style="font-size:0.74rem;color:var(--text-secondary)">${escapeHtml(l.lead_name)} • ${escapeHtml(l.city)}</div>
                  </td>
                  <td data-label="Channel">
                    <span style="display:inline-flex;align-items:center;gap:6px">
                      <span style="width:8px;height:8px;border-radius:50%;background:${getChannelColor(l.source)}"></span>
                      ${escapeHtml(l.source)}
                    </span>
                  </td>
                  <td data-label="Agent">${escapeHtml(l.assigned_agent)}</td>
                  <td data-label="Deal Value" class="mono" style="color:var(--accent-emerald);font-weight:700">${formatINR(l.deal_value, true)}</td>
                  <td data-label="Created" style="color:var(--text-secondary)">${formatDateShort(l.created_at)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Top Winning Campaigns</h2>
            <p class="card-subtitle">Highest revenue-generating campaigns</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${topCampaigns.map(c => `
            <div style="background:var(--bg-subtle);padding:11px 13px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:10px">
              <div style="min-width:0">
                <div style="font-weight:600;font-size:0.84rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(c.name)}</div>
                <div style="font-size:0.74rem;color:var(--text-secondary)">${escapeHtml(c.channel)} • ${c.count} won deals</div>
              </div>
              <div class="mono" style="font-weight:700;color:var(--accent-emerald);flex-shrink:0">${formatINR(c.rev, true)}</div>
            </div>
          `).join('')}
        </div>
      </article>
    </section>
  `;

  renderDonutChart(
    container.querySelector('#converted-donut'),
    byChannel.map(c => ({ label: c.name, value: c.won, color: c.color })),
    'Won Deals'
  );

  container.querySelectorAll('tbody tr[data-lead-id]').forEach(row => {
    row.addEventListener('click', () => openLeadDrawer(row.dataset.leadId));
  });
}
