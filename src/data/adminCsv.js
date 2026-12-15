/*
  Shared CSV export formatters for Admin registration desks
  (AIMF, Startups, DPIIT, Delegates, and All Registrations).
*/

export const getWebsiteUrl = (r) => r?.website || r?.profile?.website || r?.details?.website || '';

export const getEmailValue = (r) =>
  r?.email ||
  r?.accountEmail ||
  r?.details?.email ||
  r?.details?.Email ||
  r?.details?.commEmail ||
  r?.details?.['Communication email'] ||
  '';

export const getPhoneValue = (r) =>
  r?.phone ||
  r?.details?.phone ||
  r?.details?.Phone ||
  r?.details?.['Phone / WhatsApp'] ||
  r?.details?.['Phone / WhatsApp number'] ||
  r?.details?.mobile ||
  '';

export const PORTAL_CSV_COLS = [
  'id',
  'status',
  'name',
  'email',
  'phone',
  'organisation',
  'country',
  'detail',
  'sector',
  'website',
  'submittedAt',
  'decidedAt',
  'flagged',
  'source',
];

export const ALL_REG_CSV_COLS = [
  'id',
  'type',
  'status',
  'name',
  'email',
  'phone',
  'organisation',
  'country',
  'detail',
  'sector',
  'website',
  'submittedAt',
  'decidedAt',
  'flagged',
  'source',
];

export function formatRegistrationsCsv(rows = [], cols = PORTAL_CSV_COLS) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const getCell = (r, c) => {
    if (c === 'website') return getWebsiteUrl(r);
    if (c === 'email') return getEmailValue(r);
    if (c === 'phone') return getPhoneValue(r);
    return r?.[c];
  };
  return [
    cols.join(','),
    ...(rows || []).map((r) => cols.map((c) => esc(getCell(r, c))).join(',')),
  ].join('\n');
}

export const toPortalRegistrationsCsv = (rows) => formatRegistrationsCsv(rows, PORTAL_CSV_COLS);
export const toAllRegistrationsCsv = (rows) => formatRegistrationsCsv(rows, ALL_REG_CSV_COLS);
