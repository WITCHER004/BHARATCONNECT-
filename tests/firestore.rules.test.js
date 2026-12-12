/*
  Tests for firestore.rules against the Firestore emulator.

  One-time setup (needs Java 11+ for the emulator):
    npm i -D firebase-tools @firebase/rules-unit-testing
  Run:
    npx firebase emulators:exec --only firestore --project demo-bharatconnect "node --test tests/"
*/
import { readFileSync } from 'node:fs';
import { test, before, after, beforeEach } from 'node:test';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import {
  doc, setDoc, getDoc, updateDoc, deleteDoc, collection, addDoc, getDocs, query, where, serverTimestamp, writeBatch,
} from 'firebase/firestore';

let env;
const google = (uid, email = `${uid}@example.com`) => ({ email, email_verified: true, firebase: { sign_in_provider: 'google.com' } });
const asUser = (uid = 'alice') => env.authenticatedContext(uid, google(uid)).firestore();
const asAnon = (uid = 'anon1') => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const asAdmin = () => env.authenticatedContext('admin1', google('admin1', 'Boss@Example.com')).firestore();
const asNobody = () => env.unauthenticatedContext().firestore();

const seed = (path, data) => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), path), data));

// what the site does: move the counter and write the record under the new number, together
function submit(db, coll, code, n, data) {
  const ref = `BMF.BC-${code}-${String(n).padStart(5, '0')}`;
  const b = writeBatch(db);
  b.set(doc(db, 'counters', code), { n });
  b.set(doc(db, coll, ref), { ...data, ref, submittedAt: serverTimestamp() });
  return b.commit();
}
const delegate = (uid = 'alice', extra = {}) => ({
  type: 'delegate', uid, status: 'pending', name: 'Alice Rao', email: 'alice@example.com',
  organisation: 'Example Co', country: 'India', detail: 'Corporate Delegate', b2b: true,
  details: { fullName: 'Alice Rao', role: 'Corporate Delegate' }, ...extra,
});

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-bharatconnect',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed('admins/boss@example.com', {});
});

test('a visitor registers under the next reference number', async () => {
  await assertSucceeds(submit(asUser(), 'registrations', 'DGO', 1, delegate()));
  await assertSucceeds(submit(asUser(), 'registrations', 'DGO', 2, delegate()));
});

test('references cannot be skipped, reused or mismatched', async () => {
  await assertFails(submit(asUser(), 'registrations', 'DGO', 5, delegate()));            // skips ahead
  await assertSucceeds(submit(asUser(), 'registrations', 'DGO', 1, delegate()));
  await assertFails(submit(asUser(), 'registrations', 'DGO', 1, delegate()));            // reuses 00001
  await assertFails(submit(asUser(), 'registrations', 'SEO', 1, delegate()));            // delegate under a startup code
  await assertFails(setDoc(doc(asUser(), 'registrations/BMF.BC-DGO-00002'), { ...delegate(), ref: 'BMF.BC-DGO-00002', submittedAt: serverTimestamp() })); // no counter move
});

test('registrations are refused when faked or malformed', async () => {
  const db = asUser();
  await assertFails(submit(asNobody(), 'registrations', 'DGO', 1, delegate()));         // not signed in
  await assertFails(submit(db, 'registrations', 'DGO', 1, delegate('bob')));            // posing as someone else
  await assertFails(submit(db, 'registrations', 'DGO', 1, delegate('alice', { status: 'approved' })));
  await assertFails(submit(db, 'registrations', 'DGO', 1, delegate('alice', { isAdmin: true })));
  await assertFails(submit(db, 'registrations', 'DGO', 1, delegate('alice', { email: 'nope' })));
  await assertFails(submit(asAnon(), 'registrations', 'SEO', 1, { ...delegate('anon1'), type: 'startup' })); // startup needs an account
});

test('anonymous visitors can send an inquiry but not register', async () => {
  await assertFails(submit(asAnon(), 'registrations', 'CBC', 1, {
    type: 'collaboration', uid: 'anon1', status: 'pending', name: 'Omar', email: 'omar@example.com',
    details: { orgName: 'Gulf Co', track: 'country-pavilion' },
  }));
  await assertSucceeds(submit(asAnon(), 'queries', 'QRY', 1, {
    uid: 'anon1', status: 'received', fullName: 'Omar', email: 'omar@example.com', message: 'Visa letter?', urgent: false,
  }));
});

