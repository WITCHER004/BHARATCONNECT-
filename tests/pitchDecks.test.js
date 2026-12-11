// node --test tests/pitchDecks.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ACCEPTED_FORMATS,
  PITCH_PORTALS,
  filterPitchForms,
  formatFileSize,
  getPitchStatusMeta,
  normalizeAcceptedFormats,
  normalizePitchFormRecord,
  splitBase64IntoChunks,
  validatePitchFile,
} from '../src/data/pitchDecks.js';

test('defines all 3 pitch portals: AIMF, DPIIT, and Startups', () => {
  assert.deepEqual(PITCH_PORTALS.map((p) => p.id), ['aimf', 'dpiit', 'startups']);
});

test('normalizeAcceptedFormats validates allowed presentation extensions and defaults cleanly', () => {
  assert.deepEqual(normalizeAcceptedFormats([]), DEFAULT_ACCEPTED_FORMATS);
  assert.deepEqual(normalizeAcceptedFormats(['PDF', '.pptx', '.exe', 'key']), ['.pdf', '.pptx', '.key']);
});

test('validatePitchFile enforces format and size bounds accurately', () => {
  const goodPdf = { name: 'Bharat_Connect_Deck.pdf', size: 2.5 * 1024 * 1024 };
  assert.equal(validatePitchFile(goodPdf, ['.pdf', '.ppt', '.pptx'], 10).ok, true);

  const goodPptx = { name: 'Investor_Pitch.PPTX', size: 850 * 1024 };
  const resPptx = validatePitchFile(goodPptx, ['.pdf', '.ppt', '.pptx'], 5);
  assert.equal(resPptx.ok, true);
  assert.equal(resPptx.ext, '.pptx');

  const wrongExt = validatePitchFile({ name: 'notes.docx', size: 1024 }, ['.pdf', '.ppt', '.pptx'], 10);
  assert.equal(wrongExt.ok, false);
  assert.match(wrongExt.error, /Unsupported file format/);

  const tooLarge = validatePitchFile({ name: 'heavy.pdf', size: 12 * 1024 * 1024 }, ['.pdf'], 10);
  assert.equal(tooLarge.ok, false);
  assert.match(tooLarge.error, /exceeds the 10 MB limit/);

  const empty = validatePitchFile({ name: 'empty.pdf', size: 0 }, ['.pdf'], 10);
  assert.equal(empty.ok, false);
});

test('splitBase64IntoChunks stays safely within per-chunk limits and round-trips cleanly', () => {
  const payload = 'A'.repeat(2500) + 'B'.repeat(2500);
  const chunks = splitBase64IntoChunks(payload, 1500);
  assert.equal(chunks.length, 4);
  assert.equal(chunks.join(''), payload);
  assert.ok(chunks.every((c) => c.length <= 1500));
});

test('filterPitchForms shows pushed live forms only to matching portals and hides paused/archived by default', () => {
  const forms = [
    {
      id: 'BC-PITCH-1',
      title: 'AIMF & DPIIT Finale Deck',
      portals: ['aimf', 'dpiit'],
      acceptedFormats: ['.pdf', '.pptx'],
      published: true,
      updatedAt: '2026-12-12T10:00:00.000Z',
    },
    {
      id: 'BC-PITCH-2',
      title: 'Startups Draft Deck',
      portals: ['startups'],
      published: false,
      updatedAt: '2026-12-12T11:00:00.000Z',
    },
    {
      id: 'BC-PITCH-3',
      title: 'Startups Live Deck',
      portals: ['startups'],
      published: true,
      updatedAt: '2026-12-12T09:00:00.000Z',
    },
  ];

  const aimf = filterPitchForms(forms, { portal: 'aimf' });
  assert.deepEqual(aimf.map((f) => f.id), ['BC-PITCH-1']);

  const dpiit = filterPitchForms(forms, { portal: 'dpiit' });
  assert.deepEqual(dpiit.map((f) => f.id), ['BC-PITCH-1']);

  const startupsLive = filterPitchForms(forms, { portal: 'startups' });
  assert.deepEqual(startupsLive.map((f) => f.id), ['BC-PITCH-3']);

  const startupsAll = filterPitchForms(forms, { portal: 'startups', includePaused: true });
  assert.equal(startupsAll.length, 2);

  assert.equal(normalizePitchFormRecord({ title: 'X', portals: ['bad'] }).portals[0], 'startups');
  assert.equal(formatFileSize(1536), '1.5 KB');
  assert.equal(getPitchStatusMeta('shortlisted').label, 'Shortlisted');
});
