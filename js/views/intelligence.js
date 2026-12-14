import { formatINR, formatNum, getChannelColor, STAGE_BADGE } from '../data.js';
import { getFilteredLeads, state } from '../store.js';
import { escapeHtml, openLeadDrawer } from '../ui.js';

let simWinBoost = 5;
let simDealBoost = 10;

export function renderIntelligence(container) {
  const leads = getFilteredLeads();
  const won = leads.filter(l => l.stage === 'Closed Won');
  const pipeline = leads.filter(l => !['Closed Won', 'Closed Lost', 'Nurture'].includes(l.stage));

  const currentWonRev = won.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
  const currentConv = leads.length ? (won.length / leads.length) * 100 : 0;
  const avgDeal = won.length ? currentWonRev / won.length : 250000;
  const weightedPipe = pipeline.reduce((s, l) => s + ((Number(l.deal_value) || 0) * ((Number(l.probability) || 30) / 100)), 0);

  // Channel win rates for scoring
  const channelWinRate = new Map();
  leads.forEach(l => {
    if (!channelWinRate.has(l.source)) channelWinRate.set(l.source, { total: 0, won: 0 });
    const entry = channelWinRate.get(l.source);
    entry.total += 1;
    if (l.stage === 'Closed Won') entry.won += 1;
  });

  // Algorithmic Lead Propensity Score (0 - 100) for open pipeline leads
  const maxDeal = Math.max(1, ...pipeline.map(l => Number(l.deal_value) || 0));
  const scoredPipeline = pipeline.map(l => {
    const probScore = (Number(l.probability) || 20) * 0.45; // max 36-45
    const ch = channelWinRate.get(l.source) || { total: 1, won: 0 };
    const chRate = (ch.won / ch.total) * 100;
    const chScore = Math.min(25, chRate * 1.1);
    const valScore = ((Number(l.deal_value) || 0) / maxDeal) * 15;
    const sla = Number(l.response_time_mins) || 60;
    const slaScore = sla > 0 && sla <= 15 ? 15 : sla <= 30 ? 11 : sla <= 60 ? 7 : 3;
    const score = Math.min(99, Math.max(18, Math.round(probScore + chScore + valScore + slaScore)));
    return { ...l, aiScore: score };
  }).sort((a, b) => b.aiScore - a.aiScore);

  // SLA Cohort Decay Analysis
  const slaBuckets = [
    { label: '⚡ Ultra-Fast (< 15m)', min: 1, max: 15 },
    { label: '✓ Fast (15 – 30m)', min: 16, max: 30 },
    { label: '⏳ Moderate (31 – 60m)', min: 31, max: 60 },
    { label: '🐢 Delayed (60m+)', min: 61, max: Infinity },
  ].map(b => {
    const items = leads.filter(l => {
      const m = Number(l.response_time_mins) || 0;
      return m >= b.min && m <= b.max;
    });
    const bWon = items.filter(l => l.stage === 'Closed Won').length;
    const bLost = items.filter(l => l.stage === 'Closed Lost').length;
    return {
      label: b.label,
      count: items.length,
      winRate: items.length ? ((bWon / items.length) * 100).toFixed(1) : '0.0',
      lossRate: items.length ? ((bLost / items.length) * 100).toFixed(1) : '0.0',
    };
  });

  // Ad-Set Performance
  const adSetMap = new Map();
  leads.forEach(l => {
    const k = l.ad_set || 'Default';
    if (!adSetMap.has(k)) adSetMap.set(k, { adSet: k, leads: 0, won: 0, rev: 0 });
    const e = adSetMap.get(k);
    e.leads += 1;
    if (l.stage === 'Closed Won') {
      e.won += 1;
      e.rev += Number(l.deal_value) || 0;
    }
  });
  const adSets = [...adSetMap.values()].sort((a, b) => b.rev - a.rev);

  const calcSim = () => {
    const newConv = Math.min(80, currentConv + simWinBoost);
    const newAvgDeal = avgDeal * (1 + simDealBoost / 100);
    const projectedWon = Math.round((leads.length * newConv) / 100);
    const projectedRev = projectedWon * newAvgDeal;
    const uplift = Math.max(0, projectedRev - currentWonRev);
    return { newConv: newConv.toFixed(1), projectedWon, projectedRev, uplift };
  };
  const sim = calcSim();

  container.innerHTML = `
    <section class="kpi-grid">
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Weighted Pipeline Forecast</span><span class="kpi-icon" style="color:var(--accent-cyan)">◈</span></div>
        <div class="kpi-value">${formatINR(weightedPipe, true)}</div>
        <div class="kpi-foot"><span class="badge badge-cyan">Probability-adjusted</span><span>${formatNum(pipeline.length)} open deals</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Committed + Weighted Total</span><span class="kpi-icon" style="color:var(--accent-emerald)">₹</span></div>
        <div class="kpi-value">${formatINR(currentWonRev + weightedPipe, true)}</div>
        <div class="kpi-foot"><span class="badge badge-emerald">90-Day Projection</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">High-Propensity Deals (75+)</span><span class="kpi-icon" style="color:var(--accent-primary)">★</span></div>
        <div class="kpi-value">${formatNum(scoredPipeline.filter(l => l.aiScore >= 75).length)}</div>
        <div class="kpi-foot"><span class="badge badge-indigo">Priority close queue</span></div>
      </article>
      <article class="kpi-card">
        <div class="kpi-top"><span class="kpi-label">Simulator Projected Uplift</span><span class="kpi-icon" style="color:var(--accent-amber)">↗</span></div>
        <div class="kpi-value" id="sim-uplift-kpi">+${formatINR(sim.uplift, true)}</div>
        <div class="kpi-foot"><span class="badge badge-amber" id="sim-conv-kpi">${sim.newConv}% target win rate</span></div>
      </article>
    </section>

    <section class="grid-2">
      <article class="card" style="border-color:var(--accent-primary)">
        <div class="card-header">
          <div>
            <h2 class="card-title">What-If Revenue Forecast Simulator</h2>
            <p class="card-subtitle">Model revenue impact by improving conversion rate &amp; average ticket size</p>
          </div>
          <span class="badge badge-indigo">Interactive Model</span>
        </div>

        <div style="display:grid;gap:16px">
          <label style="display:grid;gap:6px;font-size:0.84rem">
            <div style="display:flex;justify-content:space-between">
              <span>Win-Rate Improvement</span>
              <strong class="mono" id="sim-win-label">+${simWinBoost}% (${sim.newConv}% total)</strong>
            </div>
            <input type="range" id="sim-win-slider" min="0" max="15" step="1" value="${simWinBoost}">
          </label>

          <label style="display:grid;gap:6px;font-size:0.84rem">
            <div style="display:flex;justify-content:space-between">
              <span>Average Deal Size Uplift</span>
              <strong class="mono" id="sim-deal-label">+${simDealBoost}%</strong>
            </div>
            <input type="range" id="sim-deal-slider" min="0" max="30" step="2" value="${simDealBoost}">
          </label>

          <div style="background:var(--bg-subtle);padding:14px;border-radius:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:center">
            <div>
              <div style="font-size:0.72rem;color:var(--text-secondary)">Current Won</div>
              <div class="mono" style="font-weight:700;font-size:0.95rem">${formatINR(currentWonRev, true)}</div>
            </div>
            <div>
              <div style="font-size:0.72rem;color:var(--text-secondary)">Simulated Total</div>
              <div class="mono" id="sim-total-out" style="font-weight:700;font-size:0.95rem;color:var(--accent-emerald)">${formatINR(sim.projectedRev, true)}</div>
            </div>
            <div>
              <div style="font-size:0.72rem;color:var(--text-secondary)">Projected Deals</div>
              <div class="mono" id="sim-deals-out" style="font-weight:700;font-size:0.95rem">${sim.projectedWon}</div>
            </div>
          </div>
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Response SLA vs Win-Rate Decay</h2>
            <p class="card-subtitle">How first-response speed impacts conversion &amp; loss rates</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px">
          ${slaBuckets.map(b => `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-bottom:5px">
                <span style="font-weight:600">${b.label} <span style="color:var(--text-secondary);font-weight:400">(${b.count} leads)</span></span>
                <span class="mono"><strong style="color:var(--accent-emerald)">${b.winRate}% win</strong> • <span style="color:var(--accent-rose)">${b.lossRate}% lost</span></span>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${Math.min(100, Number(b.winRate) * 3)}%"></div>
              </div>
            </div>
          `).join('')}
        </div>
      </article>
    </section>

    <section class="grid-3-2">
      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">AI Lead Propensity Queue (Top 15 Priority Deals)</h2>
            <p class="card-subtitle">Scored 0–100 using stage probability, channel win-rate, deal size &amp; SLA speed</p>
          </div>
        </div>
        <div class="table-wrapper" tabindex="0" role="region" aria-label="AI scored leads">
          <table class="data-table is-responsive">
            <thead>
              <tr>
                <th>Score</th>
                <th>Lead &amp; Company</th>
                <th>Channel</th>
                <th>Stage</th>
                <th>Deal Value</th>
                <th>Agent</th>
              </tr>
            </thead>
            <tbody>
              ${scoredPipeline.slice(0, 15).map(l => `
                <tr data-lead-id="${escapeHtml(l.lead_id)}">
                  <td data-label="Score">
                    <span class="badge ${l.aiScore >= 75 ? 'badge-emerald' : l.aiScore >= 55 ? 'badge-indigo' : 'badge-amber'} mono">${l.aiScore}/100</span>
                  </td>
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
                  <td data-label="Stage"><span class="badge ${STAGE_BADGE[l.stage] || 'badge-neutral'}">${escapeHtml(l.stage)}</span></td>
                  <td data-label="Deal Value" class="mono" style="font-weight:700">${formatINR(l.deal_value, true)}</td>
                  <td data-label="Agent">${escapeHtml(l.assigned_agent)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </article>

      <article class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Ad-Set Attribution Matrix</h2>
            <p class="card-subtitle">Performance by targeting &amp; creative bucket</p>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          ${adSets.map(a => {
            const wr = a.leads ? ((a.won / a.leads) * 100).toFixed(1) : '0.0';
            return `
              <div style="background:var(--bg-subtle);padding:11px 13px;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:10px">
                <div>
                  <div class="mono" style="font-weight:600;font-size:0.82rem">${escapeHtml(a.adSet)}</div>
                  <div style="font-size:0.74rem;color:var(--text-secondary)">${a.leads} leads • ${a.won} won (${wr}%)</div>
                </div>
                <div class="mono" style="font-weight:700;color:var(--accent-emerald)">${formatINR(a.rev, true)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </article>
    </section>
  `;

  const updateSimDOM = () => {
    const s = calcSim();
    container.querySelector('#sim-win-label').textContent = `+${simWinBoost}% (${s.newConv}% total)`;
    container.querySelector('#sim-deal-label').textContent = `+${simDealBoost}%`;
    container.querySelector('#sim-total-out').textContent = formatINR(s.projectedRev, true);
    container.querySelector('#sim-deals-out').textContent = s.projectedWon;
    container.querySelector('#sim-uplift-kpi').textContent = `+${formatINR(s.uplift, true)}`;
    container.querySelector('#sim-conv-kpi').textContent = `${s.newConv}% target win rate`;
  };

  container.querySelector('#sim-win-slider').addEventListener('input', (e) => {
    simWinBoost = Number(e.target.value);
    updateSimDOM();
  });
  container.querySelector('#sim-deal-slider').addEventListener('input', (e) => {
    simDealBoost = Number(e.target.value);
    updateSimDOM();
  });

  container.querySelectorAll('tbody tr[data-lead-id]').forEach(row => {
    row.addEventListener('click', () => openLeadDrawer(row.dataset.leadId));
  });
}