test('visitors read only their own records; admins read everything', async () => {
  await seed('registrations/BMF.BC-DGO-00001', { ...delegate('alice'), submittedAt: new Date() });
  await seed('registrations/BMF.BC-DGO-00002', { ...delegate('bob'), submittedAt: new Date() });
  await assertSucceeds(getDoc(doc(asUser('alice'), 'registrations/BMF.BC-DGO-00001')));
  await assertFails(getDoc(doc(asUser('alice'), 'registrations/BMF.BC-DGO-00002')));
  await assertSucceeds(getDocs(query(collection(asUser('alice'), 'registrations'), where('uid', '==', 'alice'))));
  await assertFails(getDocs(collection(asUser('alice'), 'registrations')));
  await assertSucceeds(getDocs(collection(asAdmin(), 'registrations')));
  await assertFails(getDocs(collection(asUser('alice'), 'logins')));
  await assertSucceeds(getDocs(collection(asAdmin(), 'logins')));
});

test('only admins approve or decline, and only the decision fields change', async () => {
  await seed('registrations/BMF.BC-DGO-00001', { ...delegate('alice'), submittedAt: new Date() });
  const decision = { status: 'approved', note: '', decidedAt: serverTimestamp() };
  await assertFails(updateDoc(doc(asUser('alice'), 'registrations/BMF.BC-DGO-00001'), { ...decision, decidedBy: 'alice' }));
  await assertFails(updateDoc(doc(asAdmin(), 'registrations/BMF.BC-DGO-00001'), { ...decision, decidedBy: 'admin1', email: 'x@example.com' }));
  await assertSucceeds(updateDoc(doc(asAdmin(), 'registrations/BMF.BC-DGO-00001'), { ...decision, decidedBy: 'admin1' }));
  await assertSucceeds(updateDoc(doc(asAdmin(), 'registrations/BMF.BC-DGO-00001'), { flagged: true, flaggedAt: serverTimestamp(), flaggedBy: 'boss@example.com' }));
  await assertFails(updateDoc(doc(asUser('alice'), 'registrations/BMF.BC-DGO-00001'), { flagged: true, flaggedAt: serverTimestamp(), flaggedBy: 'alice' }));
  await assertFails(deleteDoc(doc(asUser('alice'), 'registrations/BMF.BC-DGO-00001')));
});

test('consents: visitors log own consent, only admins read or delete', async () => {
  const consent = {
    id: 'BMF.BC-TNC-00009', uid: 'alice', userName: 'Alice', userEmail: 'alice@example.com',
    decision: 'agreed', portal: 'post-login', portalTitle: 'Registration Terms',
    timestamp: '2026-12-03T08:00:00.000Z', userAgent: 'test', complianceDoc: 'Conclave Protocol',
    note: '', source: 'live', at: serverTimestamp(),
  };
  await assertSucceeds(addDoc(collection(asUser('alice'), 'consents'), consent));
  await assertFails(addDoc(collection(asUser('alice'), 'consents'), { ...consent, uid: 'bob' }));
  await assertFails(getDocs(collection(asUser('alice'), 'consents')));
  await assertSucceeds(getDocs(collection(asAdmin(), 'consents')));
});

test('admin list: you can check yourself, nobody can edit it', async () => {
  await assertSucceeds(getDoc(doc(asAdmin(), 'admins/boss@example.com')));
  await assertFails(getDoc(doc(asUser('alice'), 'admins/boss@example.com')));
  await assertFails(setDoc(doc(asUser('alice'), 'admins/alice@example.com'), {}));
});

test('sign-in log: own entry only', async () => {
  const entry = { uid: 'alice', action: 'sign-in', name: 'Alice', email: 'alice@example.com', method: 'Google', at: serverTimestamp() };
  await assertSucceeds(addDoc(collection(asUser('alice'), 'logins'), entry));
  await assertFails(addDoc(collection(asUser('alice'), 'logins'), { ...entry, email: 'bob@example.com' }));
  await assertFails(addDoc(collection(asAnon(), 'logins'), { ...entry, uid: 'anon1' }));
});

