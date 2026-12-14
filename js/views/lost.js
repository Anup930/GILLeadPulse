import { renderDonutChart } from '../charts.js';
import { CHANNELS, formatDateShort, formatINR, formatNum, getChannelColor } from '../data.js';
import { getFilteredLeads } from '../store.js';
import { escapeHtml, openLeadDrawer } from '../ui.js';

export function renderLost(container) {
  const leads = getFilteredLeads();
  const lost = leads.filter(l => l.stage === 'Closed Lost');
  const lostValue = lost.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const lossRate = leads.length ? ((lost.length / leads.length) * 100).toFixed(1) : '0.0';

  const contactedLost = lost.filter(l => Number(l.response_time_mins) > 0);
  const avgSlaLost = contactedLost.length
    ? Math.round(contactedLost.reduce((s, l) => s + Number(l.response_time_mins), 0) / contactedLost.length)
    : 0;

  // Loss reason breakdown with ₹ value
  const reasonMap = new Map();
  lost.forEach(l => {
    const r = l.loss_reason || 'Other / Unspecified';
    if (!reasonMap.has(r)) reasonMap.set(r, { reason: r, count: 0, value: 0 });
    const entry = reasonMap.get(r);
    entry.count += 1;
    entry.value += Number(l.deal_value) || 0;
  });
  const reasons = [...reasonMap.values()].sort((a, b) => b.value - a.value);

  // Channel loss comparison
  const byChannel = CHANNELS.map(ch => {
    const chAll = leads.filter(l => l.source === ch.name);
    const chLost = lost.filter(l => l.source === ch.name);
    const val = chLost.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    return {
      ...ch,
      total: chAll.length,
      lost: chLost.length,
      val,
      rate: chAll.length ? ((chLost.length / chAll.length) * 100).toFixed(1) : '0.0',
    };
  }).filter(c => c.lost > 0).sort((a, b) => b.val - a.val);

  // Top win-back candidates (highest value lost deals)
  const winBack = [...lost].sort((a, b) => (Number(b.deal_value) || 0) - (Number(a.deal_value) || 0));

  container.innerHTML = `
    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Total Lost Leads</span><span class="kpi-icon" style="color:var(--accent-rose)">✕</span></div>
        <div class="kpi-value">${formatNum(lost.length)}</div>
        <div class="kpi-foot"><span class="badge badge-rose">${lossRate}% loss rate</span><span>Out of ${formatNum(leads.length)} leads</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Revenue Leakage (Lost Value)</span><span class="kpi-icon" style="color:var(--accent-rose)">₹</span></div>
        <div class="kpi-value">${formatINR(lostValue, true)}</div>
        <div class="kpi-foot"><span>Avg lost deal ${formatINR(lost.length ? lostValue / lost.length : 0, true)}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">#1 Loss Driver</span><span class="kpi-icon" style="color:var(--accent-amber)">!</span></div>
        <div class="kpi-value" style="font-size:1.15rem">${escapeHtml(reasons[0]?.reason || '—')}</div>
        <div class="kpi-foot"><span class="badge badge-amber">${reasons[0]?.count || 0} deals</span><span>${formatINR(reasons[0]?.value || 0, true)} leaked</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Lost Lead Avg SLA</span><span class="kpi-icon">⏱</span></div>
        <div class="kpi-value">${avgSlaLost} mins</div>
        <div class="kpi-foot"><span class="badge badge-rose">Response delay</span><span>Impact on churn</span></div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Loss Reason Forensics (Count &amp; ₹ Leakage)</h2>
            <p class="card-subtitle">Root causes ranked by lost revenue impact</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${reasons.length ? reasons.map(r => {
            const pct = lostValue ? Math.round((r.value / lostValue) * 100) : 0;
            return `
              <div>
                <div style="display:flex;justify-content:space-between;font-size:0.84rem;margin-bottom:5px">
                  <span style="font-weight:600">${escapeHtml(r.reason)} <span style="color:var(--text-secondary);font-weight:400">(${r.count} leads)</span></span>
                  <span class="mono" style="color:var(--accent-rose);font-weight:600">${formatINR(r.value, true)} (${pct}%)</span>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${Math.max(4, pct)}%;background:var(--accent-rose)"></div></div>
              </div>
            `;
          }).join('') : '<div style="color:var(--text-secondary)">No lost leads in current filter.</div>'}
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Lost Deals by Acquisition Channel</h2>
            <p class="card-subtitle">Where lost leads are originating</p>
          </div>
        </div>
        <div id="lost-donut"></div>
      </article>
    </section>

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">High-Value Win-Back Candidates (${winBack.length})</h2>
          <p class="card-subtitle">Top lost deals by value — click any row to re-open stage or assign to Nurture</p>
        </div>
      </div>
      <div class="table-wrapper" tabindex="0" role="region" aria-label="Lost leads table">
        <table class="data-table is-responsive">
          <thead>
            <tr>
              <th>Lead &amp; Company</th>
              <th>Channel</th>
              <th>Loss Reason</th>
              <th>Agent</th>
              <th>SLA</th>
              <th>Lost Value</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            ${winBack.slice(0, 60).map(l => `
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
                <td data-label="Loss Reason"><span class="badge badge-rose">${escapeHtml(l.loss_reason || 'Other')}</span></td>
                <td data-label="Agent">${escapeHtml(l.assigned_agent)}</td>
                <td data-label="SLA" class="mono">${l.response_time_mins ? l.response_time_mins + 'm' : '—'}</td>
                <td data-label="Lost Value" class="mono" style="color:var(--accent-rose);font-weight:700">${formatINR(l.deal_value, true)}</td>
                <td data-label="Created" style="color:var(--text-secondary)">${formatDateShort(l.created_at)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </article>
  `;

  renderDonutChart(
    container.querySelector('#lost-donut'),
    byChannel.map(c => ({ label: `${c.name} (${c.rate}%)`, value: c.lost, color: c.color })),
    'Lost Leads'
  );

  container.querySelectorAll('tbody tr[data-lead-id]').forEach(row => {
    row.addEventListener('click', () => openLeadDrawer(row.dataset.leadId));
  });
}
