import { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Presentation,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  PITCH_PORTAL_BY_ID,
  PITCH_PORTALS,
  PITCH_STATUS_LIST,
  formatFileSize,
  getPitchStatusMeta,
} from '../data/pitchDecks';
import {
  deletePitchSubmission,
  downloadPitchSubmissionFile,
  fetchPitchSubmissionBlob,
  updatePitchSubmissionStatus,
} from '../data/registry';
import { timeAgo } from './charts';

const PORTAL_ICONS = {
  aimf: Sparkles,
  dpiit: Building2,
  startups: Rocket,
};

function isPdfSubmission(sub) {
  const ext = String(sub?.fileExt || '').toLowerCase();
  const mime = String(sub?.mimeType || '').toLowerCase();
  return sub?.chunkCount > 0 && (ext === '.pdf' || mime.includes('pdf'));
}

function escapeCsv(v) {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function PitchSubmissionReviewCard({ submission, onFlash, onPreview }) {
  const [status, setStatus] = useState(submission.status || 'submitted');
  const [note, setNote] = useState(submission.adminNote || '');
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setStatus(submission.status || 'submitted');
    setNote(submission.adminNote || '');
  }, [submission.id, submission.status, submission.adminNote]);

  const portalMeta = PITCH_PORTAL_BY_ID[submission.portal] || PITCH_PORTALS[0];
  const statusMeta = getPitchStatusMeta(submission.status);
  const canPreviewPdf = isPdfSubmission(submission);
  const dirty = status !== (submission.status || 'submitted') || note.trim() !== (submission.adminNote || '').trim();

  const handleSaveReview = async () => {
    setSaving(true);
    try {
      await updatePitchSubmissionStatus(submission.id, status, note);
      onFlash?.({
        kind: 'ok',
        text: `Updated review for ${submission.organisation || submission.name} (${getPitchStatusMeta(status).label}).`,
      });
    } catch (err) {
      onFlash?.({ kind: 'warn', text: err?.message || 'Could not update review status.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadPitchSubmissionFile(submission);
    } catch (err) {
      onFlash?.({ kind: 'warn', text: err?.message || 'Failed to download presentation file.' });
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deletePitchSubmission(submission);
      onFlash?.({ kind: 'ok', text: `Deleted pitch submission ${submission.id}.` });
    } catch (err) {
      onFlash?.({ kind: 'warn', text: err?.message || 'Could not delete submission.' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="ad-card rounded-2xl p-5 border border-line bg-surface-2 hover:border-gold-foil/35 transition-all space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${portalMeta.badgeCls}`}>
              {portalMeta.number}. {portalMeta.label}
            </span>
            <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${statusMeta.badgeCls}`}>
              {statusMeta.label}
            </span>
            <span className="text-xs font-mono text-fg-3">{submission.id}</span>
            {submission.regId && (
              <span className="text-xs font-mono text-gold-text bg-surface-3 px-2 py-0.5 rounded border border-line">
                {submission.regId}
              </span>
            )}
          </div>

          <h4 className="font-serif text-lg font-medium text-fg">
            {submission.organisation || submission.name || 'Startup Participant'}
          </h4>
          <p className="text-xs text-fg-3">
            <span className="text-fg-2 font-medium">{submission.name}</span>
            {' · '}
            <span className="font-mono">{submission.email}</span>
            {submission.phone ? ` · ${submission.phone}` : ''}
            {submission.submittedAt ? ` · ${timeAgo(submission.submittedAt)}` : ''}
          </p>
          {submission.formTitle && (
            <p className="text-xs text-fg-3 font-mono">Form: {submission.formTitle}</p>
          )}
        </div>

        {/* Preview, Download & Link Actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canPreviewPdf && onPreview && (
            <button
              type="button"
              onClick={() => onPreview(submission)}
              className="btn-secondary h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border-gold-foil/35 text-gold-text"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview &amp; Review</span>
            </button>
          )}
          {submission.chunkCount > 0 && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="btn-primary h-9 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloading
                  ? 'Downloading…'
                  : `Download ${submission.fileExt ? submission.fileExt.toUpperCase() : 'Deck'}${submission.fileSize ? ` (${formatFileSize(submission.fileSize)})` : ''}`}
              </span>
            </button>
          )}
          {submission.externalUrl && (
            <a
              href={submission.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-xl border border-line text-xs font-semibold text-fg-2 hover:text-fg hover:bg-surface-3 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>External Link</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="h-9 px-3 rounded-xl border border-line text-xs font-medium text-fg-3 hover:text-[#D03B3B] hover:border-[#D03B3B]/40 cursor-pointer inline-flex items-center gap-1"
            title="Delete submission"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* File Info + Presenter Notes */}
      {(submission.fileName || submission.summary) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
          {submission.fileName && (
            <div className="lg:col-span-4 p-3 rounded-xl bg-surface-1 border border-line flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 text-gold-text shrink-0" />
              <div className="min-w-0">
                <p className="font-medium text-fg truncate">{submission.fileName}</p>
                <p className="font-mono text-[11px] text-fg-3">
                  {submission.fileSize ? formatFileSize(submission.fileSize) : 'Uploaded file'}
                </p>
              </div>
            </div>
          )}
          {submission.summary && (
            <div className={`${submission.fileName ? 'lg:col-span-8' : 'lg:col-span-12'} p-3 rounded-xl bg-surface-1 border border-line text-fg-2 leading-relaxed`}>
              <span className="font-mono text-[10px] uppercase tracking-wider text-fg-3 block mb-0.5">
                Presenter Notes
              </span>
              {submission.summary}
            </div>
          )}
        </div>
      )}

      {/* Review Controls */}
      <div className="pt-3 border-t border-line/60 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
        <div className="lg:col-span-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Review status"
            className="w-full h-9 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg focus:outline-none focus:border-gold-foil"
          >
            {PITCH_STATUS_LIST.map((st) => (
              <option key={st.id} value={st.id}>{st.label}</option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-7">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            placeholder="Optional jury remarks or feedback visible to founder..."
            className="w-full h-9 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
          />
        </div>
        <div className="lg:col-span-2 flex justify-end">
          <button
            type="button"
            onClick={handleSaveReview}
            disabled={saving || !dirty}
            className="w-full lg:w-auto h-9 px-4 rounded-xl bg-gold-foil text-[#141008] text-xs font-semibold cursor-pointer disabled:opacity-40 transition-opacity"
          >
            {saving ? 'Saving…' : 'Save Review'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PitchPreviewModal({ submission, onClose, onFlash }) {
  const [blobUrl, setBlobUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [errMsg, setErrMsg] = useState('');
  const [status, setStatus] = useState(submission.status || 'submitted');
  const [note, setNote] = useState(submission.adminNote || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setLoading(true);
    setErrMsg('');

    fetchPitchSubmissionBlob(submission)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch((err) => {
        if (!active) return;
        setErrMsg(err?.message || 'Could not load presentation preview.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [submission]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updatePitchSubmissionStatus(submission.id, status, note);
      onFlash?.({
        kind: 'ok',
        text: `Review saved for ${submission.organisation || submission.name} (${getPitchStatusMeta(status).label}).`,
      });
      onClose();
    } catch (err) {
      setErrMsg(err?.message || 'Could not save review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-6xl h-[90vh] rounded-3xl bg-surface-1 border border-line-strong shadow-2xl flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-4 border-b border-line flex items-center justify-between gap-4 bg-surface-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-gold-text">{submission.id}</span>
              <span className="text-xs text-fg-3 truncate">· {submission.fileName}</span>
            </div>
            <h3 className="font-serif text-lg sm:text-xl font-medium text-fg truncate">
              {submission.organisation || submission.name} — Pitch Deck Review
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadPitchSubmissionFile(submission)}
              className="btn-secondary h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl border border-line text-fg-3 hover:text-fg hover:bg-surface-3 flex items-center justify-center cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Split Body: PDF Viewer + Jury Review Controls */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 bg-surface-0 border-b lg:border-b-0 lg:border-r border-line flex items-center justify-center min-h-[45vh]">
            {loading ? (
              <p className="text-xs font-mono text-fg-3">Loading presentation slides…</p>
            ) : errMsg ? (
              <p className="text-xs text-[#E66767] px-6 text-center">{errMsg}</p>
            ) : (
              <iframe
                src={blobUrl}
                title={submission.fileName || 'Pitch Presentation PDF'}
                className="w-full h-full border-0"
              />
            )}
          </div>

          <div className="lg:col-span-4 p-5 overflow-y-auto space-y-5 bg-surface-2">
            <div className="space-y-1 text-xs">
              <span className="font-mono uppercase tracking-wider text-fg-3">Applicant Details</span>
              <p className="text-sm font-medium text-fg">{submission.name}</p>
              <p className="font-mono text-fg-3">{submission.email}</p>
              {submission.regId && <p className="font-mono text-gold-text">Ref: {submission.regId}</p>}
            </div>

            {submission.summary && (
              <div className="p-3.5 rounded-xl bg-surface-1 border border-line text-xs text-fg-2 leading-relaxed">
                <span className="font-mono text-[10px] uppercase tracking-wider text-fg-3 block mb-1">
                  Founder Notes
                </span>
                {submission.summary}
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-line">
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                  Review Decision
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg focus:outline-none focus:border-gold-foil"
                >
                  {PITCH_STATUS_LIST.map((st) => (
                    <option key={st.id} value={st.id}>{st.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                  Jury / Secretariat Remarks
                </label>
                <textarea
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={2000}
                  placeholder="Enter review comments, shortlist slot note, or revision request..."
                  className="w-full p-3 rounded-xl bg-surface-1 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil resize-y"
                />
              </div>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="w-full btn-primary h-10 text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving Review…' : 'Save Review Decision'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PitchReviewsDesk({
  pitchForms = [],
  pitchSubmissions = [],
  initialPortal = 'all',
  onOpenPushForms,
}) {
  const [portalTab, setPortalTab] = useState(initialPortal || 'all'); // 'all' | 'aimf' | 'dpiit' | 'startups'
  const [formFilter, setFormFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [banner, setBanner] = useState(null);
  const [previewSub, setPreviewSub] = useState(null);

  useEffect(() => {
    setPortalTab(initialPortal || 'all');
  }, [initialPortal]);

  const portalCounts = useMemo(() => {
    const map = {};
    PITCH_PORTALS.forEach((p) => {
      const list = (pitchSubmissions || []).filter((s) => s.portal === p.id);
      map[p.id] = {
        total: list.length,
        pending: list.filter((s) => s.status === 'submitted' || s.status === 'under-review').length,
        shortlistedOrApproved: list.filter((s) => s.status === 'shortlisted' || s.status === 'approved').length,
      };
    });
    return map;
  }, [pitchSubmissions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (pitchSubmissions || []).filter((s) => {
      if (portalTab !== 'all' && s.portal !== portalTab) return false;
      if (formFilter !== 'all' && s.formId !== formFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (q) {
        const hay = [s.id, s.name, s.email, s.organisation, s.regId, s.fileName, s.formTitle, s.summary]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pitchSubmissions, portalTab, formFilter, statusFilter, query]);

  const groupedByPortal = useMemo(
    () => PITCH_PORTALS.map((portal) => ({
      portal,
      items: filtered.filter((s) => s.portal === portal.id),
    })),
    [filtered],
  );

  const exportCsv = () => {
    const headers = ['Submission ID', 'Portal', 'Organisation', 'Founder', 'Email', 'Reg ID', 'Form', 'File Name', 'File Size', 'External URL', 'Status', 'Admin Note', 'Submitted At'];
    const lines = [
      headers.map(escapeCsv).join(','),
      ...filtered.map((s) => [
        s.id,
        PITCH_PORTAL_BY_ID[s.portal]?.label || s.portal,
        s.organisation,
        s.name,
        s.email,
        s.regId,
        s.formTitle,
        s.fileName,
        s.fileSize ? formatFileSize(s.fileSize) : '',
        s.externalUrl,
        getPitchStatusMeta(s.status).label,
        s.adminNote,
        s.submittedAt,
      ].map(escapeCsv).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bharat-connect-pitch-reviews-${portalTab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ad-card rounded-2xl border border-line bg-surface-2 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-gold-text">
            <FileCheck2 className="w-3.5 h-3.5" />
            Portal-Wise Jury &amp; Secretariat Review
          </span>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-fg">
            Review &amp; Download Pitch Presentations
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-fg-3 max-w-2xl">
            Browse submitted pitch decks organized portal-wise across AIMF, DPIIT, and Startups. Preview PDFs in-browser, download original PDF/PPT/PPTX files, and record review decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <button
            type="button"
            onClick={exportCsv}
            disabled={!filtered.length}
            className="btn-secondary h-10 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV ({filtered.length})</span>
          </button>
          {onOpenPushForms && (
            <button
              type="button"
              onClick={() => onOpenPushForms(portalTab)}
              className="btn-primary h-10 px-4 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>Push New Pitch Form</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-3 border ${
            banner.kind === 'ok'
              ? 'bg-[#0CA30C]/10 border-[#0CA30C]/35 text-[#4ADE80]'
              : 'bg-[#FAB219]/15 border-[#FAB219]/40 text-[#FAB219]'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="p-1 opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Portal-Wise Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setPortalTab('all')}
          className={`ad-card text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            portalTab === 'all' ? 'border-gold-foil bg-surface-3 shadow-md' : 'border-line bg-surface-2 hover:border-line-strong'
          }`}
        >
          <span className="text-xs font-mono uppercase tracking-wider text-fg-3">All 3 Portals</span>
          <p className="mt-2 font-serif text-3xl text-fg font-medium tabular-nums">{pitchSubmissions.length}</p>
          <p className="mt-1 text-xs text-fg-3">Grouped portal-wise view</p>
        </button>

        {PITCH_PORTALS.map((portal) => {
          const Icon = PORTAL_ICONS[portal.id] || Presentation;
          const stats = portalCounts[portal.id] || { total: 0, pending: 0, shortlistedOrApproved: 0 };
          const selected = portalTab === portal.id;

          return (
            <button
              key={portal.id}
              type="button"
              onClick={() => setPortalTab(portal.id)}
              className={`ad-card text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                selected ? 'border-gold-foil bg-surface-3 shadow-md' : 'border-line bg-surface-2 hover:border-line-strong'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-fg">
                  <Icon className="w-4 h-4" style={{ color: portal.color }} />
                  {portal.number}. {portal.label}
                </span>
                <span className="text-[10px] font-mono text-fg-3">{portal.shortTag}</span>
              </div>
              <p className="mt-2 font-serif text-3xl text-fg font-medium tabular-nums">{stats.total}</p>
              <p className="mt-1 text-xs text-fg-3">
                {stats.pending} to review · <span className="text-emerald-500">{stats.shortlistedOrApproved} shortlisted/approved</span>
              </p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by review status"
            className="h-9 px-3 rounded-xl bg-surface-2 border border-line text-xs text-fg focus:outline-none"
          >
            <option value="all">All Review Statuses</option>
            {PITCH_STATUS_LIST.map((st) => (
              <option key={st.id} value={st.id}>{st.label}</option>
            ))}
          </select>

          <select
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            aria-label="Filter by pitch form"
            className="h-9 px-3 rounded-xl bg-surface-2 border border-line text-xs text-fg focus:outline-none"
          >
            <option value="all">All Pitch Forms</option>
            {pitchForms.filter((f) => !f.archived).map((f) => (
              <option key={f.id} value={f.id}>{f.title}</option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 text-fg-3 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search startup, founder, email, ref, file..."
            className="w-full h-9 pl-8 pr-3 rounded-xl bg-surface-2 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
          />
        </div>
      </div>

      {/* Portal-Wise Content */}
      {filtered.length === 0 ? (
        <div className="ad-card rounded-2xl border border-line bg-surface-2 p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-gold-text mx-auto opacity-80" />
          <h3 className="font-serif text-xl text-fg">
            No pitch presentations {portalTab !== 'all' ? `in ${PITCH_PORTAL_BY_ID[portalTab]?.label}` : 'match these filters'}
          </h3>
          <p className="text-xs text-fg-3">
            When participants submit PDF/PPT/PPTX decks inside a live form, they appear here grouped by portal for review and download.
          </p>
        </div>
      ) : portalTab === 'all' ? (
        <div className="space-y-8">
          {groupedByPortal.map(({ portal, items }) => {
            const Icon = PORTAL_ICONS[portal.id] || Presentation;
            return (
              <section key={portal.id} className="space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded-lg border border-line flex items-center justify-center"
                      style={{ background: `${portal.color}18`, color: portal.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="font-serif text-xl font-medium text-fg">
                        {portal.number}. {portal.fullName}
                      </h3>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-gold-text">
                    {items.length} presentation{items.length === 1 ? '' : 's'}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-fg-3 py-3 px-1">
                    No presentations submitted under {portal.label} yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {items.map((sub) => (
                      <PitchSubmissionReviewCard
                        key={sub.id}
                        submission={sub}
                        onFlash={setBanner}
                        onPreview={setPreviewSub}
                      />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((sub) => (
            <PitchSubmissionReviewCard
              key={sub.id}
              submission={sub}
              onFlash={setBanner}
              onPreview={setPreviewSub}
            />
          ))}
        </div>
      )}

      {previewSub && (
        <PitchPreviewModal
          submission={previewSub}
          onClose={() => setPreviewSub(null)}
          onFlash={setBanner}
        />
      )}
    </div>
  );
}