test('startup directory: public read, admin-only write, public fields only', async () => {
  const card = { name: 'Test Brand', sectors: ['Clean Energy'], stage: 'MVP', website: 'https://example.com', pitch: 'Short pitch' };
  await assertFails(setDoc(doc(asUser(), 'startupDirectory/s1'), card));
  await assertFails(setDoc(doc(asAdmin(), 'startupDirectory/s1'), { ...card, email: 'founder@example.com' }));
  await assertFails(setDoc(doc(asAdmin(), 'startupDirectory/s1'), { ...card, website: 'javascript:alert(1)' }));
  await assertSucceeds(setDoc(doc(asAdmin(), 'startupDirectory/s1'), card));
  await assertSucceeds(getDoc(doc(asNobody(), 'startupDirectory/s1')));
});

test('dpiit startup program registration uses BC.DPIIT-00001 ref and requires account', async () => {
  const ref = 'BC.DPIIT-00001';
  const payload = {
    type: 'dpiit', uid: 'alice', status: 'pending', name: 'Alice Rao', email: 'alice@example.com',
    organisation: 'DPIIT Labs', country: 'India', detail: 'DPIIT Startup Program', payment: 'Complimentary (₹0)',
    ref, submittedAt: serverTimestamp(),
  };
  const b = writeBatch(asUser('alice'));
  b.set(doc(asUser('alice'), 'counters', 'DPIIT'), { n: 1 });
  b.set(doc(asUser('alice'), 'registrations', ref), payload);
  await assertSucceeds(b.commit());

  const bAnon = writeBatch(asAnon('anon1'));
  bAnon.set(doc(asAnon('anon1'), 'counters', 'DPIIT'), { n: 2 });
  bAnon.set(doc(asAnon('anon1'), 'registrations', 'BC.DPIIT-00002'), { ...payload, uid: 'anon1', ref: 'BC.DPIIT-00002' });
  await assertFails(bAnon.commit());
});

