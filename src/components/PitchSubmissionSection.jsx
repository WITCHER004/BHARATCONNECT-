import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FileUp,
  Link2,
  Lock,
  LogIn,
  Presentation,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  formatFileSize,
  getPitchStatusMeta,
  PITCH_PORTAL_BY_ID,
  validatePitchFile,
} from '../data/pitchDecks';
import {
  downloadPitchSubmissionFile,
  submitPitchPresentation,
} from '../data/registry';

function FormSubmissionCard({
  form,
  portal,
  user,
  primaryRegistration,
  existingSubmissions = [],
  onOpenAuth,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [downloadingId, setDownloadingId] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [showReplaceForm, setShowReplaceForm] = useState(false);

  const acceptedList = (form.acceptedFormats || ['.pdf', '.ppt', '.pptx']).map((e) => e.toLowerCase());
  const acceptAttr = acceptedList.join(',');
  const latestSub = existingSubmissions[0] || null;
  const showForm = !latestSub || showReplaceForm;

  const handleFileChosen = (file) => {
    setError('');
    setSuccessMsg('');
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const check = validatePitchFile(file, form.acceptedFormats, form.maxFileSizeMb);
    if (!check.ok) {
      setSelectedFile(null);
      setError(check.error);
      return;
    }
    setSelectedFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFileChosen(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!user) {
      onOpenAuth?.({
        mode: 'signin',
        reason: `Sign in to submit your pitch presentation for ${form.title}.`,
      });
      return;
    }

    setSubmitting(true);
    setProgress(5);
    try {
      const saved = await submitPitchPresentation({
        form,
        portal,
        registration: primaryRegistration,
        file: selectedFile,
        externalUrl,
        summary,
        onProgress: setProgress,
      });
      setSuccessMsg(
        `Pitch presentation submitted (${saved.fileName || 'External link'}) · Reference ${saved.id}`,
      );
      setSelectedFile(null);
      setExternalUrl('');
      setSummary('');
      setShowReplaceForm(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      const code = err?.code || '';
      if (code === 'permission-denied') {
        setError('Submission blocked by Firestore security rules. Please deploy updated firestore.rules or contact Secretariat.');
      } else {
        setError(err?.message || 'Unable to submit pitch presentation. Please try again.');
      }
    } finally {
      setSubmitting(false);
      setProgress(0);
    }
  };

  const handleDownloadOwn = async (sub) => {
    setDownloadingId(sub.id);
    setError('');
    try {
      await downloadPitchSubmissionFile(sub);
    } catch (err) {
      setError(err?.message || 'Could not download file.');
    } finally {
      setDownloadingId('');
    }
  };

  const portalMeta = PITCH_PORTAL_BY_ID[portal];

  return (
    <div className="surface-card rounded-3xl p-6 sm:p-8 border border-line hover:border-gold-foil/35 transition-all shadow-sm space-y-6">
      {/* Form Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-5 border-b border-line/70">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-emerald-500/15 text-emerald-500 border border-emerald-500/35">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Accepting Pitch Decks
            </span>
            {portalMeta && (
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${portalMeta.badgeCls}`}>
                {portalMeta.label} Portal
              </span>
            )}
            {form.deadline && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[#FAB219]/15 text-[#9A6B00] border border-[#FAB219]/40">
                <Clock className="w-3 h-3" />
                Deadline: {form.deadline}
              </span>
            )}
          </div>

          <h3 className="font-serif text-xl sm:text-2xl font-medium text-fg">{form.title}</h3>
          {form.description && (
            <p className="text-sm text-fg-2 leading-relaxed whitespace-pre-line">{form.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {acceptedList.map((ext) => (
            <span
              key={ext}
              className="px-2.5 py-1 rounded-lg bg-surface-2 border border-line text-[11px] font-mono uppercase text-gold-text"
            >
              {ext}
            </span>
          ))}
          <span className="px-2.5 py-1 rounded-lg bg-surface-2 border border-line text-[11px] font-mono text-fg-3">
            Max {form.maxFileSizeMb || 10} MB
          </span>
        </div>
      </div>

      {/* Status alerts */}
      {successMsg && (
        <div role="status" className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-500 flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#D03B3B]/10 border border-[#D03B3B]/35 text-sm text-[#B02E2E] flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Existing submission overview for this form */}
      {latestSub && (
        <div className="rounded-2xl p-5 bg-surface-2 border border-emerald-500/30 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
                <FileCheck2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-fg truncate">
                    {latestSub.fileName || 'External Pitch Deck Link'}
                  </span>
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${getPitchStatusMeta(latestSub.status).badgeCls}`}>
                    {getPitchStatusMeta(latestSub.status).label}
                  </span>
                </div>
                <p className="text-xs font-mono text-fg-3 mt-0.5">
                  Ref: {latestSub.id}
                  {latestSub.fileSize > 0 ? ` · ${formatFileSize(latestSub.fileSize)}` : ''}
                  {latestSub.submittedAt
                    ? ` · Uploaded ${new Date(latestSub.submittedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {latestSub.chunkCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleDownloadOwn(latestSub)}
                  disabled={downloadingId === latestSub.id}
                  className="btn-secondary h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{downloadingId === latestSub.id ? 'Downloading…' : 'Download'}</span>
                </button>
              )}
              {latestSub.externalUrl && (
                <a
                  href={latestSub.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary h-9 px-3.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Link</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowReplaceForm((v) => !v)}
                className="h-9 px-3.5 rounded-xl border border-gold-foil/40 bg-gold-foil/10 text-gold-text text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-gold-foil/20 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{showReplaceForm ? 'Cancel New Upload' : 'Upload Revised Deck'}</span>
              </button>
            </div>
          </div>

          {latestSub.summary && (
            <p className="text-xs text-fg-2 bg-surface-1 rounded-xl p-3 border border-line/70">
              <span className="font-mono uppercase text-[10px] text-fg-3 block mb-1">Presenter Notes</span>
              {latestSub.summary}
            </p>
          )}

          {latestSub.adminNote && (
            <div className="text-xs text-fg bg-gold-foil/10 border border-gold-foil/35 rounded-xl p-3">
              <span className="font-mono uppercase text-[10px] text-gold-text block mb-0.5">
                Secretariat / Jury Remarks
              </span>
              {latestSub.adminNote}
            </div>
          )}

          {existingSubmissions.length > 1 && (
            <p className="text-[11px] font-mono text-fg-3">
              Showing latest submission ({existingSubmissions.length} total versions uploaded for this form).
            </p>
          )}
        </div>
      )}

      {/* Upload Form */}
      {showForm && (
        !user ? (
          <div className="rounded-2xl p-6 bg-surface-2 border border-line text-center space-y-3">
            <Lock className="w-6 h-6 text-gold-text mx-auto" />
            <p className="text-sm text-fg-2">
              Sign in with your registered Bharat Connect account to upload your pitch presentation.
            </p>
            <button
              type="button"
              onClick={() => onOpenAuth?.({ mode: 'signin', reason: 'Sign in to submit your pitch presentation.' })}
              className="btn-primary h-10 px-5 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign in to Submit</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Submitting Identity Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-surface-2 border border-line text-xs">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-fg-3 block">Submitting Venture</span>
                <span className="text-fg font-medium truncate block">
                  {primaryRegistration?.organisation || primaryRegistration?.profile?.brand || user.displayName || 'Registered Startup'}
                </span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-fg-3 block">Reference ID</span>
                <span className="font-mono text-gold-text font-medium">
                  {primaryRegistration?.id || primaryRegistration?.ref || 'Account Linked'}
                </span>
              </div>
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-fg-3 block">Account Email</span>
                <span className="font-mono text-fg-2 truncate block">{user.email}</span>
              </div>
            </div>

            {/* File Dropzone */}
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-2">
                Pitch Presentation File ({acceptedList.map((x) => x.toUpperCase()).join(', ')})
                {!form.allowExternalUrl && <span className="text-coral"> *</span>}
              </label>

              <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all cursor-pointer ${
                  dragActive
                    ? 'border-gold-foil bg-gold-foil/10'
                    : selectedFile
                    ? 'border-emerald-500/50 bg-emerald-500/5'
                    : 'border-line-strong bg-surface-2/60 hover:border-gold-foil/60 hover:bg-surface-2'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={acceptAttr}
                  onChange={(e) => handleFileChosen(e.target.files?.[0] || null)}
                  className="hidden"
                />

                {selectedFile ? (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    <span className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-500 shrink-0">
                      <FileText className="w-5 h-5" />
                    </span>
                    <div className="text-left min-w-0">
                      <p className="text-sm font-semibold text-fg truncate max-w-xs sm:max-w-md">{selectedFile.name}</p>
                      <p className="text-xs font-mono text-fg-3">
                        {formatFileSize(selectedFile.size)} · Ready to upload
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="p-2 rounded-xl border border-line text-fg-3 hover:text-[#D03B3B] hover:border-[#D03B3B]/40 transition-colors cursor-pointer"
                      aria-label="Remove selected file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <UploadCloud className="w-9 h-9 text-gold-text mx-auto" strokeWidth={1.6} />
                    <p className="text-sm font-medium text-fg">
                      Drop your pitch deck here, or <span className="text-gold-text underline">browse file</span>
                    </p>
                    <p className="text-xs text-fg-3 font-mono">
                      Accepted: {acceptedList.map((x) => x.toUpperCase()).join(' · ')} · Up to {form.maxFileSizeMb || 10} MB
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Optional / Fallback External URL */}
            {form.allowExternalUrl && (
              <div>
                <label htmlFor={`pitch-url-${form.id}`} className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" />
                    External Presentation Link (Optional · Google Drive, Slides, Canva, Pitch)
                  </span>
                </label>
                <input
                  id={`pitch-url-${form.id}`}
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/... (if deck exceeds 10 MB or for interactive slides)"
                  maxLength={500}
                  className="w-full h-11 px-4 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                />
              </div>
            )}

            {/* Presenter Prompt / Pitch Summary */}
            <div>
              <label htmlFor={`pitch-summary-${form.id}`} className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                {form.promptLabel || 'Pitch Highlights / Presenter Notes'}
                {form.requirePrompt && <span className="text-coral"> *</span>}
              </label>
              <textarea
                id={`pitch-summary-${form.id}`}
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                required={!!form.requirePrompt}
                maxLength={3000}
                placeholder="Briefly summarize your pitch track, funding stage/ask, or any notes for the Conclave Curatorial Jury..."
                className="w-full px-4 py-3 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil resize-y"
              />
            </div>

            {/* Upload Progress Bar */}
            {submitting && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono text-gold-text">
                  <span>Uploading pitch presentation securely…</span>
                  <span>{progress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-3 overflow-hidden">
                  <div
                    className="h-full bg-gold-foil transition-all duration-300"
                    style={{ width: `${Math.max(8, progress)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-xs text-fg-3">
                Directly reviewed by the Bharat Connect Curatorial Jury &amp; Investor Relations Desk.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary h-11 px-6 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? `Uploading (${progress}%)…` : latestSub ? 'Submit Updated Deck' : 'Submit Pitch Presentation'}</span>
              </button>
            </div>
          </form>
        )
      )}
    </div>
  );
}

export default function PitchSubmissionSection({
  portal,
  portalLabel,
  user,
  primaryRegistration,
  forms = [],
  mySubmissions = [],
  onOpenAuth,
}) {
  const portalSubmissions = useMemo(
    () => (mySubmissions || []).filter((s) => s.portal === portal),
    [mySubmissions, portal],
  );

  const orphanSubmissions = useMemo(() => {
    const activeIds = new Set((forms || []).map((f) => f.id));
    return portalSubmissions.filter((s) => !activeIds.has(s.formId));
  }, [forms, portalSubmissions]);

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase tracking-wider bg-gold-foil/15 text-gold-text border border-gold-foil/30 mb-2">
            <Presentation className="w-3.5 h-3.5" />
            <span>Pitch Presentation Desk · {portalLabel}</span>
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
            Submit Your Pitch Presentation
          </h2>
          <p className="text-sm text-fg-3 mt-1">
            Upload your pitch deck (.pdf, .ppt, .pptx) when an official submission form is pushed by the Bharat Connect Secretariat.
          </p>
        </div>

        <div
          className={`text-xs font-mono px-3.5 py-1.5 rounded-xl border self-start sm:self-auto flex items-center gap-2 ${
            forms.length > 0
              ? 'text-emerald-500 bg-emerald-500/10 border-emerald-500/30'
              : 'text-fg-3 bg-surface-2 border-line'
          }`}
        >
          {forms.length > 0 ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{forms.length} Active Submission Form{forms.length === 1 ? '' : 's'}</span>
            </>
          ) : (
            <>
              <Clock className="w-3.5 h-3.5" />
              <span>No Active Call Yet</span>
            </>
          )}
        </div>
      </div>

      {forms.length === 0 ? (
        <div className="surface-card rounded-3xl p-8 sm:p-12 border border-line text-center max-w-2xl mx-auto shadow-sm space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-surface-2 border border-gold-foil/35 flex items-center justify-center mx-auto text-gold-text">
            <FileUp className="w-7 h-7" strokeWidth={1.65} />
          </div>
          <h3 className="font-serif text-2xl font-medium text-fg">
            No Pitch Submission Form Pushed for {portalLabel} Yet
          </h3>
          <p className="text-sm text-fg-2 leading-relaxed max-w-lg mx-auto">
            The Secretariat has not opened a pitch presentation upload window for {portalLabel} at this moment. As soon as an admin pushes a submission form for this portal, it will appear here automatically.
          </p>
          <div className="inline-flex items-center gap-2 text-xs font-mono text-fg-3 bg-surface-2 px-4 py-2 rounded-xl border border-line">
            <Sparkles className="w-3.5 h-3.5 text-gold-text" />
            <span>Accepted formats when open: PDF, PPT, PPTX</span>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {forms.map((form) => (
            <FormSubmissionCard
              key={form.id}
              form={form}
              portal={portal}
              user={user}
              primaryRegistration={primaryRegistration}
              existingSubmissions={portalSubmissions.filter((s) => s.formId === form.id)}
              onOpenAuth={onOpenAuth}
            />
          ))}
        </div>
      )}

      {/* Previous submissions belonging to closed / older forms */}
      {orphanSubmissions.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-line/70">
          <h3 className="font-serif text-xl font-medium text-fg">Previous Pitch Submissions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orphanSubmissions.map((sub) => (
              <div key={sub.id} className="surface-card rounded-2xl p-5 border border-line space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm text-fg truncate">{sub.formTitle || 'Pitch Deck'}</span>
                  <span className={`text-[11px] font-mono px-2 py-0.5 rounded-full border ${getPitchStatusMeta(sub.status).badgeCls}`}>
                    {getPitchStatusMeta(sub.status).label}
                  </span>
                </div>
                <p className="text-xs font-mono text-fg-3">
                  {sub.fileName || sub.externalUrl} {sub.fileSize ? `· ${formatFileSize(sub.fileSize)}` : ''}
                </p>
                {sub.adminNote && (
                  <p className="text-xs text-fg-2 bg-surface-2 p-2.5 rounded-lg border border-line">{sub.adminNote}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
