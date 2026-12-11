import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  Rocket,
  Search,
  Lock,
  LogIn,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  Copy,
  Check,
  ChevronRight,
  X,
  Download,
  AlertCircle,
  ShieldCheck,
  User,
  Bell,
  Calendar,
  Send,
  CalendarPlus,
  MapPin,
  Users,
  ShieldAlert,
  Pin,
  Presentation,
} from 'lucide-react';
import {
  watchMyAimfAccreditations,
  watchMyDpiitAccreditations,
  watchMyRegistrationsForUser,
  watchMyEventApplications,
  submitEventApplication,
  isAdminAccount,
  watchAnnouncements,
  watchPitchForms,
  watchMyPitchSubmissions,
} from '../data/registry';
import { mergePortalAnnouncements } from '../data/announcements';
import PitchSubmissionSection from '../components/PitchSubmissionSection';
import { useAuth } from '../auth/AuthContext';
import SignInGate from '../auth/SignInGate';
import { calendarFile, googleCalendarUrl } from '../data/events';

/*
  Atal Innovation Mission Forum (AIMF) Portal.
  Mirrors the Startup Founder Hub for complimentary (₹0) AIMF startup registrations:
  1. Profile (General Founder details & AIMF Startup details)
  2. Announcements (Pavilion, investor deal rooms, pitch competitions & passes)
  3. Upcoming Events (Plenaries, pitch sessions, masterclasses & calendar reminders)
  4. Apply For Events (Deal rooms, pitch slots & VIP sessions)
*/

const href = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

const STATUS_VIEW = {
  pending: { label: 'Under review', Icon: Clock, cls: 'text-[#9A6B00] bg-[#FAB219]/15 border-[#FAB219]/40' },
  approved: { label: 'Approved', Icon: CheckCircle2, cls: 'text-[#0A7A0A] bg-[#0CA30C]/10 border-[#0CA30C]/35' },
  declined: { label: 'Declined', Icon: XCircle, cls: 'text-[#B02E2E] bg-[#D03B3B]/10 border-[#D03B3B]/35' },
};

/* ── AIMF Upcoming Events Data ─────────────────────── */

const AIMF_UPCOMING_EVENTS = [
  {
    id: 'evt-aimf-1',
    title: 'Bharat Connect 2026: Sovereign Conclave & Inaugural Plenary',
    track: 'Ministerial & Bilateral Summit',
    dates: '18–19 Dec 2026 · 08:30 – 18:30 IST',
    startIso: '2026-12-18T08:30:00+05:30',
    endIso: '2026-12-19T18:30:00+05:30',
    venue: 'Palash Hall (Level 6) & Grand Auditorium, Yashobhoomi, New Delhi',
    speakers: 'Union Ministers (India), Ministers of Trade (GCC States), IACCIA Leadership',
    summary: 'The grand inaugural ceremony uniting 22 Arab delegations, keynote addresses on CEPA bilateral corridors, sovereign deal rooms, and bilateral signing ceremonies.',
    capacity: '500 Accredited Passes',
    badge: 'Main Summit',
  },
  {
    id: 'evt-aimf-2',
    title: 'AIMF Innovation Pavilion: Investor Speed-Dating & Live Demo Showcase',
    track: 'Pitch & Investment Matchmaking',
    dates: '18 Dec 2026 · 14:00 – 18:00 IST',
    startIso: '2026-12-18T14:00:00+05:30',
    endIso: '2026-12-18T18:00:00+05:30',
    venue: 'AIMF Pavilion & Bilateral Deal Suites, Yashobhoomi',
    speakers: '50+ Sovereign Wealth Funds, Tier-1 VCs & Angel Syndicates',
    summary: 'Curated 20-minute private deal-room pitch slots where AIMF accredited founders pitch directly to GCC & Indian investors.',
    capacity: '35 Pitch Slots',
    badge: 'High Impact',
  },
  {
    id: 'evt-aimf-3',
    title: 'Bilateral Founder-Investor Gala & Leadership Awards Dinner',
    track: 'High-Level Networking & Gala',
    dates: '18 Dec 2026 · 19:30 – 22:30 IST',
    startIso: '2026-12-18T19:30:00+05:30',
    endIso: '2026-12-18T22:30:00+05:30',
    venue: 'Open-Air Amphitheatre & Royal Banqueting Suite, Yashobhoomi',
    speakers: 'Arab Ambassadors, C-Suite Leaders, Prominent Founders',
    summary: 'An exclusive evening of Indo-Arab networking and high-trust deal-making with sovereign fund principals and chamber delegates.',
    capacity: '75 Founder Passes',
    badge: 'VIP Dinner',
  },
  {
    id: 'evt-aimf-4',
    title: 'GCC-India Cross-Corridor Market Expansion Masterclass',
    track: 'Regulatory & Dual-Licensing Workshop',
    dates: '19 Dec 2026 · 10:00 – 12:30 IST',
    startIso: '2026-12-19T10:00:00+05:30',
    endIso: '2026-12-19T12:30:00+05:30',
    venue: 'Bilateral Deal Suite B (Level 2), Yashobhoomi',
    speakers: 'DIFC, ADGM, Saudi Investment Ministry (MISA) & Invest India Officials',
    summary: 'Practical playbook for Indian startups expanding into the Gulf: corporate structuring, tax treaties, regulatory sandboxes, and government procurement.',
    capacity: '40 Founder Seats',
    badge: 'Masterclass',
  },
  {
    id: 'evt-aimf-5',
    title: 'Atal Innovation Mission Forum (AIMF) DeepTech & Venture Plenary',
    track: 'DeepTech, AI & Global Innovation',
    dates: '19 Dec 2026 · 14:00 – 17:00 IST',
    startIso: '2026-12-19T14:00:00+05:30',
    endIso: '2026-12-19T17:00:00+05:30',
    venue: 'AIMF Pavilion & Grand Auditorium, Yashobhoomi',
    speakers: 'Innovation Commissioners, Sovereign Tech Funds, DeepTech Founders',
    summary: 'Cross-border collaboration in AI, CleanTech, HealthTech, FinTech, and enterprise innovation between India and Arab corridors.',
    capacity: 'Open to AIMF Startups',
    badge: 'AIMF Plenary',
  },
];

/* ── AIMF Apply Opportunities ──────────────────────── */

