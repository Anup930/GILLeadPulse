// Demo Data Generator (mirrors Google Apps Script Code.gs schema) & Formatters

export const CHANNELS = [
  { name: 'Google Ads', color: '#4f46e5', short: 'G-Ads' },
  { name: 'Facebook Ads', color: '#0ea5e9', short: 'Meta' },
  { name: 'WhatsApp', color: '#10b981', short: 'WA' },
  { name: 'Instagram', color: '#ec4899', short: 'IG' },
  { name: 'LinkedIn', color: '#0284c7', short: 'LI' },
  { name: 'Organic / SEO', color: '#8b5cf6', short: 'SEO' },
  { name: 'Referral', color: '#f59e0b', short: 'Ref' },
];

export const STAGES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
  'Nurture',
];

export const STAGE_BADGE = {
  'New': 'badge-cyan',
  'Contacted': 'badge-indigo',
  'Qualified': 'badge-indigo',
  'Proposal Sent': 'badge-amber',
  'Negotiation': 'badge-amber',
  'Closed Won': 'badge-emerald',
  'Closed Lost': 'badge-rose',
  'Nurture': 'badge-neutral',
};

export function getChannelColor(channel) {
  return CHANNELS.find(c => c.name === channel)?.color || '#64748b';
}

export function formatINR(amount, compact = false) {
  const num = Number(amount) || 0;
  if (compact) {
    if (num >= 10000000) return '₹' + (num / 10000000).toFixed(2) + ' Cr';
    if (num >= 100000) return '₹' + (num / 100000).toFixed(2) + ' L';
    if (num >= 1000) return '₹' + (num / 1000).toFixed(1) + 'K';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNum(n) {
  return new Intl.NumberFormat('en-IN').format(Number(n) || 0);
}

export function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

// Seeded PRNG so demo data stays consistent across reloads unless regenerated
function createRng(seed = 20261214) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function daysAgoISO(days, rng) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(9 + Math.floor(rng() * 10), Math.floor(rng() * 60), 0, 0);
  return d.toISOString();
}

function daysFromNowISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function generateLocalDemoDataset(seed = 20261214) {
  const rng = createRng(seed);

  const campaigns = [
    { campaign_id: 'CMP-101', campaign_name: 'Google Search — Enterprise Pan-India', channel: 'Google Ads', status: 'Active', budget_inr: 320000, spend_inr: 284500, impressions: 412000, clicks: 18400, leads_target: 140, start_date: daysAgoISO(85, rng) },
    { campaign_id: 'CMP-102', campaign_name: 'Google PMax — High Intent Dealers', channel: 'Google Ads', status: 'Active', budget_inr: 240000, spend_inr: 218000, impressions: 690000, clicks: 14200, leads_target: 110, start_date: daysAgoISO(78, rng) },
    { campaign_id: 'CMP-103', campaign_name: 'Meta LeadGen — Metro Decision Makers', channel: 'Facebook Ads', status: 'Active', budget_inr: 220000, spend_inr: 196400, impressions: 940000, clicks: 21600, leads_target: 130, start_date: daysAgoISO(80, rng) },
    { campaign_id: 'CMP-104', campaign_name: 'FB Retargeting — Pricing Page Visitors', channel: 'Facebook Ads', status: 'Active', budget_inr: 110000, spend_inr: 94200, impressions: 320000, clicks: 9800, leads_target: 65, start_date: daysAgoISO(60, rng) },
    { campaign_id: 'CMP-105', campaign_name: 'WhatsApp Click-to-Chat — Instant Quote', channel: 'WhatsApp', status: 'Active', budget_inr: 150000, spend_inr: 132000, impressions: 280000, clicks: 15600, leads_target: 100, start_date: daysAgoISO(72, rng) },
    { campaign_id: 'CMP-106', campaign_name: 'WhatsApp Broadcast — Festive Renewal', channel: 'WhatsApp', status: 'Active', budget_inr: 65000, spend_inr: 54800, impressions: 95000, clicks: 7200, leads_target: 50, start_date: daysAgoISO(35, rng) },
    { campaign_id: 'CMP-107', campaign_name: 'Instagram Reels — Product Showcase', channel: 'Instagram', status: 'Active', budget_inr: 140000, spend_inr: 121500, impressions: 1120000, clicks: 19300, leads_target: 80, start_date: daysAgoISO(68, rng) },
    { campaign_id: 'CMP-108', campaign_name: 'IG Carousel — Tier-2 Growth Cities', channel: 'Instagram', status: 'Paused', budget_inr: 80000, spend_inr: 61000, impressions: 410000, clicks: 6400, leads_target: 45, start_date: daysAgoISO(75, rng) },
    { campaign_id: 'CMP-109', campaign_name: 'LinkedIn ABM — CXO & Procurement', channel: 'LinkedIn', status: 'Active', budget_inr: 260000, spend_inr: 231000, impressions: 215000, clicks: 5400, leads_target: 55, start_date: daysAgoISO(82, rng) },
    { campaign_id: 'CMP-110', campaign_name: 'Organic SEO — Solution Landing Pages', channel: 'Organic / SEO', status: 'Active', budget_inr: 50000, spend_inr: 38000, impressions: 540000, clicks: 24500, leads_target: 75, start_date: daysAgoISO(90, rng) },
    { campaign_id: 'CMP-111', campaign_name: 'Partner & Customer Referral Program', channel: 'Referral', status: 'Active', budget_inr: 75000, spend_inr: 49500, impressions: 42000, clicks: 3100, leads_target: 40, start_date: daysAgoISO(88, rng) },
    { campaign_id: 'CMP-112', campaign_name: 'Google YouTube — Brand & Demo Funnel', channel: 'Google Ads', status: 'Paused', budget_inr: 120000, spend_inr: 88000, impressions: 780000, clicks: 6900, leads_target: 35, start_date: daysAgoISO(70, rng) },
  ];

  const agents = [
    { agent_id: 'AGT-01', agent_name: 'Aarav Mehta', team: 'West', role: 'Senior AE', monthly_target_inr: 2800000, capacity_leads: 55, avg_csat: 4.8, status: 'Active' },
    { agent_id: 'AGT-02', agent_name: 'Priya Nair', team: 'South', role: 'Enterprise AE', monthly_target_inr: 3500000, capacity_leads: 45, avg_csat: 4.9, status: 'Active' },
    { agent_id: 'AGT-03', agent_name: 'Rohan Sharma', team: 'North', role: 'Senior AE', monthly_target_inr: 2600000, capacity_leads: 55, avg_csat: 4.6, status: 'Active' },
    { agent_id: 'AGT-04', agent_name: 'Ananya Verma', team: 'Enterprise', role: 'Principal AE', monthly_target_inr: 4200000, capacity_leads: 40, avg_csat: 4.9, status: 'Active' },
    { agent_id: 'AGT-05', agent_name: 'Vikram Singh', team: 'North', role: 'Inside Sales', monthly_target_inr: 1800000, capacity_leads: 65, avg_csat: 4.4, status: 'Active' },
    { agent_id: 'AGT-06', agent_name: 'Sneha Kulkarni', team: 'West', role: 'Inside Sales', monthly_target_inr: 1900000, capacity_leads: 60, avg_csat: 4.7, status: 'Active' },
    { agent_id: 'AGT-07', agent_name: 'Karthik Reddy', team: 'South', role: 'Account Exec', monthly_target_inr: 2400000, capacity_leads: 55, avg_csat: 4.5, status: 'Active' },
    { agent_id: 'AGT-08', agent_name: 'Neha Kapoor', team: 'Enterprise', role: 'Enterprise AE', monthly_target_inr: 3800000, capacity_leads: 42, avg_csat: 4.8, status: 'Active' },
    { agent_id: 'AGT-09', agent_name: 'Siddharth Joshi', team: 'West', role: 'Account Exec', monthly_target_inr: 2100000, capacity_leads: 55, avg_csat: 4.3, status: 'Active' },
    { agent_id: 'AGT-10', agent_name: 'Divya Iyer', team: 'South', role: 'Inside Sales', monthly_target_inr: 1750000, capacity_leads: 60, avg_csat: 4.6, status: 'Active' },
  ];

  const firstNames = ['Rahul', 'Amit', 'Pooja', 'Karan', 'Meera', 'Arjun', 'Nisha', 'Suresh', 'Kavita', 'Manish', 'Deepak', 'Swati', 'Gaurav', 'Ritu', 'Vivek', 'Shruti', 'Nikhil', 'Tanvi', 'Harsh', 'Aditi', 'Pranav', 'Rashi', 'Varun', 'Pallavi'];
  const lastNames = ['Agarwal', 'Patel', 'Desai', 'Gupta', 'Malhotra', 'Choudhary', 'Bansal', 'Jain', 'Menon', 'Rao', 'Mishra', 'Tiwari', 'Kulkarni', 'Saxena', 'Chopra', 'Bhatt'];
  const companies = ['Apex Logistics', 'Zenith Infra', 'Nova Retail', 'Bharat Precision', 'Crest Packaging', 'Vanguard Tech', 'Meridian Pharma', 'Surya Textiles', 'Orion Motors', 'Pinnacle Foods', 'Metro Builders', 'Kaveri Agro', 'Indus Steel', 'Horizon MedTech', 'Delta Electronics', 'Trident Exports'];
  const suffixes = ['Pvt Ltd', 'LLP', 'Enterprises', 'Corp', 'India'];
  const cities = [
    { city: 'Mumbai', state: 'Maharashtra', team: 'West' },
    { city: 'Pune', state: 'Maharashtra', team: 'West' },
    { city: 'Ahmedabad', state: 'Gujarat', team: 'West' },
    { city: 'Surat', state: 'Gujarat', team: 'West' },
    { city: 'Delhi NCR', state: 'Delhi', team: 'North' },
    { city: 'Gurugram', state: 'Haryana', team: 'North' },
    { city: 'Jaipur', state: 'Rajasthan', team: 'North' },
    { city: 'Chandigarh', state: 'Punjab', team: 'North' },
    { city: 'Bengaluru', state: 'Karnataka', team: 'South' },
    { city: 'Hyderabad', state: 'Telangana', team: 'South' },
    { city: 'Chennai', state: 'Tamil Nadu', team: 'South' },
    { city: 'Kochi', state: 'Kerala', team: 'South' },
  ];
  const adSets = ['Lookalike_2%', 'HighIntent_Exact', 'CXO_Retarget', 'WhatsApp_Direct', 'Video_Hook_A', 'Carousel_Offer_B'];
  const lossReasons = ['Budget Constraint', 'Competitor Chosen', 'Timeline Delayed', 'No Response', 'Feature Gap'];
  const stageWeights = [
    { stage: 'New', weight: 14, prob: 15 },
    { stage: 'Contacted', weight: 16, prob: 25 },
    { stage: 'Qualified', weight: 18, prob: 45 },
    { stage: 'Proposal Sent', weight: 14, prob: 65 },
    { stage: 'Negotiation', weight: 10, prob: 80 },
    { stage: 'Closed Won', weight: 16, prob: 100 },
    { stage: 'Closed Lost', weight: 8, prob: 0 },
    { stage: 'Nurture', weight: 4, prob: 20 },
  ];

  const pickWeighted = () => {
    const total = stageWeights.reduce((a, b) => a + b.weight, 0);
    let r = rng() * total;
    for (const item of stageWeights) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return stageWeights[0];
  };

  const leads = [];
  for (let i = 0; i < 500; i++) {
    const cmp = campaigns[Math.floor(rng() * campaigns.length)];
    const loc = cities[Math.floor(rng() * cities.length)];
    const eligible = agents.filter(a => a.team === loc.team || a.team === 'Enterprise');
    const agent = eligible[Math.floor(rng() * eligible.length)] || agents[0];

    const fn = firstNames[Math.floor(rng() * firstNames.length)];
    const ln = lastNames[Math.floor(rng() * lastNames.length)];
    const comp = `${companies[Math.floor(rng() * companies.length)]} ${suffixes[Math.floor(rng() * suffixes.length)]}`;
    const stObj = pickWeighted();

    const createdDaysAgo = Math.floor(rng() * 90);
    const createdAt = daysAgoISO(createdDaysAgo, rng);
    const updatedAt = daysAgoISO(Math.max(0, createdDaysAgo - Math.floor(rng() * 8)), rng);

    let baseDeal = 120000 + Math.floor(rng() * 480000);
    if (cmp.channel === 'LinkedIn' || cmp.channel === 'Referral') baseDeal += 220000;
    if (cmp.channel === 'WhatsApp') baseDeal = 75000 + Math.floor(rng() * 240000);
    const dealValue = Math.round(baseDeal / 5000) * 5000;

    let respMins = 8 + Math.floor(rng() * 90);
    if (cmp.channel === 'WhatsApp') respMins = 2 + Math.floor(rng() * 22);
    if (stObj.stage === 'New') respMins = 0;

    const nextFollowup = (stObj.stage === 'Closed Won' || stObj.stage === 'Closed Lost')
      ? ''
      : daysFromNowISO(1 + Math.floor(rng() * 10));

    const lossReason = stObj.stage === 'Closed Lost'
      ? lossReasons[Math.floor(rng() * lossReasons.length)]
      : '';

    leads.push({
      lead_id: `GIL-${1001 + i}`,
      created_at: createdAt,
      updated_at: updatedAt,
      lead_name: `${fn} ${ln}`,
      company: comp,
      phone: `+91 9${Math.floor(100000000 + rng() * 899999999)}`,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}@${comp.split(' ')[0].toLowerCase()}.in`,
      city: loc.city,
      state: loc.state,
      source: cmp.channel,
      campaign_id: cmp.campaign_id,
      campaign_name: cmp.campaign_name,
      ad_set: adSets[Math.floor(rng() * adSets.length)],
      assigned_agent: agent.agent_name,
      team: agent.team,
      stage: stObj.stage,
      deal_value: dealValue,
      probability: stObj.prob,
      response_time_mins: respMins,
      next_followup: nextFollowup,
      loss_reason: lossReason,
      notes: `Lead captured via ${cmp.channel} (${cmp.campaign_name}).`,
    });
  }

  return { leads, campaigns, agents, syncedAt: new Date().toISOString() };
}
