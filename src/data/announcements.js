/*
  Shared announcement metadata, portal definitions (AIMF, DPIIT, Startups),
  default portal notices, and pure merge/sort helpers.
*/

export const ANNOUNCEMENT_PORTALS = [
  {
    id: 'aimf',
    number: '1',
    label: 'AIMF',
    fullName: 'Atal Innovation Mission Forum (AIMF)',
    shortTag: 'BC.AIMF',
    route: 'aimf',
    color: '#B98A3A',
    badgeCls: 'bg-gold-foil/15 text-gold-text border-gold-foil/40',
  },
  {
    id: 'dpiit',
    number: '2',
    label: 'DPIIT',
    fullName: 'Collaboration with DPIIT Startup Program',
    shortTag: 'BC.DPIIT',
    route: 'dpiit',
    color: '#10B981',
    badgeCls: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  },
  {
    id: 'startups',
    number: '3',
    label: 'Startups',
    fullName: 'Startup Showcase & Founder Hub',
    shortTag: 'BMF.BC-SEO',
    route: 'startups',
    color: '#D9604A',
    badgeCls: 'bg-coral/10 text-coral border-coral/30',
  },
];

export const PORTAL_BY_ID = Object.fromEntries(ANNOUNCEMENT_PORTALS.map((p) => [p.id, p]));

export const ANNOUNCEMENT_CATEGORIES = [
  'Pavilion & Stalls',
  'Investors & VCs',
  'Pitch Competitions',
  'Protocol & VIP',
  'Schedule & Programme',
  'General Notice',
];

