import { formatINR, formatNum, getChannelColor } from '../data.js';
import { getFilteredLeads, state } from '../store.js';
import { escapeHtml } from '../ui.js';

let selectedCampaignId = null;

export function renderCampaigns(container) {
  const leads = getFilteredLeads();
  const campaigns = state.campaigns || [];

  const enriched = campaigns.map(c => {
    const cLeads = leads.filter(l => l.campaign_id === c.campaign_id || l.campaign_name === c.campaign_name);
    const won = cLeads.filter(l => l.stage === 'Closed Won');
    const lost = cLeads.filter(l => l.stage === 'Closed Lost');
    const qualified = cLeads.filter(l => ['Qualified', 'Proposal Sent', 'Negotiation', 'Closed Won'].includes(l.stage));
    const pipe = cLeads.filter(l => !['Closed Won', 'Closed Lost', 'Nurture'].includes(l.stage));

    const rev = won.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    const pipeVal = pipe.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    const lostVal = lost.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    const spend = Number(c.spend_inr) || 0;
    const budget = Number(c.budget_inr) || spend;
    const cpl = cLeads.length ? Math.round(spend / cLeads.length) : 0;
    const cpql = qualified.length ? Math.round(spend / qualified.length) : 0;
    const cac = won.length ? Math.round(spend / won.length) : 0;
    const roas = spend > 0 ? (rev / spend).toFixed(1) : '0.0';
    const conv = cLeads.length ? ((won.length / cLeads.length) * 100).toFixed(1) : '0.0';
    const lossRate = cLeads.length ? ((lost.length / cLeads.length) * 100).toFixed(1) : '0.0';
    const ctr = Number(c.impressions) ? ((Number(c.clicks) / Number(c.impressions)) * 100).toFixed(2) : '0.00';

    return {
      ...c,
      leadCount: cLeads.length,
      qualifiedCount: qualified.length,
      wonCount: won.length,
      lostCount: lost.length,
      pipeCount: pipe.length,
      rev,
      pipeVal,
      lostVal,
      budget,
      spend,
      cpl,
      cpql,
      cac,
      roas,
      conv,
      lossRate,
      ctr,
    };
  }).filter(c => state.filters.channel === 'all' || c.channel === state.filters.channel)
    .sort((a, b) => b.rev - a.rev);

  if (!selectedCampaignId || !enriched.some(c => c.campaign_id === selectedCampaignId)) {
    selectedCampaignId = enriched[0]?.campaign_id || null;
  }
  const active = enriched.find(c => c.campaign_id === selectedCampaignId);

  const totalSpend = enriched.reduce((s, c) => s + c.spend, 0);
  const totalBudget = enriched.reduce((s, c) => s + c.budget, 0);
  const totalRev = enriched.reduce((s, c) => s + c.rev, 0);
  const totalLeads = enriched.reduce((s, c) => s + c.leadCount, 0);
  const totalWon = enriched.reduce((s, c) => s + c.wonCount, 0);
  const totalLost = enriched.reduce((s, c) => s + c.lostCount, 0);

  container.innerHTML = `
    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Total Ad Spend vs Budget</span><span class="kpi-icon">₹</span></div>
        <div class="kpi-value">${formatINR(totalSpend, true)}</div>
        <div class="kpi-foot"><span class="badge badge-indigo">${totalBudget ? Math.round((totalSpend / totalBudget) * 100) : 0}% utilized</span><span>Budget ${formatINR(totalBudget, true)}</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Leads Generated</span><span class="kpi-icon">⚡</span></div>
        <div class="kpi-value">${formatNum(totalLeads)}</div>
        <div class="kpi-foot"><span class="badge badge-cyan">CPL ${formatINR(totalLeads ? Math.round(totalSpend / totalLeads) : 0)}</span><span>${enriched.length} campaigns</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Converted vs Lost</span><span class="kpi-icon" style="color:var(--accent-emerald)">✓</span></div>
        <div class="kpi-value">${formatNum(totalWon)} <span style="font-size:1rem;color:var(--text-muted)">/ ${formatNum(totalLost)}</span></div>
        <div class="kpi-foot"><span class="badge badge-emerald">${totalLeads ? ((totalWon / totalLeads) * 100).toFixed(1) : '0.0'}% won</span><span style="color:var(--accent-rose)">${totalLeads ? ((totalLost / totalLeads) * 100).toFixed(1) : '0.0'}% lost</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Attributed Revenue &amp; ROAS</span><span class="kpi-icon" style="color:var(--accent-emerald)">↗</span></div>
        <div class="kpi-value">${formatINR(totalRev, true)}</div>
        <div class="kpi-foot"><span class="badge badge-emerald">${totalSpend ? (totalRev / totalSpend).toFixed(1) : '0.0'}x ROAS</span><span>CAC ${formatINR(totalWon ? Math.round(totalSpend / totalWon) : 0, true)}</span></div>
      </article>
    </section>

    ${active ? `
      <article class="card" style="border-color:var(--accent-primary);box-shadow:var(--shadow-glow)">
        <div class="card-header" style="flex-wrap:wrap">
          <div>
            <div class="mono" style="font-size:0.72rem;color:var(--accent-primary);font-weight:600">SELECTED CAMPAIGN DEEP-DIVE • ${escapeHtml(active.campaign_id)}</div>
            <h2 class="card-title" style="font-size:1.08rem;margin-top:2px">${escapeHtml(active.campaign_name)}</h2>
          </div>
          <span class="badge ${active.status === 'Active' ? 'badge-emerald' : 'badge-neutral'}">${escapeHtml(active.channel)} • ${escapeHtml(active.status)}</span>
        </div>

        <div class="kpi-grid" style="margin-bottom:16px">
          <div style="background:var(--bg-subtle);padding:12px;border-radius:10px">
            <div style="font-size:0.74rem;color:var(--text-secondary)">Spend / Budget</div>
            <div class="mono" style="font-size:1.05rem;font-weight:700;margin-top:3px">${formatINR(active.spend, true)} <span style="font-size:0.78rem;color:var(--text-muted)">/ ${formatINR(active.budget, true)}</span></div>
          </div>
          <div style="background:var(--bg-subtle);padding:12px;border-radius:10px">
            <div style="font-size:0.74rem;color:var(--text-secondary)">Leads → Qualified → Won</div>
            <div class="mono" style="font-size:1.05rem;font-weight:700;margin-top:3px">${active.leadCount} → ${active.qualifiedCount} → <span style="color:var(--accent-emerald)">${active.wonCount}</span></div>
          </div>
          <div style="background:var(--bg-subtle);padding:12px;border-radius:10px">
            <div style="font-size:0.74rem;color:var(--text-secondary)">Lost Leads &amp; Leakage</div>
            <div class="mono" style="font-size:1.05rem;font-weight:700;color:var(--accent-rose);margin-top:3px">${active.lostCount} (${active.lossRate}%) • ${formatINR(active.lostVal, true)}</div>
          </div>
          <div style="background:var(--bg-subtle);padding:12px;border-radius:10px">
            <div style="font-size:0.74rem;color:var(--text-secondary)">CPL / CPQL / CAC</div>
            <div class="mono" style="font-size:0.95rem;font-weight:700;margin-top:3px">${formatINR(active.cpl)} / ${formatINR(active.cpql)} / ${formatINR(active.cac, true)}</div>
          </div>
          <div style="background:var(--bg-subtle);padding:12px;border-radius:10px">
            <div style="font-size:0.74rem;color:var(--text-secondary)">Revenue &amp; ROAS</div>
            <div class="mono" style="font-size:1.05rem;font-weight:700;color:var(--accent-emerald);margin-top:3px">${formatINR(active.rev, true)} (${active.roas}x)</div>
          </div>
        </div>

        <div style="font-size:0.76rem;color:var(--text-secondary);margin-bottom:6px">
          Campaign Outcome Split: <strong style="color:var(--accent-emerald)">Won ${active.wonCount}</strong> • <strong style="color:var(--accent-cyan)">In Pipeline ${active.pipeCount}</strong> • <strong style="color:var(--accent-rose)">Lost ${active.lostCount}</strong> • Clicks ${formatNum(active.clicks)} (CTR ${active.ctr}%)
        </div>
        <div class="progress-track" style="height:10px;display:flex">
          <div style="width:${active.leadCount ? (active.wonCount / active.leadCount) * 100 : 0}%;background:var(--accent-emerald)"></div>
          <div style="width:${active.leadCount ? (active.pipeCount / active.leadCount) * 100 : 0}%;background:var(--accent-cyan)"></div>
          <div style="width:${active.leadCount ? (active.lostCount / active.leadCount) * 100 : 0}%;background:var(--accent-rose)"></div>
        </div>
      </article>
    ` : ''}

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Campaign Unit Economics Leaderboard</h2>
          <p class="card-subtitle">Click any campaign row to inspect its full Spend, Lead, Lost, Convert &amp; CAC breakdown above</p>
        </div>
      </div>
      <div class="table-wrapper" tabindex="0" role="region" aria-label="Campaigns table">
        <table class="data-table is-responsive">
          <thead>
            <tr>
              <th>Campaign</th>
              <th>Channel</th>
              <th>Spend</th>
              <th>Leads</th>
              <th>Pipeline</th>
              <th>Converted</th>
              <th>Lost</th>
              <th>CPL</th>
              <th>CAC</th>
              <th>ROAS</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            ${enriched.map(c => `
              <tr data-cmp-id="${escapeHtml(c.campaign_id)}" style="${c.campaign_id === selectedCampaignId ? 'background:var(--accent-primary-soft)' : ''}">
                <td data-label="Campaign">
                  <div style="font-weight:600">${escapeHtml(c.campaign_name)}</div>
                  <div class="mono" style="font-size:0.72rem;color:var(--text-secondary)">${escapeHtml(c.campaign_id)} • ${c.status}</div>
                </td>
                <td data-label="Channel">
                  <span style="display:inline-flex;align-items:center;gap:6px">
                    <span style="width:8px;height:8px;border-radius:50%;background:${getChannelColor(c.channel)}"></span>
                    ${escapeHtml(c.channel)}
                  </span>
                </td>
                <td data-label="Spend" class="mono">${formatINR(c.spend, true)}</td>
                <td data-label="Leads" class="mono">${formatNum(c.leadCount)}</td>
                <td data-label="Pipeline" class="mono">${formatNum(c.pipeCount)}</td>
                <td data-label="Converted" class="mono" style="color:var(--accent-emerald);font-weight:600">${formatNum(c.wonCount)} (${c.conv}%)</td>
                <td data-label="Lost" class="mono" style="color:var(--accent-rose)">${formatNum(c.lostCount)} (${c.lossRate}%)</td>
                <td data-label="CPL" class="mono">${formatINR(c.cpl)}</td>
                <td data-label="CAC" class="mono">${formatINR(c.cac, true)}</td>
                <td data-label="ROAS"><span class="badge badge-indigo">${c.roas}x</span></td>
                <td data-label="Revenue" class="mono" style="font-weight:700">${formatINR(c.rev, true)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </article>
  `;

  container.querySelectorAll('tbody tr[data-cmp-id]').forEach(row => {
    row.addEventListener('click', () => {
      selectedCampaignId = row.dataset.cmpId;
      renderCampaigns(container);
    });
  });
}