const AIMF_APPLY_EVENTS = [
  {
    id: 'app-aimf-1',
    eventName: 'AIMF Pavilion: Investor 1-on-1 Speed-Dating',
    track: 'Investor Deal-Room',
    date: '18 Dec 2026 · 14:00 IST',
    venue: 'AIMF Bilateral Deal Suites',
    eligibility: 'Accredited AIMF Startups · Seed to Series A',
    quota: '35 Slots (Open)',
    status: 'Accepting Applications',
    statusCls: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  },
  {
    id: 'app-aimf-2',
    eventName: 'Main Stage Pitch Finale (Live Before Ministers)',
    track: 'Main Stage Pitching',
    date: '19 Dec 2026 · 15:00 IST',
    venue: 'Yashobhoomi Grand Auditorium',
    eligibility: 'Prototype+ or DPIIT Recognized',
    quota: '15 Curated Slots',
    status: 'Curatorial Selection',
    statusCls: 'bg-gold-foil/15 text-gold-text border-gold-foil/40',
  },
  {
    id: 'app-aimf-3',
    eventName: 'Bilateral Founders & Investors Gala Dinner',
    track: 'VIP Networking Dinner',
    date: '18 Dec 2026 · 19:30 IST',
    venue: 'VIP Amphitheatre & Banquets',
    eligibility: 'Founder & Co-founder Passes',
    quota: '75 Passes (Limited Slots)',
    status: 'Limited Slots',
    statusCls: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
  },
  {
    id: 'app-aimf-4',
    eventName: 'GCC Market Access & Dual-Licensing Workshop',
    track: 'Corporate Structuring Masterclass',
    date: '19 Dec 2026 · 10:00 IST',
    venue: 'Bilateral Suite B (Level 2)',
    eligibility: 'All Registered AIMF Startups',
    quota: '40 Seats (Fast-Track)',
    status: 'Accepting Applications',
    statusCls: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  },
  {
    id: 'app-aimf-5',
    eventName: 'AIMF Pavilion Exhibition Pod Allocation',
    track: 'Exhibition Stall Pod',
    date: '18–19 Dec 2026 · Full Conclave',
    venue: 'Palash Hall AIMF Concourse',
    eligibility: 'Accredited AIMF Startups',
    quota: '15 Demo Pods',
    status: 'Fast-Track Desk',
    statusCls: 'bg-coral/10 text-coral border-coral/30',
  },
];

/* ── Calendar Helpers ──────────────────────────────── */

