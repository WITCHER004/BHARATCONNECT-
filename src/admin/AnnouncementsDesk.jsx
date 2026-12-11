import { useMemo, useState } from 'react';
import {
  Megaphone, Plus, Pin, PinOff, Pencil, Trash2, Eye, EyeOff, Globe, Sparkles, Building2, Rocket,
  Check, AlertCircle, RotateCcw, ExternalLink, Search, X, Clock,
} from 'lucide-react';
import {
  ANNOUNCEMENT_PORTALS,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_PRIORITIES,
  PORTAL_BY_ID,
} from '../data/announcements';
import {
  saveAnnouncement,
  toggleAnnouncementPublished,
  toggleAnnouncementPinned,
  deleteAnnouncement,
} from '../data/registry';
import { timeAgo } from './charts';

const PORTAL_ICONS = {
  aimf: Sparkles,
  dpiit: Building2,
  startups: Rocket,
};

function makeEmptyForm(defaultPortal = 'all') {
  const initialPortals = defaultPortal !== 'all' && PORTAL_BY_ID[defaultPortal]
    ? [defaultPortal]
    : ['aimf', 'dpiit', 'startups'];

  return {
    id: '',
    title: '',
    summary: '',
    details: '',
    category: 'General Notice',
    priority: 'High Priority',
    portals: initialPortals,
    showOnHome: true,
    pinned: false,
    published: true,
    actionMode: 'none', // 'none' | 'apply' | 'events' | 'url'
    actionText: '',
    actionUrl: '',
    createdAt: '',
  };
}

function formFromItem(item) {
  const actionMode = item.actionUrl
    ? 'url'
    : ['apply', 'events', 'pitch'].includes(item.actionTab)
    ? item.actionTab
    : 'none';

  return {
    id: item.id,
    title: item.title || '',
    summary: item.summary || '',
    details: item.details || '',
    category: item.category || 'General Notice',
    priority: item.priority || 'General Notice',
    portals: Array.isArray(item.portals) && item.portals.length ? item.portals : ['startups'],
    showOnHome: item.showOnHome !== undefined ? !!item.showOnHome : true,
    pinned: !!item.pinned,
    published: item.published !== undefined ? !!item.published : true,
    actionMode,
    actionText: item.actionText || '',
    actionUrl: item.actionUrl || '',
    createdAt: item.createdAt || '',
  };
}

