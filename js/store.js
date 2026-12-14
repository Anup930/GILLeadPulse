import { generateLocalDemoDataset } from './data.js';

export const LIVE_WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbydwA6LI9FIWdW1vzFpdafex9e4Q35kpuZG_KJOtkyVXHSDDDc41eVbE1z_rAF8_mUJ/exec';

const STORAGE_KEYS = {
  LIVE_CACHE: 'gil_live_sheet_cache_v2',
  COLOR_SCHEME: 'gil-color-scheme',
};

const listeners = new Set();
const demo = generateLocalDemoDataset();

export const state = {
  mode: 'demo', // 'demo' | 'live'
  sheetUrl: LIVE_WEBAPP_URL,
  spreadsheetName: 'GIL Dashboard',
  lastSynced: demo.syncedAt,
  isSyncing: false,
  leads: demo.leads,
  campaigns: demo.campaigns,
  agents: demo.agents,
  route: 'overview',
  filters: {
    rangeDays: '90',
    channel: 'all',
  },
};

// Restore cached live data immediately for instant first paint
try {
  const cached = localStorage.getItem(STORAGE_KEYS.LIVE_CACHE);
  if (cached) {
    const parsed = JSON.parse(cached);
    if (Array.isArray(parsed.leads) && parsed.leads.length) {
      state.mode = 'live';
      state.leads = parsed.leads;
      state.campaigns = parsed.campaigns || [];
      state.agents = parsed.agents || [];
      state.spreadsheetName = parsed.spreadsheetName || 'GIL Dashboard';
      state.lastSynced = parsed.syncedAt || new Date().toISOString();
    }
  }
} catch (e) {
  // Ignore corrupted cache
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify() {
  listeners.forEach(fn => fn(state));
}

export function setFilters(patch) {
  state.filters = { ...state.filters, ...patch };
  notify();
}

export function setRoute(route) {
  state.route = route;
  notify();
}

export function getFilteredLeads() {
  const { rangeDays, channel } = state.filters;
  const now = Date.now();
  const cutoff = rangeDays === 'all'
    ? 0
    : now - Number(rangeDays) * 24 * 60 * 60 * 1000;

  return state.leads.filter(lead => {
    if (channel !== 'all' && lead.source !== channel) return false;
    if (cutoff > 0) {
      const t = Date.parse(lead.created_at);
      if (!Number.isNaN(t) && t < cutoff) return false;
    }
    return true;
  });
}

export async function syncFromGoogleSheet() {
  state.isSyncing = true;
  notify();

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);

    const res = await fetch(LIVE_WEBAPP_URL, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} — Could not fetch from Google Sheets.`);
    }

    const data = await res.json();
    if (!data || data.ok === false) {
      throw new Error(data?.error || 'Apps Script returned an error.');
    }
    if (!Array.isArray(data.leads)) {
      throw new Error('Response is missing "leads" array.');
    }

    state.mode = 'live';
    state.leads = data.leads;
    state.campaigns = Array.isArray(data.campaigns) ? data.campaigns : [];
    state.agents = Array.isArray(data.agents) ? data.agents : [];
    state.spreadsheetName = data.spreadsheetName || 'GIL Dashboard';
    state.lastSynced = data.syncedAt || new Date().toISOString();

    localStorage.setItem(STORAGE_KEYS.LIVE_CACHE, JSON.stringify({
      leads: state.leads,
      campaigns: state.campaigns,
      agents: state.agents,
      spreadsheetName: state.spreadsheetName,
      syncedAt: state.lastSynced,
    }));

    return data;
  } finally {
    state.isSyncing = false;
    notify();
  }
}

export async function updateLeadStage(leadId, newStage, newAgent) {
  const lead = state.leads.find(l => l.lead_id === leadId);
  if (!lead) return;
  lead.stage = newStage;
  if (newAgent) lead.assigned_agent = newAgent;
  lead.updated_at = new Date().toISOString();
  notify();

  try {
    await fetch(LIVE_WEBAPP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'updateLead',
        lead_id: leadId,
        stage: newStage,
        assigned_agent: newAgent,
      }),
    });
  } catch (e) {
    // Silent fallback; local state already updated
  }
}

export function exportLeadsCSV(leads) {
  const headers = ['lead_id', 'created_at', 'lead_name', 'company', 'phone', 'email', 'city', 'source', 'campaign_name', 'assigned_agent', 'team', 'stage', 'deal_value', 'response_time_mins'];
  const escape = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    headers.join(','),
    ...leads.map(l => headers.map(h => escape(l[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `gil-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function cycleColorScheme() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const current = localStorage.getItem(STORAGE_KEYS.COLOR_SCHEME) || 'system';
  const next = current === 'system' ? 'dark' : current === 'dark' ? 'light' : 'system';
  if (next === 'system') {
    localStorage.removeItem(STORAGE_KEYS.COLOR_SCHEME);
    if (meta) meta.content = 'light dark';
  } else {
    localStorage.setItem(STORAGE_KEYS.COLOR_SCHEME, next);
    if (meta) meta.content = next;
  }
  return next;
}
