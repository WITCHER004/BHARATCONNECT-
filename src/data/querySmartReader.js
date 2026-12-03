/*
  Real-time query text analyzer and instant FAQ matcher.
  Runs synchronously on every keystroke so the form reads user text at that instant:
  - Extracts Registration / Accreditation IDs (BMF.BC-..., BC.AIMF-...)
  - Auto-routes Inquiry Category & Department
  - Detects urgency cues and suggests concise subjects
  - Surfaces instant FAQ answers while typing
*/

export const QUERY_CATEGORIES = [
  { id: 'startup', label: 'Startup Showcase & Pavilion', dept: 'Startups & Innovation Desk', conciergeLabel: 'Startup Showcase' },
  { id: 'b2b', label: 'B2B Matchmaking & Deal Rooms', dept: 'Bilateral Trade Directorate', conciergeLabel: 'B2B Matchmaking' },
  { id: 'exhibition', label: 'Exhibition Stalls & Pavilions', dept: 'Exhibition & Space Operations', conciergeLabel: 'Exhibition Stalls' },
  { id: 'protocol', label: 'Diplomatic Protocol & Visas', dept: 'IACCIA Protocol Office', conciergeLabel: 'Diplomatic Protocol' },
  { id: 'programme', label: 'Programme & Keynotes', dept: 'Summit Content & Speaker Bureau', conciergeLabel: 'Programme & Keynotes' },
  { id: 'billing', label: 'Invoices, GST & Accreditations', dept: 'Finance & Accounts Secretariat', conciergeLabel: 'Invoices & Billing' },
  { id: 'general', label: 'General Conclave Inquiry', dept: 'General Information Bureau', conciergeLabel: 'General Inquiry' },
];

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CATEGORY_RULES = [
  {
    id: 'protocol',
    keywords: ['visa', 'passport', 'invitation letter', 'mea', 'embassy', 'diplomatic', 'protocol', 'airport', 'immigration', 'hotel', 'flight', 'clearance', 'minister', 'ministerial'],
  },
  {
    id: 'startup',
    keywords: ['startup', 'aimf', 'pitch', 'dpiit', 'founder', 'prototype', 'mvp', 'seed', 'venture', 'atal innovation', 'seo', 'showcase'],
  },
  {
    id: 'b2b',
    keywords: ['b2b', 'deal room', 'deal-room', 'investor', 'matchmaking', 'sovereign fund', 'family office', 'roundtable', 'mou', 'partnership', 'meeting'],
  },
  {
    id: 'exhibition',
    keywords: ['stall', 'booth', 'pavilion', 'floorplan', 'exhibitor', 'exhibition', 'fascia', 'fabrication', 'av screen', 'palash hall', '3x3', '6x3', '6x6', 'pod'],
  },
  {
    id: 'billing',
    keywords: ['gst', 'invoice', 'payment', 'utr', 'transaction', 'fee', 'receipt', 'refund', '5900', '5000', 'upi', 'neft', 'rtgs', 'imps', 'billing'],
  },
  {
    id: 'programme',
    keywords: ['schedule', 'agenda', 'keynote', 'speaker', 'plenary', 'gala', 'session', 'timing', 'delegate pass', 'registration date', 'closing date'],
  },
];

const URGENT_RE = /\b(urgent|asap|emergency|immediately|urgent attention|today|tomorrow|expedite|priority|flight today|visa deadline)\b/i;
const REF_ID_RE = /\b((?:BMF\.BC-(?:DGO|SEO|CBC|QRY|EVA)-\d{1,5})|(?:BC\.AIMF-\d{1,5}))\b/i;

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our',
  'out', 'has', 'have', 'with', 'this', 'that', 'from', 'they', 'will', 'what', 'when', 'where',
  'how', 'why', 'who', 'which', 'about', 'into', 'your', 'please', 'need', 'want', 'could', 'would',
  'should', 'there', 'their', 'some', 'more', 'hello', 'dear', 'team', 'sir', 'madam',
]);

/**
 * Instantly analyzes typed subject and message text.
 */
export function analyzeQueryText({ subject = '', message = '' } = {}) {
  const combined = `${subject} ${message}`.trim();
  const lower = combined.toLowerCase();

  // Extract registration / accreditation / ticket ID
  const idMatch = combined.match(REF_ID_RE);
  const detectedRegId = idMatch ? idMatch[1].toUpperCase() : '';

  // Score category keywords + reference ID prefixes
  let bestId = null;
  let bestScore = 0;
  let bestMatches = [];

  for (const rule of CATEGORY_RULES) {
    const matched = [];
    let score = 0;
    for (const kw of rule.keywords) {
      if (lower.includes(kw)) {
        matched.push(kw);
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (rule.id === 'startup' && /BMF\.BC-SEO-|BC\.AIMF-/i.test(combined)) score += 2;
    if (rule.id === 'exhibition' && /BMF\.BC-CBC-/i.test(combined)) score += 1;

    if (score > bestScore) {
      bestScore = score;
      bestId = rule.id;
      bestMatches = matched;
    }
  }

  const suggestedCategory = bestId ? QUERY_CATEGORIES.find((c) => c.id === bestId) || null : null;
  const detectedUrgent = URGENT_RE.test(combined);

  // Build concise subject suggestion if message is typed without a subject
  let suggestedSubject = '';
  const cleanMsg = message.trim();
  if (!subject.trim() && cleanMsg.length >= 12) {
    const firstSentence = cleanMsg.split(/[\n.!?]/)[0].trim();
    if (firstSentence.length >= 8) {
      suggestedSubject = firstSentence.length > 72 ? `${firstSentence.slice(0, 69).trim()}…` : firstSentence;
    }
  }

  return {
    detectedRegId,
    suggestedCategoryId: bestId,
    suggestedCategory,
    matchedKeywords: bestMatches.slice(0, 3),
    detectedUrgent,
    suggestedSubject,
    charCount: message.length,
    wordCount: cleanMsg ? cleanMsg.split(/\s+/).length : 0,
  };
}

/**
 * Matches top FAQ entries in real time as the user types.
 */
export function matchInstantFaqs(text, faqs = [], limit = 2) {
  const clean = String(text || '').trim().toLowerCase();
  if (clean.length < 8) return [];

  const tokens = [...new Set(
    clean
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t)),
  )];

  if (!tokens.length) return [];

  const scored = faqs
    .map((faq) => {
      const hayQ = faq.q.toLowerCase();
      const hayA = faq.a.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (hayQ.includes(tok)) score += 3;
        else if (hayA.includes(tok)) score += 1;
      }
      return { faq, score };
    })
    .filter((item) => item.score >= 3)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((item) => item.faq);
}
