import { useState, useEffect, useMemo } from 'react';
import {
  MessageSquare, X, Send, Check, ExternalLink,
  ShieldCheck, Sparkles, RotateCcw
} from 'lucide-react';
import { STATUS_TEXT } from '../pages/QueryPage';
import { submitQuery, findMyRecord, warmQueryConnection } from '../data/registry';
import { hasAccepted, accept, TERMS_LINK } from '../data/terms';
import { useAuth } from '../auth/AuthContext';
import { QUERY_CATEGORIES, EMAIL_RE, analyzeQueryText } from '../data/querySmartReader';

const CONCIERGE_DRAFT_KEY = 'bc-concierge-draft';

const EMPTY_CONCIERGE = {
  categoryId: 'general',
  name: '',
  email: '',
  message: '',
  categoryLocked: false,
};

function loadConciergeDraft() {
  if (typeof localStorage === 'undefined') return EMPTY_CONCIERGE;
  try {
    const raw = localStorage.getItem(CONCIERGE_DRAFT_KEY);
    if (!raw) return EMPTY_CONCIERGE;
    return { ...EMPTY_CONCIERGE, ...JSON.parse(raw) };
  } catch {
    return EMPTY_CONCIERGE;
  }
}

export default function QueryConciergeModal({ onNavigate }) {
  const { user } = useAuth();
  const initialDraft = useMemo(() => loadConciergeDraft(), []);
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState('quick'); // 'quick' | 'track' | 'success'
  const [name, setName] = useState(initialDraft.name);
  const [email, setEmail] = useState(initialDraft.email);
  const [message, setMessage] = useState(initialDraft.message);
  const [categoryId, setCategoryId] = useState(initialDraft.categoryId);
  const [categoryLocked, setCategoryLocked] = useState(initialDraft.categoryLocked);
  const [autoRouted, setAutoRouted] = useState(false);
  const [ticketId, setTicketId] = useState('');
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);
  const [agreed, setAgreed] = useState(() => hasAccepted('query'));
  const [sendError, setSendError] = useState('');

  // Quick lookup state
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [searched, setSearched] = useState(false);

  // Pre-warm Firebase Auth & Firestore channel the instant the concierge opens
  useEffect(() => {
    if (isOpen) warmQueryConnection();
  }, [isOpen]);

  // Autofill name and email from signed-in account if empty
  useEffect(() => {
    if (!user) return;
    if (!name) setName(user.name || '');
    if (!email) setEmail(user.email || '');
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save concierge draft on every change
  useEffect(() => {
    if (typeof localStorage === 'undefined' || mode === 'success') return;
    try {
      const hasDraft = Boolean(name.trim() || email.trim() || message.trim());
      if (hasDraft) {
        localStorage.setItem(CONCIERGE_DRAFT_KEY, JSON.stringify({ categoryId, name, email, message, categoryLocked }));
      } else {
        localStorage.removeItem(CONCIERGE_DRAFT_KEY);
      }
    } catch { /* storage unavailable */ }
  }, [categoryId, name, email, message, categoryLocked, mode]);

  const smartRead = useMemo(() => analyzeQueryText({ message }), [message]);
  const hasDraft = Boolean(name.trim() || email.trim() || message.trim());
  const canSubmit = Boolean(name.trim() && EMAIL_RE.test(email.trim()) && message.trim() && agreed);

  const handleMessageChange = (val) => {
    warmQueryConnection();
    setMessage(val);
    const analysis = analyzeQueryText({ message: val });
    if (!categoryLocked && analysis.suggestedCategoryId && analysis.suggestedCategoryId !== categoryId) {
      setCategoryId(analysis.suggestedCategoryId);
      setAutoRouted(true);
    }
  };

  const clearDraft = () => {
    setName(user?.name || '');
    setEmail(user?.email || '');
    setMessage('');
    setCategoryId('general');
    setCategoryLocked(false);
    setAutoRouted(false);
    try { localStorage.removeItem(CONCIERGE_DRAFT_KEY); } catch { /* ignore */ }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    accept('query');
    setSending(true);
    setSendError('');
    const catObj = QUERY_CATEGORIES.find((c) => c.id === categoryId);
    const catLabel = catObj?.label || 'General Conclave Inquiry';
    try {
      const newTicket = await submitQuery(
        {
          fullName: name.trim(),
          email: email.trim(),
          category: catLabel,
          dept: catObj?.dept || 'Secretariat Fast-Track Desk',
          regId: smartRead.detectedRegId,
          subject: smartRead.suggestedSubject || catLabel,
          message: message.trim(),
          urgent: smartRead.detectedUrgent,
        },
        {
          onTicketAssigned: (serverRef) => setTicketId(serverRef),
        }
      );
      try { localStorage.removeItem(CONCIERGE_DRAFT_KEY); } catch { /* ignore */ }
      setTicketId(newTicket);
      setMode('success');
    } catch {
      setSendError('We could not send your query. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  // the visitor's own records only; the database refuses anyone else's
  const handleLookup = async (e) => {
    e.preventDefault();
    const q = lookupId.trim().toUpperCase();
    if (!q) return;
    const r = await findMyRecord(q);
    setSearched(true);
    setLookupResult(r ? {
      title: r.id,
      subtitle: r.type === 'query' ? r.category || r.subject : r.organisation || r.detail || r.name,
      status: STATUS_TEXT[r.status] || 'Received',
    } : null);
  };

  const handleCopy = (txt) => {
    navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <>
      {/* Floating Trigger Button */}
      <div
        className="fixed right-4 sm:right-6 z-40"
        style={{ bottom: 'max(1rem, calc(env(safe-area-inset-bottom) + 0.5rem))' }}
      >
        <button
          onClick={() => setIsOpen(!isOpen)}
          aria-label="Open Secretariat Query Desk"
          className="group relative flex items-center justify-center gap-2.5 w-12 sm:w-auto h-12 sm:px-4 rounded-full bg-surface-0/95 backdrop-blur-md border border-gold-foil/40 text-fg shadow-xl hover:border-gold-foil transition-colors duration-200 cursor-pointer motion-safe:active:scale-95 [-webkit-tap-highlight-color:transparent]"
        >
          <span className="absolute top-2 right-2 sm:static w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-coral animate-pulse" />
          <MessageSquare className="w-[18px] h-[18px] sm:w-4 sm:h-4 text-gold-text" />
          <span className="hidden sm:inline text-xs font-semibold pr-1">
            Query desk
          </span>
        </button>
      </div>

      {/* Floating Query Drawer */}
      {isOpen && (
        <div
          className="fixed inset-0 sm:inset-auto sm:bottom-22 sm:right-6 z-50 sm:w-[420px] sm:max-h-[90vh] flex flex-col surface-card bg-surface-0/98 backdrop-blur-2xl rounded-none sm:rounded-2xl border-0 sm:border border-line-strong shadow-2xl motion-safe:animate-slide-up overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:p-0"
        >
          {/* Drawer Header */}
          <div className="p-4 sm:p-5 border-b border-line flex items-center justify-between bg-surface-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-gold-foil/15 border border-gold-foil/30 flex items-center justify-center text-gold-text">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-fg">Secretariat Helpdesk</h3>
                <p className="text-[11px] text-fg-3">BABC 2026 Concierge</p>
              </div>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-fg-3 hover:text-fg hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Subheader Modes */}
          <div className="flex border-b border-line text-xs font-medium">
            <button
              onClick={() => { setMode('quick'); }}
              className={`flex-1 py-2.5 text-center transition-colors cursor-pointer ${
                mode === 'quick' ? 'text-fg border-b-2 border-gold-foil bg-surface-2/40 font-semibold' : 'text-fg-3 hover:text-fg'
              }`}
            >
              Ask a Query
            </button>
            <button
              onClick={() => { setMode('track'); }}
              className={`flex-1 py-2.5 text-center transition-colors cursor-pointer ${
                mode === 'track' ? 'text-fg border-b-2 border-gold-foil bg-surface-2/40 font-semibold' : 'text-fg-3 hover:text-fg'
              }`}
            >
              Track ID / Ticket
            </button>
          </div>

          {/* Content Body */}
          <div className="p-4 sm:p-5 overflow-y-auto flex-1 text-sm">
            {mode === 'quick' && (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {hasDraft && (
                  <div className="flex items-center justify-between text-[11px] text-fg-3 pb-1">
                    <span className="inline-flex items-center gap-1 text-emerald-500 font-mono">
                      <Check className="w-3 h-3" />
                      Draft auto-saved
                    </span>
                    <button
                      type="button"
                      onClick={clearDraft}
                      className="inline-flex items-center gap-1 hover:text-coral transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Clear
                    </button>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-fg-2">Inquiry Department</label>
                    {autoRouted && !categoryLocked && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-gold-text">
                        <Sparkles className="w-2.5 h-2.5" />
                        Auto-routed
                      </span>
                    )}
                  </div>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      setCategoryLocked(true);
                      setAutoRouted(false);
                    }}
                    className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-line text-xs text-fg focus:outline-none focus:border-gold-foil cursor-pointer"
                  >
                    {QUERY_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-fg-2 mb-1">Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Your Name"
                      value={name}
                      onFocus={warmQueryConnection}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-fg-2 mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={email}
                      onFocus={warmQueryConnection}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-2 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-1">
                    <label className="block text-xs font-medium text-fg-2">Your Query *</label>
                    <span className="text-[10px] font-mono text-fg-3 tabular-nums">{smartRead.charCount}/5000</span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    maxLength={5000}
                    placeholder="Write your query — department & ID are read automatically as you type..."
                    value={message}
                    onChange={(e) => handleMessageChange(e.target.value)}
                    className="w-full p-2.5 rounded-lg bg-surface-2 border border-line text-xs text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil resize-none"
                  />
                  {smartRead.detectedRegId && (
                    <p className="mt-1 text-[11px] font-mono text-emerald-500 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>Linked ID detected: {smartRead.detectedRegId}</span>
                    </p>
                  )}
                </div>

                <label className="flex items-start gap-2 text-xs text-fg-2 cursor-pointer">
                  <input type="checkbox" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 accent-[#D9604A]" />
                  <span>
                    I agree to the helpdesk terms and the{' '}
                    <a href={TERMS_LINK} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-fg">Registration Terms</a>.
                  </span>
                </label>
                {sendError && <p className="text-xs text-negative" role="alert">{sendError}</p>}
                <button
                  type="submit"
                  disabled={sending || !canSubmit}
                  className="w-full btn-primary h-10 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer mt-1 whitespace-nowrap disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? 'Sending…' : 'Submit Query (Issue Ticket)'}
                </button>
              </form>
            )}

            {mode === 'track' && (
              <div className="space-y-4">
                <form onSubmit={handleLookup} className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. BMF.BC-SEO-00001 or BMF.BC-QRY-00001"
                    value={lookupId}
                    onChange={(e) => setLookupId(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-lg bg-surface-2 border border-line text-xs font-mono text-fg placeholder:text-fg-3 focus:outline-none focus:border-gold-foil"
                  />
                  <button type="submit" className="btn-primary h-9 px-3 text-xs font-semibold cursor-pointer">
                    Verify
                  </button>
                </form>

                {searched && (
                  <div>
                    {lookupResult ? (
                      <div className="p-3.5 rounded-xl bg-surface-2 border border-line-strong space-y-2 animate-fade-in">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-semibold text-fg">{lookupResult.title}</span>
                          <span className="text-[10px] text-positive bg-positive/10 border border-positive/20 px-2 py-0.5 rounded-full font-medium">
                            {lookupResult.status}
                          </span>
                        </div>
                        <p className="text-xs text-fg-2">{lookupResult.subtitle}</p>
                      </div>
                    ) : (
                      <p className="text-xs text-fg-3 text-center py-4">No record found. Check the ID spelling or submit a query.</p>
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-line text-xs text-fg-3">
                  <p>Tip: Enter your Startup Registration ID (<span className="font-mono text-gold-text">BMF.BC-SEO-00001</span>) or ticket reference.</p>
                </div>
              </div>
            )}

            {mode === 'success' && (
              <div className="text-center py-4 space-y-4 animate-fade-in">
                <div className="w-10 h-10 rounded-full bg-fg text-surface-0 flex items-center justify-center mx-auto">
                  <Check className="w-5 h-5" strokeWidth={2.5} />
                </div>
                <div>
                  <h4 className="font-serif text-lg font-medium text-fg">Query Ticket Issued</h4>
                  <p className="text-xs text-fg-2 mt-1">Secretariat will respond to {email} within 24 hours.</p>
                </div>

                <div className="p-3 rounded-xl bg-surface-1 border border-gold-foil/40 flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold text-fg">{ticketId}</span>
                  <button
                    onClick={() => handleCopy(ticketId)}
                    className="text-xs text-gold-text hover:text-fg font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <button
                  onClick={() => {
                    setMode('quick');
                    clearDraft();
                  }}
                  className="btn-secondary h-8 px-4 text-xs cursor-pointer"
                >
                  Send another message
                </button>
              </div>
            )}
          </div>

          {/* Drawer Footer Link to Full Page */}
          <div className="p-3 bg-surface-1 border-t border-line flex items-center justify-between text-xs">
            <span className="text-fg-3">Need detailed assistance?</span>
            <button
              onClick={() => {
                setIsOpen(false);
                onNavigate?.('query');
              }}
              className="text-gold-text hover:text-fg font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Open Full Secretariat Desk
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
