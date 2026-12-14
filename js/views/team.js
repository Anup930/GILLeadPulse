import { formatINR, formatNum } from '../data.js';
import { getFilteredLeads, state } from '../store.js';
import { escapeHtml } from '../ui.js';

export function renderTeam(container) {
  const leads = getFilteredLeads();
  const agents = state.agents || [];

  const agentStats = agents.map(a => {
    const aLeads = leads.filter(l => l.assigned_agent === a.agent_name);
    const won = aLeads.filter(l => l.stage === 'Closed Won');
    const pipe = aLeads.filter(l => !['Closed Won', 'Closed Lost', 'Nurture'].includes(l.stage));
    const wonRev = won.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
    const target = Number(a.monthly_target_inr) || 2000000;
    const attainment = Math.min(140, Math.round((wonRev / target) * 100));
    const conv = aLeads.length ? ((won.length / aLeads.length) * 100).toFixed(1) : '0.0';
    const contacted = aLeads.filter(l => Number(l.response_time_mins) > 0);
    const sla = contacted.length
      ? Math.round(contacted.reduce((s, l) => s + Number(l.response_time_mins), 0) / contacted.length)
      : 0;
    const loadPct = Math.min(100, Math.round((pipe.length / (Number(a.capacity_leads) || 50)) * 100));
    return { ...a, assigned: aLeads.length, wonCount: won.length, pipeCount: pipe.length, wonRev, attainment, conv, sla, loadPct };
  }).sort((a, b) => b.wonRev - a.wonRev);

  const teams = ['North', 'West', 'South', 'Enterprise'].map(t => {
    const tLeads = leads.filter(l => l.team === t);
    const tWon = tLeads.filter(l => l.stage === 'Closed Won');
    return {
      team: t,
      leads: tLeads.length,
      won: tWon.length,
      rev: tWon.reduce((s, l) => s + (Number(l.deal_value) || 0), 0),
    };
  });

  container.innerHTML = `
    <section class="kpi-grid">
      ${teams.map(t => `
        <article class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">${escapeHtml(t.team)} Desk</span>
            <span class="badge badge-indigo">${formatNum(t.leads)} leads</span>
          </div>
          <div class="kpi-value">${formatINR(t.rev, true)}</div>
          <div class="kpi-foot">
            <span style="color:var(--accent-emerald);font-weight:600">${formatNum(t.won)} closed won</span>
            <span>${t.leads ? ((t.won / t.leads) * 100).toFixed(1) : '0.0'}% win rate</span>
          </div>
        </article>
      `).join('')}
    </section>

    <article class="card">
      <div class="card-header">
        <div>
          <h2 class="card-title">Agent Distribution, SLA &amp; Quota Attainment</h2>
          <p class="card-subtitle">Monitor lead load balancing, response speed, and revenue closed per representative</p>
        </div>
      </div>
      <div class="table-wrapper" tabindex="0" role="region" aria-label="Agent leaderboard">
        <table class="data-table is-responsive">
          <thead>
            <tr>
              <th>Agent</th>
              <th>Team</th>
              <th>Assigned</th>
              <th>Open Pipe</th>
              <th>Closed Won</th>
              <th>Avg SLA</th>
              <th>Quota Attainment</th>
              <th>CSAT</th>
            </tr>
          </thead>
          <tbody>
            ${agentStats.map(a => `
              <tr>
                <td data-label="Agent">
                  <div style="font-weight:600">${escapeHtml(a.agent_name)}</div>
                  <div style="font-size:0.72rem;color:var(--text-secondary)">${escapeHtml(a.role)}</div>
                </td>
                <td data-label="Team"><span class="badge badge-neutral">${escapeHtml(a.team)}</span></td>
                <td data-label="Assigned" class="mono">${formatNum(a.assigned)}</td>
                <td data-label="Open Pipe" class="mono">${formatNum(a.pipeCount)} <span style="color:var(--text-muted)">(${a.loadPct}% cap)</span></td>
                <td data-label="Closed Won" class="mono" style="color:var(--accent-emerald);font-weight:600">${formatNum(a.wonCount)} (${a.conv}%)</td>
                <td data-label="Avg SLA" class="mono">${a.sla}m</td>
                <td data-label="Quota Attainment" style="min-width:170px">
                  <div style="display:flex;justify-content:space-between;gap:10px;font-size:0.75rem;margin-bottom:4px">
                    <span class="mono" style="font-weight:600">${formatINR(a.wonRev, true)}</span>
                    <span class="mono">${a.attainment}%</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${Math.min(100, a.attainment)}%"></div>
                  </div>
                </td>
                <td data-label="CSAT"><span class="badge badge-amber">★ ${a.avg_csat}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </article>
  `;
}
