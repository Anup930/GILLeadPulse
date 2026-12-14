import { formatINR, formatNum, getChannelColor, STAGES } from '../data.js';
import { getFilteredLeads } from '../store.js';
import { escapeHtml, openLeadDrawer } from '../ui.js';

let viewMode = 'funnel'; // 'funnel' | 'kanban'

export function renderPipeline(container) {
  const leads = getFilteredLeads();

  const funnelStages = ['New', 'Contacted', 'Qualified', 'Proposal Sent', 'Negotiation', 'Closed Won'];
  const stageStats = funnelStages.map(st => {
    const items = leads.filter(l => l.stage === st);
    return {
      stage: st,
      count: items.length,
      value: items.reduce((s, l) => s + (Number(l.deal_value) || 0), 0),
    };
  });
  const maxStageCount = Math.max(1, ...stageStats.map(s => s.count));

  const lostLeads = leads.filter(l => l.stage === 'Closed Lost');
  const lossMap = new Map();
  lostLeads.forEach(l => {
    const r = l.loss_reason || 'Other';
    lossMap.set(r, (lossMap.get(r) || 0) + 1);
  });
  const lossReasons = [...lossMap.entries()].sort((a, b) => b[1] - a[1]);

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
      <div>
        <h2 style="margin:0;font-size:1rem">Conversion Funnel &amp; Deal Board</h2>
        <p style="margin:2px 0 0;font-size:0.8rem;color:var(--text-secondary)">Track stage velocity, drop-offs, and click any deal card to update</p>
      </div>
      <div class="seg-tabs" role="tablist" aria-label="Pipeline view mode">
        <button type="button" class="seg-tab ${viewMode === 'funnel' ? 'active' : ''}" data-mode="funnel">Funnel Analytics</button>
        <button type="button" class="seg-tab ${viewMode === 'kanban' ? 'active' : ''}" data-mode="kanban">Kanban Board</button>
      </div>
    </div>

    ${viewMode === 'funnel' ? `
      <section class="grid-3-2">
        <article class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Stage-by-Stage Pipeline Distribution</h3>
              <p class="card-subtitle">Volume &amp; INR value across active funnel stages</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:14px">
            ${stageStats.map(s => {
              const widthPct = Math.max(6, Math.round((s.count / maxStageCount) * 100));
              const sharePct = leads.length ? ((s.count / leads.length) * 100).toFixed(1) : '0.0';
              return `
                <div style="display:grid;gap:6px">
                  <div style="display:flex;justify-content:space-between;font-size:0.84rem">
                    <span style="font-weight:600">${escapeHtml(s.stage)}</span>
                    <span class="mono" style="color:var(--text-secondary)">${formatNum(s.count)} leads (${sharePct}%) • <strong>${formatINR(s.value, true)}</strong></span>
                  </div>
                  <div class="progress-track" style="height:12px">
                    <div class="progress-fill" style="width:${widthPct}%"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </article>

        <article class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Closed Lost Reasons</h3>
              <p class="card-subtitle">${formatNum(lostLeads.length)} lost deals breakdown</p>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:12px">
            ${lossReasons.length ? lossReasons.map(([reason, count]) => {
              const pct = lostLeads.length ? Math.round((count / lostLeads.length) * 100) : 0;
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:0.83rem;margin-bottom:5px">
                    <span>${escapeHtml(reason)}</span>
                    <span class="mono">${count} (${pct}%)</span>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style="width:${pct}%;background:var(--accent-rose)"></div>
                  </div>
                </div>
              `;
            }).join('') : '<div style="color:var(--text-secondary)">No lost leads in current filter.</div>'}
          </div>
        </article>
      </section>
    ` : `
      <section class="kanban-board" aria-label="Pipeline Kanban Board">
        ${STAGES.filter(s => s !== 'Nurture').map(stage => {
          const items = leads.filter(l => l.stage === stage);
          const colVal = items.reduce((s, l) => s + (Number(l.deal_value) || 0), 0);
          return `
            <div class="kanban-col">
              <div class="kanban-col-head">
                <span>${escapeHtml(stage)} (${items.length})</span>
                <span class="mono" style="color:var(--text-secondary);font-size:0.72rem">${formatINR(colVal, true)}</span>
              </div>
              <div class="kanban-cards">
                ${items.slice(0, 18).map(l => `
                  <div class="kanban-card" data-lead-id="${escapeHtml(l.lead_id)}">
                    <div style="font-weight:600;font-size:0.83rem;margin-bottom:3px">${escapeHtml(l.company)}</div>
                    <div style="font-size:0.75rem;color:var(--text-secondary);margin-bottom:6px">${escapeHtml(l.lead_name)}</div>
                    <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.74rem">
                      <span style="display:inline-flex;align-items:center;gap:5px">
                        <span style="width:7px;height:7px;border-radius:50%;background:${getChannelColor(l.source)}"></span>
                        ${escapeHtml(l.source)}
                      </span>
                      <span class="mono" style="font-weight:600">${formatINR(l.deal_value, true)}</span>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          `;
        }).join('')}
      </section>
    `}
  `;

  container.querySelectorAll('.seg-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      viewMode = btn.dataset.mode;
      renderPipeline(container);
    });
  });

  container.querySelectorAll('.kanban-card').forEach(card => {
    card.addEventListener('click', () => openLeadDrawer(card.dataset.leadId));
  });
}
