/*
  Registry: the one place the site and the admin panel share data, stored in Firestore.

  Collections (see firestore.rules):
    registrations/{ref}    delegate, startup and collaboration registrations, with the full form in `details`
    queries/{ref}          helpdesk inquiries
    logins/{autoId}        sign-in / sign-up / sign-out log
    startupDirectory/{ref} public card of each approved startup (written when an admin approves)
    announcements/{id}     portal & main-site announcements (AIMF, DPIIT, Startups)
    pitchForms/{id}        admin-pushed pitch presentation forms for AIMF, DPIIT, and Startups
    pitchSubmissions/{id}  participant pitch deck submissions (binary file stored in chunks subcollection)
    counters/{code}        last reference number per type, so BMF.BC-XXX-00001 … is unique site-wide

  The site calls submitRegistration / submitQuery / recordLogin. The admin panel calls
  listRegistrations / listLogins / subscribe / decide.
*/
import {
  collection, doc, onSnapshot, query, where, runTransaction, serverTimestamp, updateDoc, setDoc, deleteDoc, addDoc,
  getDoc, getDocs, writeBatch, Timestamp,
} from 'firebase/firestore';
import { db, auth, ensureSignedIn } from '../firebase';
import { sendEmail } from './mailer';
import { receivedEmail, adminAlertEmail, decisionEmail } from './emails';
import {
  DEFAULT_ANNOUNCEMENT_IDS,
  formatAnnouncementDate,
  mergePortalAnnouncements,
  normalizeAnnouncementRecord,
} from './announcements';
import {
  CHUNK_BASE64_CHAR_SIZE,
  DEFAULT_MAX_FILE_SIZE_MB,
  HARD_MAX_FILE_SIZE_MB,
  base64ToBlob,
  fileToBase64,
  filterPitchForms,
  getFileExtension,
  normalizeAcceptedFormats,
  normalizePitchFormRecord,
  normalizePitchSubmissionRecord,
  splitBase64IntoChunks,
  validatePitchFile,
} from './pitchDecks';

/* ── Registration types ─────────────────────────────── */

export const TYPES = {
  delegate: { label: 'Delegate pass', short: 'Delegates', color: '#5B8DEF', approvable: true },
  startup: { label: 'Startup showcase', short: 'Startups', color: '#D9604A', approvable: true },
  aimf: { label: 'AIMF accreditation', short: 'AIMF', color: '#B98A3A', approvable: true },
  dpiit: { label: 'DPIIT Startup Program', short: 'DPIIT', color: '#10B981', approvable: true },
  collaboration: { label: 'Collaboration', short: 'Collaborations', color: '#2FA58C', approvable: true },
  panel: { label: 'Panel application', short: 'Panels', color: '#B98A3A', approvable: true },
  event_app: { label: 'Event application', short: 'Event Apps', color: '#9D6DE3', approvable: true },
  query: { label: 'Inquiry', short: 'Inquiries', color: '#8A9E97', approvable: false },
};

export const TYPE_ORDER = ['delegate', 'startup', 'aimf', 'dpiit', 'collaboration', 'panel', 'event_app'];

export const STATUS = {
  pending: { label: 'Pending', color: '#FAB219' },
  approved: { label: 'Approved', color: '#0CA30C' },
  declined: { label: 'Declined', color: '#D03B3B' },
};

const REF_CODES = { delegate: 'DGO', startup: 'SEO', aimf: 'AIMF', dpiit: 'DPIIT', collaboration: 'CBC', query: 'QRY', event_app: 'EVA' };

/* ── Writing (called by the site) ──────────────────── */

// Takes the next number for this type and saves the record under it in one transaction,
// so two visitors can never get the same reference.
async function saveWithRef(kind, record) {
  const user = await ensureSignedIn();
  const code = REF_CODES[kind];
  const coll = kind === 'query' ? 'queries' : 'registrations';
  return runTransaction(db, async (tx) => {
    const counter = doc(db, 'counters', code);
    const snap = await tx.get(counter);
    const n = (snap.exists() ? snap.data().n : 0) + 1;
    const ref = (kind === 'aimf' || kind === 'dpiit')
      ? `BC.${code}-${String(n).padStart(5, '0')}`
      : `BMF.BC-${code}-${String(n).padStart(5, '0')}`;
    tx.set(counter, { n });
    tx.set(doc(db, coll, ref), {
      ...record,
      ...(kind === 'query' ? { status: 'received' } : { type: kind, status: 'pending' }),
      ref,
      uid: user.uid,
      submittedAt: serverTimestamp(),
    });
    return ref;
  });
}

/*
  Save a registration and return its reference (BMF.BC-DGO-00001 …).
  `type` is delegate | startup | collaboration | aimf. Summary fields are flat and short:
  { name, email, organisation, country, detail, sector, phone, payment, profile }
  and `details` holds the complete form, shown in full in the admin panel.
*/
const EXCLUSIVE_PORTAL_LABELS = {
  startup: 'Startups portal',
  aimf: 'AIMF portal',
  dpiit: 'DPIIT Startup Program portal',
};

export async function submitRegistration(type, record) {
  const currentUid = auth.currentUser?.uid;
  const currentEmail = auth.currentUser?.email || '';

  // Enforce 3-way mutual exclusion across Startups, AIMF, and DPIIT portals
  if (EXCLUSIVE_PORTAL_LABELS[type] && currentUid) {
    try {
      const snap = await getDocs(query(collection(db, 'registrations'), where('uid', '==', currentUid)));
      const conflicting = snap.docs.find((d) => {
        const t = d.data().type;
        return EXCLUSIVE_PORTAL_LABELS[t] && t !== type;
      });
      if (conflicting) {
        const otherType = conflicting.data().type;
        throw new Error(
          `An account registered with the ${EXCLUSIVE_PORTAL_LABELS[otherType]} cannot register in the ${EXCLUSIVE_PORTAL_LABELS[type]}.`
        );
      }
    } catch (err) {
      if (err.message?.includes('cannot register')) throw err;
    }
  }

  const ref = await saveWithRef(type, { ...record, accountEmail: currentEmail });
  // confirmation to the applicant and an alert to the admins; neither blocks the confirmation screen
  const r = { ...record, type, ref };
  sendEmail(record.email, receivedEmail(r));
  sendEmail(ADMIN_EMAILS, adminAlertEmail(r));
  return ref;
}

/* Save a helpdesk inquiry with pre-warmed auth & non-blocking fast confirmation. */
let queryWarmPromise = null;

export function warmQueryConnection() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!queryWarmPromise) {
    queryWarmPromise = ensureSignedIn()
      .then(async (user) => {
        // Pre-warm the Firestore channel and counter cache before submit is clicked
        getDoc(doc(db, 'counters', 'QRY')).catch(() => {});
        return user;
      })
      .catch(() => {
        queryWarmPromise = null;
        return null;
      });
  }
  return queryWarmPromise;
}

function replaceLocalQueryRef(oldRef, newRef, updatedRecord) {
  try {
    const list = getLocalQueries().filter((item) => item.id !== oldRef && item.ref !== oldRef);
    const nextItem = { ...updatedRecord, id: newRef, ref: newRef };
    const idx = list.findIndex((item) => item.id === newRef || item.ref === newRef);
    if (idx >= 0) list[idx] = { ...list[idx], ...nextItem };
    else list.unshift(nextItem);
    localStorage.setItem(LOCAL_QUERIES_KEY, JSON.stringify(list));
  } catch { /* ignore */ }

  const cacheIdx = cache.queries.findIndex((q) => q.id === oldRef || q.ref === oldRef);
  if (cacheIdx >= 0) {
    cache.queries[cacheIdx] = { ...cache.queries[cacheIdx], ...updatedRecord, id: newRef, ref: newRef };
  }
  notify();
}

const FAST_QUERY_WAIT_MS = 1200;

export async function submitQuery(record, { onTicketAssigned } = {}) {
  const flags = getLocalFlags();
  const counterKey = 'babc_counter_QRY';
  let nextNum = 1;
  try {
    const c = parseInt(localStorage.getItem(counterKey) || '12', 10);
    nextNum = c + 1;
    localStorage.setItem(counterKey, String(nextNum));
  } catch { /* storage unavailable */ }
  const localRef = `BMF.BC-QRY-${String(nextNum).padStart(5, '0')}`;

  // Clamp optional strings to firestore.rules limits so writes never bounce
  const cleanRecord = {
    fullName: String(record.fullName || record.name || 'Anonymous Inquirer').trim().slice(0, 120),
    email: String(record.email || '').trim().slice(0, 254),
    message: String(record.message || '').trim().slice(0, 5000),
    phone: String(record.phone || '').trim().slice(0, 30),
    organization: String(record.organization || record.organisation || '').trim().slice(0, 200),
    country: String(record.country || 'India').trim().slice(0, 80),
    regId: String(record.regId || '').trim().slice(0, 40),
    category: String(record.category || 'General Conclave Inquiry').trim().slice(0, 80),
    dept: String(record.dept || 'Secretariat Helpdesk').trim().slice(0, 120),
    subject: String(record.subject || 'Conclave General Query').trim().slice(0, 200),
    urgent: !!record.urgent,
  };

  const queryRecord = {
    ...cleanRecord,
    id: localRef,
    ref: localRef,
    type: 'query',
    name: cleanRecord.fullName,
    organisation: cleanRecord.organization || '—',
    organization: cleanRecord.organization || '—',
    status: 'received',
    flagged: flags[localRef] !== undefined ? flags[localRef] : false,
    submittedAt: new Date().toISOString(),
    source: 'live',
  };

  saveLocalQuery(queryRecord);
  if (!cache.queries.some((q) => q.id === localRef)) {
    cache.queries.unshift(queryRecord);
  }
  notify();

  const syncPromise = saveWithRef('query', cleanRecord)
    .then((firestoreRef) => {
      if (firestoreRef && firestoreRef !== localRef) {
        replaceLocalQueryRef(localRef, firestoreRef, queryRecord);
        onTicketAssigned?.(firestoreRef);
      }
      return firestoreRef;
    })
    .catch((err) => {
      console.warn('Firestore write noted; query preserved in local registry:', err);
      return localRef;
    });

  // Race against a tight threshold so slow networks don't stall the submit button
  const winner = await Promise.race([
    syncPromise,
    new Promise((resolve) => setTimeout(() => resolve(null), FAST_QUERY_WAIT_MS)),
  ]);

  return winner || localRef;
}

