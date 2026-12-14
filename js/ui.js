import { formatDateShort, formatINR, getChannelColor, STAGE_BADGE, STAGES } from './data.js';
import { state, updateLeadStage } from './store.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function showToast(message) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

export function openLeadDrawer(leadId) {
  const lead = state.leads.find(l => l.lead_id === leadId);
  if (!lead) return;

  const drawer = document.getElementById('lead-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const idEl = document.getElementById('drawer-lead-id');
  const titleEl = document.getElementById('drawer-title');
  const bodyEl = document.getElementById('drawer-body');

  idEl.textContent = `${lead.lead_id} • ${lead.source}`;
  titleEl.textContent = lead.lead_name;

  const stageOptions = STAGES.map(s =>
    `<option value="${escapeHtml(s)}" ${s === lead.stage ? 'selected' : ''}>${escapeHtml(s)}</option>`
  ).join('');

  const agentOptions = state.agents.map(a =>
    `<option value="${escapeHtml(a.agent_name)}" ${a.agent_name === lead.assigned_agent ? 'selected' : ''}>${escapeHtml(a.agent_name)} (${escapeHtml(a.team)})</option>`
  ).join('');

  bodyEl.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      <span class="badge ${STAGE_BADGE[lead.stage] || 'badge-neutral'}">${escapeHtml(lead.stage)}</span>
      <span class="mono" style="font-size:1.1rem;font-weight:700">${formatINR(lead.deal_value)}</span>
    </div>

    <div class="card" style="padding:14px">
      <div style="font-size:0.74rem;color:var(--text-secondary);margin-bottom:8px;font-weight:600;text-transform:uppercase">Contact &amp; Company</div>
      <div style="display:grid;gap:6px;font-size:0.86rem">
        <div><strong>Company:</strong> ${escapeHtml(lead.company)}</div>
        <div><strong>Phone:</strong> <span class="mono">${escapeHtml(lead.phone)}</span></div>
        <div><strong>Email:</strong> ${escapeHtml(lead.email)}</div>
        <div><strong>Location:</strong> ${escapeHtml(lead.city)}, ${escapeHtml(lead.state)} (${escapeHtml(lead.team)} Team)</div>
      </div>
    </div>

    <div class="card" style="padding:14px">
      <div style="font-size:0.74rem;color:var(--text-secondary);margin-bottom:8px;font-weight:600;text-transform:uppercase">Campaign Attribution</div>
      <div style="display:grid;gap:6px;font-size:0.86rem">
        <div style="display:flex;align-items:center;gap:8px">
          <strong>Channel:</strong>
          <span style="display:inline-flex;align-items:center;gap:6px">
            <span style="width:8px;height:8px;border-radius:50%;background:${getChannelColor(lead.source)}"></span>
            ${escapeHtml(lead.source)}
          </span>
        </div>
        <div><strong>Campaign:</strong> ${escapeHtml(lead.campaign_name)}</div>
        <div><strong>Ad Set:</strong> <span class="mono">${escapeHtml(lead.ad_set)}</span></div>
        <div><strong>Created:</strong> ${formatDateShort(lead.created_at)} • <strong>SLA:</strong> ${lead.response_time_mins ? lead.response_time_mins + ' mins' : 'Pending'}</div>
      </div>
    </div>

    <form id="drawer-update-form" class="card" style="padding:14px;display:grid;gap:12px">
      <div style="font-size:0.74rem;color:var(--text-secondary);font-weight:600;text-transform:uppercase">Quick Update</div>
      <label style="display:grid;gap:4px;font-size:0.8rem">
        <span>Pipeline Stage</span>
        <select class="select-field" name="stage">${stageOptions}</select>
      </label>
      <label style="display:grid;gap:4px;font-size:0.8rem">
        <span>Assigned Agent</span>
        <select class="select-field" name="agent">${agentOptions}</select>
      </label>
      <button type="submit" class="btn btn-primary" style="justify-content:center">Save Lead Update</button>
    </form>

    <div style="font-size:0.8rem;color:var(--text-secondary)">
      <strong>Notes:</strong> ${escapeHtml(lead.notes || '—')}
    </div>
  `;

  bodyEl.querySelector('#drawer-update-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await updateLeadStage(lead.lead_id, fd.get('stage'), fd.get('agent'));
    showToast(`Updated ${lead.lead_id} → ${fd.get('stage')}`);
    closeLeadDrawer();
  });

  drawer.hidden = false;
  backdrop.hidden = false;
}

export function closeLeadDrawer() {
  document.getElementById('lead-drawer').hidden = true;
  document.getElementById('drawer-backdrop').hidden = true;
}
