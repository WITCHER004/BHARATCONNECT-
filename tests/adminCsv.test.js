// node --test tests/adminCsv.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_REG_CSV_COLS,
  PORTAL_CSV_COLS,
  getEmailValue,
  getPhoneValue,
  toAllRegistrationsCsv,
  toPortalRegistrationsCsv,
} from '../src/data/adminCsv.js';

test('portal CSV columns include email and phone across AIMF, Startups, DPIIT, and Delegates', () => {
  assert.ok(PORTAL_CSV_COLS.includes('email'));
  assert.ok(PORTAL_CSV_COLS.includes('phone'));
  assert.ok(ALL_REG_CSV_COLS.includes('email'));
  assert.ok(ALL_REG_CSV_COLS.includes('phone'));
});

test('toPortalRegistrationsCsv exports email and phone accurately including fallbacks', () => {
  const rows = [
    {
      id: 'BC.AIMF-00001',
      status: 'approved',
      name: 'Aarav Mehta',
      email: 'aarav@startup.in',
      phone: '+91 98765 43210',
      organisation: 'Mehta Robotics',
      country: 'India',
      sector: 'Deeptech',
      website: 'https://mehtarobotics.in',
    },
    {
      id: 'BMF.BC-DGO-00012',
      status: 'pending',
      name: 'Layla Al-Harbi',
      accountEmail: 'layla@riyadhfund.sa',
      details: { Phone: '+966 55 123 4567' },
      organisation: 'Riyadh Sovereign Desk',
      country: 'Saudi Arabia',
    },
  ];

  const csv = toPortalRegistrationsCsv(rows);
  const lines = csv.split('\n');
  assert.equal(lines[0], PORTAL_CSV_COLS.join(','));
  assert.match(lines[1], /"aarav@startup\.in"/);
  assert.match(lines[1], /"\+91 98765 43210"/);
  assert.match(lines[2], /"layla@riyadhfund\.sa"/);
  assert.match(lines[2], /"\+966 55 123 4567"/);

  const allCsv = toAllRegistrationsCsv([{ ...rows[0], type: 'startup' }]);
  assert.match(allCsv, /"startup"/);
  assert.match(allCsv, /"\+91 98765 43210"/);

  assert.equal(getEmailValue({ accountEmail: 'a@b.com' }), 'a@b.com');
  assert.equal(getPhoneValue({ details: { 'Phone / WhatsApp': '+91 99999 00000' } }), '+91 99999 00000');
});

test('seeded startup registration row exports phone number and email ID in CSV', () => {
  const startupRows = [
    {
      id: 'BMF.BC-SU0001',
      type: 'startup',
      status: 'approved',
      name: 'Mr. Vikram Khanna',
      email: 'vikram@vedacloud.ai',
      phone: '9911333668',
      organisation: 'Veda Cloud.AI',
      country: 'India',
      sector: 'Deep Tech',
      website: 'https://vedacloud.ai',
      source: 'registry',
    },
  ];
  const portalCsv = toPortalRegistrationsCsv(startupRows);
  assert.match(portalCsv, /"vikram@vedacloud\.ai"/);
  assert.match(portalCsv, /"9911333668"/);
  const allCsv = toAllRegistrationsCsv(startupRows);
  assert.match(allCsv, /"vikram@vedacloud\.ai"/);
  assert.match(allCsv, /"9911333668"/);
});