/* Submit an application for an upcoming conclave event / pitch / deal-room slot */
export async function submitEventApplication(record) {
  return submitRegistration('event_app', {
    ...record,
    detail: `Event Application: ${record.eventName || 'Conclave Session'} · ${record.track || 'Founder Showcase'}`,
  });
}

/* Record a sign-in, sign-up or sign-out (real accounts only; never blocks the sign-in itself). */
export function recordLogin({ action, name, method }) {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return;
  addDoc(collection(db, 'logins'), { uid: u.uid, action, name: name || '', email: u.email, method, at: serverTimestamp() })
    .catch(() => { /* the log is best-effort */ });
}

/* A visitor's own record by reference (the rules only allow their own). Null if not found or not theirs. */
export async function findMyRecord(ref) {
  const id = ref.trim().toUpperCase();
  const localQueries = getLocalQueries();
  const foundLocal = localQueries.find((q) => q.id === id || q.ref === id);
  if (foundLocal) {
    const statusOverrides = getLocalQueryStatuses();
    return {
      ...foundLocal,
      status: statusOverrides[id] || foundLocal.status || 'received',
    };
  }

  const coll = id.includes('-QRY-') ? 'queries' : 'registrations';
  try {
    await ensureSignedIn();
    const snap = await getDoc(doc(db, coll, id));
    return snap.exists() ? toRecord(snap, coll) : null;
  } catch {
    return null;
  }
}

/* The signed-in visitor's registrations, live. Returns an unsubscribe function. */
export function watchMyRegistrations(uid, cb) {
  if (!uid) { cb([]); return () => { }; }
  return onSnapshot(
    query(collection(db, 'registrations'), where('uid', '==', uid)),
    (s) => cb(s.docs.map((d) => toRecord(d, 'registrations'))),
    () => cb([]),
  );
}

/* All registrations belonging to the signed-in user (filtered by UID and linked account email) */
export function watchMyRegistrationsForUser(user, cb) {
  if (!user || (!user.uid && !user.email)) {
    cb([]);
    return () => {};
  }
  const unsubs = [];
  const map = new Map();
  const emit = () => cb(Array.from(map.values()));

  if (user.uid) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'registrations'), where('uid', '==', user.uid)),
        (snap) => {
          snap.docs.forEach((d) => map.set(d.id, toRecord(d, 'registrations')));
          emit();
        },
        () => emit()
      )
    );
  }

  if (user.email) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'registrations'), where('accountEmail', '==', user.email)),
        (snap) => {
          snap.docs.forEach((d) => map.set(d.id, toRecord(d, 'registrations')));
          emit();
        },
        () => emit()
      )
    );
  }

  return () => unsubs.forEach((u) => u());
}

/* Approved startups for the public directory, live. */
export function watchStartupDirectory(cb) {
  return onSnapshot(
    collection(db, 'startupDirectory'),
    (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => cb([]),
  );
}

/* Shared helper to watch the signed-in user's registrations filtered by type */
function watchMyRegistrationsByType(user, targetType, cb) {
  if (!user || (!user.uid && !user.email)) {
    cb([]);
    return () => {};
  }

  const unsubs = [];
  const map = new Map();

  const emit = () => {
    const list = Array.from(map.values()).filter((r) => r.type === targetType);
    cb(list);
  };

  if (user.uid) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'registrations'), where('uid', '==', user.uid)),
        (snap) => {
          snap.docs.forEach((d) => {
            const rec = toRecord(d, 'registrations');
            if (rec.type === targetType) map.set(d.id, rec);
          });
          emit();
        },
        () => emit()
      )
    );
  }

  if (user.email) {
    unsubs.push(
      onSnapshot(
        query(collection(db, 'registrations'), where('accountEmail', '==', user.email)),
        (snap) => {
          snap.docs.forEach((d) => {
            const rec = toRecord(d, 'registrations');
            if (rec.type === targetType) map.set(d.id, rec);
          });
          emit();
        },
        () => emit()
      )
    );
  }

  return () => {
    unsubs.forEach((u) => u());
  };
}

/* Startups belonging specifically to the signed-in user (filtered by UID / linked account email) */
export function watchMyStartups(user, cb) {
  return watchMyRegistrationsByType(user, 'startup', cb);
}

/* Event applications belonging specifically to the signed-in user */
export function watchMyEventApplications(user, cb) {
  return watchMyRegistrationsByType(user, 'event_app', cb);
}

/* AIMF accreditations belonging specifically to the signed-in user (filtered by UID / linked account email) */
export function watchMyAimfAccreditations(user, cb) {
  return watchMyRegistrationsByType(user, 'aimf', cb);
}

/* DPIIT Startup Program accreditations belonging specifically to the signed-in user */
export function watchMyDpiitAccreditations(user, cb) {
  return watchMyRegistrationsByType(user, 'dpiit', cb);
}

/* ── Reading (used by the admin panel) ─────────────── */

// Local flag overrides so review flags persist instantly even for sample records
const LOCAL_FLAGS_KEY = 'babc_admin_flags';
const LOCAL_REG_DECISIONS_KEY = 'babc_seeded_reg_decisions';
function getLocalFlags() {
  try { return JSON.parse(localStorage.getItem(LOCAL_FLAGS_KEY) || '{}'); } catch { return {}; }
}
function setLocalFlag(id, flagged) {
  try {
    const flags = getLocalFlags();
    if (flagged) flags[id] = true;
    else delete flags[id];
    localStorage.setItem(LOCAL_FLAGS_KEY, JSON.stringify(flags));
  } catch { /* storage unavailable */ }
}
function getLocalRegDecisions() {
  try { return JSON.parse(localStorage.getItem(LOCAL_REG_DECISIONS_KEY) || '{}'); } catch { return {}; }
}
function setLocalRegDecision(id, decision) {
  try {
    const decisions = getLocalRegDecisions();
    if (decision === null) delete decisions[id];
    else decisions[id] = decision;
    localStorage.setItem(LOCAL_REG_DECISIONS_KEY, JSON.stringify(decisions));
  } catch { /* storage unavailable */ }
}

const SEEDED_STARTUPS = [
  {
    id: 'BMF.BC-SU0001',
    organisation: 'Veda Cloud.AI',
    sector: 'Deep Tech',
    name: 'Mr. Vikram Khanna',
    website: 'https://vedacloud.ai',
    phone: '9911333668',
    email: 'vikram@vedacloud.ai',
    submittedAt: '2026-12-11T09:06:00.000Z',
  },
  {
    id: 'BMF.BC-SU0002',
    organisation: 'SKYGEN HOSPITALITY SERVICES Pvt Ltd ( Fastays )',
    sector: 'Tourism Service Provider',
    name: 'Prajwal Mavinoor & Ashok Kumar Dilip Kumar',
    website: 'https://www.fastays.com',
    phone: '7892107128',
    email: 'book@fastays.com',
    submittedAt: '2026-12-11T09:05:30.000Z',
  },
  {
    id: 'BMF.BC-SU0003',
    organisation: 'TripTrip',
    sector: 'Travel & Hospitality',
    name: 'Mr. Rajat Tyagi',
    website: 'www.triptripindia.com',
    phone: '9999876290',
    email: 'rajat.tyagi@triptripindia.com',
    submittedAt: '2026-12-11T09:05:20.000Z',
  },
  {
    id: 'BMF.BC-SU0004',
    organisation: 'EVI Technologies Pvt Ltd',
    sector: 'Clean Tech / Ed Tech',
    name: 'Rahul Soni',
    website: 'www.evitpl.com',
    phone: '8826341150',
    email: 'rahul@evitpl.com',
    submittedAt: '2026-12-11T09:05:10.000Z',
  },
  {
    id: 'BMF.BC-SU0005',
    organisation: 'Spacebar Advertising',
    sector: 'Media & Entertainment',
    name: 'Mr. Cunal Ranjan',
    website: '',
    phone: '9930383983',
    email: 'cunal.spacebar@gmail.com',
    submittedAt: '2026-12-11T09:05:05.000Z',
  },
  {
    id: 'BMF.BC-SU0006',
    organisation: 'Crego',
    sector: 'FinTech IT services',
    name: 'Mr Daman Kohli',
    website: 'https://crego.ai',
    phone: '9920828104',
    email: 'daman@crego.ai',
    submittedAt: '2026-12-11T09:05:00.000Z',
  },
  {
    id: 'BMF.BC-SU0007',
    organisation: 'Cohoma Coffee',
    sector: 'Consumer Retail / Coffee M/C Manufacturing',
    name: 'Mr. Paritosh Birla',
    website: 'www.cohomacoffee.com',
    phone: '9811652652',
    email: 'paritosh@cohomacoffee.com',
    submittedAt: '2026-12-11T09:04:00.000Z',
  },
  {
    id: 'BMF.BC-SU0009',
    organisation: 'MyCelium Dynamics',
    sector: 'Deep Tech',
    name: 'Mr. Sooryaansh Shrivastav',
    website: 'myceliumdynamics.com',
    phone: '9354878363',
    email: 'info@myceliumdynamics.com',
    submittedAt: '2026-12-11T09:03:00.000Z',
  },
  {
    id: 'BMF.BC-SU0000',
    organisation: 'Athenian Tech',
    sector: 'Deep Tech',
    name: 'Mr. Kanishk Gaur',
    website: 'atheniantech.com',
    phone: '',
    email: '',
    submittedAt: '2026-12-11T09:02:00.000Z',
  },
  {
    id: 'BMF.BC-SU0008',
    organisation: '91 Trucks',
    sector: 'Logistics',
    name: 'Mr. Vimal Vashney',
    website: 'www.91trucks.com',
    phone: '9899870303',
    email: 'abhishek@91trucks.com',
    submittedAt: '2026-12-11T09:01:00.000Z',
  },
];

