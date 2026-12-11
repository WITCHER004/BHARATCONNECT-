/*
  Shared Pitch Presentation form & deck submission constants, validation helpers,
  and browser-safe base64 chunking utilities for AIMF, DPIIT, and Startups portals.
*/

import { ANNOUNCEMENT_PORTALS, PORTAL_BY_ID } from './announcements.js';

export const PITCH_PORTALS = ANNOUNCEMENT_PORTALS;
export const PITCH_PORTAL_BY_ID = PORTAL_BY_ID;

export const PITCH_FORMAT_OPTIONS = [
  {
    ext: '.pdf',
    label: 'PDF (.pdf)',
    shortLabel: 'PDF',
    mimes: ['application/pdf'],
  },
  {
    ext: '.ppt',
    label: 'PowerPoint 97-2003 (.ppt)',
    shortLabel: 'PPT',
    mimes: ['application/vnd.ms-powerpoint'],
  },
  {
    ext: '.pptx',
    label: 'PowerPoint (.pptx)',
    shortLabel: 'PPTX',
    mimes: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  },
  {
    ext: '.key',
    label: 'Apple Keynote (.key)',
    shortLabel: 'KEY',
    mimes: ['application/x-iwork-keynote-sffkey', 'application/vnd.apple.keynote'],
  },
  {
    ext: '.odp',
    label: 'OpenDocument (.odp)',
    shortLabel: 'ODP',
    mimes: ['application/vnd.oasis.opendocument.presentation'],
  },
];

export const DEFAULT_ACCEPTED_FORMATS = ['.pdf', '.ppt', '.pptx'];
export const ALL_PITCH_FORMAT_EXTS = PITCH_FORMAT_OPTIONS.map((f) => f.ext);

export const DEFAULT_MAX_FILE_SIZE_MB = 10;
export const HARD_MAX_FILE_SIZE_MB = 10;
export const CHUNK_BASE64_CHAR_SIZE = 680000; // <= 800k rule ceiling and < 1 MiB Firestore doc limit

export const PITCH_STATUS_LIST = [
  {
    id: 'submitted',
    label: 'Submitted',
    badgeCls: 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35',
  },
  {
    id: 'under-review',
    label: 'Under Review',
    badgeCls: 'bg-[#FAB219]/15 text-[#FAB219] border-[#FAB219]/40',
  },
  {
    id: 'shortlisted',
    label: 'Shortlisted',
    badgeCls: 'bg-gold-foil/20 text-gold-text border-gold-foil/40',
  },
  {
    id: 'approved',
    label: 'Approved for Pitch',
    badgeCls: 'bg-[#0CA30C]/15 text-[#0A7A0A] border-[#0CA30C]/35',
  },
  {
    id: 'revision-requested',
    label: 'Revision Requested',
    badgeCls: 'bg-coral/15 text-coral border-coral/35',
  },
];

export const PITCH_STATUS_BY_ID = Object.fromEntries(PITCH_STATUS_LIST.map((s) => [s.id, s]));

export function getPitchStatusMeta(status) {
  return PITCH_STATUS_BY_ID[status] || PITCH_STATUS_BY_ID.submitted;
}

export function normalizeAcceptedFormats(formats) {
  if (!Array.isArray(formats) || !formats.length) return [...DEFAULT_ACCEPTED_FORMATS];
  const cleaned = formats
    .map((f) => String(f || '').trim().toLowerCase())
    .map((f) => (f.startsWith('.') ? f : `.${f}`))
    .filter((f) => ALL_PITCH_FORMAT_EXTS.includes(f));
  return cleaned.length ? [...new Set(cleaned)] : [...DEFAULT_ACCEPTED_FORMATS];
}

export function getFileExtension(fileName) {
  const name = String(fileName || '').trim().toLowerCase();
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx) : '';
}

export function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (n <= 0) return '0 B';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function validatePitchFile(file, acceptedFormats = DEFAULT_ACCEPTED_FORMATS, maxFileSizeMb = DEFAULT_MAX_FILE_SIZE_MB) {
  if (!file || typeof file !== 'object') {
    return { ok: false, error: 'Please select a pitch presentation file.' };
  }
  const name = String(file.name || '').trim();
  const ext = getFileExtension(name);
  const allowed = normalizeAcceptedFormats(acceptedFormats);
  if (!ext || !allowed.includes(ext)) {
    return {
      ok: false,
      error: `Unsupported file format${ext ? ` (${ext})` : ''}. Accepted formats: ${allowed.map((e) => e.toUpperCase()).join(', ')}.`,
    };
  }
  const maxMb = Math.min(Math.max(Number(maxFileSizeMb) || DEFAULT_MAX_FILE_SIZE_MB, 1), HARD_MAX_FILE_SIZE_MB);
  const sizeBytes = Number(file.size) || 0;
  if (sizeBytes <= 0) {
    return { ok: false, error: 'Selected file appears to be empty.' };
  }
  if (sizeBytes > maxMb * 1024 * 1024) {
    return {
      ok: false,
      error: `File size (${formatFileSize(sizeBytes)}) exceeds the ${maxMb} MB limit. Compress the deck or attach an external link.`,
    };
  }
  return { ok: true, ext, sizeBytes, name };
}

