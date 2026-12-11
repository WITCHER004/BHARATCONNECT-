import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  Presentation,
  Rocket,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_ACCEPTED_FORMATS,
  DEFAULT_MAX_FILE_SIZE_MB,
  PITCH_FORMAT_OPTIONS,
  PITCH_PORTAL_BY_ID,
  PITCH_PORTALS,
} from '../data/pitchDecks';
import {
  deletePitchForm,
  savePitchForm,
  togglePitchFormPublished,
} from '../data/registry';
import { PitchSubmissionReviewCard } from './PitchReviewsDesk';
import { timeAgo } from './charts';

const PORTAL_ICONS = {
  aimf: Sparkles,
  dpiit: Building2,
  startups: Rocket,
};

function makeEmptyPitchForm(defaultPortal = 'all') {
  const initialPortals = defaultPortal !== 'all' && PITCH_PORTAL_BY_ID[defaultPortal]
    ? [defaultPortal]
    : ['aimf', 'dpiit', 'startups'];

  return {
    id: '',
    title: '',
    description: '',
    portals: initialPortals,
    acceptedFormats: [...DEFAULT_ACCEPTED_FORMATS],
    maxFileSizeMb: DEFAULT_MAX_FILE_SIZE_MB,
    deadline: '',
    promptLabel: 'Stage, Investment Ask & Key Pitch Highlights',
    requirePrompt: false,
    allowExternalUrl: true,
    published: true,
    createdAt: '',
  };
}

function formFromPitchItem(item) {
  return {
    id: item.id,
    title: item.title || '',
    description: item.description || '',
    portals: Array.isArray(item.portals) && item.portals.length ? item.portals : ['startups'],
    acceptedFormats: Array.isArray(item.acceptedFormats) && item.acceptedFormats.length
      ? item.acceptedFormats
      : [...DEFAULT_ACCEPTED_FORMATS],
    maxFileSizeMb: item.maxFileSizeMb || DEFAULT_MAX_FILE_SIZE_MB,
    deadline: item.deadline || '',
    promptLabel: item.promptLabel || '',
    requirePrompt: !!item.requirePrompt,
    allowExternalUrl: item.allowExternalUrl !== undefined ? !!item.allowExternalUrl : true,
    published: item.published !== undefined ? !!item.published : true,
    createdAt: item.createdAt || '',
  };
}