const SEEDED_STARTUP_IDS = new Set(SEEDED_STARTUPS.map((s) => s.id));
const SEEDED_STARTUP_BY_ID = new Map(SEEDED_STARTUPS.map((s) => [s.id, s]));

function buildSeededStartups(flags = getLocalFlags(), decisions = getLocalRegDecisions()) {
  return SEEDED_STARTUPS.map((s) => {
    const override = decisions[s.id];
    const status = override?.status && STATUS[override.status] ? override.status : 'approved';
    const decidedAt = override ? override.decidedAt : s.submittedAt;
    return {
      id: s.id,
      ref: s.id,
      type: 'startup',
      name: s.name,
      email: s.email || '',
      phone: s.phone || '',
      organisation: s.organisation,
      country: 'India',
      detail: s.sector,
      sector: s.sector,
      website: s.website,
      profile: {
        brand: s.organisation,
        sectors: [s.sector],
        website: s.website,
      },
      details: {
        registrationId: s.id,
        startupName: s.organisation,
        sector: s.sector,
        founderName: s.name,
        email: s.email || '',
        phone: s.phone || '',
        website: s.website,
      },
      status,
      note: override?.note || '',
      flagged: flags[s.id] !== undefined ? flags[s.id] : false,
      submittedAt: s.submittedAt,
      decidedAt,
      source: 'registry',
    };
  });
}

// Local query persistence & status overrides so queries immediately sync to admin
const LOCAL_QUERIES_KEY = 'babc_submitted_queries';
const LOCAL_QUERY_STATUS_KEY = 'babc_query_status_overrides';

export function getLocalQueries() {
  try { return JSON.parse(localStorage.getItem(LOCAL_QUERIES_KEY) || '[]'); } catch { return []; }
}
function saveLocalQuery(q) {
  try {
    const list = getLocalQueries();
    const idx = list.findIndex((item) => item.id === q.id || item.ref === q.ref);
    if (idx >= 0) list[idx] = { ...list[idx], ...q };
    else list.unshift(q);
    localStorage.setItem(LOCAL_QUERIES_KEY, JSON.stringify(list));
  } catch { /* ignore */ }
}
function getLocalQueryStatuses() {
  try { return JSON.parse(localStorage.getItem(LOCAL_QUERY_STATUS_KEY) || '{}'); } catch { return {}; }
}
function setLocalQueryStatus(id, status) {
  try {
    const s = getLocalQueryStatuses();
    if (status === null) delete s[id];
    else s[id] = status;
    localStorage.setItem(LOCAL_QUERY_STATUS_KEY, JSON.stringify(s));
  } catch { /* ignore */ }
}

// Local Terms & Conditions consent log
const LOCAL_CONSENTS_KEY = 'babc_terms_consent_log';

export function getLocalConsents() {
  try { return JSON.parse(localStorage.getItem(LOCAL_CONSENTS_KEY) || '[]'); } catch { return []; }
}
function saveLocalConsent(c) {
  try {
    const list = getLocalConsents();
    const idx = list.findIndex((item) => item.id === c.id);
    if (idx >= 0) list[idx] = c;
    else list.unshift(c);
    localStorage.setItem(LOCAL_CONSENTS_KEY, JSON.stringify(list));
  } catch { /* ignore */ }
}

const iso = (t) => (t?.toDate ? t.toDate().toISOString() : t || null);

function toRecord(d, coll) {
  const r = d.data();
  // a just-written record has no server time yet; show it as "now" until it arrives
  const submittedAt = iso(r.submittedAt) || new Date().toISOString();
  if (coll === 'queries') {
    return {
      ...r,
      id: d.id,
      ref: d.id,
      type: 'query',
      name: r.fullName || r.name || 'Anonymous Inquirer',
      fullName: r.fullName || r.name || '',
      email: r.email || '',
      phone: r.phone || '',
      organisation: r.organization || r.organisation || '—',
      organization: r.organization || r.organisation || '—',
      country: r.country || 'India',
      regId: r.regId || '',
      category: r.category || 'General Conclave Inquiry',
      dept: r.dept || 'Secretariat Helpdesk',
      subject: r.subject || 'Conclave General Query',
      message: r.message || '',
      urgent: !!r.urgent,
      flagged: !!r.flagged,
      flaggedAt: iso(r.flaggedAt),
      status: r.status || 'received',
      submittedAt,
      decidedAt: iso(r.decidedAt),
      source: 'live',
    };
  }
  const seedContact = coll === 'registrations' ? SEEDED_STARTUP_BY_ID.get(d.id) : null;
  const resolvedEmail = r.email || seedContact?.email || '';
  const resolvedPhone = r.phone || seedContact?.phone || '';
  const resolvedDetails = seedContact
    ? {
        ...(r.details || {}),
        ...(r.details?.email ? {} : { email: seedContact.email || '' }),
        ...(r.details?.phone ? {} : { phone: seedContact.phone || '' }),
      }
    : r.details;
  return {
    ...r,
    email: resolvedEmail,
    phone: resolvedPhone,
    ...(resolvedDetails !== undefined ? { details: resolvedDetails } : {}),
    id: d.id,
    ref: d.id,
    flagged: !!r.flagged,
    flaggedAt: iso(r.flaggedAt),
    submittedAt,
    decidedAt: iso(r.decidedAt),
    source: 'live',
  };
}

// Live copies of the collections, kept while the admin panel is subscribed
const cache = {
  registrations: [],
  queries: [],
  logins: [],
  consents: [],
  announcements: [],
  pitchForms: [],
  pitchSubmissions: [],
};
const listeners = new Set();
let unsubs = [];
let lastError = null;
let lastSyncError = null;
let seededMarkerExists = false;
let seedingStarted = false;
const notify = () => listeners.forEach((cb) => cb());

function buildSeededFirestorePayload(s, { status, note = '', flagged = false } = {}) {
  const effectiveStatus = status && STATUS[status] ? status : 'approved';
  return {
    ref: s.id,
    type: 'startup',
    uid: 'seeded-admin',
    status: effectiveStatus,
    submittedAt: Timestamp.fromDate(new Date(s.submittedAt)),
    decidedAt: effectiveStatus === 'pending' ? null : serverTimestamp(),
    decidedBy: auth.currentUser?.uid || 'admin',
    note: note || '',
    flagged: !!flagged,
    flaggedAt: flagged ? serverTimestamp() : null,
    flaggedBy: flagged ? (auth.currentUser?.email || auth.currentUser?.uid || 'admin') : '',
    accountEmail: '',
    name: s.name,
    email: s.email || '',
    phone: s.phone || '',
    organisation: s.organisation,
    country: 'India',
    detail: s.sector,
    sector: s.sector,
    website: s.website,
    profile: {
      brand: s.organisation,
      sectors: [s.sector],
      stage: '',
      website: s.website,
      pitch: '',
    },
    details: {
      registrationId: s.id,
      startupName: s.organisation,
      sector: s.sector,
      founderName: s.name,
      email: s.email || '',
      phone: s.phone || '',
      website: s.website,
    },
  };
}

async function syncStartupDirectoryCard(id, status, rec) {
  const card = doc(db, 'startupDirectory', id);
  if (status === 'approved') {
    const p = rec.profile || {};
    const rawSite = p.website || rec.website || '';
    const site = rawSite && !/^https?:\/\//i.test(rawSite) ? `https://${rawSite}` : rawSite || '';
    await setDoc(card, {
      name: p.brand || rec.organisation || rec.name,
      sectors: p.sectors || [],
      stage: p.stage || '',
      website: site,
      pitch: p.pitch || '',
      ref: id,
      approvedAt: serverTimestamp(),
    });
  } else {
    await deleteDoc(card).catch(() => {});
  }
}

async function ensureSeededStartupsInFirestore() {
  if (seedingStarted) return;
  seedingStarted = true;
  try {
    const markerRef = doc(db, 'counters', 'SU_SEEDED_V2');
    const markerSnap = await getDoc(markerRef);
    if (markerSnap.exists()) {
      seededMarkerExists = true;
      notify();
      return;
    }

    const flags = getLocalFlags();
    const decisions = getLocalRegDecisions();

    for (const s of SEEDED_STARTUPS) {
      const regRef = doc(db, 'registrations', s.id);
      const existing = await getDoc(regRef);
      if (!existing.exists()) {
        const dec = decisions[s.id];
        const status = dec?.status && STATUS[dec.status] ? dec.status : 'approved';
        const flagged = !!flags[s.id];
        const payload = buildSeededFirestorePayload(s, {
          status,
          note: dec?.note || '',
          flagged,
        });
        await setDoc(regRef, payload);
        await syncStartupDirectoryCard(s.id, status, payload).catch(() => {});
        if (dec) setLocalRegDecision(s.id, null);
        if (flags[s.id] !== undefined) setLocalFlag(s.id, false);
      }
    }

    await setDoc(markerRef, { n: 1 });
    seededMarkerExists = true;
    lastSyncError = null;
    notify();
  } catch (err) {
    lastSyncError = err?.code || err?.message || 'sync-failed';
    seedingStarted = false;
    notify();
  }
}

function toAnnouncementRecord(d) {
  const data = d.data();
  return normalizeAnnouncementRecord({
    ...data,
    id: data.id || d.id,
    createdAt: iso(data.createdAt) || iso(data.updatedAt) || new Date().toISOString(),
    updatedAt: iso(data.updatedAt) || iso(data.createdAt) || new Date().toISOString(),
    source: 'live',
  });
}