export default function AnnouncementsDesk({ announcements = [] }) {
  const [portalFilter, setPortalFilter] = useState('all'); // 'all' | 'aimf' | 'dpiit' | 'startups'
  const [statusFilter, setStatusFilter] = useState('active'); // 'active' | 'published' | 'drafts' | 'archived'
  const [query, setQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [form, setForm] = useState(() => makeEmptyForm('all'));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState(null); // { kind: 'ok' | 'warn', text: string }

  const activeList = useMemo(
    () => announcements.filter((a) => !a.archived),
    [announcements],
  );

  const portalStats = useMemo(() => {
    const counts = {};
    ANNOUNCEMENT_PORTALS.forEach((p) => {
      const forPortal = activeList.filter((a) => (a.portals || []).includes(p.id));
      counts[p.id] = {
        total: forPortal.length,
        published: forPortal.filter((a) => a.published).length,
        drafts: forPortal.filter((a) => !a.published).length,
      };
    });
    return counts;
  }, [activeList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return announcements.filter((a) => {
      if (statusFilter === 'active' && a.archived) return false;
      if (statusFilter === 'published' && (a.archived || !a.published)) return false;
      if (statusFilter === 'drafts' && (a.archived || a.published)) return false;
      if (statusFilter === 'archived' && !a.archived) return false;

      if (portalFilter !== 'all' && !(a.portals || []).includes(portalFilter)) return false;

      if (q) {
        const hay = [a.title, a.summary, a.details, a.category, a.priority, ...(a.portals || [])]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [announcements, statusFilter, portalFilter, query]);

  const openNew = (targetPortal = portalFilter) => {
    setForm(makeEmptyForm(targetPortal));
    setError('');
    setComposerOpen(true);
  };

  const openEdit = (item) => {
    setForm(formFromItem(item));
    setError('');
    setComposerOpen(true);
  };

  const togglePortalInForm = (portalId) => {
    setForm((prev) => {
      const has = prev.portals.includes(portalId);
      const next = has
        ? prev.portals.filter((p) => p !== portalId)
        : [...prev.portals, portalId];
      return { ...prev, portals: next };
    });
  };

  const handleSave = async (e, publishOverride) => {
    if (e) e.preventDefault();
    setError('');

    if (!form.portals.length) {
      setError('Select at least one target portal (AIMF, DPIIT, or Startups).');
      return;
    }
    if (!form.title.trim()) {
      setError('Please enter an announcement headline.');
      return;
    }
    if (!form.summary.trim()) {
      setError('Please enter the announcement news / message.');
      return;
    }

    const published = publishOverride !== undefined ? publishOverride : form.published;
    const actionTab = form.actionMode === 'apply' || form.actionMode === 'events' ? form.actionMode : '';
    const actionUrl = form.actionMode === 'url' ? form.actionUrl.trim() : '';

    setSaving(true);
    try {
      const res = await saveAnnouncement({
        id: form.id || undefined,
        title: form.title,
        summary: form.summary,
        details: form.details,
        category: form.category,
        priority: form.priority,
        portals: form.portals,
        showOnHome: form.showOnHome,
        pinned: form.pinned,
        published,
        archived: false,
        actionText: form.actionMode === 'none' ? '' : (form.actionText.trim() || (actionTab === 'apply' ? 'Apply Now' : actionTab === 'events' ? 'View Schedule' : 'Learn More')),
        actionTab,
        actionUrl,
        createdAt: form.createdAt || undefined,
      });

      setComposerOpen(false);
      if (res.synced) {
        setBanner({
          kind: 'ok',
          text: published
            ? `Announcement published live to ${form.portals.map((id) => PORTAL_BY_ID[id]?.label || id).join(', ')}${form.showOnHome ? ' & Main Portal' : ''}.`
            : 'Announcement saved as draft.',
        });
      } else {
        setBanner({
          kind: 'warn',
          text: 'Saved in browser preview. Deploy the updated firestore.rules (firebase deploy --only firestore:rules) so all visitors receive this update live.',
        });
      }
    } catch (err) {
      setError(err.message || 'Could not save announcement.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item) => {
    const res = await toggleAnnouncementPublished(item);
    setBanner(
      res.synced
        ? { kind: 'ok', text: !item.published ? `Published "${item.title}" to selected portals.` : `Moved "${item.title}" to drafts.` }
        : { kind: 'warn', text: 'Updated in browser preview. Deploy firestore.rules to publish live across all visitors.' },
    );
  };

  const handleTogglePin = async (item) => {
    const res = await toggleAnnouncementPinned(item);
    if (!res.synced) {
      setBanner({ kind: 'warn', text: 'Pinned state saved in browser preview. Deploy firestore.rules to sync live.' });
    }
  };

  const handleDelete = async (item) => {
    const actionLabel = item.isDefault ? 'archive this default notice' : 'permanently delete this announcement';
    if (!window.confirm(`Are you sure you want to ${actionLabel}?\n\n"${item.title}"`)) return;
    const res = await deleteAnnouncement(item);
    setBanner(
      res.synced
        ? { kind: 'ok', text: item.isDefault ? 'Default notice archived from portals.' : 'Announcement deleted.' }
        : { kind: 'warn', text: 'Removed in browser preview. Deploy firestore.rules to sync deletion live.' },
    );
  };

  const handleRestore = async (item) => {
    const res = await saveAnnouncement({ ...item, archived: false, published: true });
    if (res.synced) {
      setBanner({ kind: 'ok', text: `Restored "${item.title}" to live portals.` });
    }
  };

  const archivedCount = announcements.filter((a) => a.archived).length;
  const totalPublished = activeList.filter((a) => a.published).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-gold-foil animate-pulse" />
            <span className="text-xs font-mono uppercase tracking-widest text-gold-text">
              Main Portal &amp; Sub-Portal Broadcast
            </span>
          </div>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-fg">
            Announcements Desk
          </h2>
          <p className="mt-1 text-sm text-fg-3">
            Announce news, protocol notices, and updates to the main portal across AIMF, DPIIT, and Startups.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openNew(portalFilter)}
          className="btn-primary h-11 px-5 text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" strokeWidth={2} />
          <span>New Announcement</span>
        </button>
      </div>

      {/* Sync / Status Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 border text-xs flex items-center justify-between gap-3 ${
            banner.kind === 'ok'
              ? 'border-[#0CA30C]/40 bg-[#0CA30C]/10 text-fg'
              : 'border-[#FAB219]/45 bg-[#FAB219]/10 text-fg'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {banner.kind === 'ok' ? (
              <Check className="w-4 h-4 text-[#3FC23F] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#FAB219] shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-fg-3 hover:text-fg p-1 cursor-pointer"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 Portals Overview Cards: 1. AIMF, 2. DPIIT, 3. Startups */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {ANNOUNCEMENT_PORTALS.map((portal) => {
          const Icon = PORTAL_ICONS[portal.id] || Megaphone;
          const stats = portalStats[portal.id] || { total: 0, published: 0, drafts: 0 };
          const selected = portalFilter === portal.id;

          return (
            <div
              key={portal.id}
              className={`ad-card rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                selected ? 'border-gold-foil bg-surface-3/80 ring-1 ring-gold-foil/30' : 'border-line bg-surface-2'
              }`}
            >
              <div>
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
                      {stats.published} <span className="text-fg-3 font-normal">live</span>
                    </span>
                    {stats.drafts > 0 && (
                      <span className="text-[#FAB219] tabular-nums">
                        {stats.drafts} draft{stats.drafts === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPortalFilter(selected ? 'all' : portal.id)}
                      className="text-xs font-medium text-fg-2 hover:text-fg cursor-pointer"
                    >
                      {selected ? 'Show All' : 'Filter'}
                    </button>
                    <span className="text-line">·</span>
                    <button
                      type="button"
                      onClick={() => openNew(portal.id)}
                      className="text-xs font-semibold text-gold-text hover:text-coral cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Announce
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Composer / Editor Panel */}
      {composerOpen && (
        <form
          onSubmit={(e) => handleSave(e)}
          className="surface-card rounded-2xl p-6 sm:p-7 border border-gold-foil/40 bg-surface-2 shadow-xl animate-fade-in space-y-5"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-line">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-gold-text">
                {form.id ? 'Edit Announcement' : 'Broadcast New Announcement'}
              </span>
              <h3 className="mt-0.5 font-serif text-xl text-fg">
                {form.id ? 'Update Portal Notice' : 'Compose News for Portals'}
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
              {ANNOUNCEMENT_PORTALS.map((portal) => {
                const checked = form.portals.includes(portal.id);
                const Icon = PORTAL_ICONS[portal.id] || Megaphone;
                return (
                  <button
                    key={portal.id}
                    type="button"
                    onClick={() => togglePortalInForm(portal.id)}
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

          {/* Headline & Meta */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6">
              <label htmlFor="ann-title" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                Announcement Headline <span className="text-coral">*</span>
              </label>
              <input
                id="ann-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Extended Deadline for Bilateral Deal-Room Applications"
                maxLength={240}
                required
                className="w-full h-11 px-3.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="ann-cat" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                Category
              </label>
              <select
                id="ann-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-11 px-3 rounded-xl bg-surface-1 border border-line text-sm text-fg focus:outline-none focus:border-gold-foil cursor-pointer"
              >
                {ANNOUNCEMENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="ann-prio" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                Priority Badge
              </label>
              <select
                id="ann-prio"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full h-11 px-3 rounded-xl bg-surface-1 border border-line text-sm text-fg focus:outline-none focus:border-gold-foil cursor-pointer"
              >
                {ANNOUNCEMENT_PRIORITIES.map((p) => (
                  <option key={p.label} value={p.label}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Summary */}
          <div>
            <label htmlFor="ann-summary" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
              News / Announcement Body <span className="text-coral">*</span>
            </label>
            <textarea
              id="ann-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Write the official news update that will appear on the main portal and selected AIMF / DPIIT / Startups portals..."
              maxLength={3000}
              required
              className="w-full p-3.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil resize-y"
            />
          </div>

          {/* Protocol details */}
          <div>
            <label htmlFor="ann-details" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
              Protocol Notes / Instructions <span className="text-fg-3/60">(optional)</span>
            </label>
            <textarea
              id="ann-details"
              rows={2}
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              placeholder="e.g. Reporting desk, timings, venue instructions, or eligibility guidance."
              maxLength={3000}
              className="w-full p-3.5 rounded-xl bg-surface-1 border border-line text-sm text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil resize-y"
            />
          </div>

          {/* Optional CTA + Visibility Toggles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-line/60">
            <div className="lg:col-span-4">
              <label htmlFor="ann-cta-mode" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                Action Button
              </label>
              <select
                id="ann-cta-mode"
                value={form.actionMode}
                onChange={(e) => setForm({ ...form, actionMode: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg focus:outline-none focus:border-gold-foil cursor-pointer"
              >
                <option value="none">No action button</option>
                <option value="apply">Open &ldquo;Apply For Events&rdquo; tab</option>
                <option value="events">Open &ldquo;Upcoming Events&rdquo; tab</option>
                <option value="pitch">Open &ldquo;Pitch Presentation&rdquo; tab</option>
                <option value="url">External link (URL)</option>
              </select>
            </div>

            {form.actionMode !== 'none' && (
              <div className="lg:col-span-4">
                <label htmlFor="ann-cta-text" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                  Button Label
                </label>
                <input
                  id="ann-cta-text"
                  type="text"
                  value={form.actionText}
                  onChange={(e) => setForm({ ...form, actionText: e.target.value })}
                  placeholder={
                    form.actionMode === 'apply'
                      ? 'Apply Now'
                      : form.actionMode === 'events'
                      ? 'View Schedule'
                      : form.actionMode === 'pitch'
                      ? 'Submit Pitch Deck'
                      : 'Read More'
                  }
                  maxLength={100}
                  className="w-full h-10 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                />
              </div>
            )}

            {form.actionMode === 'url' && (
              <div className="lg:col-span-4">
                <label htmlFor="ann-cta-url" className="block text-xs font-mono uppercase tracking-wider text-fg-3 mb-1.5">
                  Destination URL
                </label>
                <input
                  id="ann-cta-url"
                  type="text"
                  value={form.actionUrl}
                  onChange={(e) => setForm({ ...form, actionUrl: e.target.value })}
                  placeholder="https://www.bharatconnect.live/..."
                  maxLength={500}
                  className="w-full h-10 px-3 rounded-xl bg-surface-1 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-2">
            <label className="inline-flex items-center gap-2.5 text-xs text-fg cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.showOnHome}
                onChange={(e) => setForm({ ...form, showOnHome: e.target.checked })}
                className="w-4 h-4 accent-[#D9B36A] rounded"
              />
              <Globe className="w-3.5 h-3.5 text-gold-text" />
              <span>Feature on Main Conclave Portal (Home page)</span>
            </label>

            <label className="inline-flex items-center gap-2.5 text-xs text-fg cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
                className="w-4 h-4 accent-[#D9B36A] rounded"
              />
              <Pin className="w-3.5 h-3.5 text-gold-text" />
              <span>Pin to top of portals</span>
            </label>
          </div>

          <div className="pt-4 border-t border-line flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="btn-secondary h-10 px-4 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(null, false)}
              className="h-10 px-4 rounded-xl border border-line text-xs font-medium text-fg-2 hover:text-fg hover:bg-surface-3 cursor-pointer disabled:opacity-50"
            >
              Save as Draft
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary h-10 px-5 text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>{saving ? 'Publishing…' : form.id ? 'Update & Publish' : 'Publish to Portals'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPortalFilter('all')}
            className={`h-9 px-3.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
              portalFilter === 'all'
                ? 'bg-fg text-surface-0 border-fg font-semibold'
                : 'border-line text-fg-2 hover:text-fg hover:bg-surface-2'
            }`}
          >
            All Portals ({totalPublished} live)
          </button>

          {ANNOUNCEMENT_PORTALS.map((portal) => {
            const on = portalFilter === portal.id;
            const count = portalStats[portal.id]?.published || 0;
            return (
              <button
                key={portal.id}
                type="button"
                onClick={() => setPortalFilter(portal.id)}
                className={`h-9 px-3.5 rounded-full text-xs font-medium border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  on
                    ? 'bg-surface-3 border-gold-foil text-gold-text font-semibold'
                    : 'border-line text-fg-2 hover:text-fg hover:bg-surface-2'
                }`}
              >
                <span className="w-2 h-2 rounded-full" style={{ background: portal.color }} />
                <span>{portal.number}. {portal.label}</span>
                <span className="font-mono text-[10px] opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ad-select text-xs h-10"
            aria-label="Filter announcements by status"
          >
            <option value="active">Active &amp; Drafts ({activeList.length})</option>
            <option value="published">Published Only ({totalPublished})</option>
            <option value="drafts">Drafts ({activeList.length - totalPublished})</option>
            {archivedCount > 0 && <option value="archived">Archived Defaults ({archivedCount})</option>}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-fg-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search announcements…"
              className="h-10 pl-8 pr-3 rounded-xl bg-surface-2 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil w-52"
            />
          </div>
        </div>
      </div>

      {/* Announcements List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 border border-line text-center">
            <Megaphone className="w-8 h-8 text-fg-3 mx-auto mb-3 opacity-70" />
            <p className="text-sm text-fg">No announcements match the current filter.</p>
            <p className="mt-1 text-xs text-fg-3">
              Click &ldquo;New Announcement&rdquo; to broadcast news to AIMF, DPIIT, and Startups.
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <article
              key={item.id}
              className={`ad-card rounded-2xl p-5 sm:p-6 border transition-all ${
                !item.published
                  ? 'border-dashed border-[#FAB219]/45 bg-surface-2/70'
                  : item.pinned
                  ? 'border-gold-foil/60 bg-surface-2'
                  : 'border-line bg-surface-2'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center gap-2 mb-3">
                    {(item.portals || []).map((pid) => {
                      const p = PORTAL_BY_ID[pid];
                      if (!p) return null;
                      return (
                        <span
                          key={pid}
                          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium border border-line bg-surface-3 text-fg"
                        >
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: p.color }} />
                          <span>{p.number}. {p.label}</span>
                        </span>
                      );
                    })}

                    {item.showOnHome && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono border border-gold-foil/30 bg-gold-foil/10 text-gold-text">
                        <Globe className="w-3 h-3" /> Main Portal
                      </span>
                    )}

                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono border ${item.badgeCls}`}>
                      {item.priority}
                    </span>

                    <span className="text-xs font-mono text-fg-3">· {item.category}</span>

                    {item.pinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono bg-gold-foil text-[#141008] font-semibold">
                        <Pin className="w-3 h-3" /> PINNED
                      </span>
                    )}

                    {!item.published && !item.archived && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#FAB219]/15 text-[#FAB219] border border-[#FAB219]/40">
                        DRAFT
                      </span>
                    )}

                    {item.archived && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-surface-3 text-fg-3 border border-line">
                        ARCHIVED
                      </span>
                    )}

                    {item.source === 'default' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono text-fg-3 border border-line">
                        DEFAULT NOTICE
                      </span>
                    )}
                  </div>

                  <h3 className="font-serif text-lg sm:text-xl font-medium text-fg leading-snug">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm text-fg-2 leading-relaxed">{item.summary}</p>
                  {item.details && (
                    <p className="mt-2.5 text-xs text-fg-3 leading-relaxed border-l-2 border-gold-foil/40 pl-3 py-0.5">
                      {item.details}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-fg-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-gold-text" /> {item.date}
                    </span>
                    {item.updatedAt && <span>Updated {timeAgo(item.updatedAt)}</span>}
                    {item.actionText && (
                      <span className="text-gold-text inline-flex items-center gap-1">
                        CTA: {item.actionText}
                        {item.actionUrl && <ExternalLink className="w-3 h-3" />}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap lg:flex-col items-center lg:items-end gap-2 shrink-0">
                  {!item.archived ? (
                    <>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(item)}
                          title={item.pinned ? 'Unpin from top' : 'Pin to top'}
                          className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            item.pinned
                              ? 'border-gold-foil bg-gold-foil/15 text-gold-text'
                              : 'border-line text-fg-3 hover:text-fg hover:bg-surface-3'
                          }`}
                        >
                          {item.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          <span>{item.pinned ? 'Unpin' : 'Pin'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTogglePublish(item)}
                          title={item.published ? 'Move to draft (hide from portals)' : 'Publish live to portals'}
                          className={`h-8 px-2.5 rounded-lg border text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            item.published
                              ? 'border-[#0CA30C]/40 bg-[#0CA30C]/10 text-[#3FC23F] hover:bg-[#0CA30C]/20'
                              : 'border-[#FAB219]/40 bg-[#FAB219]/10 text-[#FAB219] hover:bg-[#FAB219]/20'
                          }`}
                        >
                          {item.published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{item.published ? 'Live' : 'Draft'}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="h-8 px-2.5 rounded-lg border border-line text-fg-2 hover:text-fg hover:bg-surface-3 text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="h-8 px-2.5 rounded-lg border border-line text-fg-3 hover:border-[#D03B3B] hover:text-[#E66767] hover:bg-[#D03B3B]/10 text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{item.isDefault ? 'Archive' : 'Delete'}</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRestore(item)}
                      className="h-8 px-3 rounded-lg border border-gold-foil/40 text-gold-text hover:bg-gold-foil/15 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore Notice</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