function downloadIcs(e) {
  const item = {
    id: e.id,
    name: e.title,
    subtitle: e.track,
    start: e.startIso,
    end: e.endIso,
    venue: e.venue,
    summary: e.summary,
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([calendarFile(item)], { type: 'text/calendar;charset=utf-8' }));
  a.download = `${e.id}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function openGoogleCal(e) {
  const item = {
    id: e.id,
    name: e.title,
    subtitle: e.track,
    start: e.startIso,
    end: e.endIso,
    venue: e.venue,
    summary: e.summary,
  };
  window.open(googleCalendarUrl(item), '_blank', 'noopener,noreferrer');
}

const DPIIT_UPCOMING_EVENTS = [
  AIMF_UPCOMING_EVENTS[0],
  {
    id: 'evt-dpiit-2',
    title: 'DPIIT Startup Pavilion: Investor Speed-Dating & Bilateral Showcase',
    track: 'Pitch & Investment Matchmaking',
    dates: '18 Dec 2026 · 14:00 – 18:00 IST',
    startIso: '2026-12-18T14:00:00+05:30',
    endIso: '2026-12-18T18:00:00+05:30',
    venue: 'DPIIT Startup Pavilion & Bilateral Deal Suites, Yashobhoomi',
    speakers: '50+ Sovereign Wealth Funds, Tier-1 VCs & Business Councils',
    summary: 'Curated 20-minute private deal-room sessions where DPIIT Startup Program startups and businesses pitch directly to GCC & Indian investors.',
    capacity: '35 Pitch Slots',
    badge: 'High Impact',
  },
  AIMF_UPCOMING_EVENTS[2],
  AIMF_UPCOMING_EVENTS[3],
  {
    id: 'evt-dpiit-5',
    title: 'Collaboration with DPIIT Startup Program: Bilateral Trade & Venture Plenary',
    track: 'Startup India, CEPA & Global Expansion',
    dates: '19 Dec 2026 · 14:00 – 17:00 IST',
    startIso: '2026-12-19T14:00:00+05:30',
    endIso: '2026-12-19T17:00:00+05:30',
    venue: 'DPIIT Startup Pavilion & Grand Auditorium, Yashobhoomi',
    speakers: 'Policy Leaders, Sovereign Tech Funds, DPIIT Founders & Business Leaders',
    summary: 'Cross-border collaboration in DeepTech, CleanTech, Manufacturing, FinTech, and enterprise trade between India and 22 Arab corridors.',
    capacity: 'Open to DPIIT Startups & Businesses',
    badge: 'DPIIT Plenary',
  },
];

const DPIIT_APPLY_EVENTS = [
  {
    id: 'app-dpiit-1',
    eventName: 'DPIIT Pavilion: Investor 1-on-1 Speed-Dating',
    track: 'Investor Deal-Room',
    date: '18 Dec 2026 · 14:00 IST',
    venue: 'DPIIT Bilateral Deal Suites',
    eligibility: 'Accredited DPIIT Startups & Businesses',
    quota: '35 Slots (Open)',
    status: 'Accepting Applications',
    statusCls: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
  },
  { ...AIMF_APPLY_EVENTS[1], id: 'app-dpiit-2' },
  { ...AIMF_APPLY_EVENTS[2], id: 'app-dpiit-3', eligibility: 'Founder & Business Lead Passes' },
  { ...AIMF_APPLY_EVENTS[3], id: 'app-dpiit-4', eligibility: 'All Registered DPIIT Startups & Businesses' },
  {
    id: 'app-dpiit-5',
    eventName: 'DPIIT Pavilion Exhibition Pod Allocation',
    track: 'Exhibition Stall Pod',
    date: '18–19 Dec 2026 · Full Conclave',
    venue: 'Palash Hall DPIIT Concourse',
    eligibility: 'Accredited DPIIT Startups & Businesses',
    quota: '15 Demo Pods',
    status: 'Fast-Track Desk',
    statusCls: 'bg-coral/10 text-coral border-coral/30',
  },
];

const PORTAL_PROFILES = {
  aimf: {
    registerRoute: 'aimf-register',
    portalType: 'aimf',
    watcher: watchMyAimfAccreditations,
    appliedKey: 'bc_aimf_applied_events',
    appMatch: (a) => (a.detail || '').includes('AIMF') || (a.ref || '').includes('BC.AIMF'),
    kicker: 'Bharat Connect 2026 · ATAL INNOVATION MISSION FORUM',
    title: 'Atal Innovation Mission Forum (AIMF)',
    shortName: 'AIMF',
    fullName: 'Atal Innovation Mission Forum (AIMF)',
    gateTitle: 'Sign in to access Atal Innovation Mission Forum',
    gateReason: 'The ATAL INNOVATION MISSION FORUM (AIMF) is strictly reserved for accredited startups and delegates. Sign in with your registered account to manage your startup showcase, deal rooms, and passes.',
    subtitleGuest: 'Complimentary startup hub, official announcements & event accreditation for Atal Innovation Mission Forum 2026.',
    subtitleUser: 'Active Atal Innovation Mission Forum dashboard for',
    badgeFounder: 'Verified AIMF Founder',
    passLabel: 'AIMF Founder Pass (Complimentary)',
    registrationsHeading: 'Atal Innovation Mission Forum Registrations',
    registrationsSub: 'Startup profiles and AIMF accreditations registered under this account.',
    emptyHeading: 'No AIMF registrations yet',
    emptySub: 'No Atal Innovation Mission Forum registration was found linked to this account.',
    requiredHeading: 'AIMF Accreditation Required',
    requiredSub: 'The ATAL INNOVATION MISSION FORUM is strictly reserved for accredited delegates.',
    applyCta: 'Apply for AIMF accreditation',
    registerBtn: 'Register for AIMF',
    registerAnotherBtn: 'Register Another Startup',
    announcementsTitle: 'Official AIMF Announcements & Protocol Notices',
    announcementsSub: 'Live updates regarding Atal Innovation Mission Forum pavilion allocations, investor deal rooms, and pitch schedules.',
    eventsTitle: 'Atal Innovation Mission Forum Sessions & Calendar',
    applyTitle: 'Apply for AIMF Startup & Deal-Room Sessions',
    applySub: 'Direct access to bilateral investor deal rooms, main stage pitch slots, and AIMF showcase pods.',
    modalTag: 'AIMF Opportunity Application',
    podOptionLabel: 'AIMF Pavilion Demo Pod Allocation',
    events: AIMF_UPCOMING_EVENTS,
    applyEvents: AIMF_APPLY_EVENTS,
  },
  dpiit: {
    registerRoute: 'dpiit-register',
    portalType: 'dpiit',
    watcher: watchMyDpiitAccreditations,
    appliedKey: 'bc_dpiit_applied_events',
    appMatch: (a) => (a.detail || '').includes('DPIIT') || (a.ref || '').includes('BC.DPIIT'),
    kicker: 'Bharat Connect 2026 · COLLABORATION WITH DPIIT STARTUP PROGRAM',
    title: 'Collaboration with DPIIT Startup Program',
    shortName: 'DPIIT',
    fullName: 'Collaboration with DPIIT Startup Program',
    gateTitle: 'Sign in to access Collaboration with DPIIT Startup Program',
    gateReason: 'Please sign in with your registered account to manage your startup or business accreditation, deal rooms, and passes under Collaboration with DPIIT Startup Program.',
    subtitleGuest: 'Complimentary startup & business hub, official announcements & event accreditation under Collaboration with DPIIT Startup Program.',
    subtitleUser: 'Active DPIIT Startup Program Collaboration dashboard for',
    badgeFounder: 'Verified DPIIT Collaborator',
    passLabel: 'DPIIT Startup Program Pass (Complimentary)',
    registrationsHeading: 'DPIIT Startup Program Registrations',
    registrationsSub: 'Startup and business profiles registered under Collaboration with DPIIT Startup Program.',
    emptyHeading: 'No DPIIT registrations yet',
    emptySub: 'No Collaboration with DPIIT Startup Program registration was found linked to this account.',
    requiredHeading: 'DPIIT Collaboration Accreditation Required',
    requiredSub: 'Please fill the form to register your startup or business under Collaboration with DPIIT Startup Program.',
    applyCta: 'Register startup or business',
    registerBtn: 'Register Startup / Business',
    registerAnotherBtn: 'Register Another Startup / Business',
    announcementsTitle: 'Official DPIIT Startup Program Announcements & Notices',
    announcementsSub: 'Live updates regarding DPIIT Startup Pavilion allocations, investor deal rooms, and bilateral schedules.',
    eventsTitle: 'DPIIT Startup Program Sessions & Calendar',
    applyTitle: 'Apply for DPIIT Startup & Business Deal-Room Sessions',
    applySub: 'Direct access to bilateral investor deal rooms, main stage pitch slots, and DPIIT showcase pods.',
    modalTag: 'DPIIT Collaboration Opportunity',
    podOptionLabel: 'DPIIT Pavilion Demo Pod Allocation',
    events: DPIIT_UPCOMING_EVENTS,
    applyEvents: DPIIT_APPLY_EVENTS,
  },
};

const CONFLICT_PORTALS = {
  startup: { name: 'Startups Portal', short: 'Startup', refFallback: 'BMF.BC-SEO-Registered', route: 'startups', button: 'Go to Startup Founder Portal' },
  aimf: { name: 'Atal Innovation Mission Forum (AIMF)', short: 'AIMF', refFallback: 'BC.AIMF-Registered', route: 'aimf', button: 'Go to AIMF Portal' },
  dpiit: { name: 'Collaboration with DPIIT Startup Program', short: 'DPIIT', refFallback: 'BC.DPIIT-Registered', route: 'dpiit', button: 'Go to DPIIT Portal' },
};

/* ── Main Portal Component (AIMF & DPIIT) ──────────────── */

export default function AimfPage({ onNavigate, variant = 'aimf' }) {
  const cfg = PORTAL_PROFILES[variant] || PORTAL_PROFILES.aimf;
  const { user, openAuth } = useAuth();
  const [accreditations, setAccreditations] = useState([]);
  const [conflictReg, setConflictReg] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [query, setQuery] = useState('');
  const [sector, setSector] = useState('All');
  const [copiedId, setCopiedId] = useState('');

  // Horizontal Dashboard Navigation Tabs: 'profile' | 'announcements' | 'events' | 'apply' | 'pitch'
  const [activeTab, setActiveTab] = useState('profile');
  const [announcementFilter, setAnnouncementFilter] = useState('All');
  const portalKey = variant === 'dpiit' ? 'dpiit' : 'aimf';
  const [announcements, setAnnouncements] = useState(() => mergePortalAnnouncements([], { portal: portalKey }));
  const [pitchForms, setPitchForms] = useState([]);
  const [myPitchSubmissions, setMyPitchSubmissions] = useState([]);

  useEffect(() => {
    setAnnouncementFilter('All');
    return watchAnnouncements({ portal: portalKey }, setAnnouncements);
  }, [portalKey]);

  useEffect(() => watchPitchForms({ portal: portalKey }, setPitchForms), [portalKey]);

  useEffect(() => watchMyPitchSubmissions(user, setMyPitchSubmissions), [user]);

  const announcementCategories = useMemo(
    () => ['All', ...new Set(announcements.map((a) => a.category).filter(Boolean))],
    [announcements],
  );

  // Applied Events State
  const [appliedEvents, setAppliedEvents] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(cfg.appliedKey) || '{}');
    } catch {
      return {};
    }
  });

  // Modal State for "Apply for Events"
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [modalForm, setModalForm] = useState({
    aimfId: '',
    aimfName: '',
    applicantName: '',
    email: '',
    track: 'Investor Deal-Room',
    fundingStage: 'MVP',
    pitchDeck: '',
    objective: '',
    notes: '',
  });
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalSuccessId, setModalSuccessId] = useState('');
  const [modalError, setModalError] = useState('');

  useEffect(() => {
    if (!user) {
      setAccreditations([]);
      setConflictReg(null);
      setIsAdmin(false);
      return undefined;
    }

    isAdminAccount(user).then((admin) => setIsAdmin(admin));

    const unsubAccred = cfg.watcher(user, (rawList) => {
      const formatted = rawList.map((r) => {
        const p = r.profile || {};
        const sectorsList = Array.isArray(p.sectors) && p.sectors.length > 0
          ? p.sectors
          : typeof r.sector === 'string'
          ? r.sector.split(', ').filter(Boolean)
          : [];

        return {
          id: r.id || r.ref,
          name: p.brand || r.organisation || r.name || `Untitled ${cfg.shortName} Registration`,
          stage: p.stage || p.track || r.detail || cfg.fullName,
          pitch: p.pitch || r.pitch || '',
          sectors: sectorsList,
          country: p.country || r.country || 'India',
          website: p.website || r.website || '',
          status: r.status || 'pending',
          submittedAt: r.submittedAt,
          email: r.email || r.accountEmail,
          phone: r.phone || '',
        };
      });
      setAccreditations(formatted);
    });

    const unsubAll = watchMyRegistrationsForUser(user, (list) => {
      const other = (list || []).find((r) => CONFLICT_PORTALS[r.type] && r.type !== variant);
      setConflictReg(other || null);
    });

    const unsubApps = watchMyEventApplications(user, (list) => {
      const aimfApps = list.filter(cfg.appMatch);
      if (aimfApps.length > 0) {
        setAppliedEvents((prev) => {
          const next = { ...prev };
          aimfApps.forEach((app) => {
            if (app.eventId) next[app.eventId] = { ref: app.id || app.ref, status: app.status };
          });
          return next;
        });
      }
    });

    return () => {
      unsubAccred();
      unsubAll();
      unsubApps();
    };
  }, [user, cfg, variant]);

  const conflictMeta = conflictReg ? CONFLICT_PORTALS[conflictReg.type] : null;

  const primaryAimf = accreditations[0] || null;

  const sectors = useMemo(
    () => ['All', ...new Set(accreditations.flatMap((s) => s.sectors || []))],
    [accreditations],
  );

  const shown = accreditations.filter((s) => {
    const q = query.trim().toLowerCase();
    const inSector = sector === 'All' || (s.sectors || []).includes(sector);
    const matches = !q || [s.name, s.stage, s.pitch, s.country, ...(s.sectors || [])].join(' ').toLowerCase().includes(q);
    return inSector && matches;
  });

  const copyId = async (idText) => {
    try {
      await navigator.clipboard.writeText(idText);
      setCopiedId(idText);
      setTimeout(() => setCopiedId(''), 1800);
    } catch { /* blocked */ }
  };

  const handleOpenApplyModal = (evt) => {
    if (!user) {
      openAuth({ mode: 'signin', reason: `Sign in to apply for ${evt.eventName}.` });
      return;
    }
    setSelectedEvent(evt);
    setModalSuccessId('');
    setModalError('');
    setModalForm({
      aimfId: primaryAimf?.id || '',
      aimfName: primaryAimf?.name || '',
      applicantName: user?.displayName || user?.name || '',
      email: user?.email || '',
      track: evt.track || 'Investor Deal-Room',
      fundingStage: primaryAimf?.stage || 'MVP',
      pitchDeck: primaryAimf?.website || '',
      objective: '',
      notes: '',
    });
  };

  const handleApplySubmit = async (e) => {
    e.preventDefault();
    if (!selectedEvent) return;
    setModalSubmitting(true);
    setModalError('');

    try {
      const appRecord = {
        type: 'event_app',
        eventId: selectedEvent.id,
        eventName: selectedEvent.eventName,
        track: modalForm.track,
        aimfId: modalForm.aimfId,
        aimfName: modalForm.aimfName,
        applicantName: modalForm.applicantName,
        email: modalForm.email,
        phone: primaryAimf?.phone || '',
        stage: modalForm.fundingStage,
        pitchDeck: modalForm.pitchDeck,
        objective: modalForm.objective,
        notes: modalForm.notes,
        submittedAt: new Date().toISOString(),
      };

      const ref = await submitEventApplication(appRecord);
      setModalSuccessId(ref);

      const next = { ...appliedEvents, [selectedEvent.id]: { ref, status: 'pending' } };
      setAppliedEvents(next);
      try {
        localStorage.setItem(cfg.appliedKey, JSON.stringify(next));
      } catch { /* storage full */ }
    } catch (err) {
      setModalError(err.message || 'Submission failed. Please try again.');
    } finally {
      setModalSubmitting(false);
    }
  };

  return (
    <SignInGate
      title={cfg.gateTitle}
      reason={cfg.gateReason}
      portalType={cfg.portalType}
      onNavigate={onNavigate}
    >
      <div className="page-enter flex flex-col min-h-screen">
        {/* ── HEADER BANNER ─────────────────────────────────── */}
        <section className="pt-32 pb-12 bg-royal border-b border-line">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <p className="ref-line mb-4">{cfg.kicker}</p>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h1 className="font-serif font-medium text-4xl sm:text-5xl text-fg tracking-[-0.02em]">
                  {cfg.title}
                </h1>
                <p className="mt-2 text-sm sm:text-base text-fg-2 max-w-2xl leading-relaxed">
                  {user ? (
                    <>
                      {cfg.subtitleUser} <strong className="text-fg">{user.email}</strong>.
                    </>
                  ) : (
                    cfg.subtitleGuest
                  )}
                </p>
              </div>

              {user && (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="px-4 py-2 rounded-xl bg-surface-2 border border-line">
                    <span className="block font-serif text-2xl text-gold-text tabular-nums">{accreditations.length}</span>
                    <span className="text-xs text-fg-3">Registered {accreditations.length === 1 ? 'Entry' : 'Entries'}</span>
                  </div>
                  {!conflictMeta && (
                    <button
                      type="button"
                      onClick={() => onNavigate(cfg.registerRoute)}
                      className="btn-primary h-11 px-5 text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-sm active:scale-[0.98]"
                    >
                      <Plus className="w-4 h-4" strokeWidth={2} />
                      <span>{cfg.registerBtn}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Block access when user is registered in another exclusive portal (Startups / AIMF / DPIIT) */}
        {user && conflictMeta && !isAdmin ? (
          <section className="theme-cream py-16 sm:py-24 bg-surface-0 flex-1 flex items-center justify-center">
            <div className="max-w-xl mx-auto px-4 sm:px-6 w-full text-center animate-fade-in">
              <div className="surface-card rounded-3xl p-8 sm:p-12 border border-line-strong shadow-xl">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#D03B3B]/10 border border-[#D03B3B]/30 flex items-center justify-center text-[#D03B3B] mb-6">
                  <ShieldAlert className="w-8 h-8" strokeWidth={1.75} />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-wider bg-[#FAB219]/15 text-[#FAB219] border border-[#FAB219]/30 mb-4">
                  Portal Access Restricted
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                  {conflictMeta.short} Account Cannot Access {cfg.shortName}
                </h2>
                <p className="mt-3 text-sm sm:text-[15px] text-fg-2 leading-relaxed">
                  Your account (<span className="font-mono text-xs text-fg">{user.email}</span>) is registered under the{' '}
                  <strong className="text-fg">{conflictMeta.name}</strong>.
                </p>
                <div className="mt-5 p-4 rounded-xl bg-surface-3 border border-line inline-block text-left w-full max-w-sm">
                  <div className="text-xs text-fg-3">Your {conflictMeta.short} Reference</div>
                  <div className="font-mono text-base font-semibold text-gold-text mt-0.5">
                    {conflictReg?.id || conflictReg?.ref || conflictMeta.refFallback}
                  </div>
                  {(conflictReg?.organisation || conflictReg?.name) && (
                    <div className="text-xs text-fg-2 mt-1 truncate">{conflictReg.organisation || conflictReg.name}</div>
                  )}
                </div>
                <p className="mt-4 text-xs text-fg-3 leading-relaxed">
                  Per Bharat Connect guidelines, a person registered with the {conflictMeta.short} portal cannot access or apply in the {cfg.shortName} portal.
                </p>
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate(conflictMeta.route)}
                    className="btn-primary h-12 px-7 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-[0.98] mx-auto"
                  >
                    <span>{conflictMeta.button}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : accreditations.length === 0 && !isAdmin ? (
          <section className="theme-cream py-16 sm:py-24 bg-surface-0 flex-1 flex items-center justify-center">
            <div className="max-w-xl mx-auto px-4 sm:px-6 w-full text-center animate-fade-in">
              <div className="surface-card rounded-3xl p-8 sm:p-12 border border-line shadow-xl">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-surface-3 border border-gold-foil/40 flex items-center justify-center text-gold-text mb-6">
                  <Rocket className="w-8 h-8" strokeWidth={1.75} />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-wider bg-gold-foil/15 text-gold-text border border-gold-foil/30 mb-4">
                  Accreditation Required
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                  {cfg.requiredHeading}
                </h2>
                <p className="mt-3 text-sm text-fg-2 leading-relaxed">
                  {cfg.requiredSub} No {cfg.shortName} accreditation was found under <strong className="text-fg">{user?.email}</strong>.
                </p>
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate(cfg.registerRoute)}
                    className="btn-primary h-12 px-7 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-[0.98] mx-auto"
                  >
                    <span>{cfg.applyCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* ── STICKY HORIZONTAL TAB NAVIGATION BAR ──────────── */}
            <div className="sticky top-[76px] sm:top-[88px] z-20 bg-surface-1/95 backdrop-blur-md border-b border-line shadow-sm py-3">
              <div className="max-w-7xl mx-auto px-4 sm:px-8 flex items-center justify-between gap-4 overflow-x-auto scrollbar-none">
                <div className="flex items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                      activeTab === 'profile'
                        ? 'bg-surface-3 text-gold-text font-semibold border border-gold-foil/40 shadow-sm'
                        : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>Profile</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('announcements')}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                      activeTab === 'announcements'
                        ? 'bg-surface-3 text-gold-text font-semibold border border-gold-foil/40 shadow-sm'
                        : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                    }`}
                  >
                    <Bell className="w-4 h-4" />
                    <span>Announcements</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${activeTab === 'announcements' ? 'bg-gold-foil/20 text-gold-text' : 'bg-surface-3 text-fg-3'}`}>
                      {announcements.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('events')}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                      activeTab === 'events'
                        ? 'bg-surface-3 text-gold-text font-semibold border border-gold-foil/40 shadow-sm'
                        : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                    }`}
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Upcoming Events</span>
                    <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${activeTab === 'events' ? 'bg-gold-foil/20 text-gold-text' : 'bg-surface-3 text-fg-3'}`}>
                      {cfg.events.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('apply')}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                      activeTab === 'apply'
                        ? 'bg-surface-3 text-gold-text font-semibold border border-gold-foil/40 shadow-sm'
                        : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                    }`}
                  >
                    <Send className="w-4 h-4" />
                    <span>Apply For Events</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-coral/20 text-coral">
                      Open
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('pitch')}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                      activeTab === 'pitch'
                        ? 'bg-surface-3 text-gold-text font-semibold border border-gold-foil/40 shadow-sm'
                        : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                    }`}
                  >
                    <Presentation className="w-4 h-4" />
                    <span>Pitch Presentation</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                        pitchForms.length > 0
                          ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30'
                          : 'bg-surface-3 text-fg-3'
                      }`}
                    >
                      {pitchForms.length > 0 ? `${pitchForms.length} Live` : '0'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* ── MAIN DASHBOARD CONTENT AREA ─────────────────── */}
            <section className="theme-cream py-10 sm:py-14 bg-surface-0 flex-1 min-h-[50vh]">
              <div className="max-w-7xl mx-auto px-4 sm:px-8">

                {/* ══════════════════════════════════════════════
                    TAB 1: PROFILE
                   ══════════════════════════════════════════════ */}
                {activeTab === 'profile' && (
                  <div className="space-y-10 animate-fade-in">
                    {!user ? (
                      <div className="surface-card rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto border border-line shadow-sm">
                        <div className="w-14 h-14 rounded-2xl bg-surface-3 border border-gold-foil/40 flex items-center justify-center mx-auto text-gold-text mb-4">
                          <Lock className="w-7 h-7" strokeWidth={1.75} />
                        </div>
                        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                          Sign in to view your {cfg.shortName} profile
                        </h2>
                        <p className="mt-3 text-sm text-fg-2 leading-relaxed">
                          For confidentiality and security, founder profiles and {cfg.fullName} registrations are restricted to the registered account holder.
                        </p>
                        <button
                          type="button"
                          onClick={() => openAuth({ mode: 'signin', reason: `Sign in to access your ${cfg.shortName} profile.` })}
                          className="mt-6 btn-primary h-11 px-7 text-sm font-semibold flex items-center gap-2 mx-auto cursor-pointer shadow-md active:scale-[0.98]"
                        >
                          <LogIn className="w-4 h-4" strokeWidth={2} />
                          <span>Sign in with Email</span>
                        </button>
                        <div className="mt-8 pt-5 border-t border-line/60 text-xs text-fg-3">
                          Haven't registered for {cfg.shortName} yet?{' '}
                          <button
                            type="button"
                            onClick={() => onNavigate(cfg.registerRoute)}
                            className="text-coral hover:underline font-medium cursor-pointer"
                          >
                            Register your startup or business
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {pitchForms.length > 0 && (
                          <div className="rounded-2xl p-4 sm:p-5 bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
                                <Presentation className="w-5 h-5" />
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-fg">
                                  Pitch Presentation Form Open: {pitchForms[0].title}
                                </p>
                                <p className="text-xs text-fg-3">
                                  Submit your deck ({(pitchForms[0].acceptedFormats || []).map((x) => x.toUpperCase()).join(', ')}) via the Pitch Presentation section.
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveTab('pitch')}
                              className="btn-primary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
                            >
                              <span>Submit Pitch Deck</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {/* General Details Box */}
                        <div className="surface-card rounded-2xl p-6 sm:p-8 border border-line shadow-sm">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line/70">
                            <div className="flex items-center gap-4">
                              <span className="w-14 h-14 rounded-2xl bg-surface-3 border border-gold-foil/40 flex items-center justify-center font-serif text-2xl text-gold-text shrink-0">
                                {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
                              </span>
                              <div>
                                <div className="flex items-center gap-2">
                                  <h2 className="font-serif text-2xl font-medium text-fg">
                                    {user.displayName || primaryAimf?.name || 'Accredited Founder'}
                                  </h2>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span>{cfg.badgeFounder}</span>
                                  </span>
                                </div>
                                <p className="text-sm text-fg-3 mt-0.5 font-mono">{user.email}</p>
                              </div>
                            </div>

                            <div className="text-xs text-fg-3 font-mono bg-surface-2 px-3 py-2 rounded-xl border border-line self-start sm:self-auto">
                              <span className="block text-[11px] text-fg-3 uppercase tracking-wider">Account UID</span>
                              <span className="text-fg font-medium">{user.uid}</span>
                            </div>
                          </div>

                          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
                            <div>
                              <span className="text-xs text-fg-3 uppercase tracking-wider font-mono">Email Address</span>
                              <p className="mt-1 text-fg font-medium truncate">{user.email}</p>
                            </div>
                            <div>
                              <span className="text-xs text-fg-3 uppercase tracking-wider font-mono">Accreditation Pass</span>
                              <p className="mt-1 text-gold-text font-medium">{cfg.passLabel}</p>
                            </div>
                            <div>
                              <span className="text-xs text-fg-3 uppercase tracking-wider font-mono">Direct Contact Desk</span>
                              <p className="mt-1 text-fg font-medium">{primaryAimf?.phone || 'Linked via Application'}</p>
                            </div>
                            <div>
                              <span className="text-xs text-fg-3 uppercase tracking-wider font-mono">Pass Validity</span>
                              <p className="mt-1 text-fg font-medium">2 Years · 5 Conclaves</p>
                            </div>
                          </div>
                        </div>

                        {/* Startup / Business Details Section */}
                        <div className="space-y-6">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <h3 className="font-serif text-2xl font-medium text-fg">{cfg.registrationsHeading}</h3>
                              <p className="text-sm text-fg-3 mt-0.5">{cfg.registrationsSub}</p>
                            </div>

                            {accreditations.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onNavigate(cfg.registerRoute)}
                                className="btn-secondary h-10 px-4 text-xs font-semibold flex items-center gap-2 cursor-pointer self-start sm:self-auto"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>{cfg.registerAnotherBtn}</span>
                              </button>
                            )}
                          </div>

                          {accreditations.length === 0 ? (
                            <div className="surface-card rounded-3xl p-10 sm:p-14 text-center max-w-xl mx-auto border border-line shadow-sm">
                              <div className="w-14 h-14 rounded-2xl bg-surface-3 border border-line flex items-center justify-center mx-auto text-gold-text mb-4">
                                <Rocket className="w-7 h-7" strokeWidth={1.5} />
                              </div>
                              <h2 className="mt-4 font-serif text-2xl sm:text-3xl text-fg">
                                {cfg.emptyHeading}
                              </h2>
                              <p className="mt-2 text-sm text-fg-2 leading-relaxed">
                                You are signed in as <strong className="text-fg">{user.email}</strong>. {cfg.emptySub}
                              </p>
                              <button
                                type="button"
                                onClick={() => onNavigate(cfg.registerRoute)}
                                className="mt-6 btn-primary h-11 px-6 text-sm font-semibold flex items-center gap-2 mx-auto cursor-pointer shadow-sm active:scale-[0.98]"
                              >
                                <Plus className="w-4 h-4" strokeWidth={2} />
                                <span>{cfg.applyCta}</span>
                              </button>
                            </div>
                          ) : (
                            <>
                              {/* Search and sector filters */}
                              <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                                <div className="relative flex-1">
                                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-fg-3 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search by brand, sector, or stage…"
                                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                                  />
                                </div>

                                {sectors.length > 1 && (
                                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                                    {sectors.map((s) => (
                                      <button
                                        key={s}
                                        type="button"
                                        onClick={() => setSector(s)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                                          sector === s ? 'bg-surface-3 text-fg font-semibold border border-line' : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                                        }`}
                                      >
                                        {s}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Accreditations Grid */}
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {shown.map((s, i) => {
                                  const statusCfg = STATUS_VIEW[s.status] || STATUS_VIEW.pending;
                                  const StatusIcon = statusCfg.Icon;

                                  return (
                                    <div
                                      key={s.id}
                                      className="surface-card rounded-2xl p-6 flex flex-col justify-between motion-safe:animate-slide-up border border-line hover:border-gold-foil/40 transition-all shadow-sm"
                                      style={{ animationDelay: `${Math.min(i, 8) * 60}ms`, animationFillMode: 'backwards' }}
                                    >
                                      <div>
                                        <div className="flex items-start justify-between gap-3">
                                          <div className="flex items-center gap-3 min-w-0">
                                            <span className="w-11 h-11 rounded-xl bg-surface-3 border border-gold-foil/40 flex items-center justify-center font-serif text-lg text-gold-text shrink-0">
                                              {(s.name || '?').trim().charAt(0).toUpperCase()}
                                            </span>
                                            <div className="min-w-0">
                                              <h2 className="text-base font-semibold text-fg leading-tight truncate">{s.name}</h2>
                                              <p className="text-xs text-gold-text mt-0.5 truncate">{s.stage}</p>
                                            </div>
                                          </div>

                                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border shrink-0 ${statusCfg.cls}`}>
                                            <StatusIcon className="w-3.5 h-3.5" strokeWidth={2} />
                                            <span>{statusCfg.label}</span>
                                          </span>
                                        </div>

                                        {s.pitch && <p className="mt-4 text-[13px] leading-relaxed text-fg-2 line-clamp-3">{s.pitch}</p>}

                                        {s.sectors?.length > 0 && (
                                          <div className="mt-3.5 flex flex-wrap gap-1.5">
                                            {s.sectors.map((t) => (
                                              <span key={t} className="px-2 py-0.5 rounded-full bg-surface-3 border border-line text-[11px] text-fg-2">
                                                {t}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </div>

                                      <div className="mt-6 pt-4 border-t border-line/60 flex items-center justify-between gap-2">
                                        <button
                                          type="button"
                                          onClick={() => copyId(s.id)}
                                          className="font-mono text-[11px] text-gold-text hover:text-coral transition-colors flex items-center gap-1 tracking-wider cursor-pointer"
                                          title="Click to copy ID"
                                        >
                                          {copiedId === s.id ? (
                                            <>
                                              <Check className="w-3 h-3 text-emerald-400" />
                                              <span>COPIED</span>
                                            </>
                                          ) : (
                                            <>
                                              <Copy className="w-3 h-3" />
                                              <span>{s.id}</span>
                                            </>
                                          )}
                                        </button>
                                        {s.website ? (
                                          <a
                                            href={href(s.website)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-xs text-fg-3 hover:text-fg flex items-center gap-1 transition-colors"
                                          >
                                            <span>Website</span>
                                            <ArrowUpRight className="w-3.5 h-3.5" />
                                          </a>
                                        ) : (
                                          <span className="text-[11px] text-fg-3 font-mono">{s.country}</span>
                                        )}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* ══════════════════════════════════════════════
                    TAB 2: ANNOUNCEMENTS
                   ══════════════════════════════════════════════ */}
                {activeTab === 'announcements' && (
                  <div className="space-y-8 animate-fade-in">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                          {cfg.announcementsTitle}
                        </h2>
                        <p className="text-sm text-fg-3 mt-1">
                          {cfg.announcementsSub}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                        {announcementCategories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setAnnouncementFilter(cat)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                              announcementFilter === cat ? 'bg-surface-3 text-fg font-semibold border border-line' : 'text-fg-3 hover:text-fg hover:bg-surface-2'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      {announcements
                        .filter((a) => announcementFilter === 'All' || a.category === announcementFilter)
                        .map((ann) => (
                          <div key={ann.id} className="surface-card rounded-2xl p-6 sm:p-7 border border-line hover:border-gold-foil/30 transition-all shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                              <div className="flex flex-wrap items-center gap-2">
                                {ann.pinned && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-gold-foil text-[#141008]">
                                    <Pin className="w-3 h-3" /> Pinned
                                  </span>
                                )}
                                <span className={`text-[11px] font-mono font-medium px-2.5 py-0.5 rounded-full border ${ann.badgeCls}`}>
                                  {ann.priority}
                                </span>
                                <span className="text-xs text-fg-3 font-mono">{ann.category}</span>
                              </div>
                              <span className="text-xs font-mono text-fg-3">{ann.date}</span>
                            </div>

                            <h3 className="font-serif text-lg sm:text-xl font-medium text-fg">{ann.title}</h3>
                            <p className="mt-2 text-sm text-fg-2 leading-relaxed">{ann.summary}</p>
                            {ann.details && (
                              <p className="mt-2 text-xs text-fg-3 leading-relaxed border-l-2 border-gold-foil/40 pl-3 py-0.5">{ann.details}</p>
                            )}

                            <div className="mt-4 pt-4 border-t border-line/60 flex flex-wrap items-center justify-between gap-3">
                              {ann.actionTab ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveTab(ann.actionTab)}
                                  className="text-xs font-semibold text-gold-text hover:text-coral transition-colors flex items-center gap-1 cursor-pointer"
                                >
                                  <span>{ann.actionText || 'Open Tab'}</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              ) : ann.actionUrl ? (
                                <a
                                  href={href(ann.actionUrl)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-semibold text-gold-text hover:text-coral transition-colors inline-flex items-center gap-1"
                                >
                                  <span>{ann.actionText || 'View Details'}</span>
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </a>
                              ) : (
                                <span />
                              )}
                              <span className="text-[11px] font-mono text-fg-3">Bharat Connect Secretariat · Protocol Desk</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════════
                    TAB 3: UPCOMING EVENTS
                   ══════════════════════════════════════════════ */}
                {activeTab === 'events' && (
                  <div className="space-y-8 animate-fade-in">
                    <div>
                      <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                        {cfg.eventsTitle}
                      </h2>
                      <p className="text-sm text-fg-3 mt-1">
                        Confirmed plenaries, investor deal rooms, masterclasses, and networking sessions at Yashobhoomi, New Delhi.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {cfg.events.map((evt) => (
                        <div key={evt.id} className="surface-card rounded-2xl p-6 sm:p-7 border border-line hover:border-gold-foil/30 transition-all flex flex-col justify-between shadow-sm">
                          <div>
                            <div className="flex items-center justify-between gap-3 mb-3">
                              <span className="text-xs font-mono uppercase tracking-wider text-gold-text bg-surface-2 px-2.5 py-1 rounded-lg border border-line">
                                {evt.badge}
                              </span>
                              <span className="text-xs font-mono text-fg-3">{evt.capacity}</span>
                            </div>

                            <h3 className="font-serif text-xl font-medium text-fg">{evt.title}</h3>
                            <p className="text-xs text-gold-text font-mono mt-0.5">{evt.track}</p>

                            <div className="mt-4 space-y-2 text-xs text-fg-2">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-fg-3 shrink-0" />
                                <span className="font-mono">{evt.dates}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <MapPin className="w-3.5 h-3.5 text-fg-3 shrink-0" />
                                <span>{evt.venue}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Users className="w-3.5 h-3.5 text-fg-3 shrink-0" />
                                <span>{evt.speakers}</span>
                              </div>
                            </div>

                            <p className="mt-4 text-xs sm:text-sm text-fg-3 leading-relaxed border-t border-line/60 pt-3">
                              {evt.summary}
                            </p>
                          </div>

                          <div className="mt-6 pt-4 border-t border-line/60 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => downloadIcs(evt)}
                                className="btn-secondary h-9 px-3 text-xs flex items-center gap-1.5 cursor-pointer"
                                title="Download calendar event (.ics)"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>.ICS File</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openGoogleCal(evt)}
                                className="btn-secondary h-9 px-3 text-xs flex items-center gap-1.5 cursor-pointer"
                              >
                                <CalendarPlus className="w-3.5 h-3.5 text-gold-text" />
                                <span>Google Calendar</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('apply');
                                window.scrollTo({ top: 300, behavior: 'smooth' });
                              }}
                              className="btn-primary h-9 px-4 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>Apply For Slot</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════════
                    TAB 4: APPLY FOR EVENTS
                   ══════════════════════════════════════════════ */}
                {activeTab === 'apply' && (
                  <div className="space-y-8 animate-fade-in">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                          {cfg.applyTitle}
                        </h2>
                        <p className="text-sm text-fg-3 mt-1">
                          {cfg.applySub}
                        </p>
                      </div>
                    </div>

                    <div className="surface-card rounded-2xl border border-line overflow-hidden shadow-sm">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm min-w-[700px]">
                          <thead className="bg-surface-2 border-b border-line text-xs font-mono text-fg-3 uppercase tracking-wider">
                            <tr>
                              <th className="py-3.5 px-4">Event Opportunity</th>
                              <th className="py-3.5 px-4">Track / Category</th>
                              <th className="py-3.5 px-4">Date &amp; Venue</th>
                              <th className="py-3.5 px-4">Quota / Eligibility</th>
                              <th className="py-3.5 px-4 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line/60">
                            {cfg.applyEvents.map((item) => {
                              const isApplied = !!appliedEvents[item.id];
                              const appInfo = appliedEvents[item.id];

                              return (
                                <tr key={item.id} className="hover:bg-surface-2/50 transition-colors">
                                  <td className="py-4 px-4 font-medium text-fg">
                                    <span className="block text-[15px]">{item.eventName}</span>
                                    <span className={`inline-block mt-1 text-[10px] font-mono px-2 py-0.5 rounded-full border ${item.statusCls}`}>
                                      {item.status}
                                    </span>
                                  </td>
                                  <td className="py-4 px-4 text-xs text-fg-2">
                                    {item.track}
                                  </td>
                                  <td className="py-4 px-4 text-xs font-mono text-fg-3">
                                    <div className="text-fg-2">{item.date}</div>
                                    <div className="text-fg-3 mt-0.5">{item.venue}</div>
                                  </td>
                                  <td className="py-4 px-4 text-xs text-fg-2">
                                    <div className="font-medium text-fg">{item.quota}</div>
                                    <div className="text-fg-3 mt-0.5">{item.eligibility}</div>
                                  </td>
                                  <td className="py-4 px-4 text-right">
                                    {isApplied ? (
                                      <div className="inline-flex flex-col items-end">
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Applied</span>
                                        </span>
                                        {appInfo?.ref && (
                                          <span className="text-[10px] font-mono text-gold-text mt-1">
                                            Ref: {appInfo.ref}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenApplyModal(item)}
                                        className="btn-primary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-[0.98]"
                                      >
                                        <span>Apply Now</span>
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* ══════════════════════════════════════════════
                    TAB 5: PITCH PRESENTATION SUBMISSION
                   ══════════════════════════════════════════════ */}
                {activeTab === 'pitch' && (
                  <PitchSubmissionSection
                    portal={portalKey}
                    portalLabel={cfg.shortName}
                    user={user}
                    primaryRegistration={
                      primaryAimf
                        ? {
                            id: primaryAimf.id,
                            name: user?.displayName || primaryAimf.name,
                            organisation: primaryAimf.name,
                            email: primaryAimf.email || user?.email,
                            phone: primaryAimf.phone,
                          }
                        : null
                    }
                    forms={pitchForms}
                    mySubmissions={myPitchSubmissions}
                    onOpenAuth={openAuth}
                  />
                )}

              </div>
            </section>

            {/* ── APPLY POP-UP MODAL ────────────────────────────── */}
            {selectedEvent && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
                <div className="surface-card w-full max-w-xl rounded-3xl p-6 sm:p-8 border border-line-strong shadow-2xl relative max-h-[90vh] overflow-y-auto animate-slide-up">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(null)}
                    className="absolute right-5 top-5 w-8 h-8 rounded-full bg-surface-2 hover:bg-surface-3 flex items-center justify-center text-fg-3 hover:text-fg transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  {modalSuccessId ? (
                    <div className="text-center py-6 space-y-4">
                      <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-500">
                        <CheckCircle2 className="w-8 h-8" />
                      </div>
                      <h3 className="font-serif text-2xl font-medium text-fg">
                        Application Received!
                      </h3>
                      <p className="text-sm text-fg-2 max-w-sm mx-auto leading-relaxed">
                        Your application for <strong className="text-fg">{selectedEvent.eventName}</strong> has been logged with the Secretariat Review Board.
                      </p>

                      <div className="p-4 rounded-xl bg-surface-2 border border-line inline-block font-mono text-sm text-gold-text">
                        Application Ref: <span className="font-bold">{modalSuccessId}</span>
                      </div>

                      <p className="text-xs text-fg-3">
                        A confirmation has been recorded under your registered email ({user?.email}).
                      </p>

                      <button
                        type="button"
                        onClick={() => setSelectedEvent(null)}
                        className="mt-6 btn-primary h-11 px-8 text-sm font-semibold cursor-pointer active:scale-[0.98]"
                      >
                        Done
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApplySubmit} className="space-y-5">
                      <div>
                        <span className="text-xs font-mono uppercase tracking-wider text-gold-text">{cfg.modalTag}</span>
                        <h3 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-fg leading-tight">
                          {selectedEvent.eventName}
                        </h3>
                        <p className="text-xs text-fg-3 font-mono mt-1">
                          {selectedEvent.date} · {selectedEvent.venue}
                        </p>
                      </div>

                      {modalError && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{modalError}</span>
                        </div>
                      )}

                      <div className="space-y-4 text-sm">
                        <div>
                          <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                            Applying Startup / Enterprise <span className="text-coral">*</span>
                          </label>
                          {accreditations.length > 0 ? (
                            <select
                              value={modalForm.aimfName}
                              onChange={(e) => {
                                const chosen = accreditations.find((s) => s.name === e.target.value) || {};
                                setModalForm((prev) => ({
                                  ...prev,
                                  aimfName: e.target.value,
                                  aimfId: chosen.id || '',
                                  fundingStage: chosen.stage || prev.fundingStage,
                                  pitchDeck: chosen.website || prev.pitchDeck,
                                }));
                              }}
                              className="w-full h-11 px-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil"
                              required
                            >
                              {accreditations.map((s) => (
                                <option key={s.id} value={s.name}>
                                  {s.name} ({s.id})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={modalForm.aimfName}
                              onChange={(e) => setModalForm({ ...modalForm, aimfName: e.target.value })}
                              placeholder="e.g. Venture Labs Pvt Ltd"
                              className="w-full h-11 px-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil"
                              required
                            />
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                              Founder / Representative <span className="text-coral">*</span>
                            </label>
                            <input
                              type="text"
                              value={modalForm.applicantName}
                              onChange={(e) => setModalForm({ ...modalForm, applicantName: e.target.value })}
                              placeholder="Founder / Lead Name"
                              className="w-full h-11 px-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                              Registered Email
                            </label>
                            <input
                              type="email"
                              value={user?.email || modalForm.email}
                              readOnly
                              className="w-full h-11 px-3 rounded-xl bg-surface-3 border border-line text-fg-3 text-sm cursor-not-allowed"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                            Preferred Participation Track
                          </label>
                          <select
                            value={modalForm.track}
                            onChange={(e) => setModalForm({ ...modalForm, track: e.target.value })}
                            className="w-full h-11 px-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil"
                          >
                            <option value="Investor Deal-Room">Investor 1-on-1 Deal-Room Matchmaking</option>
                            <option value="Main Stage Pitching">Main Stage Live Pitch Slot (Grand Auditorium)</option>
                            <option value="VIP Networking Dinner">VIP Bilateral Founder-Investor Gala</option>
                            <option value="Corporate Structuring Masterclass">GCC Market Entry &amp; Licensing Workshop</option>
                            <option value="Exhibition Stall Pod">{cfg.podOptionLabel}</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                              Venture Stage
                            </label>
                            <select
                              value={modalForm.fundingStage}
                              onChange={(e) => setModalForm({ ...modalForm, fundingStage: e.target.value })}
                              className="w-full h-11 px-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil"
                            >
                              <option value="Idea">Idea</option>
                              <option value="Prototype">Prototype</option>
                              <option value="MVP">MVP</option>
                              <option value="Early revenue">Early revenue</option>
                              <option value="Growth">Growth</option>
                              <option value="Scale-up">Scale-up</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                              Pitch Deck / Website Link
                            </label>
                            <input
                              type="url"
                              value={modalForm.pitchDeck}
                              onChange={(e) => setModalForm({ ...modalForm, pitchDeck: e.target.value })}
                              placeholder="https://drive.google.com/..."
                              className="w-full h-11 px-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-mono text-fg-3 uppercase tracking-wider mb-1">
                            Deal-Room Objectives or Specific Requirements
                          </label>
                          <textarea
                            rows={2}
                            value={modalForm.objective}
                            onChange={(e) => setModalForm({ ...modalForm, objective: e.target.value })}
                            placeholder="e.g. Looking for GCC sovereign venture investors or enterprise distribution partners."
                            className="w-full p-3 rounded-xl bg-surface-2 border border-line text-fg text-sm focus:outline-none focus:border-gold-foil resize-none"
                          />
                        </div>
                      </div>

                      <div className="pt-4 border-t border-line/60 flex items-center justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(null)}
                          className="btn-secondary h-11 px-5 text-sm font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={modalSubmitting}
                          className="btn-primary h-11 px-6 text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-md active:scale-[0.98] disabled:opacity-50"
                        >
                          {modalSubmitting ? (
                            <span>Submitting...</span>
                          ) : (
                            <>
                              <span>Submit Application</span>
                              <ChevronRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </SignInGate>
  );
}