function toPitchFormRecord(d) {
  const data = d.data();
  return normalizePitchFormRecord({
    ...data,
    id: data.id || d.id,
    createdAt: iso(data.createdAt) || iso(data.updatedAt) || new Date().toISOString(),
    updatedAt: iso(data.updatedAt) || iso(data.createdAt) || new Date().toISOString(),
    source: 'live',
  });
}

function toPitchSubmissionRecord(d) {
  const data = d.data();
  return normalizePitchSubmissionRecord({
    ...data,
    id: data.id || d.id,
    submittedAt: iso(data.submittedAt) || iso(data.updatedAt) || new Date().toISOString(),
    updatedAt: iso(data.updatedAt) || iso(data.submittedAt) || new Date().toISOString(),
    decidedAt: iso(data.decidedAt) || '',
    source: 'live',
  });
}

function startListening() {
  lastError = null;
  lastSyncError = null;
  const onError = (e) => { lastError = e.code || e.message; notify(); };
  unsubs = [
    onSnapshot(collection(db, 'registrations'), (s) => {
      cache.registrations = s.docs.map((d) => toRecord(d, 'registrations'));
      notify();
      ensureSeededStartupsInFirestore();
    }, onError),
    onSnapshot(collection(db, 'queries'), (s) => { cache.queries = s.docs.map((d) => toRecord(d, 'queries')); notify(); }, onError),
    onSnapshot(collection(db, 'logins'), (s) => {
      cache.logins = s.docs.map((d) => ({ ...d.data(), at: iso(d.data().at) || new Date().toISOString(), source: 'live' }));
      notify();
    }, onError),
    onSnapshot(collection(db, 'consents'), (s) => {
      cache.consents = s.docs.map((d) => {
        const data = d.data();
        return {
          ...data,
          id: data.id || d.id,
          timestamp: data.timestamp || iso(data.at) || new Date().toISOString(),
          source: 'live',
        };
      });
      notify();
    }, () => {}),
    onSnapshot(collection(db, 'announcements'), (s) => {
      cache.announcements = s.docs.map(toAnnouncementRecord).filter(Boolean);
      notify();
    }, (e) => {
      if (e?.code === 'permission-denied') {
        lastSyncError = 'permission-denied';
        notify();
      }
    }),
    onSnapshot(collection(db, 'pitchForms'), (s) => {
      cache.pitchForms = s.docs.map(toPitchFormRecord).filter(Boolean);
      notify();
    }, () => {}),
    onSnapshot(collection(db, 'pitchSubmissions'), (s) => {
      cache.pitchSubmissions = s.docs.map(toPitchSubmissionRecord).filter(Boolean);
      notify();
    }, () => {}),
  ];
}

/* Calls `cb` whenever the data changes. The first subscriber starts the live listeners. */
export function subscribe(cb) {
  listeners.add(cb);
  if (listeners.size === 1) startListening();
  return () => {
    listeners.delete(cb);
    if (!listeners.size) { unsubs.forEach((u) => u()); unsubs = []; }
  };
}

/* null, or why the admin panel can't read the data (e.g. 'permission-denied') */
export const loadError = () => lastError;
export const syncError = () => lastSyncError;
export const clearSyncError = () => { lastSyncError = null; notify(); };

export function listRegistrations({ includeSamples = false } = {}) {
  const flags = getLocalFlags();
  const decisions = getLocalRegDecisions();
  const live = [...cache.registrations, ...cache.queries].map((r) => ({
    ...r,
    status: TYPES[r.type]?.approvable ? (STATUS[r.status] ? r.status : 'pending') : (r.status || 'received'),
    flagged: !!r.flagged,
    note: r.note || '',
  }));
  const liveIds = new Set(live.map((r) => r.id));
  const seeded = seededMarkerExists
    ? []
    : buildSeededStartups(flags, decisions).filter((r) => !liveIds.has(r.id));
  const base = [...live, ...seeded];
  const all = includeSamples ? [...base, ...sampleRegistrations()] : base;
  return all.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
}

/* Dedicated list of registered users (delegates, startups, collaborations, panel applicants) */
export function listRegisteredUsers({ includeSamples = false } = {}) {
  const flags = getLocalFlags();
  const decisions = getLocalRegDecisions();
  const liveUsers = cache.registrations
    .filter((r) => r.type !== 'query')
    .map((r) => ({
      ...r,
      ref: r.id,
      flagged: !!r.flagged,
      status: STATUS[r.status] ? r.status : 'pending',
      note: r.note || '',
    }));
  const liveIds = new Set(liveUsers.map((r) => r.id));
  const seeded = seededMarkerExists
    ? []
    : buildSeededStartups(flags, decisions).filter((r) => !liveIds.has(r.id));
  const base = [...liveUsers, ...seeded];
  const all = includeSamples
    ? [...base, ...sampleRegistrations().filter((r) => r.type !== 'query')]
    : base;
  return all.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
}

/* Dedicated list of helpdesk queries */
export function listQueries({ includeSamples = false } = {}) {
  const flags = getLocalFlags();
  const localList = getLocalQueries();
  const statusOverrides = getLocalQueryStatuses();

  const map = new Map();
  cache.queries.forEach((q) => map.set(q.id, { ...q, ref: q.id, note: q.note || '' }));
  localList.forEach((q) => {
    if (!map.has(q.id)) {
      map.set(q.id, {
        ...q,
        ref: q.id,
        flagged: flags[q.id] !== undefined ? flags[q.id] : !!q.flagged,
        status: statusOverrides[q.id] || q.status || 'received',
        note: q.note || '',
      });
    }
  });

  const live = Array.from(map.values());
  const all = includeSamples ? [...live, ...sampleQueries()] : live;
  return all.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
}

export function listLogins({ includeSamples = false } = {}) {
  const all = includeSamples ? [...cache.logins, ...sampleLogins()] : cache.logins;
  return [...all].sort((a, b) => new Date(b.at) - new Date(a.at));
}

/* ── Terms & Conditions Consent Tracking ────────────────────── */

export async function recordTermsConsent({
  uid,
  userName,
  userEmail,
  decision, // 'agreed' | 'disagreed'
  portal = 'post-login',
  portalTitle,
  note = '',
}) {
  const counterKey = 'babc_counter_TNC';
  let nextNum = 1;
  try {
    const c = parseInt(localStorage.getItem(counterKey) || '8', 10);
    nextNum = c + 1;
    localStorage.setItem(counterKey, String(nextNum));
  } catch { /* storage unavailable */ }
  const id = `BMF.BC-TNC-${String(nextNum).padStart(5, '0')}`;

  const record = {
    id,
    uid: uid || auth.currentUser?.uid || 'anonymous',
    userName: userName || auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'Conclave Delegate',
    userEmail: userEmail || auth.currentUser?.email || '—',
    decision,
    portal,
    portalTitle: portalTitle || (portal === 'post-login' ? 'Post-Login Account Onboarding' : `Portal Terms (${portal})`),
    timestamp: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? String(navigator.userAgent || '').slice(0, 500) : '',
    complianceDoc: 'Conclave Protocol & CEPA v2.6',
    note: note || '',
    source: 'live',
  };

  saveLocalConsent(record);
  notify();

  try {
    const signedInUser = await ensureSignedIn();
    await addDoc(collection(db, 'consents'), {
      ...record,
      uid: signedInUser.uid,
      at: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Consent recorded locally; Firestore sync note:', err);
  }

  return record;
}

export function listTermsConsents({ includeSamples = false } = {}) {
  const map = new Map();
  cache.consents.forEach((c) => map.set(c.id, c));
  getLocalConsents().forEach((c) => {
    if (!map.has(c.id)) map.set(c.id, c);
  });
  const liveList = Array.from(map.values());
  const all = includeSamples ? [...liveList, ...sampleTermsConsents()] : liveList;
  return all.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

/* ── Portal Announcements (AIMF, DPIIT, Startups & Main Portal) ── */

const LOCAL_ANNOUNCEMENTS_KEY = 'babc_portal_announcements';
const LOCAL_DELETED_ANNOUNCEMENTS_KEY = 'babc_deleted_announcements';

function getLocalAnnouncements() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const list = JSON.parse(localStorage.getItem(LOCAL_ANNOUNCEMENTS_KEY) || '[]');
    return Array.isArray(list) ? list.map(normalizeAnnouncementRecord).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function setLocalAnnouncements(list) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOCAL_ANNOUNCEMENTS_KEY, JSON.stringify(list));
  } catch { /* storage unavailable */ }
}

function getLocalDeletedIds() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const list = JSON.parse(localStorage.getItem(LOCAL_DELETED_ANNOUNCEMENTS_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function setLocalDeletedIds(ids) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(LOCAL_DELETED_ANNOUNCEMENTS_KEY, JSON.stringify([...new Set(ids)]));
  } catch { /* storage unavailable */ }
}

function dispatchAnnouncementsChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('babc-announcements-change'));
  }
}