export default function PitchDecksDesk({
  pitchForms = [],
  pitchSubmissions = [],
  initialPortal = 'all',
  onOpenReviews,
}) {
  const [subView, setSubView] = useState('forms'); // 'forms' | 'submissions'
  const [portalFilter, setPortalFilter] = useState(initialPortal || 'all');
  const [formStatusFilter, setFormStatusFilter] = useState('active'); // 'active' | 'live' | 'paused'
  const [subFormFilter, setSubFormFilter] = useState('all');
  const [subStatusFilter, setSubStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState(() => makeEmptyPitchForm(initialPortal || 'all'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    if (initialPortal && initialPortal !== 'all') {
      setPortalFilter(initialPortal);
    }
  }, [initialPortal]);

  const portalStats = useMemo(() => {
    const map = {};
    PITCH_PORTALS.forEach((p) => {
      const formsForPortal = (pitchForms || []).filter((f) => !f.archived && (f.portals || []).includes(p.id));
      const subsForPortal = (pitchSubmissions || []).filter((s) => s.portal === p.id);
      map[p.id] = {
        liveForms: formsForPortal.filter((f) => f.published).length,
        pausedForms: formsForPortal.filter((f) => !f.published).length,
        submissions: subsForPortal.length,
      };
    });
    return map;
  }, [pitchForms, pitchSubmissions]);

  const submissionsByForm = useMemo(() => {
    const counts = {};
    (pitchSubmissions || []).forEach((s) => {
      counts[s.formId] = (counts[s.formId] || 0) + 1;
    });
    return counts;
  }, [pitchSubmissions]);

  const filteredForms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (pitchForms || []).filter((f) => {
      if (f.archived) return false;
      if (formStatusFilter === 'live' && !f.published) return false;
      if (formStatusFilter === 'paused' && f.published) return false;
      if (portalFilter !== 'all' && !(f.portals || []).includes(portalFilter)) return false;
      if (q) {
        const hay = [f.title, f.description, f.deadline, ...(f.portals || []), ...(f.acceptedFormats || [])]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pitchForms, formStatusFilter, portalFilter, query]);

  const filteredSubmissions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (pitchSubmissions || []).filter((s) => {
      if (portalFilter !== 'all' && s.portal !== portalFilter) return false;
      if (subFormFilter !== 'all' && s.formId !== subFormFilter) return false;
      if (subStatusFilter !== 'all' && s.status !== subStatusFilter) return false;
      if (q) {
        const hay = [s.id, s.name, s.email, s.organisation, s.regId, s.fileName, s.formTitle, s.summary]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [pitchSubmissions, portalFilter, subFormFilter, subStatusFilter, query]);

  const openNew = (defaultPortal = portalFilter) => {
    setForm(makeEmptyPitchForm(defaultPortal));
    setError('');
    setComposerOpen(true);
    setSubView('forms');
  };

  const openEdit = (item) => {
    setForm(formFromPitchItem(item));
    setError('');
    setComposerOpen(true);
    setSubView('forms');
  };

  const togglePortal = (portalId) => {
    setForm((prev) => {
      const exists = prev.portals.includes(portalId);
      const next = exists ? prev.portals.filter((p) => p !== portalId) : [...prev.portals, portalId];
      return { ...prev, portals: next };
    });
  };

  const toggleFormat = (ext) => {
    setForm((prev) => {
      const exists = prev.acceptedFormats.includes(ext);
      if (exists && prev.acceptedFormats.length === 1) return prev; // keep at least one
      const next = exists
        ? prev.acceptedFormats.filter((x) => x !== ext)
        : [...prev.acceptedFormats, ext];
      return { ...prev, acceptedFormats: next };
    });
  };

  const handleSaveForm = async (e) => {
    e?.preventDefault();
    setError('');
    if (!form.portals.length) {
      setError('Please select at least one target portal (AIMF, DPIIT, or Startups).');
      return;
    }
    if (!form.title.trim()) {
      setError('Please enter a title for the pitch presentation form.');
      return;
    }

    setSaving(true);
    try {
      const res = await savePitchForm(form);
      setComposerOpen(false);
      setBanner({
        kind: res.synced ? 'ok' : 'warn',
        text: res.synced
          ? form.id
            ? 'Pitch presentation form updated across selected portals.'
            : form.published
            ? `Pitch form pushed live to ${form.portals.map((id) => PITCH_PORTAL_BY_ID[id]?.label || id).join(', ')}.`
            : 'Pitch form saved as paused draft.'
          : 'Saved in local browser cache (Firestore sync returned an error — ensure updated firestore.rules are deployed).',
      });
    } catch (err) {
      setError(err?.message || 'Could not save pitch form.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (item) => {
    const res = await togglePitchFormPublished(item);
    setBanner({
      kind: res.synced ? 'ok' : 'warn',
      text: !item.published
        ? `Pitch form pushed live to ${(item.portals || []).map((id) => PITCH_PORTAL_BY_ID[id]?.label).join(', ')}.`
        : 'Pitch form paused (hidden from portal upload sections).',
    });
  };

  const handleDeleteForm = async (item) => {
    const res = await deletePitchForm(item);
    setBanner({
      kind: res.synced ? 'ok' : 'warn',
      text: 'Pitch form removed.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ad-card rounded-2xl border border-line bg-surface-2 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-gold-text">
            <Presentation className="w-3.5 h-3.5" />
            Secretariat Pitch Presentation Desk
          </span>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-fg">
            Push Pitch Forms &amp; Collect Presentations
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-fg-3 max-w-2xl">
            Push pitch presentation submission forms live into the AIMF, DPIIT, and Startups portals, then review and download participant decks (.pdf, .ppt, .pptx).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          <div className="flex items-center gap-1 bg-surface-1 border border-line rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSubView('forms')}
              className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                subView === 'forms' ? 'bg-surface-3 text-fg font-semibold shadow-sm' : 'text-fg-3 hover:text-fg'
              }`}
            >
              Pushed Forms ({pitchForms.filter((f) => !f.archived).length})
            </button>
            <button
              type="button"
              onClick={() => setSubView('submissions')}
              className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                subView === 'submissions' ? 'bg-surface-3 text-gold-text font-semibold shadow-sm' : 'text-fg-3 hover:text-fg'
              }`}
            >
              Submitted Decks ({pitchSubmissions.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => openNew(portalFilter)}
            className="btn-primary h-10 px-5 text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>Push Pitch Form</span>
          </button>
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

      {/* 3 Portal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {PITCH_PORTALS.map((portal) => {
          const Icon = PORTAL_ICONS[portal.id] || Presentation;
          const stats = portalStats[portal.id] || { liveForms: 0, pausedForms: 0, submissions: 0 };
          const selected = portalFilter === portal.id;

          return (
            <div
              key={portal.id}
              className={`ad-card rounded-2xl border p-5 transition-all ${
                selected
                  ? 'border-gold-foil bg-surface-3 shadow-md'
                  : 'border-line bg-surface-2 hover:border-line-strong'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setPortalFilter(selected ? 'all' : portal.id)}
                  className="flex items-center gap-3 text-left cursor-pointer group min-w-0"
                >
                  <span
                    className="w-10 h-10 rounded-xl border border-line flex items-center justify-center shrink-0"
                    style={{ background: `${portal.color}18`, color: portal.color }}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-fg-3">{portal.number}.</span>
                      <span className="font-serif text-lg font-medium text-fg group-hover:text-gold-text transition-colors">
                        {portal.label}
                      </span>
                    </div>
                    <p className="text-xs text-fg-3 truncate">{portal.fullName}</p>
                  </div>
                </button>

                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full border border-line bg-surface-3 text-fg-3 shrink-0">
                  {portal.shortTag}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="text-fg font-medium tabular-nums">
                    {stats.liveForms} <span className="text-fg-3 font-normal">form{stats.liveForms === 1 ? '' : 's'} live</span>
                  </span>
              <button
                type="button"
                onClick={() => (onOpenReviews ? onOpenReviews(portal.id) : (setPortalFilter(portal.id), setSubView('submissions')))}
                className="text-gold-text hover:underline cursor-pointer tabular-nums"
              >
                {stats.submissions} deck{stats.submissions === 1 ? '' : 's'}
              </button>
                </div>

                <button
                  type="button"
                  onClick={() => openNew(portal.id)}
                  className="text-xs font-semibold text-gold-text hover:text-coral cursor-pointer inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Push Form
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Composer Modal/Panel */}
      {composerOpen && (
        <form
          onSubmit={handleSaveForm}
          className="surface-card rounded-2xl p-6 sm:p-7 border border-gold-foil/40 bg-surface-2 shadow-xl animate-fade-in space-y-5"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-line">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-gold-text">
                {form.id ? 'Edit Pitch Presentation Form' : 'Push New Pitch Presentation Form'}
              </span>
              <h3 className="mt-0.5 font-serif text-xl text-fg">
                {form.id ? 'Update Portal Pitch Form' : 'Publish Form to Portal Pitch Section'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="w-9 h-9 rounded-xl border border-line text-fg-3 hover:text-fg hover:bg-surface-3 flex items-center justify-center cursor-pointer"
              aria-label="Close composer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-[#D03B3B]/15 border border-[#D03B3B]/40 text-xs text-[#E66767] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Target Portals Selector */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <label className="text-xs font-mono uppercase tracking-wider text-fg-3">
                Target Portals <span className="text-coral">*</span>
              </label>
              <button
                type="button"
                onClick={() => setForm((f) => ({
                  ...f,
                  portals: f.portals.length === 3 ? [] : ['aimf', 'dpiit', 'startups'],
                }))}
                className="text-xs font-medium text-gold-text hover:underline cursor-pointer"
              >
                {form.portals.length === 3 ? 'Clear all' : 'Select all 3 portals'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PITCH_PORTALS.map((portal) => {
                const checked = form.portals.includes(portal.id);
                const Icon = PORTAL_ICONS[portal.id] || Presentation;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => togglePortal(portal.id)}
                    aria-pressed={checked}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                      checked
                        ? 'bg-surface-3 border-gold-foil shadow-sm'
                        : 'bg-surface-1 border-line hover:border-line-strong opacity-80'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked ? 'bg-gold-foil border-gold-foil text-[#141008]' : 'border-line-strong bg-surface-2'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                    </span>
                    <Icon className="w-4 h-4 shrink-0" style={{ color: portal.color }} />
                    <div className="min-w-0">
                      <span className="block text-sm font-medium text-fg">
                        {portal.number}. {portal.label}
                      </span>
                      <span className="block text-[11px] text-fg-3 truncate">{portal.fullName}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8">
              <label htmlFor="pitch-form-title" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                Form Title <span className="text-coral">*</span>
              </label>
              <input
                id="pitch-form-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Investor Deal Room & Main Stage Pitch Presentation Submission"
                maxLength={240}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
              />
            </div>

            <div className="lg:col-span-4">
              <label htmlFor="pitch-form-deadline" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                Submission Deadline (Optional)
              </label>
              <input
                id="pitch-form-deadline"
                type="text"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                placeholder="e.g. 15 Dec 2026 · 18:00 IST"
                maxLength={120}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pitch-form-desc" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
              Instructions / Deck Guidelines
            </label>
            <textarea
              id="pitch-form-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g. Upload a 10-12 slide pitch presentation in PDF or PPTX covering Problem, Traction, Business Model, Bharat-GCC Synergy, and Funding Ask."
              maxLength={3000}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil resize-y"
            />
          </div>

          {/* Formats & Limits */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8">
              <span className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-2">
                Accepted File Formats
              </span>
              <div className="flex flex-wrap gap-2">
                {PITCH_FORMAT_OPTIONS.map((opt) => {
                  const active = form.acceptedFormats.includes(opt.ext);
                  return (
                    <button
                      key={opt.ext}
                      type="button"
                      onClick={() => toggleFormat(opt.ext)}
                      className={`h-9 px-3 rounded-xl text-xs font-mono border cursor-pointer transition-colors flex items-center gap-1.5 ${
                        active
                          ? 'bg-gold-foil/15 border-gold-foil text-gold-text font-semibold'
                          : 'bg-surface-1 border-line text-fg-3 hover:text-fg'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-4">
              <label htmlFor="pitch-max-mb" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-2">
                Max Upload Size
              </label>
              <select
                id="pitch-max-mb"
                value={form.maxFileSizeMb}
                onChange={(e) => setForm({ ...form, maxFileSizeMb: Number(e.target.value) })}
                className="w-full h-9 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg focus:outline-none focus:border-gold-foil"
              >
                <option value={2}>2 MB (Fast upload)</option>
                <option value={5}>5 MB (Recommended)</option>
                <option value={10}>10 MB (Standard maximum)</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="pitch-prompt-label" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
              Custom Presenter Notes Question (Optional)
            </label>
            <input
              id="pitch-prompt-label"
              type="text"
              value={form.promptLabel}
              onChange={(e) => setForm({ ...form, promptLabel: e.target.value })}
              maxLength={240}
              className="w-full h-10 px-3.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
            />
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-fg-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) => setForm({ ...form, published: e.target.checked })}
                className="accent-gold-foil w-4 h-4"
              />
              <span>Push form live to selected portals immediately</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.allowExternalUrl}
                onChange={(e) => setForm({ ...form, allowExternalUrl: e.target.checked })}
                className="accent-gold-foil w-4 h-4"
              />
              <span>Allow Google Drive / Slides link option alongside file upload</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requirePrompt}
                onChange={(e) => setForm({ ...form, requirePrompt: e.target.checked })}
                className="accent-gold-foil w-4 h-4"
              />
              <span>Make presenter notes mandatory</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-line">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="h-10 px-4 rounded-xl border border-line text-xs font-medium text-fg-2 hover:text-fg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary h-10 px-6 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving…' : form.id ? 'Save Changes' : form.published ? 'Push Form Live' : 'Save Draft'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {subView === 'forms' ? (
            [
              { id: 'active', label: 'All Forms' },
              { id: 'live', label: 'Live Only' },
              { id: 'paused', label: 'Paused / Draft' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setFormStatusFilter(s.id)}
                className={`h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  formStatusFilter === s.id
                    ? 'bg-surface-3 text-fg font-semibold border border-line'
                    : 'text-fg-3 hover:text-fg bg-surface-2/60'
                }`}
              >
                {s.label}
              </button>
            ))
          ) : (
            <>
              <select
                value={subFormFilter}
                onChange={(e) => setSubFormFilter(e.target.value)}
                className="h-8 px-3 rounded-lg bg-surface-2 border border-line text-xs text-fg focus:outline-none"
              >
                <option value="all">All Pushed Forms</option>
                {pitchForms.filter((f) => !f.archived).map((f) => (
                  <option key={f.id} value={f.id}>{f.title}</option>
                ))}
              </select>
              <select
                value={subStatusFilter}
                onChange={(e) => setSubStatusFilter(e.target.value)}
                className="h-8 px-3 rounded-lg bg-surface-2 border border-line text-xs text-fg focus:outline-none"
              >
                <option value="all">All Statuses</option>
                {PITCH_STATUS_LIST.map((st) => (
                  <option key={st.id} value={st.id}>{st.label}</option>
                ))}
              </select>
            </>
          )}

          {portalFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setPortalFilter('all')}
              className="h-8 px-3 rounded-lg text-xs font-mono text-gold-text border border-gold-foil/30 bg-gold-foil/10 cursor-pointer flex items-center gap-1.5"
            >
              <span>Portal: {PITCH_PORTAL_BY_ID[portalFilter]?.label}</span>
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-fg-3 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={subView === 'forms' ? 'Search pushed forms...' : 'Search startup, email, deck...'}
            className="w-full h-9 pl-8 pr-3 rounded-xl bg-surface-2 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
          />
        </div>
      </div>

      {/* Main List */}
      {subView === 'forms' ? (
        filteredForms.length === 0 ? (
          <div className="ad-card rounded-2xl border border-line bg-surface-2 p-10 text-center space-y-3">
            <Presentation className="w-8 h-8 text-gold-text mx-auto opacity-80" />
            <h3 className="font-serif text-xl text-fg">No pitch presentation forms found</h3>
            <p className="text-xs text-fg-3 max-w-md mx-auto">
              Push a pitch presentation form to AIMF, DPIIT, or Startups so accredited participants see the upload form inside their portal.
            </p>
            <button
              type="button"
              onClick={() => openNew(portalFilter)}
              className="btn-primary h-10 px-5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Push Pitch Form</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredForms.map((item) => {
              const subCount = submissionsByForm[item.id] || 0;
              return (
                <div
                  key={item.id}
                  className="ad-card rounded-2xl p-5 sm:p-6 border border-line bg-surface-2 hover:border-gold-foil/35 transition-all space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${
                            item.published
                              ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/35'
                              : 'bg-[#FAB219]/15 text-[#FAB219] border-[#FAB219]/40'
                          }`}
                        >
                          {item.published ? 'Live in Portal' : 'Paused / Draft'}
                        </span>
                        {(item.portals || []).map((pid) => {
                          const p = PITCH_PORTAL_BY_ID[pid];
                          if (!p) return null;
                          return (
                            <span key={pid} className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${p.badgeCls}`}>
                              {p.number}. {p.label}
                            </span>
                          );
                        })}
                        {item.deadline && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-fg-3">
                            <Clock className="w-3 h-3" /> {item.deadline}
                          </span>
                        )}
                      </div>

                      <h3 className="font-serif text-xl font-medium text-fg">{item.title}</h3>
                      {item.description && (
                        <p className="text-xs sm:text-sm text-fg-2 leading-relaxed">{item.description}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {(item.acceptedFormats || []).map((ext) => (
                          <span key={ext} className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-surface-1 border border-line text-gold-text">
                            {ext}
                          </span>
                        ))}
                        <span className="text-[11px] font-mono text-fg-3 ml-1">
                          Max {item.maxFileSizeMb} MB · Updated {timeAgo(item.updatedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSubFormFilter(item.id);
                          setSubView('submissions');
                        }}
                        className="h-9 px-3.5 rounded-xl bg-surface-3 border border-line text-xs font-semibold text-gold-text hover:border-gold-foil cursor-pointer"
                      >
                        {subCount} Submission{subCount === 1 ? '' : 's'} →
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePublished(item)}
                        className="h-9 px-3 rounded-xl border border-line text-xs font-medium text-fg-2 hover:text-fg hover:bg-surface-3 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        {item.published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{item.published ? 'Pause' : 'Push Live'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="h-9 px-3 rounded-xl border border-line text-xs font-medium text-fg-2 hover:text-fg hover:bg-surface-3 cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteForm(item)}
                        className="h-9 px-3 rounded-xl border border-line text-xs font-medium text-fg-3 hover:text-[#D03B3B] hover:border-[#D03B3B]/40 cursor-pointer inline-flex items-center gap-1.5"
                        title="Delete form"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filteredSubmissions.length === 0 ? (
        <div className="ad-card rounded-2xl border border-line bg-surface-2 p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-gold-text mx-auto opacity-80" />
          <h3 className="font-serif text-xl text-fg">No pitch presentations submitted yet</h3>
          <p className="text-xs text-fg-3">
            Once participants upload their PDF/PPT/PPTX decks inside a live form, they will appear here for review and download.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSubmissions.map((sub) => (
            <PitchSubmissionReviewCard key={sub.id} submission={sub} onFlash={setBanner} />
          ))}
        </div>
      )}
    </div>
  );
}
