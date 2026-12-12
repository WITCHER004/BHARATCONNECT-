import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, Bell, Building2, Clock, Megaphone, Pin, Rocket, Sparkles } from 'lucide-react';
import { ANNOUNCEMENT_PORTALS, PORTAL_BY_ID, mergePortalAnnouncements } from '../data/announcements';
import { watchAnnouncements } from '../data/registry';

const PORTAL_ICONS = {
  aimf: Sparkles,
  dpiit: Building2,
  startups: Rocket,
};

const href = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export default function PortalAnnouncementsSection({ onNavigate }) {
  const [activePortal, setActivePortal] = useState('all'); // 'all' | 'aimf' | 'dpiit' | 'startups'
  const [expanded, setExpanded] = useState(false);
  const [announcements, setAnnouncements] = useState(() =>
    mergePortalAnnouncements([], { homeOnly: true }),
  );

  useEffect(() => watchAnnouncements({ homeOnly: true }, setAnnouncements), []);

  const counts = useMemo(() => {
    const map = { all: announcements.length };
    ANNOUNCEMENT_PORTALS.forEach((p) => {
      map[p.id] = announcements.filter((a) => (a.portals || []).includes(p.id)).length;
    });
    return map;
  }, [announcements]);

  const filtered = useMemo(() => {
    if (activePortal === 'all') return announcements;
    return announcements.filter((a) => (a.portals || []).includes(activePortal));
  }, [announcements, activePortal]);

  const visible = expanded ? filtered : filtered.slice(0, 6);

  return (
    <section
      id="announcements"
      className="relative py-16 sm:py-20 bg-surface-1 border-t border-line scroll-mt-24"
    >
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-4 sm:px-8">
        {/* Header & Portal Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="ornament" aria-hidden="true">
              <svg viewBox="0 0 12 12" className="w-3 h-3">
                <path d="M6 0.8 L11.2 6 L6 11.2 L0.8 6 Z" fill="currentColor" />
              </svg>
            </span>
            <div className="mt-4 flex items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-gold-foil/15 text-gold-text border border-gold-foil/30">
                <span className="w-1.5 h-1.5 rounded-full bg-gold-foil animate-pulse" />
                Live Secretariat Bulletins
              </span>
            </div>
            <h2 className="mt-3 font-serif text-3xl sm:text-4xl font-medium text-fg tracking-[-0.01em]">
              Official Portal Announcements
            </h2>
            <p className="mt-3 text-[15px] text-fg-2 leading-relaxed">
              Latest updates, pavilion allocations, and deal-room notices published by the Bharat Connect Secretariat across our three flagship portals.
            </p>
          </div>

          {/* 3 Portal Filter Tabs: All, 1. AIMF, 2. DPIIT, 3. Startups */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Filter announcements by portal"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePortal === 'all'}
              onClick={() => { setActivePortal('all'); setExpanded(false); }}
              className={`h-10 px-4 rounded-full text-xs font-medium border transition-colors cursor-pointer flex items-center gap-2 ${
                activePortal === 'all'
                  ? 'bg-fg text-surface-0 border-fg font-semibold shadow-sm'
                  : 'border-line text-fg-2 hover:text-fg hover:border-line-strong bg-surface-2/60'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>All Portals</span>
              <span className="font-mono text-[10px] opacity-75">({counts.all})</span>
            </button>

            {ANNOUNCEMENT_PORTALS.map((portal) => {
              const Icon = PORTAL_ICONS[portal.id] || Megaphone;
              const selected = activePortal === portal.id;
              return (
                <button
                  key={portal.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => { setActivePortal(portal.id); setExpanded(false); }}
                  className={`h-10 px-4 rounded-full text-xs font-medium border transition-colors cursor-pointer flex items-center gap-2 ${
                    selected
                      ? 'bg-surface-3 border-gold-foil text-gold-text font-semibold shadow-sm'
                      : 'border-line text-fg-2 hover:text-fg hover:border-line-strong bg-surface-2/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" style={{ color: portal.color }} />
                  <span>{portal.number}. {portal.label}</span>
                  <span className="font-mono text-[10px] opacity-75">({counts[portal.id] ?? 0})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Announcements Cards */}
        {visible.length === 0 ? (
          <div className="surface-card rounded-2xl p-8 sm:p-10 border border-line text-center">
            <Megaphone className="w-7 h-7 text-gold-text mx-auto mb-3 opacity-80" />
            <h3 className="font-serif text-xl text-fg">
              {activePortal === 'all'
                ? 'No official announcements published yet'
                : `No main-portal bulletins for ${PORTAL_BY_ID[activePortal]?.label || 'this portal'} right now`}
            </h3>
            <p className="mt-1.5 text-sm text-fg-3 max-w-xl mx-auto">
              {activePortal === 'all'
                ? 'Live news and updates published by the Secretariat across AIMF, DPIIT, and Startups will appear here automatically.'
                : 'Visit the dedicated portal or switch back to All Portals to view announcements.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {activePortal !== 'all' && (
                <button
                  type="button"
                  onClick={() => setActivePortal('all')}
                  className="btn-secondary h-10 px-4 text-xs font-medium cursor-pointer"
                >
                  Show All Portals
                </button>
              )}
              {PORTAL_BY_ID[activePortal] ? (
                <button
                  type="button"
                  onClick={() => onNavigate?.(PORTAL_BY_ID[activePortal].route)}
                  className="btn-primary h-10 px-5 text-xs font-semibold cursor-pointer flex items-center gap-1.5"
                >
                  <span>Open {PORTAL_BY_ID[activePortal].label} Portal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                ANNOUNCEMENT_PORTALS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onNavigate?.(p.route)}
                    className="btn-secondary h-9 px-4 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: p.color }} />
                    <span>{p.number}. {p.label} Portal</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visible.map((ann) => {
              const primaryPortal = PORTAL_BY_ID[
                activePortal !== 'all' ? activePortal : (ann.portals || [])[0]
              ] || ANNOUNCEMENT_PORTALS[0];

              return (
                <article
                  key={ann.id}
                  className={`surface-card rounded-2xl p-6 border flex flex-col justify-between transition-all hover:border-gold-foil/50 ${
                    ann.pinned ? 'border-gold-foil/60' : 'border-line'
                  }`}
                >
                  <div>
                    {/* Portal Tags + Priority */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(ann.portals || []).map((pid) => {
                          const p = PORTAL_BY_ID[pid];
                          if (!p) return null;
                          return (
                            <span
                              key={pid}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border border-line bg-surface-3 text-fg"
                            >
                              <span className="w-1.5 h-1.5 rounded-full" style={{ background: p.color }} />
                              <span>{p.label}</span>
                            </span>
                          );
                        })}
                        {ann.pinned && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-gold-foil text-[#141008]">
                            <Pin className="w-2.5 h-2.5" /> PINNED
                          </span>
                        )}
                      </div>

                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-fg-3">
                        <Clock className="w-3 h-3 text-gold-text" />
                        <span>{ann.date}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mb-2.5">
                      <span className={`text-[10px] font-mono font-medium px-2 py-0.5 rounded-md border ${ann.badgeCls}`}>
                        {ann.priority}
                      </span>
                      <span className="text-[11px] font-mono text-fg-3">· {ann.category}</span>
                    </div>

                    <h3 className="font-serif text-xl font-medium text-fg leading-snug">
                      {ann.title}
                    </h3>

                    <p className="mt-2.5 text-sm text-fg-2 leading-relaxed line-clamp-4">
                      {ann.summary}
                    </p>

                    {ann.details && (
                      <p className="mt-3 text-xs text-fg-3 leading-relaxed border-l-2 border-gold-foil/40 pl-3 py-0.5 line-clamp-3">
                        {ann.details}
                      </p>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="mt-5 pt-4 border-t border-line/60 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate?.(primaryPortal.route)}
                      className="text-xs font-semibold text-gold-text hover:text-coral transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>Open {primaryPortal.label} Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {ann.actionUrl && (
                      <a
                        href={href(ann.actionUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-fg-2 hover:text-fg inline-flex items-center gap-1"
                      >
                        <span>{ann.actionText || 'Details'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {filtered.length > 6 && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="btn-secondary h-10 px-5 text-xs font-semibold cursor-pointer"
            >
              {expanded ? 'Show fewer announcements' : `Show all ${filtered.length} announcements`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