function mergeLiveAndLocalAnnouncements(firestoreDocs = [], localDocs = []) {
  const deletedSet = new Set(getLocalDeletedIds());
  const map = new Map();
  (firestoreDocs || []).forEach((item) => {
    if (item?.id && !deletedSet.has(item.id)) map.set(item.id, item);
  });
  (localDocs || []).forEach((item) => {
    if (!item?.id || deletedSet.has(item.id)) return;
    const prev = map.get(item.id);
    if (!prev || new Date(item.updatedAt || 0).getTime() >= new Date(prev.updatedAt || 0).getTime()) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

export function listAnnouncements({ portal = 'all', includeDrafts = true, includeArchived = false } = {}) {
  const combined = mergeLiveAndLocalAnnouncements(cache.announcements, getLocalAnnouncements());
  return mergePortalAnnouncements(combined, { portal, includeDrafts, includeArchived });
}

export function watchAnnouncements(options, cb) {
  const opts = typeof options === 'string' ? { portal: options } : (options || {});
  let latestFirestore = [];

  const emit = () => {
    const combined = mergeLiveAndLocalAnnouncements(latestFirestore, getLocalAnnouncements());
    cb(mergePortalAnnouncements(combined, opts));
  };

  if (typeof window === 'undefined') {
    emit();
    return () => {};
  }

  emit();
  const q = query(collection(db, 'announcements'), where('published', '==', true));
  const unsubSnap = onSnapshot(
    q,
    (snap) => {
      latestFirestore = snap.docs.map(toAnnouncementRecord).filter(Boolean);
      emit();
    },
    () => emit(),
  );

  const onChange = () => emit();
  window.addEventListener('babc-announcements-change', onChange);
  window.addEventListener('storage', onChange);

  return () => {
    unsubSnap();
    window.removeEventListener('babc-announcements-change', onChange);
    window.removeEventListener('storage', onChange);
  };
}

function normalizeActionUrl(url) {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed.slice(0, 500) : `https://${trimmed}`.slice(0, 500);
}

export async function saveAnnouncement(input) {
  const portals = Array.isArray(input.portals)
    ? [...new Set(input.portals.filter((p) => ['aimf', 'dpiit', 'startups'].includes(p)))]
    : [];
  if (!portals.length) {
    throw new Error('Select at least one portal (AIMF, DPIIT, or Startups).');
  }
  const title = String(input.title || '').trim().slice(0, 240);
  const summary = String(input.summary || '').trim().slice(0, 3000);
  if (!title || !summary) {
    throw new Error('Announcement headline and summary are required.');
  }

  const nowIso = new Date().toISOString();
  const id = input.id || `BC-ANN-${Date.now().toString(36).toUpperCase()}`;
  const isDefault = DEFAULT_ANNOUNCEMENT_IDS.has(id);

  const baseFields = {
    id,
    title,
    summary,
    details: String(input.details || '').trim().slice(0, 3000),
    category: String(input.category || 'General Notice').trim().slice(0, 80),
    priority: String(input.priority || 'General Notice').trim().slice(0, 60),
    dateLabel: String(input.dateLabel || formatAnnouncementDate(input.createdAt || nowIso)).slice(0, 60),
    portals,
    showOnHome: input.showOnHome !== undefined ? !!input.showOnHome : false,
    pinned: !!input.pinned,
    published: input.published !== undefined ? !!input.published : true,
    archived: !!input.archived,
    actionText: String(input.actionText || '').trim().slice(0, 100),
    actionTab: String(input.actionTab || '').trim().slice(0, 40),
    actionUrl: normalizeActionUrl(input.actionUrl),
    createdBy: String(auth.currentUser?.email || input.createdBy || 'admin').slice(0, 254),
  };

  // Update in-memory cache immediately for crisp admin UI responsiveness
  const localNorm = normalizeAnnouncementRecord({
    ...baseFields,
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
    isDefault,
    source: 'live',
  });
  const cacheIdx = cache.announcements.findIndex((a) => a.id === id);
  if (cacheIdx >= 0) cache.announcements[cacheIdx] = localNorm;
  else cache.announcements.unshift(localNorm);
  setLocalDeletedIds(getLocalDeletedIds().filter((x) => x !== id));
  notify();

  try {
    const ref = doc(db, 'announcements', id);
    const existing = await getDoc(ref).catch(() => null);
    if (existing?.exists()) {
      await updateDoc(ref, {
        ...baseFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...baseFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    setLocalAnnouncements(getLocalAnnouncements().filter((a) => a.id !== id));
    lastSyncError = null;
    dispatchAnnouncementsChange();
    notify();
    return { id, synced: true };
  } catch (err) {
    lastSyncError = err?.code || err?.message || 'sync-failed';
    const fallback = normalizeAnnouncementRecord({ ...localNorm, source: 'local' });
    const list = getLocalAnnouncements().filter((a) => a.id !== id);
    list.unshift(fallback);
    setLocalAnnouncements(list);
    dispatchAnnouncementsChange();
    notify();
    return { id, synced: false, error: lastSyncError };
  }
}

export async function toggleAnnouncementPublished(item) {
  return saveAnnouncement({
    ...item,
    published: !item.published,
    archived: false,
  });
}

export async function toggleAnnouncementPinned(item) {
  return saveAnnouncement({
    ...item,
    pinned: !item.pinned,
  });
}

export async function deleteAnnouncement(item) {
  if (!item?.id) return { synced: false };
  const isDefault = DEFAULT_ANNOUNCEMENT_IDS.has(item.id) || !!item.isDefault;

  if (isDefault) {
    // Archive built-in default so public queries with `published == true` also suppress it
    return saveAnnouncement({
      ...item,
      published: true,
      archived: true,
    });
  }

  cache.announcements = cache.announcements.filter((a) => a.id !== item.id);
  setLocalAnnouncements(getLocalAnnouncements().filter((a) => a.id !== item.id));
  notify();

  try {
    await deleteDoc(doc(db, 'announcements', item.id));
    setLocalDeletedIds(getLocalDeletedIds().filter((x) => x !== item.id));
    lastSyncError = null;
    dispatchAnnouncementsChange();
    notify();
    return { synced: true };
  } catch (err) {
    lastSyncError = err?.code || err?.message || 'sync-failed';
    setLocalDeletedIds([...getLocalDeletedIds(), item.id]);
    dispatchAnnouncementsChange();
    notify();
    return { synced: false, error: lastSyncError };
  }
}

/* ── Pitch Presentation Forms & Submissions (AIMF, DPIIT, Startups) ── */

const LOCAL_PITCH_FORMS_KEY = 'babc_pitch_forms';
const LOCAL_DELETED_PITCH_FORMS_KEY = 'babc_deleted_pitch_forms';
const LOCAL_PITCH_SUBS_KEY = 'babc_pitch_submissions';

function readJsonArray(key, normalizer) {
  try {
    if (typeof localStorage === 'undefined') return [];
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(list)) return [];
    return normalizer ? list.map(normalizer).filter(Boolean) : list;
  } catch {
    return [];
  }
}

function writeJsonArray(key, list) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(key, JSON.stringify(list));
  } catch { /* storage unavailable or quota exceeded */ }
}

function dispatchPitchChange(name) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(name));
  }
}

function mergeByIdNewest(liveDocs = [], localDocs = [], deletedIds = []) {
  const deletedSet = new Set(deletedIds || []);
  const map = new Map();
  (liveDocs || []).forEach((item) => {
    if (item?.id && !deletedSet.has(item.id)) map.set(item.id, item);
  });
  (localDocs || []).forEach((item) => {
    if (!item?.id || deletedSet.has(item.id)) return;
    const prev = map.get(item.id);
    if (!prev || new Date(item.updatedAt || 0).getTime() >= new Date(prev.updatedAt || 0).getTime()) {
      map.set(item.id, item);
    }
  });
  return Array.from(map.values());
}

export function listPitchForms({ portal = 'all', includePaused = true, includeArchived = false } = {}) {
  const combined = mergeByIdNewest(
    cache.pitchForms,
    readJsonArray(LOCAL_PITCH_FORMS_KEY, normalizePitchFormRecord),
    readJsonArray(LOCAL_DELETED_PITCH_FORMS_KEY),
  );
  return filterPitchForms(combined, { portal, includePaused, includeArchived });
}

export function listPitchSubmissions({ portal = 'all', formId = 'all' } = {}) {
  const combined = mergeByIdNewest(
    cache.pitchSubmissions,
    readJsonArray(LOCAL_PITCH_SUBS_KEY, normalizePitchSubmissionRecord),
  );
  return combined
    .filter((s) => (portal === 'all' || s.portal === portal) && (formId === 'all' || s.formId === formId))
    .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
}

