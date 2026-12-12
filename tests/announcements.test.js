// node --test tests/announcements.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANNOUNCEMENT_PORTALS,
  DEFAULT_PORTAL_ANNOUNCEMENTS,
  mergePortalAnnouncements,
  normalizeAnnouncementRecord,
  priorityBadgeCls,
} from '../src/data/announcements.js';

test('defines all 3 required announcement portals: AIMF, DPIIT, and Startups', () => {
  assert.deepEqual(
    ANNOUNCEMENT_PORTALS.map((p) => p.id),
    ['aimf', 'dpiit', 'startups'],
  );
  assert.deepEqual(
    ANNOUNCEMENT_PORTALS.map((p) => p.label),
    ['AIMF', 'DPIIT', 'Startups'],
  );
});

test('mergePortalAnnouncements filters accurately across AIMF, DPIIT, and Startups', () => {
  const custom = [
    {
      id: 'custom-1',
      title: 'Joint AIMF & DPIIT Innovation Briefing',
      summary: 'Mandatory briefing for AIMF and DPIIT founders.',
      portals: ['aimf', 'dpiit'],
      priority: 'Urgent Update',
      published: true,
      showOnHome: true,
      pinned: true,
      createdAt: '2026-12-12T10:00:00.000Z',
    },
    {
      id: 'custom-2',
      title: 'Startups Hall 4 Load-In Schedule',
      summary: 'Booth load-in opens at 09:00 IST.',
      portals: ['startups'],
      priority: 'High Priority',
      published: true,
      showOnHome: false,
      pinned: false,
      createdAt: '2026-12-12T09:00:00.000Z',
    },
  ];

  const aimfList = mergePortalAnnouncements(custom, { portal: 'aimf' });
  assert.equal(aimfList[0].id, 'custom-1');
  assert.equal(aimfList.some((a) => a.id === 'custom-2'), false);

  const dpiitList = mergePortalAnnouncements(custom, { portal: 'dpiit' });
  assert.equal(dpiitList[0].id, 'custom-1');
  assert.equal(dpiitList.some((a) => a.id === 'custom-2'), false);

  const startupsList = mergePortalAnnouncements(custom, { portal: 'startups' });
  assert.equal(startupsList[0].id, 'custom-2');
  assert.equal(startupsList.some((a) => a.id === 'custom-1'), false);

  const homeList = mergePortalAnnouncements(custom, { homeOnly: true });
  assert.equal(homeList.length, 1);
  assert.equal(homeList[0].id, 'custom-1');
  assert.equal(homeList.some((a) => a.id === 'custom-2'), false);
  assert.deepEqual(mergePortalAnnouncements([], { homeOnly: true }), []);
});

test('drafts and archived default notices are hidden from public views and visible to admin when requested', () => {
  const live = [
    {
      id: 'draft-1',
      title: 'Unpublished Draft',
      summary: 'Pending review',
      portals: ['aimf'],
      published: false,
      createdAt: '2026-12-12T12:00:00.000Z',
    },
    {
      id: 'ann-aimf-1',
      title: 'AIMF Pavilion: Booth Allocation & Showcase Manual Released',
      summary: 'Archived notice',
      portals: ['aimf'],
      published: true,
      archived: true,
      createdAt: '2026-11-25T10:00:00.000Z',
    },
  ];

  const publicAimf = mergePortalAnnouncements(live, { portal: 'aimf' });
  assert.equal(publicAimf.some((a) => a.id === 'draft-1'), false);
  assert.equal(publicAimf.some((a) => a.id === 'ann-aimf-1'), false);

  const adminAll = mergePortalAnnouncements(live, {
    portal: 'aimf',
    includeDrafts: true,
    includeArchived: true,
  });
  assert.equal(adminAll.some((a) => a.id === 'draft-1'), true);
  assert.equal(adminAll.some((a) => a.id === 'ann-aimf-1' && a.archived), true);
});

test('editing a default announcement overrides it cleanly and preserves priority styling', () => {
  const edited = [
    {
      ...DEFAULT_PORTAL_ANNOUNCEMENTS.find((a) => a.id === 'ann-dpiit-1'),
      title: 'Updated DPIIT Booth Schedule',
      priority: 'Urgent Update',
      pinned: true,
      updatedAt: '2026-12-12T11:00:00.000Z',
    },
  ];

  const dpiit = mergePortalAnnouncements(edited, { portal: 'dpiit' });
  assert.equal(dpiit[0].id, 'ann-dpiit-1');
  assert.equal(dpiit[0].title, 'Updated DPIIT Booth Schedule');
  assert.match(dpiit[0].badgeCls, /#D03B3B/);
  assert.match(priorityBadgeCls('Featured Opportunity'), /gold-foil/);

  const norm = normalizeAnnouncementRecord({ id: 'x', title: 'T', summary: 'S', portals: ['unknown'] });
  assert.deepEqual(norm.portals, ['startups']);
});