export function splitBase64IntoChunks(base64Str, chunkSize = CHUNK_BASE64_CHAR_SIZE) {
  const str = String(base64Str || '');
  if (!str) return [];
  const size = Math.max(1000, Number(chunkSize) || CHUNK_BASE64_CHAR_SIZE);
  const chunks = [];
  for (let i = 0; i < str.length; i += size) {
    chunks.push(str.slice(i, i + size));
  }
  return chunks;
}

export function normalizePitchFormRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const portals = Array.isArray(raw.portals)
    ? [...new Set(raw.portals.filter((p) => ['aimf', 'dpiit', 'startups'].includes(p)))]
    : ['aimf', 'dpiit', 'startups'];
  const maxMb = Math.min(Math.max(Number(raw.maxFileSizeMb) || DEFAULT_MAX_FILE_SIZE_MB, 1), HARD_MAX_FILE_SIZE_MB);
  return {
    id: String(raw.id || '').trim(),
    title: String(raw.title || '').trim(),
    description: String(raw.description || '').trim(),
    portals: portals.length ? portals : ['startups'],
    acceptedFormats: normalizeAcceptedFormats(raw.acceptedFormats),
    maxFileSizeMb: maxMb,
    deadline: String(raw.deadline || '').trim(),
    promptLabel: String(raw.promptLabel || '').trim(),
    requirePrompt: !!raw.requirePrompt,
    allowExternalUrl: raw.allowExternalUrl !== undefined ? !!raw.allowExternalUrl : true,
    published: raw.published !== undefined ? !!raw.published : true,
    archived: !!raw.archived,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
    createdBy: String(raw.createdBy || 'Secretariat').trim(),
    source: raw.source || 'live',
  };
}

export function filterPitchForms(forms = [], { portal = 'all', includePaused = false, includeArchived = false } = {}) {
  return (Array.isArray(forms) ? forms : [])
    .map(normalizePitchFormRecord)
    .filter(Boolean)
    .filter((f) => {
      if (!includeArchived && f.archived) return false;
      if (!includePaused && !f.published) return false;
      if (portal !== 'all' && !(f.portals || []).includes(portal)) return false;
      return true;
    })
    .sort((a, b) => {
      if (!!a.published !== !!b.published) return a.published ? -1 : 1;
      return new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime();
    });
}

export function normalizePitchSubmissionRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: String(raw.id || '').trim(),
    formId: String(raw.formId || '').trim(),
    formTitle: String(raw.formTitle || '').trim(),
    portal: ['aimf', 'dpiit', 'startups'].includes(raw.portal) ? raw.portal : 'startups',
    uid: String(raw.uid || '').trim(),
    name: String(raw.name || '').trim(),
    email: String(raw.email || '').trim(),
    accountEmail: String(raw.accountEmail || '').trim(),
    phone: String(raw.phone || '').trim(),
    organisation: String(raw.organisation || '').trim(),
    regId: String(raw.regId || '').trim(),
    fileName: String(raw.fileName || '').trim(),
    fileExt: String(raw.fileExt || '').trim(),
    mimeType: String(raw.mimeType || '').trim(),
    fileSize: Number(raw.fileSize) || 0,
    chunkCount: Number(raw.chunkCount) || 0,
    externalUrl: String(raw.externalUrl || '').trim(),
    summary: String(raw.summary || '').trim(),
    status: PITCH_STATUS_BY_ID[raw.status] ? raw.status : 'submitted',
    adminNote: String(raw.adminNote || '').trim(),
    decidedBy: String(raw.decidedBy || '').trim(),
    decidedAt: raw.decidedAt || '',
    submittedAt: raw.submittedAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.submittedAt || new Date().toISOString(),
    source: raw.source || 'live',
  };
}

export function fileToBase64(file) {
  if (typeof FileReader === 'undefined') {
    return Promise.reject(new Error('FileReader is only available in the browser.'));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read the selected file.'));
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(file);
  });
}

export function base64ToBlob(base64, mimeType = 'application/octet-stream') {
  const clean = String(base64 || '').replace(/\s/g, '');
  const binStr = atob(clean);
  const len = binStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType || 'application/octet-stream' });
}