export function watchPitchForms(options, cb) {
  const opts = typeof options === 'string' ? { portal: options } : (options || {});
  let latestFirestore = [];

  const emit = () => {
    const combined = mergeByIdNewest(
      latestFirestore,
      readJsonArray(LOCAL_PITCH_FORMS_KEY, normalizePitchFormRecord),
      readJsonArray(LOCAL_DELETED_PITCH_FORMS_KEY),
    );
    cb(filterPitchForms(combined, opts));
  };

  if (typeof window === 'undefined') {
    emit();
    return () => {};
  }

  emit();
  const q = query(collection(db, 'pitchForms'), where('published', '==', true));
  const unsubSnap = onSnapshot(
    q,
    (snap) => {
      latestFirestore = snap.docs.map(toPitchFormRecord).filter(Boolean);
      emit();
    },
    () => emit(),
  );

  const onChange = () => emit();
  window.addEventListener('babc-pitch-forms-change', onChange);
  window.addEventListener('storage', onChange);

  return () => {
    unsubSnap();
    window.removeEventListener('babc-pitch-forms-change', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export function watchMyPitchSubmissions(user, cb) {
  if (!user || (!user.uid && !user.email)) {
    cb([]);
    return () => {};
  }

  const map = new Map();
  const emit = () => {
    const localOwn = readJsonArray(LOCAL_PITCH_SUBS_KEY, normalizePitchSubmissionRecord).filter((s) =>
      (user.uid && s.uid === user.uid)
      || (user.email && (s.accountEmail === user.email || s.email === user.email)),
    );
    const list = mergeByIdNewest(Array.from(map.values()), localOwn)
      .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
    cb(list);
  };

  if (typeof window === 'undefined') {
    cb([]);
    return () => {};
  }

  emit();
  const unsubsOwn = [];
  if (user.uid) {
    unsubsOwn.push(
      onSnapshot(
        query(collection(db, 'pitchSubmissions'), where('uid', '==', user.uid)),
        (snap) => {
          snap.docs.forEach((d) => map.set(d.id, toPitchSubmissionRecord(d)));
          emit();
        },
        () => emit(),
      ),
    );
  }
  if (user.email) {
    unsubsOwn.push(
      onSnapshot(
        query(collection(db, 'pitchSubmissions'), where('accountEmail', '==', user.email)),
        (snap) => {
          snap.docs.forEach((d) => map.set(d.id, toPitchSubmissionRecord(d)));
          emit();
        },
        () => emit(),
      ),
    );
  }

  const onChange = () => emit();
  window.addEventListener('babc-pitch-submissions-change', onChange);
  window.addEventListener('storage', onChange);

  return () => {
    unsubsOwn.forEach((u) => u());
    window.removeEventListener('babc-pitch-submissions-change', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export async function savePitchForm(input) {
  const portals = Array.isArray(input.portals)
    ? [...new Set(input.portals.filter((p) => ['aimf', 'dpiit', 'startups'].includes(p)))]
    : [];
  if (!portals.length) {
    throw new Error('Select at least one portal (AIMF, DPIIT, or Startups).');
  }
  const title = String(input.title || '').trim().slice(0, 240);
  if (!title) {
    throw new Error('Pitch form title is required.');
  }

  const nowIso = new Date().toISOString();
  const id = input.id || `BC-PITCH-${Date.now().toString(36).toUpperCase()}`;
  const baseFields = {
    id,
    title,
    description: String(input.description || '').trim().slice(0, 3000),
    portals,
    acceptedFormats: normalizeAcceptedFormats(input.acceptedFormats),
    maxFileSizeMb: Math.min(Math.max(Number(input.maxFileSizeMb) || DEFAULT_MAX_FILE_SIZE_MB, 1), HARD_MAX_FILE_SIZE_MB),
    deadline: String(input.deadline || '').trim().slice(0, 120),
    promptLabel: String(input.promptLabel || '').trim().slice(0, 240),
    requirePrompt: !!input.requirePrompt,
    allowExternalUrl: input.allowExternalUrl !== undefined ? !!input.allowExternalUrl : true,
    published: input.published !== undefined ? !!input.published : true,
    archived: !!input.archived,
    createdBy: String(auth.currentUser?.email || input.createdBy || 'admin').slice(0, 254),
  };

  const localNorm = normalizePitchFormRecord({
    ...baseFields,
    createdAt: input.createdAt || nowIso,
    updatedAt: nowIso,
    source: 'live',
  });
  const idx = cache.pitchForms.findIndex((f) => f.id === id);
  if (idx >= 0) cache.pitchForms[idx] = localNorm;
  else cache.pitchForms.unshift(localNorm);
  writeJsonArray(
    LOCAL_DELETED_PITCH_FORMS_KEY,
    readJsonArray(LOCAL_DELETED_PITCH_FORMS_KEY).filter((x) => x !== id),
  );
  notify();

  try {
    const ref = doc(db, 'pitchForms', id);
    const existing = await getDoc(ref).catch(() => null);
    if (existing?.exists()) {
      await updateDoc(ref, { ...baseFields, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...baseFields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
    writeJsonArray(
      LOCAL_PITCH_FORMS_KEY,
      readJsonArray(LOCAL_PITCH_FORMS_KEY).filter((f) => f.id !== id),
    );
    dispatchPitchChange('babc-pitch-forms-change');
    return { id, synced: true };
  } catch (err) {
    const localList = readJsonArray(LOCAL_PITCH_FORMS_KEY, normalizePitchFormRecord).filter((f) => f.id !== id);
    localList.unshift({ ...localNorm, source: 'local' });
    writeJsonArray(LOCAL_PITCH_FORMS_KEY, localList);
    dispatchPitchChange('babc-pitch-forms-change');
    notify();
    return { id, synced: false, error: err?.code || err?.message || 'sync-failed' };
  }
}

export async function togglePitchFormPublished(item) {
  return savePitchForm({
    ...item,
    published: !item.published,
    archived: false,
  });
}

export async function deletePitchForm(item) {
  if (!item?.id) return { synced: false };
  cache.pitchForms = cache.pitchForms.filter((f) => f.id !== item.id);
  writeJsonArray(
    LOCAL_PITCH_FORMS_KEY,
    readJsonArray(LOCAL_PITCH_FORMS_KEY).filter((f) => f.id !== item.id),
  );
  notify();

  try {
    await deleteDoc(doc(db, 'pitchForms', item.id));
    writeJsonArray(
      LOCAL_DELETED_PITCH_FORMS_KEY,
      readJsonArray(LOCAL_DELETED_PITCH_FORMS_KEY).filter((x) => x !== item.id),
    );
    dispatchPitchChange('babc-pitch-forms-change');
    return { synced: true };
  } catch (err) {
    writeJsonArray(LOCAL_DELETED_PITCH_FORMS_KEY, [...readJsonArray(LOCAL_DELETED_PITCH_FORMS_KEY), item.id]);
    dispatchPitchChange('babc-pitch-forms-change');
    return { synced: false, error: err?.code || err?.message || 'sync-failed' };
  }
}

export async function submitPitchPresentation({
  form,
  portal,
  registration,
  file,
  externalUrl = '',
  summary = '',
  onProgress,
}) {
  if (!form?.id) throw new Error('Pitch form reference is missing.');
  const targetPortal = ['aimf', 'dpiit', 'startups'].includes(portal) ? portal : 'startups';
  const cleanUrl = normalizeActionUrl(externalUrl);
  const cleanSummary = String(summary || '').trim().slice(0, 3000);

  if (form.requirePrompt && !cleanSummary) {
    throw new Error(`Please complete: ${form.promptLabel || 'Presentation summary / notes'}.`);
  }

  let fileMeta = { fileName: '', fileExt: '', mimeType: '', fileSize: 0, chunkCount: 0 };
  let chunks = [];

  if (file) {
    const check = validatePitchFile(file, form.acceptedFormats, form.maxFileSizeMb);
    if (!check.ok) throw new Error(check.error);
    onProgress?.(10);
    const b64 = await fileToBase64(file);
    chunks = splitBase64IntoChunks(b64, CHUNK_BASE64_CHAR_SIZE);
    fileMeta = {
      fileName: check.name.slice(0, 260),
      fileExt: check.ext.slice(0, 16),
      mimeType: String(file.type || 'application/octet-stream').slice(0, 180),
      fileSize: check.sizeBytes,
      chunkCount: chunks.length,
    };
    onProgress?.(30);
  } else if (!form.allowExternalUrl || !cleanUrl) {
    throw new Error(
      form.allowExternalUrl
        ? 'Please upload your pitch presentation file (.pdf, .ppt, .pptx) or enter a valid deck URL.'
        : 'Please upload your pitch presentation file (.pdf, .ppt, .pptx).',
    );
  }

  const user = await ensureSignedIn();
  const subId = `BC-DECK-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const docPayload = {
    id: subId,
    formId: String(form.id).slice(0, 80),
    formTitle: String(form.title || '').slice(0, 240),
    portal: targetPortal,
    uid: user.uid,
    name: String(registration?.name || user.displayName || user.email?.split('@')[0] || 'Founder').slice(0, 120),
    email: String(registration?.email || user.email || '').slice(0, 254),
    accountEmail: String(user.email || registration?.email || '').slice(0, 254),
    phone: String(registration?.phone || '').slice(0, 40),
    organisation: String(registration?.organisation || registration?.profile?.brand || '').slice(0, 200),
    regId: String(registration?.id || registration?.ref || '').slice(0, 60),
    ...fileMeta,
    externalUrl: cleanUrl,
    summary: cleanSummary,
    status: 'submitted',
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Write file chunks in batches of <= 5 (~3.4 MB per batch, well under Firestore's 10 MiB batch cap)
  if (chunks.length > 0) {
    const batchGroupSize = 5;
    for (let start = 0; start < chunks.length; start += batchGroupSize) {
      const batch = writeBatch(db);
      const end = Math.min(start + batchGroupSize, chunks.length);
      for (let i = start; i < end; i += 1) {
        const chunkRef = doc(db, 'pitchSubmissions', subId, 'chunks', String(i));
        batch.set(chunkRef, {
          uid: user.uid,
          submissionId: subId,
          index: i,
          data: chunks[i],
        });
      }
      await batch.commit();
      onProgress?.(30 + Math.round((end / chunks.length) * 60));
    }
  }

  await setDoc(doc(db, 'pitchSubmissions', subId), docPayload);
  onProgress?.(100);

  const nowIso = new Date().toISOString();
  const norm = normalizePitchSubmissionRecord({
    ...docPayload,
    submittedAt: nowIso,
    updatedAt: nowIso,
    source: 'live',
  });
  cache.pitchSubmissions = [norm, ...cache.pitchSubmissions.filter((s) => s.id !== subId)];
  const localSubs = readJsonArray(LOCAL_PITCH_SUBS_KEY, normalizePitchSubmissionRecord).filter((s) => s.id !== subId);
  localSubs.unshift(norm);
  writeJsonArray(LOCAL_PITCH_SUBS_KEY, localSubs.slice(0, 50));
  dispatchPitchChange('babc-pitch-submissions-change');
  notify();

  return norm;
}

export async function fetchPitchSubmissionBlob(submission) {
  if (!submission?.id) throw new Error('Submission record not found.');
  if (!submission.chunkCount || submission.chunkCount <= 0) {
    throw new Error('No uploaded file found on this submission.');
  }

  const snap = await getDocs(collection(db, 'pitchSubmissions', submission.id, 'chunks'));
  const parts = snap.docs
    .map((d) => d.data())
    .sort((a, b) => (Number(a.index) || 0) - (Number(b.index) || 0));

  if (!parts.length) {
    throw new Error('Uploaded file chunks could not be loaded from Firestore.');
  }

  const fullBase64 = parts.map((p) => p.data || '').join('');
  const fallbackMime = String(submission.fileExt || '').toLowerCase() === '.pdf'
    ? 'application/pdf'
    : 'application/octet-stream';
  return base64ToBlob(fullBase64, submission.mimeType || fallbackMime);
}

export async function downloadPitchSubmissionFile(submission) {
  if (!submission?.id) throw new Error('Submission record not found.');
  if (!submission.chunkCount || submission.chunkCount <= 0) {
    if (submission.externalUrl) {
      window.open(normalizeActionUrl(submission.externalUrl), '_blank', 'noopener,noreferrer');
      return;
    }
    throw new Error('No uploaded file found on this submission.');
  }

  const blob = await fetchPitchSubmissionBlob(submission);
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = submission.fileName || `${submission.id}${submission.fileExt || '.pdf'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
}

export async function updatePitchSubmissionStatus(id, status, adminNote = '') {
  if (!id) return;
  const cleanNote = String(adminNote || '').trim().slice(0, 2000);
  const adminId = String(auth.currentUser?.email || auth.currentUser?.uid || 'admin').slice(0, 254);

  await updateDoc(doc(db, 'pitchSubmissions', id), {
    status,
    adminNote: cleanNote,
    decidedBy: adminId,
    decidedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const nowIso = new Date().toISOString();
  const existing = cache.pitchSubmissions.find((s) => s.id === id);
  if (existing) {
    existing.status = status;
    existing.adminNote = cleanNote;
    existing.decidedBy = adminId;
    existing.decidedAt = nowIso;
    existing.updatedAt = nowIso;
  }
  dispatchPitchChange('babc-pitch-submissions-change');
  notify();
}

export async function deletePitchSubmission(submission) {
  if (!submission?.id) return;
  const snap = await getDocs(collection(db, 'pitchSubmissions', submission.id, 'chunks')).catch(() => null);
  if (snap && !snap.empty) {
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  await deleteDoc(doc(db, 'pitchSubmissions', submission.id));
  cache.pitchSubmissions = cache.pitchSubmissions.filter((s) => s.id !== submission.id);
  writeJsonArray(
    LOCAL_PITCH_SUBS_KEY,
    readJsonArray(LOCAL_PITCH_SUBS_KEY, normalizePitchSubmissionRecord).filter((s) => s.id !== submission.id),
  );
  dispatchPitchChange('babc-pitch-submissions-change');
  notify();
}

/* Toggle flag for review across any record (registration, user, or query) */
export async function toggleFlag(id, coll = 'registrations') {
  const targetColl = coll === 'queries' || id.includes('-QRY-') ? 'queries' : 'registrations';
  const list = targetColl === 'queries' ? cache.queries : cache.registrations;
  const item = list.find((x) => x.id === id);
  const flags = getLocalFlags();
  const current = item ? !!item.flagged : (flags[id] !== undefined ? !!flags[id] : false);
  const next = !current;

  if (item) {
    item.flagged = next;
    item.flaggedAt = next ? new Date().toISOString() : null;
  } else {
    setLocalFlag(id, next);
  }
  notify();

  if (id.startsWith('SAMPLE-')) {
    setLocalFlag(id, next);
    notify();
    return next;
  }

  try {
    if (!item && SEEDED_STARTUP_IDS.has(id)) {
      const seedDef = SEEDED_STARTUPS.find((s) => s.id === id);
      const decisions = getLocalRegDecisions();
      const dec = decisions[id];
      const status = dec?.status && STATUS[dec.status] ? dec.status : 'approved';
      const payload = buildSeededFirestorePayload(seedDef, {
        status,
        note: dec?.note || '',
        flagged: next,
      });
      await setDoc(doc(db, 'registrations', id), payload);
      await syncStartupDirectoryCard(id, status, payload).catch(() => {});
      setLocalRegDecision(id, null);
    } else {
      await updateDoc(doc(db, targetColl, id), {
        flagged: next,
        flaggedAt: next ? serverTimestamp() : null,
        flaggedBy: auth.currentUser?.email || auth.currentUser?.uid || 'admin',
      });
    }
    setLocalFlag(id, false);
    lastSyncError = null;
    notify();
  } catch (err) {
    setLocalFlag(id, next);
    lastSyncError = err?.code || err?.message || 'sync-failed';
    notify();
    console.warn('Flag status updated locally; Firestore error:', err);
  }
  return next;
}

/* Update status of a helpdesk query */
export async function updateQueryStatus(id, status, note = '') {
  const item = cache.queries.find((x) => x.id === id);
  if (item) {
    item.status = status;
    if (note) item.note = note;
    item.decidedAt = new Date().toISOString();
  }
  notify();

  if (id.startsWith('SAMPLE-')) {
    setLocalQueryStatus(id, status);
    notify();
    return;
  }

  try {
    await updateDoc(doc(db, 'queries', id), {
      status,
      note,
      decidedAt: serverTimestamp(),
      decidedBy: auth.currentUser?.uid || 'admin',
    });
    setLocalQueryStatus(id, null);
    lastSyncError = null;
    notify();
  } catch (err) {
    setLocalQueryStatus(id, status);
    const localList = getLocalQueries();
    const localItem = localList.find((x) => x.id === id);
    if (localItem) {
      localItem.status = status;
      if (note) localItem.note = note;
      saveLocalQuery(localItem);
    }
    lastSyncError = err?.code || err?.message || 'sync-failed';
    notify();
    console.warn('Query status updated locally; Firestore error:', err);
  }
}

/* Approve, decline or reset a registration. Approving a startup lists it on the public Startups page. */
export async function decide(id, status, note = '') {
  const r = cache.registrations.find((x) => x.id === id);

  if (!r) {
    if (!SEEDED_STARTUP_IDS.has(id)) return; // sample records are not stored anywhere
    const seedDef = SEEDED_STARTUPS.find((s) => s.id === id);
    const flags = getLocalFlags();
    const payload = buildSeededFirestorePayload(seedDef, {
      status,
      note,
      flagged: !!flags[id],
    });
    try {
      await setDoc(doc(db, 'registrations', id), payload);
      await syncStartupDirectoryCard(id, status, payload);
      setLocalRegDecision(id, null);
      setLocalFlag(id, false);
      lastSyncError = null;
      notify();
    } catch (err) {
      setLocalRegDecision(id, {
        status,
        note,
        decidedAt: status === 'pending' ? null : new Date().toISOString(),
      });
      lastSyncError = err?.code || err?.message || 'sync-failed';
      notify();
      console.warn('Decision updated locally; Firestore error:', err);
    }
    return;
  }

  try {
    await updateDoc(doc(db, 'registrations', id), {
      status,
      note,
      decidedAt: serverTimestamp(),
      decidedBy: auth.currentUser?.uid || 'admin',
    });
    if (status !== r.status && (status === 'approved' || status === 'declined')) {
      sendEmail(r.email, decisionEmail({ ...r, ref: id, status, note }));
    }
    if (r.type === 'startup') {
      await syncStartupDirectoryCard(id, status, r);
    }
    lastSyncError = null;
    notify();
  } catch (err) {
    lastSyncError = err?.code || err?.message || 'sync-failed';
    notify();
    throw err;
  }
}

/* Permanently delete a registration or inquiry (admins only). A deleted startup also leaves the public directory. */
export async function deleteRecord(id) {
  const r = cache.registrations.find((x) => x.id === id);
  if (r || SEEDED_STARTUP_IDS.has(id)) {
    await deleteDoc(doc(db, 'registrations', id));
    if (!r || r.type === 'startup') await deleteDoc(doc(db, 'startupDirectory', id)).catch(() => {});
    setLocalRegDecision(id, null);
    setLocalFlag(id, false);
    return;
  }
  if (cache.queries.some((q) => q.id === id)) await deleteDoc(doc(db, 'queries', id));
}

// keep in step with the list in isAdmin() in firestore.rules, which is what actually grants access
export const ADMIN_EMAILS = [
  'aryamansaxena04@gmail.com',
  'surishri03@gmail.com',
  'intouch.vijay@gmail.com',
  'amitabh2227@gmail.com',
  'ayushra6111@gmail.com',
  'info@bharatconnect.live',
];

/* Is this signed-in account an admin? (listed above, or an admins/{email} document added in the Firebase console) */
export async function isAdminAccount(user) {
  if (!user?.email) return false;
  const email = user.email.trim().toLowerCase();
  if (ADMIN_EMAILS.includes(email)) return true;

  // 1. Direct document lookup by lowercased email ID (e.g. admins/ayushra6111@gmail.com)
  try {
    const snap = await getDoc(doc(db, 'admins', email));
    if (snap.exists()) return true;
  } catch (err) {
    // continue
  }

  // 2. Direct document lookup with exact email ID if different from lowercase
  if (user.email.trim() !== email) {
    try {
      const snap = await getDoc(doc(db, 'admins', user.email.trim()));
      if (snap.exists()) return true;
    } catch (err) {}
  }

  // 3. Query collection where field `email` or `adminEmail` matches (in case document was created with an Auto-ID)
  try {
    const q1 = query(collection(db, 'admins'), where('email', '==', email));
    const snap1 = await getDocs(q1);
    if (!snap1.empty) return true;
  } catch (err) {}

  try {
    const q2 = query(collection(db, 'admins'), where('email', '==', user.email.trim()));
    const snap2 = await getDocs(q2);
    if (!snap2.empty) return true;
  } catch (err) {}

  return false;
}

/* ── Sample data (clearly marked, for demonstrating the panel) ─ */

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const FIRST = ['Aarav', 'Layla', 'Rohan', 'Omar', 'Ishita', 'Yousef', 'Meera', 'Khalid', 'Ananya', 'Noura', 'Vikram', 'Huda', 'Kabir', 'Salma', 'Arjun', 'Rania'];
const LAST = ['Sharma', 'Al Mansoori', 'Iyer', 'Haddad', 'Kapoor', 'Al Harthy', 'Nair', 'Farouk', 'Mehta', 'Saleh', 'Rao', 'Qasim'];
const ORGS = ['Sample Holdings', 'Demo Ventures', 'Example Trading Co.', 'Placeholder Energy', 'Test Logistics', 'Mock Health', 'Sample Agritech', 'Demo Capital'];
const COUNTRIES = ['India', 'United Arab Emirates', 'Saudi Arabia', 'Qatar', 'Oman', 'Egypt', 'Bahrain', 'Kuwait', 'Jordan', 'Morocco'];
const SECTORS = ['Clean Energy', 'Infrastructure', 'Technology & AI', 'Food & Agri', 'Healthcare', 'Tourism', 'Defence'];
const DETAILS = {
  delegate: ['Corporate Delegate', 'Sovereign Wealth / Investor', 'Exhibitor Representative', 'Government Official'],
  startup: ['Startup showcase'],
  collaboration: ['Country pavilion', 'Industry co-host', 'Deal-room sponsor', 'Knowledge partner'],
  panel: ['Advisory & Expert Panel', 'Investor Panel', 'Startup Panel', 'Strategic Partners'],
};
const CODES = { delegate: 'DGO', startup: 'SEO', collaboration: 'CBC', panel: 'PNL' };

let sampleCache = null;
function sampleRegistrations() {
  if (sampleCache) return sampleCache;
  const rnd = seeded(2026);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const now = Date.now();
  const weights = ['delegate', 'delegate', 'delegate', 'delegate', 'startup', 'startup', 'collaboration', 'panel'];
  const counters = {};
  sampleCache = Array.from({ length: 84 }, () => {
    const type = pick(weights);
    counters[type] = (counters[type] || 0) + 1;
    const first = pick(FIRST);
    const last = pick(LAST);
    const ageDays = Math.pow(rnd(), 1.4) * 20;
    const r = rnd();
    const status = ageDays < 3 ? 'pending' : r < 0.62 ? 'approved' : r < 0.8 ? 'declined' : 'pending';
    return {
      id: `SAMPLE-${CODES[type]}-${String(counters[type]).padStart(4, '0')}`,
      type,
      name: `${first} ${last}`,
      email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + '@example.com',
      organisation: pick(ORGS),
      country: pick(COUNTRIES),
      detail: pick(DETAILS[type]),
      sector: pick(SECTORS),
      submittedAt: new Date(now - ageDays * 86400000).toISOString(),
      status,
      decidedAt: status === 'pending' ? null : new Date(now - ageDays * 86400000 * 0.6).toISOString(),
      source: 'sample',
    };
  });
  return sampleCache;
}

let queryCache = null;
export function sampleQueries() {
  if (queryCache) return queryCache;
  const rnd = seeded(77);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const now = Date.now();
  const sampleTopics = [
    { cat: 'Startup Showcase & Pavilion', dept: 'Startups & Innovation Desk', sub: 'Startup Pavilion allocation and presentation schedule' },
    { cat: 'B2B Matchmaking & Deal Rooms', dept: 'Bilateral Trade Directorate', sub: 'Private bilateral meeting slot with Saudi delegation' },
    { cat: 'Exhibition Stalls & Pavilions', dept: 'Exhibition & Space Operations', sub: 'Custom stall fabrication and AV rental options' },
    { cat: 'Diplomatic Protocol & Visas', dept: 'IACCIA Protocol Office', sub: 'Urgent Visa Support Letter for ministerial delegation' },
    { cat: 'Programme & Keynotes', dept: 'Summit Content & Speaker Bureau', sub: 'Plenary keynote timing and speaker bio update' },
    { cat: 'Invoices, GST & Accreditations', dept: 'Finance & Accounts Secretariat', sub: 'GST invoice request and corporate pass receipt' },
    { cat: 'General Conclave Inquiry', dept: 'General Information Bureau', sub: 'Palash Hall access and Yashobhoomi parking badges' },
  ];
  const statuses = ['received', 'in-progress', 'answered', 'closed'];

  queryCache = Array.from({ length: 32 }, (_, i) => {
    const topic = pick(sampleTopics);
    const first = pick(FIRST);
    const last = pick(LAST);
    const ageDays = Math.pow(rnd(), 1.3) * 12;
    const isUrgent = rnd() < 0.28;
    const status = pick(statuses);
    const ref = `SAMPLE-QRY-${String(i + 1).padStart(4, '0')}`;
    return {
      id: ref,
      ref,
      type: 'query',
      name: `${first} ${last}`,
      fullName: `${first} ${last}`,
      email: `${first}.${last}`.toLowerCase().replace(/[^a-z.]/g, '') + '@example.com',
      phone: `+91 98${Math.floor(10000000 + rnd() * 90000000)}`,
      organisation: pick(ORGS),
      organization: pick(ORGS),
      country: pick(COUNTRIES),
      category: topic.cat,
      dept: topic.dept,
      subject: topic.sub,
      message: `Inquiry regarding ${topic.sub.toLowerCase()}. We need clarification on participation guidelines, pass limits, and schedule for the upcoming conclave at Yashobhoomi.`,
      urgent: isUrgent,
      flagged: isUrgent && rnd() < 0.6,
      status,
      submittedAt: new Date(now - ageDays * 86400000).toISOString(),
      decidedAt: status === 'answered' || status === 'closed' ? new Date(now - ageDays * 86400000 * 0.4).toISOString() : null,
      source: 'sample',
    };
  });
  return queryCache;
}

let consentsCache = null;
export function sampleTermsConsents() {
  if (consentsCache) return consentsCache;
  const now = Date.now();
  consentsCache = [
    {
      id: 'BMF.BC-TNC-00001',
      uid: 'sample-usr-1',
      userName: 'Tariq Al-Maktoum',
      userEmail: 'tariq.maktoum@dubaiinvest.ae',
      decision: 'agreed',
      portal: 'post-login',
      portalTitle: 'Post-Login Account Activation',
      timestamp: new Date(now - 18 * 60 * 1000).toISOString(),
      userAgent: 'Chrome 128.0 (Windows 11)',
      complianceDoc: 'Conclave Protocol & CEPA v2.6',
      note: 'Verified agreement upon Google authentication.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00002',
      uid: 'sample-usr-2',
      userName: 'Ananya Deshmukh',
      userEmail: 'ananya.d@finvedic.in',
      decision: 'agreed',
      portal: 'startup',
      portalTitle: 'Startup Showcase Pavilion (#startup)',
      timestamp: new Date(now - 45 * 60 * 1000).toISOString(),
      userAgent: 'Safari 17.5 (macOS)',
      complianceDoc: 'Innovation Directorate Terms & IP Non-Assertion',
      note: 'Agreed to ₹5,000 + GST 2-year accreditation fee rules.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00003',
      uid: 'sample-usr-3',
      userName: 'Faisal Bin Khalid',
      userEmail: 'khalid@riyadhcap.sa',
      decision: 'agreed',
      portal: 'register',
      portalTitle: 'Delegate & Event Pass Accreditation (#register)',
      timestamp: new Date(now - 2 * 3600 * 1000).toISOString(),
      userAgent: 'Edge 127.0 (Windows 11)',
      complianceDoc: 'Diplomatic Protection & Sovereign Pass Rules',
      note: 'Requested ministerial deal room access credentials.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00004',
      uid: 'sample-usr-4',
      userName: 'Vikramaditya Oberoi',
      userEmail: 'v.oberoi@globaltech.sg',
      decision: 'disagreed',
      portal: 'post-login',
      portalTitle: 'Post-Login Account Activation',
      timestamp: new Date(now - 3.5 * 3600 * 1000).toISOString(),
      userAgent: 'Safari 17.4 (iPhone iOS 17.5)',
      complianceDoc: 'Conclave Protocol & CEPA v2.6',
      note: 'Declined closed-door sovereign recording restrictions.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00005',
      uid: 'sample-usr-5',
      userName: 'Noura Al-Sayed',
      userEmail: 'noura@abudhabichamber.ae',
      decision: 'agreed',
      portal: 'collaborate',
      portalTitle: 'Summit Collaboration & Directorate (#collaborate)',
      timestamp: new Date(now - 5 * 3600 * 1000).toISOString(),
      userAgent: 'Chrome 128.0 (Windows 10)',
      complianceDoc: 'Institutional Bilateral Agreement Framework',
      note: 'Institutional MoU signing vetted with IACCIA.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00006',
      uid: 'sample-usr-6',
      userName: 'Rohan Mehra',
      userEmail: 'rohan.mehra@solarenergy.in',
      decision: 'agreed',
      portal: 'exhibition',
      portalTitle: 'Exhibition Spaceworks Policy (#exhibition)',
      timestamp: new Date(now - 8 * 3600 * 1000).toISOString(),
      userAgent: 'Firefox 128.0 (Linux)',
      complianceDoc: 'Yashobhoomi IICC Class-A Fire & Operations Policy',
      note: 'Adhered to 3.5m booth height restrictions.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00007',
      uid: 'sample-usr-7',
      userName: 'Fatima Al-Zahra',
      userEmail: 'fatima@qatarfund.qa',
      decision: 'agreed',
      portal: 'post-login',
      portalTitle: 'Post-Login Account Activation',
      timestamp: new Date(now - 14 * 3600 * 1000).toISOString(),
      userAgent: 'Chrome 127.0 (macOS)',
      complianceDoc: 'Conclave Protocol & CEPA v2.6',
      note: 'Sovereign Observer pass consent confirmed.',
      source: 'sample',
    },
    {
      id: 'BMF.BC-TNC-00008',
      uid: 'sample-usr-8',
      userName: 'Suresh Nambiar',
      userEmail: 'snambiar@keralafintech.org',
      decision: 'disagreed',
      portal: 'startup',
      portalTitle: 'Startup Showcase Pavilion (#startup)',
      timestamp: new Date(now - 20 * 3600 * 1000).toISOString(),
      userAgent: 'Chrome 126.0 (Windows 10)',
      complianceDoc: 'Innovation Directorate Terms & IP Non-Assertion',
      note: 'Disagreed with accreditation realization clause.',
      source: 'sample',
    },
  ];
  return consentsCache;
}
