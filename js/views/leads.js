import { formatDateShort, formatINR, getChannelColor, STAGE_BADGE, STAGES } from '../data.js';
import { getFilteredLeads } from '../store.js';
import { escapeHtml, openLeadDrawer } from '../ui.js';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

let localFilter = {
  search: '',
  stage: 'all',
  sortKey: 'created_at',
  sortDir: 'descending',
};

export function renderLeads(container) {
  const baseLeads = getFilteredLeads();

  const filtered = baseLeads.filter(l => {
    if (localFilter.stage !== 'all' && l.stage !== localFilter.stage) return false;
    if (localFilter.search) {
      const q = localFilter.search.toLowerCase();
      const hay = `${l.lead_id} ${l.lead_name} ${l.company} ${l.city} ${l.assigned_agent} ${l.campaign_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const dir = localFilter.sortDir === 'ascending' ? 1 : -1;
    const key = localFilter.sortKey;
    if (key === 'deal_value' || key === 'response_time_mins') {
      return dir * ((Number(a[key]) || 0) - (Number(b[key]) || 0));
    }
    return dir * collator.compare(String(a[key] ?? ''), String(b[key] ?? ''));
  });

  const thSort = (key, label) => {
    const isSorted = localFilter.sortKey === key;
    const ariaSort = isSorted ? `aria-sort="${localFilter.sortDir}"` : '';
    return `
      <th scope="col" ${ariaSort}>
        <button type="button" class="sort-btn" data-sort="${key}" aria-description="Sortable">
          <span>${label}</span>
          <svg class="sort-icon" aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M12 5v14M5 12l7-7 7 7"/>
          </svg>
        </button>
      </th>
    `;
  };

  container.innerHTML = `
    <article class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <div>
          <h2 class="card-title">Lead Explorer (${sorted.length} of ${baseLeads.length})</h2>
          <p class="card-subtitle">Click column headers to sort, or click any lead row to inspect &amp; update</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <input type="search" id="leads-search-input" class="input-field" style="width:230px" placeholder="Search name, company, city..." value="${escapeHtml(localFilter.search)}">
          <select id="leads-stage-select" class="select-field" aria-label="Filter by stage">
            <option value="all">All Stages</option>
            ${STAGES.map(s => `<option value="${escapeHtml(s)}" ${localFilter.stage === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div id="leads-sort-status" class="sr-only" role="status"></div>

      <div class="table-wrapper" tabindex="0" role="region" aria-labelledby="leads-table-caption">
        <table class="data-table is-responsive">
          <caption id="leads-table-caption" class="sr-only">GIL Lead Distribution Explorer</caption>
          <thead>
            <tr>
              ${thSort('lead_id', 'ID')}
              ${thSort('lead_name', 'Lead & Company')}
              ${thSort('source', 'Channel')}
              ${thSort('assigned_agent', 'Agent')}
              ${thSort('stage', 'Stage')}
              ${thSort('deal_value', 'Deal Value')}
              ${thSort('response_time_mins', 'SLA')}
              ${thSort('created_at', 'Created')}
            </tr>
          </thead>
          <tbody>
            ${sorted.slice(0, 150).map(l => `
              <tr data-lead-id="${escapeHtml(l.lead_id)}">
                <td data-label="ID" class="mono" style="color:var(--accent-primary);font-weight:600">${escapeHtml(l.lead_id)}</td>
                <td data-label="Lead & Company">
                  <div style="font-weight:600">${escapeHtml(l.lead_name)}</div>
                  <div style="font-size:0.75rem;color:var(--text-secondary)">${escapeHtml(l.company)} • ${escapeHtml(l.city)}</div>
                </td>
                <td data-label="Channel">
                  <span style="display:inline-flex;align-items:center;gap:6px">
                    <span style="width:8px;height:8px;border-radius:50%;background:${getChannelColor(l.source)}"></span>
                    ${escapeHtml(l.source)}
                  </span>
                </td>
                <td data-label="Agent">
                  <div>${escapeHtml(l.assigned_agent)}</div>
                  <div style="font-size:0.72rem;color:var(--text-secondary)">${escapeHtml(l.team)}</div>
                </td>
                <td data-label="Stage"><span class="badge ${STAGE_BADGE[l.stage] || 'badge-neutral'}">${escapeHtml(l.stage)}</span></td>
                <td data-label="Deal Value" class="mono" style="font-weight:600">${formatINR(l.deal_value, true)}</td>
                <td data-label="SLA" class="mono">${l.response_time_mins ? l.response_time_mins + 'm' : '—'}</td>
                <td data-label="Created" style="color:var(--text-secondary)">${formatDateShort(l.created_at)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      ${sorted.length > 150 ? `<div style="margin-top:10px;font-size:0.76rem;color:var(--text-secondary)">Showing top 150 matching leads. Use search or filters to narrow down, or Export CSV for all ${sorted.length} rows.</div>` : ''}
    </article>
  `;

  const searchInput = container.querySelector('#leads-search-input');
  searchInput.addEventListener('input', (e) => {
    localFilter.search = e.target.value;
    renderLeads(container);
    const nextInput = container.querySelector('#leads-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  container.querySelector('#leads-stage-select').addEventListener('change', (e) => {
    localFilter.stage = e.target.value;
    renderLeads(container);
  });

  container.querySelectorAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.sort;
      if (localFilter.sortKey === key) {
        localFilter.sortDir = localFilter.sortDir === 'ascending' ? 'descending' : 'ascending';
      } else {
        localFilter.sortKey = key;
        localFilter.sortDir = 'ascending';
      }
      renderLeads(container);
      const status = container.querySelector('#leads-sort-status');
      if (status) status.textContent = `Sorted by ${key}, ${localFilter.sortDir}, ${sorted.length} rows`;
    });
  });

  container.querySelectorAll('tbody tr').forEach(row => {
    row.addEventListener('click', () => openLeadDrawer(row.dataset.leadId));
  });
}