export const ANNOUNCEMENT_PRIORITIES = [
  { label: 'Urgent Update', badgeCls: 'bg-[#D03B3B]/15 text-[#E66767] border-[#D03B3B]/40' },
  { label: 'High Priority', badgeCls: 'bg-coral/10 text-coral border-coral/30' },
  { label: 'Featured Opportunity', badgeCls: 'bg-gold-foil/15 text-gold-text border-gold-foil/40' },
  { label: 'Curatorial Selection', badgeCls: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30' },
  { label: 'General Notice', badgeCls: 'bg-surface-3 text-fg-2 border-line' },
];

export function priorityBadgeCls(priority) {
  const found = ANNOUNCEMENT_PRIORITIES.find((p) => p.label.toLowerCase() === String(priority || '').toLowerCase());
  return found ? found.badgeCls : 'bg-surface-3 text-fg-2 border-line';
}

export function formatAnnouncementDate(isoOrDate) {
  if (!isoOrDate) {
    return new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Kolkata',
    });
  }
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export const DEFAULT_PORTAL_ANNOUNCEMENTS = [
  // 1. AIMF defaults
  {
    id: 'ann-aimf-1',
    portals: ['aimf'],
    category: 'Pavilion & Stalls',
    priority: 'High Priority',
    dateLabel: '25 Nov 2026',
    createdAt: '2026-11-25T10:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
    title: 'AIMF Pavilion: Booth Allocation & Showcase Manual Released',
    summary: 'The formal stall layout and showcase specifications for the Atal Innovation Mission Forum (AIMF) Pavilion are now finalized. Each accredited startup receives a presentation pod with official fascia branding, lighting, power supply, and demo counter.',
    details: 'Stall handover and technical setup begin at 14:00 IST on 17 Dec 2026. Founder badges must be collected from the Hall 1 Protocol Reception Desk upon producing your BC.AIMF Registration ID.',
    actionText: 'Apply for Pavilion Pod',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-aimf-2',
    portals: ['aimf'],
    category: 'Investors & VCs',
    priority: 'Featured Opportunity',
    dateLabel: '22 Nov 2026',
    createdAt: '2026-11-22T10:00:00.000Z',
    updatedAt: '2026-11-22T10:00:00.000Z',
    title: 'Bilateral Deal-Room: 35 Sovereign & VC Funds Confirmed for 1-on-1 Pitch Sessions',
    summary: 'Over 35 sovereign wealth investment arms, regional family offices, and leading Tier-1 VCs from the UAE, Saudi Arabia, Qatar, Oman, and India have confirmed participation in curated 20-minute deal-room sessions.',
    details: 'Startups with working prototypes or commercial traction will be prioritized for bilateral meeting rooms. Ensure your pitch deck and valuation framework are up to date.',
    actionText: 'Apply for Deal-Room Matchmaking',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-aimf-3',
    portals: ['aimf'],
    category: 'Pitch Competitions',
    priority: 'Curatorial Selection',
    dateLabel: '18 Nov 2026',
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z',
    title: 'Grand Auditorium Pitch Finale: 15 Frontier Startups to Pitch Before Union & GCC Ministers',
    summary: 'The Conclave Curatorial Jury will select 15 finalists across the Startup and AIMF Pavilions to deliver a 7-minute live pitch on the Grand Auditorium main stage on 19 Dec 2026.',
    details: 'Focus verticals include AgriTech & Food Security, CleanTech & Energy Transition, FinTech & Digital Corridors, and Generative AI / DeepTech.',
    actionText: 'Apply for Main Stage Pitch',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-aimf-4',
    portals: ['aimf'],
    category: 'Protocol & VIP',
    priority: 'General Notice',
    dateLabel: '14 Nov 2026',
    createdAt: '2026-11-14T10:00:00.000Z',
    updatedAt: '2026-11-14T10:00:00.000Z',
    title: 'Complimentary VIP All-Access Delegate Passes for Co-founders & Core Team',
    summary: 'In addition to the primary founder pass, each registered AIMF venture receives two complimentary All-Access E-Badges for co-founders or core technical leads.',
    details: 'Includes full access to ministerial plenary keynotes, Yashobhoomi VIP networking lounge, and bilateral networking lunches across both days.',
    actionText: 'Apply for Team Passes',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },

  // 2. DPIIT defaults
  {
    id: 'ann-dpiit-1',
    portals: ['dpiit'],
    category: 'Pavilion & Stalls',
    priority: 'High Priority',
    dateLabel: '25 Nov 2026',
    createdAt: '2026-11-25T09:30:00.000Z',
    updatedAt: '2026-11-25T09:30:00.000Z',
    title: 'DPIIT Startup Pavilion: Collaboration Pod Allocation & Showcase Manual Released',
    summary: 'The formal stall layout and showcase specifications for the Collaboration with DPIIT Startup Program Pavilion are now finalized. Each accredited startup or business receives a showcase pod with fascia branding, lighting, power supply, and demo counter.',
    details: 'Stall handover and technical setup begin at 14:00 IST on 17 Dec 2026. Delegate badges must be collected from the Hall 1 Protocol Reception Desk upon producing your BC.DPIIT Registration ID.',
    actionText: 'Apply for Pavilion Pod',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-dpiit-2',
    portals: ['dpiit'],
    category: 'Investors & VCs',
    priority: 'Featured Opportunity',
    dateLabel: '22 Nov 2026',
    createdAt: '2026-11-22T09:30:00.000Z',
    updatedAt: '2026-11-22T09:30:00.000Z',
    title: 'DPIIT-GCC Bilateral Deal-Room: 35 Sovereign & VC Funds Confirmed for 1-on-1 Sessions',
    summary: 'Over 35 sovereign wealth investment arms, regional family offices, and Tier-1 VCs from the UAE, Saudi Arabia, Qatar, Oman, and India have confirmed participation in curated 20-minute deal-room sessions.',
    details: 'DPIIT-recognised startups and high-growth businesses with commercial traction will be prioritized for bilateral meeting rooms.',
    actionText: 'Apply for Deal-Room Matchmaking',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-dpiit-3',
    portals: ['dpiit'],
    category: 'Pitch Competitions',
    priority: 'Curatorial Selection',
    dateLabel: '18 Nov 2026',
    createdAt: '2026-11-18T09:30:00.000Z',
    updatedAt: '2026-11-18T09:30:00.000Z',
    title: 'Grand Auditorium Pitch Finale: 15 DPIIT & Frontier Startups to Pitch Before Ministers',
    summary: 'The Conclave Curatorial Jury will select 15 finalists across the Startup and DPIIT Pavilions to deliver a 7-minute live pitch on the Grand Auditorium main stage on 19 Dec 2026.',
    details: 'Focus verticals include AgriTech & Food Security, CleanTech & Energy Transition, FinTech & Digital Corridors, and Generative AI / DeepTech.',
    actionText: 'Apply for Main Stage Pitch',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-dpiit-4',
    portals: ['dpiit'],
    category: 'Protocol & VIP',
    priority: 'General Notice',
    dateLabel: '14 Nov 2026',
    createdAt: '2026-11-14T09:30:00.000Z',
    updatedAt: '2026-11-14T09:30:00.000Z',
    title: 'Complimentary VIP All-Access Delegate Passes for Founders & Business Leads',
    summary: 'In addition to the primary pass, each accredited startup or business under Collaboration with DPIIT Startup Program receives two complimentary All-Access E-Badges for co-founders or business directors.',
    details: 'Includes full access to ministerial plenary keynotes, Yashobhoomi VIP networking lounge, and bilateral networking lunches across both days.',
    actionText: 'Apply for Team Passes',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },

  // 3. Startups defaults
  {
    id: 'ann-1',
    portals: ['startups'],
    category: 'Pavilion & Stalls',
    priority: 'High Priority',
    dateLabel: '25 Nov 2026',
    createdAt: '2026-11-25T09:00:00.000Z',
    updatedAt: '2026-11-25T09:00:00.000Z',
    title: 'Startup Pavilion: Booth Allocation & Shell Scheme Stall Manual Released',
    summary: 'The formal stall layout and shell scheme specifications for Hall 4 Startup Arena are now finalized. Each accredited startup receives a 3x3m prefabricated booth with official fascia name board, spot lighting, power supply, and standard presentation counter.',
    details: 'Stall handover and technical setup begin at 14:00 IST on 17 Dec 2026. Founder badges must be collected from the Hall 1 Protocol Reception Desk upon producing your BMF.BC-SEO Accreditation ID.',
    actionText: 'Download Stall Manual (PDF)',
    actionTab: '',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-2',
    portals: ['startups'],
    category: 'Investors & VCs',
    priority: 'Featured Opportunity',
    dateLabel: '22 Nov 2026',
    createdAt: '2026-11-22T09:00:00.000Z',
    updatedAt: '2026-11-22T09:00:00.000Z',
    title: 'Bilateral Deal-Room: 35 Sovereign & VC Funds Confirmed for 1-on-1 Pitch Sessions',
    summary: 'Over 35 sovereign wealth investment arms, regional family offices, and leading Tier-1 VCs from the UAE, Saudi Arabia, Qatar, Oman, and India have confirmed participation in curated 20-minute speed-dating rounds.',
    details: 'Startups with working prototypes or commercial traction will be prioritized for bilateral meeting rooms. Ensure your pitch deck and valuation framework are up to date.',
    actionText: 'Apply for Deal-Room Matchmaking',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-3',
    portals: ['startups'],
    category: 'Pitch Competitions',
    priority: 'Curatorial Selection',
    dateLabel: '18 Nov 2026',
    createdAt: '2026-11-18T09:00:00.000Z',
    updatedAt: '2026-11-18T09:00:00.000Z',
    title: 'Grand Auditorium Pitch Finale: 15 Frontier Startups to Pitch Before Union & GCC Ministers',
    summary: 'The Conclave Curatorial Jury will select 15 finalists from the Startup Pavilion to deliver a 7-minute live pitch on the Grand Auditorium main stage on 19 Dec 2026.',
    details: 'Focus verticals include AgriTech & Food Security, CleanTech & Energy Transition, FinTech & Digital Corridors, and Generative AI / DeepTech.',
    actionText: 'Apply for Main Stage Pitch',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
  {
    id: 'ann-4',
    portals: ['startups'],
    category: 'Protocol & VIP',
    priority: 'General Notice',
    dateLabel: '12 Nov 2026',
    createdAt: '2026-11-12T09:00:00.000Z',
    updatedAt: '2026-11-12T09:00:00.000Z',
    title: 'Complimentary VIP All-Access Delegate Passes for Co-founders & Core Team',
    summary: 'In addition to the primary founder pass, each registered venture receives two complimentary All-Access E-Badges for co-founders or core technical leads.',
    details: 'Includes full access to the ministerial plenary keynotes, Yashobhoomi VIP networking lounge, and bilateral networking lunches across both days.',
    actionText: 'Apply for Team Passes',
    actionTab: 'apply',
    actionUrl: '',
    showOnHome: false,
    pinned: false,
    published: true,
    archived: false,
    isDefault: true,
  },
];

export const DEFAULT_ANNOUNCEMENT_IDS = new Set(DEFAULT_PORTAL_ANNOUNCEMENTS.map((a) => a.id));

export function normalizeAnnouncementRecord(raw) {
  if (!raw) return null;
  const portals = Array.isArray(raw.portals)
    ? raw.portals.filter((p) => PORTAL_BY_ID[p])
    : [];
  const createdAt = raw.createdAt || raw.updatedAt || new Date().toISOString();
  const priority = raw.priority || 'General Notice';
  return {
    id: raw.id,
    title: raw.title || '',
    summary: raw.summary || '',
    details: raw.details || '',
    category: raw.category || 'General Notice',
    priority,
    badgeCls: priorityBadgeCls(priority),
    date: raw.dateLabel || formatAnnouncementDate(createdAt),
    dateLabel: raw.dateLabel || formatAnnouncementDate(createdAt),
    portals: portals.length ? portals : ['startups'],
    showOnHome: raw.showOnHome !== undefined ? !!raw.showOnHome : true,
    pinned: !!raw.pinned,
    published: raw.published !== undefined ? !!raw.published : true,
    archived: !!raw.archived,
    actionText: raw.actionText || '',
    actionTab: raw.actionTab || '',
    actionUrl: raw.actionUrl || '',
    createdBy: raw.createdBy || '',
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
    isDefault: DEFAULT_ANNOUNCEMENT_IDS.has(raw.id) || !!raw.isDefault,
    source: raw.source || 'live',
  };
}

/**
 * Merges live Firestore announcements, local fallback overrides, and built-in default notices.
 * - Live overrides with matching IDs replace defaults (including archived tombstones).
 * - Filters by portal ('aimf' | 'dpiit' | 'startups' | 'all'), published status, and optional homeOnly.
 * - Sorts pinned first, then newest createdAt, keeping live admin posts ahead of older baseline notices.
 */
export function mergePortalAnnouncements(
  liveDocs = [],
  {
    portal = 'all',
    includeDrafts = false,
    includeArchived = false,
    homeOnly = false,
  } = {},
) {
  const byId = new Map();

  DEFAULT_PORTAL_ANNOUNCEMENTS.forEach((item) => {
    byId.set(item.id, normalizeAnnouncementRecord({ ...item, source: 'default' }));
  });

  (liveDocs || []).forEach((docItem) => {
    if (!docItem || !docItem.id) return;
    const norm = normalizeAnnouncementRecord({
      ...docItem,
      isDefault: DEFAULT_ANNOUNCEMENT_IDS.has(docItem.id),
      source: docItem.source || 'live',
    });
    if (norm) byId.set(norm.id, norm);
  });

  return Array.from(byId.values())
    .filter((a) => {
      if (!includeArchived && a.archived) return false;
      if (!includeDrafts && !a.published) return false;
      if (homeOnly && !a.showOnHome) return false;
      if (portal && portal !== 'all' && !(a.portals || []).includes(portal)) return false;
      return true;
    })
    .sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      if (tb !== ta) return tb - ta;
      return String(a.id).localeCompare(String(b.id));
    });
}
