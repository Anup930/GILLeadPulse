import { cycleColorScheme, exportLeadsCSV, getFilteredLeads, setFilters, setRoute, state, subscribe, syncFromGoogleSheet } from './store.js';
import { closeLeadDrawer, showToast } from './ui.js';
import { renderCampaigns } from './views/campaigns.js';
import { renderConverted } from './views/converted.js';
import { renderDeepAnalysis } from './views/deepAnalysis.js';
import { renderIntelligence } from './views/intelligence.js';
import { renderLeads } from './views/leads.js';
import { renderLost } from './views/lost.js';
import { renderOverview } from './views/overview.js';
import { renderPipeline } from './views/pipeline.js';
import { renderTeam } from './views/team.js';

const ROUTES = {
  overview: {
    title: 'Executive Overview',
    subtitle: 'Real-time multi-channel lead distribution, unit economics & forecast intelligence',
    render: renderOverview,
  },
  campaigns: {
    title: 'Campaign ROI Lab',
    subtitle: 'Deep-dive spend, leads, lost vs converted, CPL, CAC & ROAS per campaign',
    render: renderCampaigns,
  },
  converted: {
    title: 'Convert Leads Analysis',
    subtitle: 'Closed-won revenue breakdown, deal size buckets & winning campaigns',
    render: renderConverted,
  },
  lost: {
    title: 'Lost Lead Analysis',
    subtitle: 'Loss reason forensics, revenue leakage & high-value win-back queue',
    render: renderLost,
  },
  intelligence: {
    title: 'Predictive AI Lab',
    subtitle: 'Weighted revenue simulator, SLA win-rate decay & algorithmic lead scoring',
    render: renderIntelligence,
  },
  'deep-analysis': {
    title: 'Deep Analysis',
    subtitle: 'Decomposition tree, Sankey flow, Marimekko, Waterfall, Bullet & Small Multiples',
    render: renderDeepAnalysis,
  },
  pipeline: {
    title: 'Pipeline & Funnel',
    subtitle: 'Stage velocity, conversion drop-offs & interactive deal board',
    render: renderPipeline,
  },
  leads: {
    title: 'Lead Explorer',
    subtitle: 'Search, sort & inspect every captured lead across campaigns',
    render: renderLeads,
  },
  team: {
    title: 'Team & Distribution',
    subtitle: 'Regional desk performance, agent workload & SLA compliance',
    render: renderTeam,
  },
};

function resolveRouteFromHash() {
  const hash = window.location.hash.replace('#', '').trim();
  return ROUTES[hash] ? hash : 'overview';
}

function renderApp() {
  const routeKey = state.route;
  const meta = ROUTES[routeKey] || ROUTES.overview;

  document.getElementById('topbar-title').textContent = meta.title;
  document.getElementById('topbar-subtitle').textContent = meta.subtitle;

  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('active', item.dataset.route === routeKey);
  });

  const filtered = getFilteredLeads();
  const wonCount = filtered.filter(l => l.stage === 'Closed Won').length;
  const lostCount = filtered.filter(l => l.stage === 'Closed Lost').length;

  const leadsBadge = document.getElementById('nav-leads-count');
  const wonBadge = document.getElementById('nav-won-count');
  const lostBadge = document.getElementById('nav-lost-count');
  if (leadsBadge) leadsBadge.textContent = String(filtered.length);
  if (wonBadge) wonBadge.textContent = String(wonCount);
  if (lostBadge) lostBadge.textContent = String(lostCount);

  // Sidebar sync card
  const dot = document.getElementById('sync-status-dot');
  const modeLabel = document.getElementById('sync-mode-label');
  const metaText = document.getElementById('sync-meta-text');
  if (dot && modeLabel && metaText) {
    dot.classList.toggle('is-live', state.mode === 'live');
    modeLabel.textContent = state.isSyncing
      ? 'Syncing Sheet...'
      : state.mode === 'live'
        ? 'Live Google Sheet'
        : 'Cached Dataset';
    metaText.textContent = `${state.leads.length} leads • ${state.spreadsheetName || 'GIL Dashboard'}`;
  }

  const content = document.getElementById('page-content');
  meta.render(content);
}

function init() {
  const shell = document.getElementById('app-shell');

  // Hash routing
  const onHashChange = () => setRoute(resolveRouteFromHash());
  window.addEventListener('hashchange', onHashChange);
  state.route = resolveRouteFromHash();

  // Sidebar collapse & mobile drawer
  document.getElementById('sidebar-collapse-btn')?.addEventListener('click', () => {
    shell.classList.toggle('is-collapsed');
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    shell.classList.add('is-mobile-open');
  });

  document.getElementById('sidebar-backdrop')?.addEventListener('click', () => {
    shell.classList.remove('is-mobile-open');
  });

  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => shell.classList.remove('is-mobile-open'));
  });

  // Global filters
  document.getElementById('global-range-select')?.addEventListener('change', (e) => {
    setFilters({ rangeDays: e.target.value });
  });

  document.getElementById('global-channel-select')?.addEventListener('change', (e) => {
    setFilters({ channel: e.target.value });
  });

  // Theme toggle button
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    const next = cycleColorScheme();
    showToast(`Theme switched to ${next}`);
  });

  // Export CSV
  document.getElementById('topbar-export-btn')?.addEventListener('click', () => {
    const rows = getFilteredLeads();
    exportLeadsCSV(rows);
    showToast(`Exported ${rows.length} leads to CSV`);
  });

  // Sidebar Refresh Sheet
  document.getElementById('sidebar-sync-btn')?.addEventListener('click', async () => {
    try {
      const res = await syncFromGoogleSheet();
      showToast(`Synced ${res.leads.length} live leads from Google Sheets!`);
    } catch (err) {
      showToast(err.message || 'Sync failed');
    }
  });

  // Lead Drawer Close
  document.getElementById('drawer-close-btn')?.addEventListener('click', closeLeadDrawer);
  document.getElementById('drawer-backdrop')?.addEventListener('click', closeLeadDrawer);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLeadDrawer();
  });

  subscribe(renderApp);
  renderApp();

  // Auto-sync live Google Sheet on startup
  syncFromGoogleSheet().catch(() => {
    // Keep cached/fallback dataset silently if offline
  });

  // Show professional Demo Data notification on first open in session
  const demoModal = document.getElementById('demo-notice-modal');
  const demoBackdrop = document.getElementById('demo-modal-backdrop');
  const dismissDemoModal = () => {
    if (demoModal) demoModal.hidden = true;
    if (demoBackdrop) demoBackdrop.hidden = true;
    try { sessionStorage.setItem('gil_demo_notice_seen', '1'); } catch (e) {}
  };
  if (demoModal && !sessionStorage.getItem('gil_demo_notice_seen')) {
    demoModal.hidden = false;
    if (demoBackdrop) demoBackdrop.hidden = false;
  }
  document.getElementById('demo-modal-ack')?.addEventListener('click', dismissDemoModal);
  document.getElementById('demo-modal-close')?.addEventListener('click', dismissDemoModal);
  demoBackdrop?.addEventListener('click', dismissDemoModal);
}

init();