test('announcements: public reads published only, admins manage AIMF/DPIIT/Startups announcements', async () => {
  const ann = {
    id: 'BC-ANN-1',
    title: 'AIMF & DPIIT Briefing',
    summary: 'All accredited founders report at 09:00 IST.',
    details: '',
    category: 'Protocol & VIP',
    priority: 'High Priority',
    dateLabel: '12 Dec 2026',
    portals: ['aimf', 'dpiit', 'startups'],
    showOnHome: true,
    pinned: true,
    published: true,
    archived: false,
    actionText: '',
    actionTab: '',
    actionUrl: '',
    createdBy: 'boss@example.com',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await assertFails(setDoc(doc(asUser('alice'), 'announcements/BC-ANN-1'), ann));
  await assertFails(setDoc(doc(asAdmin(), 'announcements/BC-ANN-BAD'), { ...ann, portals: ['invalid-portal'] }));
  await assertSucceeds(setDoc(doc(asAdmin(), 'announcements/BC-ANN-1'), ann));

  await assertSucceeds(setDoc(doc(asAdmin(), 'announcements/BC-ANN-DRAFT'), {
    ...ann,
    id: 'BC-ANN-DRAFT',
    published: false,
  }));

  await assertSucceeds(getDocs(query(collection(asNobody(), 'announcements'), where('published', '==', true))));
  await assertFails(getDoc(doc(asNobody(), 'announcements/BC-ANN-DRAFT')));
  await assertSucceeds(getDocs(collection(asAdmin(), 'announcements')));
});

test('pitchForms: public reads published only, admins manage AIMF/DPIIT/Startups forms', async () => {
  const form = {
    id: 'BC-PF-1',
    title: 'Grand Finale Pitch Deck Submission',
    description: 'Upload your investor pitch presentation for the Bilateral Deal Room.',
    portals: ['aimf', 'dpiit', 'startups'],
    acceptedFormats: ['.pdf', '.ppt', '.pptx'],
    maxFileSizeMb: 10,
    deadline: '15 Dec 2026',
    promptLabel: 'One-line traction & raise summary',
    requirePrompt: true,
    allowExternalUrl: true,
    published: true,
    archived: false,
    createdBy: 'boss@example.com',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await assertFails(setDoc(doc(asUser('alice'), 'pitchForms/BC-PF-1'), form));
  await assertFails(setDoc(doc(asAdmin(), 'pitchForms/BC-PF-BAD1'), { ...form, portals: ['invalid-portal'] }));
  await assertFails(setDoc(doc(asAdmin(), 'pitchForms/BC-PF-BAD2'), { ...form, maxFileSizeMb: 25 }));
  await assertFails(setDoc(doc(asAdmin(), 'pitchForms/BC-PF-BAD3'), { ...form, acceptedFormats: [] }));
  await assertFails(setDoc(doc(asAdmin(), 'pitchForms/BC-PF-BAD4'), { ...form, extraField: 'nope' }));
  await assertSucceeds(setDoc(doc(asAdmin(), 'pitchForms/BC-PF-1'), form));

  await assertSucceeds(setDoc(doc(asAdmin(), 'pitchForms/BC-PF-DRAFT'), {
    ...form,
    id: 'BC-PF-DRAFT',
    published: false,
  }));

  await assertSucceeds(getDocs(query(collection(asNobody(), 'pitchForms'), where('published', '==', true))));
  await assertFails(getDoc(doc(asNobody(), 'pitchForms/BC-PF-DRAFT')));
  await assertSucceeds(getDocs(collection(asAdmin(), 'pitchForms')));

  // Admin update must preserve createdAt and set updatedAt to serverTimestamp
  await assertFails(updateDoc(doc(asAdmin(), 'pitchForms/BC-PF-1'), {
    title: 'Updated Title',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(asAdmin(), 'pitchForms/BC-PF-1'), {
    title: 'Updated Grand Finale Pitch Deck',
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(asUser('alice'), 'pitchForms/BC-PF-1'), {
    title: 'Hijacked',
    updatedAt: serverTimestamp(),
  }));
  await assertFails(deleteDoc(doc(asUser('alice'), 'pitchForms/BC-PF-1')));
  await assertSucceeds(deleteDoc(doc(asAdmin(), 'pitchForms/BC-PF-DRAFT')));
});

test('pitchSubmissions: founders submit own decks, read own records, only admins review/update', async () => {
  const baseSub = {
    id: 'SUB-001',
    formId: 'BC-PF-1',
    formTitle: 'Grand Finale Pitch Deck Submission',
    portal: 'startups',
    uid: 'alice',
    name: 'Alice Rao',
    email: 'alice@example.com',
    accountEmail: 'alice@example.com',
    phone: '+91 9876543210',
    organisation: 'Example Tech Pvt Ltd',
    regId: 'BMF.BC-SEO-00001',
    fileName: 'alice-deck.pdf',
    fileExt: '.pdf',
    mimeType: 'application/pdf',
    fileSize: 2048000,
    chunkCount: 3,
    externalUrl: '',
    summary: 'Cross-border clean-tech platform.',
    status: 'submitted',
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  // Unauthenticated, spoofing, invalid status, bad URL, oversized, or missing payload are denied
  await assertFails(setDoc(doc(asNobody(), 'pitchSubmissions/SUB-001'), baseSub));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, uid: 'bob' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, id: 'SUB-OTHER' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, status: 'approved' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, portal: 'other' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, fileSize: 20000000 }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, chunkCount: 41 }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, chunkCount: 0, externalUrl: '' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, chunkCount: 0, externalUrl: 'javascript:alert(1)' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), { ...baseSub, extraField: 'bad' }));

  // Valid chunked submission succeeds
  await assertSucceeds(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), baseSub));

  // Valid external-URL-only submission (with chunkCount omitted) succeeds
  await assertSucceeds(setDoc(doc(asUser('bob'), 'pitchSubmissions/SUB-002'), {
    id: 'SUB-002',
    formId: 'BC-PF-1',
    portal: 'aimf',
    uid: 'bob',
    name: 'Bob Nair',
    email: 'bob@example.com',
    externalUrl: 'https://drive.google.com/file/d/123/view',
    status: 'submitted',
    submittedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));

  // Read isolation: owner reads own, cannot read others; admin reads all
  await assertSucceeds(getDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001')));
  await assertFails(getDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-002')));
  await assertSucceeds(getDocs(query(collection(asUser('alice'), 'pitchSubmissions'), where('uid', '==', 'alice'))));
  await assertFails(getDocs(collection(asUser('alice'), 'pitchSubmissions')));
  await assertSucceeds(getDocs(collection(asAdmin(), 'pitchSubmissions')));

  // Updates: only admin can update, and only review fields can change
  await assertFails(updateDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001'), {
    status: 'approved',
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(asAdmin(), 'pitchSubmissions/SUB-001'), {
    status: 'approved',
    email: 'tampered@example.com',
    updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(asAdmin(), 'pitchSubmissions/SUB-001'), {
    status: 'invalid-status',
    updatedAt: serverTimestamp(),
  }));
  await assertSucceeds(updateDoc(doc(asAdmin(), 'pitchSubmissions/SUB-001'), {
    status: 'shortlisted',
    adminNote: 'Strong traction metrics; scheduled for jury review.',
    decidedBy: 'boss@example.com',
    decidedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));

  // Delete: only admin
  await assertFails(deleteDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001')));
  await assertSucceeds(deleteDoc(doc(asAdmin(), 'pitchSubmissions/SUB-002')));
});

test('pitchSubmissions chunks: owner creates & reads own chunks, immutable after create, admin reads & deletes', async () => {
  const chunk = {
    uid: 'alice',
    submissionId: 'SUB-001',
    index: 0,
    data: 'JVBERi0xLjQKJcOkw7zDtsOfCjIgMCBvYmoK',
  };

  await assertFails(setDoc(doc(asNobody(), 'pitchSubmissions/SUB-001/chunks/0'), chunk));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { ...chunk, uid: 'bob' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { ...chunk, submissionId: 'SUB-999' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { ...chunk, index: -1 }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { ...chunk, index: 40 }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { ...chunk, data: '' }));
  await assertFails(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { ...chunk, extra: true }));

  await assertSucceeds(setDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), chunk));

  await assertSucceeds(getDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0')));
  await assertFails(getDoc(doc(asUser('bob'), 'pitchSubmissions/SUB-001/chunks/0')));
  await assertSucceeds(getDoc(doc(asAdmin(), 'pitchSubmissions/SUB-001/chunks/0')));

  // Chunks are immutable; only admins can delete
  await assertFails(updateDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0'), { data: 'dGFtcGVyZWQ=' }));
  await assertFails(updateDoc(doc(asAdmin(), 'pitchSubmissions/SUB-001/chunks/0'), { data: 'dGFtcGVyZWQ=' }));
  await assertFails(deleteDoc(doc(asUser('alice'), 'pitchSubmissions/SUB-001/chunks/0')));
  await assertSucceeds(deleteDoc(doc(asAdmin(), 'pitchSubmissions/SUB-001/chunks/0')));
});

test('admins can seed pre-registered startups so all admins share live updates', async () => {
  const seeded = {
    ref: 'BMF.BC-SU0001',
    type: 'startup',
    uid: 'seeded-admin',
    status: 'approved',
    submittedAt: serverTimestamp(),
    decidedAt: serverTimestamp(),
    decidedBy: 'admin1',
    note: '',
    flagged: false,
    flaggedAt: null,
    flaggedBy: '',
    accountEmail: '',
    name: 'Mr. Vikram Khanna',
    email: '',
    organisation: 'Veda Cloud.AI',
    country: 'India',
    detail: 'Deep Tech',
    sector: 'Deep Tech',
    website: 'https://vedacloud.ai',
    profile: { brand: 'Veda Cloud.AI', sectors: ['Deep Tech'], stage: '', website: 'https://vedacloud.ai', pitch: '' },
    details: { registrationId: 'BMF.BC-SU0001', startupName: 'Veda Cloud.AI' },
  };
  await assertFails(setDoc(doc(asUser('alice'), 'registrations/BMF.BC-SU0001'), seeded));
  await assertSucceeds(setDoc(doc(asAdmin(), 'registrations/BMF.BC-SU0001'), seeded));
  await assertSucceeds(setDoc(doc(asAdmin(), 'counters/SU_SEEDED'), { n: 1 }));
  await assertFails(setDoc(doc(asUser('alice'), 'counters/SU_SEEDED'), { n: 1 }));
});
