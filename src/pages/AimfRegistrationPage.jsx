import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check, Copy, ExternalLink, FileText, Mail, Phone, Globe, ArrowLeft, ArrowRight, Printer, CheckCircle2,
} from 'lucide-react';
import * as aimfForm from '../data/aimfForm';
import * as dpiitForm from '../data/dpiitForm';
import SignInGate from '../auth/SignInGate';
import { useAuth } from '../auth/AuthContext';
import { submitRegistration, watchMyAimfAccreditations, watchMyDpiitAccreditations } from '../data/registry';
import { sendFormSubmissionEmail } from '../data/mailer';
import AimfPage from './AimfPage';

const ICON = { className: 'w-4 h-4', strokeWidth: 1.5 };

const REG_PROFILES = {
  aimf: {
    form: aimfForm,
    draftKey: 'bc-aimf-draft',
    lastIdKey: 'bc-aimf-last-id',
    watcher: watchMyAimfAccreditations,
    submitType: 'aimf',
    prefix: 'BC.AIMF',
    sampleId: 'BC.AIMF-00001',
    formId: 'aimf-form',
    detailPrefix: 'AIMF startup showcase',
    pavilionName: 'AIMF Pavilion',
    heroTitlePrefix: 'Register your startup for the',
    heroTitleHighlight: 'Atal Innovation Mission Forum (AIMF)',
    heroDesc: (orgName) =>
      `Complimentary registration makes your startup eligible for invitations to upcoming events of ${orgName}, including the Atal Innovation Mission Forum at the Bharat-Arab Business Conclave, where you may present your venture to investors and key stakeholders.`,
    gateTitle: 'Sign in to register for AIMF',
    gateReason: 'AIMF registration needs an account (Google, Apple, or email), so your application and unique Registration ID [BC.AIMF-numbers] stay tied to you.',
    portalType: 'aimf',
    receivedTitle: 'AIMF Registration Received!',
    welcomePortal: 'Welcome to your AIMF Portal.',
    returnDashboard: 'Return to AIMF Dashboard',
    registerAnotherLabel: 'Register Another Startup',
    confirmedHeading: 'Startup Accredited (AIMF)',
    idLabel: 'AIMF accreditation ID',
    idDesc: 'Your unique alphanumeric identifier [BC.AIMF-numbers] for the Atal Innovation Mission Forum.',
    eventNote: 'AIMF registration is complimentary (₹0), and each event\'s participation criteria and terms are shared after successful registration.',
    legalIntro: 'This information is used only to verify your startup registration under AIMF. Please do not provide any personal identity numbers or sensitive identification details of the founders.',
    pitchIntro: 'These help us present your startup to investors at the right event. For Google Drive links, set sharing to “Anyone with the link can view”.',
    stepStartupLabel: 'Startup details',
    reviewEntityTitle: 'Startup',
  },
  dpiit: {
    form: dpiitForm,
    draftKey: 'bc-dpiit-draft',
    lastIdKey: 'bc-dpiit-last-id',
    watcher: watchMyDpiitAccreditations,
    submitType: 'dpiit',
    prefix: 'BC.DPIIT',
    sampleId: 'BC.DPIIT-00001',
    formId: 'dpiit-form',
    detailPrefix: 'DPIIT Startup Program',
    pavilionName: 'DPIIT Startup Pavilion',
    heroTitlePrefix: 'Register for',
    heroTitleHighlight: 'Collaboration with DPIIT Startup Program',
    heroDesc: () =>
      'Please fill this form to register your startup or business under Collaboration with DPIIT Startup Program at Bharat Connect 2026 (Bharat-Arab Business Conclave), Yashobhoomi, New Delhi.',
    gateTitle: 'Sign in to register for DPIIT Startup Program',
    gateReason: 'Collaboration with DPIIT Startup Program needs an account (Google, Apple, or email), so your startup or business application and unique Registration ID [BC.DPIIT-numbers] stay tied to you.',
    portalType: 'dpiit',
    receivedTitle: 'DPIIT Collaboration Registration Received!',
    welcomePortal: 'Welcome to your DPIIT Collaboration Portal.',
    returnDashboard: 'Return to DPIIT Dashboard',
    registerAnotherLabel: 'Register Another Startup / Business',
    confirmedHeading: 'Accredited (DPIIT Startup Program)',
    idLabel: 'DPIIT accreditation ID',
    idDesc: 'Your unique alphanumeric identifier [BC.DPIIT-numbers] for Collaboration with DPIIT Startup Program.',
    eventNote: 'Please fill this form to register your startup or business. Collaboration with DPIIT Startup Program registration is complimentary (₹0), and event criteria are shared after registration.',
    legalIntro: 'This information is used only to verify your startup or business registration under Collaboration with DPIIT Startup Program. Please do not provide any personal identity numbers of founders.',
    pitchIntro: 'These help us present your startup or business to investors and bilateral partners. For Google Drive links, set sharing to “Anyone with the link can view”.',
    stepStartupLabel: 'Startup / Business details',
    reviewEntityTitle: 'Startup / Business',
  },
};

const EMPTY = {
  email: '',
  fullName: '', designation: '', designationOther: '', commEmail: '', phone: '', address: '',
  applicantCategory: 'Startup',
  entityName: '', brandNames: '', entityType: '', incorporationDate: '', sectors: [], sectorOther: '',
  stage: '', website: '', pitch: '', description: '',
  pan: '', regNumber: '', gstin: '', dpiitStatus: '', dpiitNumber: '', dpiitCertificate: '',
  pitchDeck: '', demoVideo: '', productImages: '', ipHeld: '', ipDetails: '',
  terms: false,
  declAuthority: false, declData: false, heardFrom: '',
};

const today = () => new Date().toISOString().slice(0, 10);
const words = (s) => (s?.trim() ? s.trim().split(/\s+/).length : 0);

const VALID_SECTOR_VALUES = new Set([...aimfForm.SECTORS.map((s) => s.value), '__other']);

function loadDraft(draftKey) {
  try {
    const raw = localStorage.getItem(draftKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      ...EMPTY,
      ...parsed,
      sectors: Array.isArray(parsed.sectors) ? parsed.sectors.filter((s) => VALID_SECTOR_VALUES.has(s)) : [],
    };
  } catch {
    return null;
  }
}

/* ── validation, per step ───────────────────────────── */

function validateStep(step, v, steps) {
  const e = {};
  const VALIDATION = aimfForm.VALIDATION;
  const req = (k, msg = 'This field is required') => { if (!String(v[k] ?? '').trim()) e[k] = msg; };
  const url = (k) => { if (v[k]?.trim() && !VALIDATION.url.test(v[k].trim())) e[k] = 'Please enter a valid link starting with https://'; };

  switch (steps[step].id) {
    case 'event':
      req('email');
      if (v.email && !VALIDATION.email.test(v.email.trim())) e.email = 'Please enter a valid email address';
      break;
    case 'founder':
      req('fullName');
      req('designation', 'Please choose a designation');
      if (v.designation === '__other' && !v.designationOther?.trim()) e.designationOther = 'Please enter your designation';
      req('commEmail');
      if (v.commEmail && !VALIDATION.email.test(v.commEmail.trim())) e.commEmail = 'Please enter a valid email address';
      req('phone');
      if (v.phone && !VALIDATION.phone.test(v.phone.trim())) e.phone = 'Please enter a valid phone number';
      req('address');
      break;
    case 'startup':
      req('entityName');
      req('brandNames');
      req('entityType', 'Please choose the type of entity');
      req('incorporationDate');
      if (v.incorporationDate > today()) e.incorporationDate = 'The date cannot be in the future';
      if (!v.sectors?.length) e.sectors = 'Please tick at least one sector';
      if (v.sectors?.includes('__other') && !v.sectorOther?.trim()) e.sectorOther = 'Please describe your sector';
      req('stage', 'Please choose a stage');
      url('website');
      req('description');
      if (v.description?.length > VALIDATION.descriptionMaxChars) e.description = 'Your response is too long. Please shorten it';
      break;
    case 'legal':
      req('pan');
      if (v.pan && !VALIDATION.pan.test(v.pan.trim())) e.pan = 'Please enter a valid 10-character PAN';
      req('regNumber');
      if (v.gstin?.trim() && !VALIDATION.gstin.test(v.gstin.trim())) e.gstin = 'Please enter a valid 15-character GSTIN';
      req('dpiitStatus', 'Please choose an option');
      url('dpiitCertificate');
      break;
    case 'pitch':
      url('pitchDeck');
      url('demoVideo');
      url('productImages');
      req('ipHeld', 'Please choose an option');
      break;
    case 'terms':
      if (!v.terms) e.terms = 'Please accept the terms to continue';
      break;
    case 'declaration':
      if (!v.declAuthority) e.declAuthority = 'This declaration is mandatory';
      if (!v.declData) e.declData = 'This declaration is mandatory';
      break;
    default:
  }
  return e;
}

/* ── fields ─────────────────────────────────────────── */

const inputCls = (err) =>
  `w-full h-11 px-3 rounded-[10px] bg-surface-2 border text-[15px] text-fg placeholder:text-fg-3 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral/60 ${
    err ? 'border-negative' : 'border-line-strong hover:border-fg-3'
  }`;

function Field({ id, label, hint, required, error, children, counter }) {
  return (
    <div data-field={id}>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="block text-sm font-medium text-fg">
          {label}
          {required ? <span className="text-coral-text"> *</span> : <span className="text-fg-3 font-normal"> (optional)</span>}
        </label>
        {counter}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-fg-2">{hint}</p>}
      <div className="mt-2">{children}</div>
      {error && <p id={`${id}-err`} className="mt-2 text-sm text-negative" role="alert">{error}</p>}
    </div>
  );
}

function described(id, hint, error) {
  return [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
}

function Text({ id, label, hint, required, value, onChange, error, type = 'text', ...rest }) {
  return (
    <Field id={id} label={label} hint={hint} required={required} error={error}>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={described(id, hint, error)}
        className={inputCls(error)}
        {...rest}
      />
    </Field>
  );
}

function Area({ id, label, hint, required, value, onChange, error, rows = 4, counter, ...rest }) {
  return (
    <Field id={id} label={label} hint={hint} required={required} error={error} counter={counter}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={described(id, hint, error)}
        className={`${inputCls(error)} h-auto py-3 leading-relaxed resize-y`}
        {...rest}
      />
    </Field>
  );
}

function Choice({ id, label, hint, required, options, value, onChange, error, columns = 2, other }) {
  return (
    <fieldset data-field={id}>
      <legend className="text-sm font-medium text-fg">
        {label}
        {required ? <span className="text-coral-text"> *</span> : <span className="text-fg-3 font-normal"> (optional)</span>}
      </legend>
      {hint && <p className="mt-1 text-sm text-fg-2">{hint}</p>}
      <div className={`mt-3 grid grid-cols-1 ${columns === 3 ? 'sm:grid-cols-3' : columns === 2 ? 'sm:grid-cols-2' : ''} gap-2`}>
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const text = typeof opt === 'string' ? opt : opt.label;
          const on = value === val;
          return (
            <label
              key={val}
              className={`min-h-11 px-3 py-2 rounded-[10px] border flex items-center gap-3 text-[15px] cursor-pointer transition-colors ${
                on ? 'bg-surface-3 border-fg text-fg' : 'bg-surface-2 border-line-strong text-fg hover:border-fg-3'
              }`}
            >
              <input type="radio" name={id} value={val} checked={on} onChange={() => onChange(val)} className="accent-teal-deep w-4 h-4" />
              {text}
            </label>
          );
        })}
      </div>
      {other}
      {error && <p className="mt-2 text-sm text-negative" role="alert">{error}</p>}
    </fieldset>
  );
}

function Agree({ id, label, checked, onChange, error, children }) {
  return (
    <div data-field={id}>
      {label && <p className="text-sm font-medium text-fg mb-3">{label}<span className="text-coral-text"> *</span></p>}
      <label
        className={`flex gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
          checked ? 'bg-surface-3 border-fg' : error ? 'bg-surface-2 border-negative' : 'bg-surface-2 border-line-strong hover:border-fg-3'
        }`}
      >
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-teal-deep w-4 h-4 mt-1 shrink-0" />
        <span className="text-[15px] text-fg leading-relaxed">{children}</span>
      </label>
      {error && <p className="mt-2 text-sm text-negative" role="alert">{error}</p>}
    </div>
  );
}

function StepTitle({ title, intro }) {
  return (
    <div className="mb-8">
      <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">{title}</h2>
      {intro && <p className="mt-3 text-[15px] text-fg-2 leading-relaxed max-w-2xl">{intro}</p>}
    </div>
  );
}

/* ── the portal ─────────────────────────────────────── */

export default function AimfRegistrationPage({ onNavigate, variant = 'aimf' }) {
  const cfg = REG_PROFILES[variant] || REG_PROFILES.aimf;
  const {
    TERMS_URL, ORGANISER, EVENT, DOCUMENTS,
    DESIGNATIONS, ENTITY_TYPES, SECTORS, STAGES, DPIIT_STATUS, HEARD_FROM,
    TERMS_TEXT, DECLARATION_AUTHORITY, DECLARATION_DATA, VALIDATION,
  } = cfg.form;

  const STEPS = useMemo(() => [
    { id: 'event', label: 'The event' },
    { id: 'founder', label: 'Applicant details' },
    { id: 'startup', label: cfg.stepStartupLabel },
    { id: 'legal', label: 'Legal and compliance' },
    { id: 'pitch', label: 'Pitch materials' },
    { id: 'terms', label: 'Terms and conditions' },
    { id: 'declaration', label: 'Declaration' },
    { id: 'review', label: 'Review and submit' },
  ], [cfg.stepStartupLabel]);

  const { user } = useAuth();
  const [myAccreditations, setMyAccreditations] = useState([]);
  const [formOpen, setFormOpen] = useState(() => !!loadDraft(cfg.draftKey));
  const [values, setValues] = useState(() => loadDraft(cfg.draftKey) ?? EMPTY);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | sent | failed
  const [assignedId, setAssignedId] = useState(() => {
    try {
      return localStorage.getItem(cfg.lastIdKey) || '';
    } catch {
      return '';
    }
  });
  const [copiedId, setCopiedId] = useState(false);
  const [hasDraft] = useState(() => { const d = loadDraft(cfg.draftKey); return !!(d && (d.email || d.fullName || d.entityName)); });
  const panelRef = useRef(null);

  useEffect(() => {
    if (!user) {
      setMyAccreditations([]);
      return undefined;
    }
    return cfg.watcher(user, (list) => {
      setMyAccreditations(list);
      if (list.length > 0 && !loadDraft(cfg.draftKey)) {
        setFormOpen(false);
      } else if (list.length === 0) {
        setFormOpen(true);
      }
    });
  }, [user, cfg]);

  const copyId = async (idText) => {
    try {
      await navigator.clipboard.writeText(idText);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch { /* clipboard blocked */ }
  };

  const set = (k) => (val) => {
    setValues((v) => ({ ...v, [k]: val }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };

  // save progress as they type
  useEffect(() => {
    if (status === 'sent') return;
    try { localStorage.setItem(cfg.draftKey, JSON.stringify(values)); } catch { /* storage unavailable */ }
  }, [values, status, cfg.draftKey]);

  // carry the first email into the communication email
  useEffect(() => {
    if (step === 1 && !values.commEmail && values.email) setValues((v) => ({ ...v, commEmail: v.email }));
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = (i) => {
    setStep(i);
    setErrors({});
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const next = () => {
    const e = validateStep(step, values, STEPS);
    if (Object.keys(e).length) {
      setErrors(e);
      requestAnimationFrame(() => {
        const first = panelRef.current?.querySelector(`[data-field="${Object.keys(e)[0]}"]`);
        first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        first?.querySelector('input, textarea, select')?.focus({ preventScroll: true });
      });
      return;
    }
    goTo(Math.min(step + 1, STEPS.length - 1));
  };

  const reachable = useMemo(() => {
    let i = 0;
    while (i < STEPS.length - 1 && !Object.keys(validateStep(i, values, STEPS)).length) i++;
    return i;
  }, [values, STEPS]);

  const submit = async () => {
    for (let i = 0; i < STEPS.length - 1; i++) {
      const e = validateStep(i, values, STEPS);
      if (Object.keys(e).length) { setStep(i); setErrors(e); return; }
    }
    setStatus('sending');
    const sectors = values.sectors.map((s) => (s === '__other' && values.sectorOther ? values.sectorOther : s));
    let uniqueId;
    try {
      uniqueId = await submitRegistration(cfg.submitType, {
        name: values.fullName,
        email: values.commEmail || values.email,
        organisation: values.entityName || values.brandNames,
        country: 'India',
        detail: values.brandNames
          ? `${variant === 'dpiit' ? `${values.applicantCategory || 'Startup'} · ` : ''}Brand: ${values.brandNames}`
          : cfg.detailPrefix,
        sector: sectors.join(', '),
        phone: values.phone,
        payment: 'Complimentary (₹0)',
        profile: { brand: values.brandNames || values.entityName, sectors, stage: values.stage, website: values.website, pitch: values.pitch },
        details: values,
      });
    } catch {
      setStatus('failed');
      return;
    }

    sendFormSubmissionEmail(
      values.fullName || user?.name,
      values.commEmail || values.email || user?.email,
    );
    setAssignedId(uniqueId);
    try { localStorage.setItem(cfg.lastIdKey, uniqueId); } catch { /* storage unavailable */ }
    setStatus('sent');
    setFormOpen(false);
    try { localStorage.removeItem(cfg.draftKey); } catch { /* storage unavailable */ }
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  };

  const clearForm = () => {
    if (!window.confirm('Clear every answer in this registration?')) return;
    setValues(EMPTY);
    setErrors({});
    setStep(0);
    try { localStorage.removeItem(cfg.draftKey); } catch { /* storage unavailable */ }
  };

  const v = values;
  const descWords = words(v.description);

  /* ── step bodies (exact Startup form copy, free) ─── */

  const body = () => {
    switch (STEPS[step].id) {
      case 'event':
        return (
          <>
            <StepTitle title="The upcoming event" intro={EVENT.byline} />
            <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
              <div className="md:col-span-5 surface-card rounded-2xl p-6">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="text-xs font-mono px-2.5 py-1 rounded bg-surface-3 text-gold-text border border-gold-foil/30">
                    Complimentary Registration · ₹0 (Free)
                  </span>
                </div>
                <h3 className="font-serif text-xl font-medium text-fg leading-snug">{EVENT.title}</h3>
                <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div><dt className="text-fg-3">Venue</dt><dd className="mt-1 text-fg">{EVENT.venue}</dd></div>
                  <div><dt className="text-fg-3">Dates</dt><dd className="mt-1 text-fg">{EVENT.dates}</dd></div>
                  <div><dt className="text-fg-3">Where</dt><dd className="mt-1 text-fg">{EVENT.pavilion}</dd></div>
                  <div><dt className="text-fg-3">Admission</dt><dd className="mt-1 text-gold-text font-semibold">{EVENT.admission}</dd></div>
                </dl>
                <p className="mt-6 text-sm text-fg-2 leading-relaxed">
                  {cfg.eventNote}
                </p>
              </div>
            </div>

            <h3 className="mt-10 text-sm font-medium text-fg">Keep these ready</h3>
            <ol className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DOCUMENTS.map((d, i) => (
                <li key={d.title} className="surface-card rounded-xl p-4 flex gap-3">
                  <span className="ref-line text-gold-text pt-0.5">{String(i + 1).padStart(2, '0')}</span>
                  <span>
                    <span className="block text-[15px] text-fg">{d.title}</span>
                    <span className="block mt-1 text-sm text-fg-2">{d.text}</span>
                  </span>
                </li>
              ))}
            </ol>

            <p className="mt-6 text-sm text-fg-2 leading-relaxed">
              Registration is subject to the{' '}
              <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-4 decoration-line-strong hover:decoration-fg">
                Registration Terms and Conditions
              </a>{' '}
              of {ORGANISER.name}. Please read them before you begin.
            </p>

            <div className="mt-10 max-w-md">
              <Text id="email" label="Email" required type="email" autoComplete="email" placeholder="you@startup.com"
                hint="Your email address" value={v.email} onChange={set('email')} error={errors.email} />
            </div>
          </>
        );

      case 'founder':
        return (
          <>
            <StepTitle title="Applicant / founder details" intro="Please give the details of the person submitting this registration." />
            <div className="grid grid-cols-1 gap-6">
              <Text id="fullName" label="Full name" required autoComplete="name" value={v.fullName} onChange={set('fullName')} error={errors.fullName} />
              <Choice
                id="designation" label="Designation" required columns={2}
                options={[...DESIGNATIONS, { value: '__other', label: 'Other' }]}
                value={v.designation} onChange={set('designation')} error={errors.designation}
                other={v.designation === '__other' && (
                  <div className="mt-3 max-w-md">
                    <input aria-label="Your designation" value={v.designationOther} onChange={(e) => set('designationOther')(e.target.value)}
                      placeholder="Your designation" className={inputCls(errors.designationOther)} />
                    {errors.designationOther && <p className="mt-2 text-sm text-negative">{errors.designationOther}</p>}
                  </div>
                )}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Text id="commEmail" label="Email address for communication" required type="email" autoComplete="email"
                  hint={`Your unique Registration ID (${cfg.prefix}-numbers) and all official communications will be sent to this address`}
                  value={v.commEmail} onChange={set('commEmail')} error={errors.commEmail} />
                <Text id="phone" label="Phone / WhatsApp number" required type="tel" autoComplete="tel" placeholder="+91 98765 43210"
                  hint="Include the country code if outside India" value={v.phone} onChange={set('phone')} error={errors.phone} />
              </div>
              <Area id="address" label="Address" required rows={3} autoComplete="street-address"
                hint="Your complete business address, including city, state and country"
                value={v.address} onChange={set('address')} error={errors.address} />
            </div>
          </>
        );

      case 'startup':
        return (
          <>
            <StepTitle title={cfg.stepStartupLabel} />
            <div className="grid grid-cols-1 gap-6">
              {variant === 'dpiit' && (
                <Choice
                  id="applicantCategory"
                  label="Registration category (startup or business)"
                  required
                  columns={2}
                  options={dpiitForm.REGISTRATION_CATEGORIES}
                  value={v.applicantCategory}
                  onChange={set('applicantCategory')}
                  error={errors.applicantCategory}
                />
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Text id="entityName" label="Business entity name" required autoComplete="organization"
                  hint="As it appears in your certificate of incorporation or registration"
                  value={v.entityName} onChange={set('entityName')} error={errors.entityName} />
                <Text id="brandNames" label="Brand name(s) under the business entity" required
                  hint="If the brand name is the same as the entity name, please repeat it"
                  value={v.brandNames} onChange={set('brandNames')} error={errors.brandNames} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Field id="entityType" label="Type of entity" required error={errors.entityType}>
                  <select id="entityType" value={v.entityType} onChange={(e) => set('entityType')(e.target.value)}
                    aria-invalid={!!errors.entityType} className={`${inputCls(errors.entityType)} cursor-pointer`}>
                    <option value="">Choose</option>
                    {ENTITY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
                <Text id="incorporationDate" label="Date of incorporation / registration" required type="date" max={today()}
                  value={v.incorporationDate} onChange={set('incorporationDate')} error={errors.incorporationDate} />
              </div>

              <fieldset data-field="sectors">
                <legend className="text-sm font-medium text-fg">Sector / industry<span className="text-coral-text"> *</span></legend>
                <p className="mt-1 text-sm text-fg-2">Tick all that apply</p>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[...SECTORS, { value: '__other', label: 'Other' }].map((s) => {
                    const on = v.sectors.includes(s.value);
                    return (
                      <label key={s.value} className={`min-h-11 px-3 py-2 rounded-[10px] border flex items-start gap-3 cursor-pointer transition-colors ${
                        on ? 'bg-surface-3 border-fg' : 'bg-surface-2 border-line-strong hover:border-fg-3'}`}>
                        <input type="checkbox" checked={on} className="accent-teal-deep w-4 h-4 mt-1 shrink-0"
                          onChange={() => set('sectors')(on ? v.sectors.filter((x) => x !== s.value) : [...v.sectors, s.value])} />
                        <span>
                          <span className="block text-[15px] text-fg">{s.label}</span>
                          {s.hint && <span className="block text-sm text-fg-2">{s.hint}</span>}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {v.sectors.includes('__other') && (
                  <div className="mt-3 max-w-md" data-field="sectorOther">
                    <input aria-label="Other sector" value={v.sectorOther} onChange={(e) => set('sectorOther')(e.target.value)}
                      placeholder="Your sector" className={inputCls(errors.sectorOther)} />
                    {errors.sectorOther && <p className="mt-2 text-sm text-negative">{errors.sectorOther}</p>}
                  </div>
                )}
                {errors.sectors && <p className="mt-2 text-sm text-negative" role="alert">{errors.sectors}</p>}
              </fieldset>

              <Choice id="stage" label="Stage of the startup" required columns={3} options={STAGES}
                value={v.stage} onChange={set('stage')} error={errors.stage} />

              <Text id="website" label="Website / app link" type="url" placeholder="https://"
                value={v.website} onChange={set('website')} error={errors.website} />
              <Text id="pitch" label="One-line pitch (elevator pitch)"
                hint="Describe your business, product or solution in one clear sentence: what you do, for whom, and the problem you solve"
                value={v.pitch} onChange={set('pitch')} error={errors.pitch} />
              <Area
                id="description" label="Brief description (50 to 100 words)" required rows={6}
                maxLength={VALIDATION.descriptionMaxChars}
                hint="What you offer, the problem you address, your target customers or users, and what makes your business distinctive"
                value={v.description} onChange={set('description')} error={errors.description}
                counter={
                  <span className={`font-mono text-xs figure ${descWords && (descWords < 50 || descWords > 100) ? 'text-coral-text' : 'text-fg-3'}`}>
                    {descWords} words · {v.description.length}/{VALIDATION.descriptionMaxChars}
                  </span>
                }
              />
            </div>
          </>
        );

      case 'legal':
        return (
          <>
            <StepTitle
              title="Legal and compliance"
              intro={cfg.legalIntro}
            />
            <div className="grid grid-cols-1 gap-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Text id="pan" label="PAN of the business entity" required hint="Format: ABCDE1234F" maxLength={10}
                  className={`${inputCls(errors.pan)} font-mono uppercase`}
                  value={v.pan} onChange={(x) => set('pan')(x.toUpperCase())} error={errors.pan} />
                <Text id="regNumber" label="CIN / LLPIN / registration number" required
                  className={`${inputCls(errors.regNumber)} font-mono`}
                  value={v.regNumber} onChange={set('regNumber')} error={errors.regNumber} />
              </div>
              <Text id="gstin" label="GSTIN (if registered)" maxLength={15}
                hint="Leave blank if you are not registered under GST"
                className={`${inputCls(errors.gstin)} font-mono uppercase`}
                value={v.gstin} onChange={(x) => set('gstin')(x.toUpperCase())} error={errors.gstin} />
              <Choice id="dpiitStatus" label="Startup India / DPIIT recognition" required columns={3} options={DPIIT_STATUS}
                value={v.dpiitStatus} onChange={set('dpiitStatus')} error={errors.dpiitStatus} />
              {v.dpiitStatus && v.dpiitStatus !== 'Not applied' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 motion-safe:animate-fade-in">
                  <Text id="dpiitNumber" label="Startup India / DPIIT recognition number"
                    hint="Leave blank if you are not yet recognised"
                    className={`${inputCls(errors.dpiitNumber)} font-mono`}
                    value={v.dpiitNumber} onChange={set('dpiitNumber')} error={errors.dpiitNumber} />
                  <Text id="dpiitCertificate" label="DPIIT recognition certificate (Google Drive link)" type="url" placeholder="https://drive.google.com/…"
                    hint='Upload it to Google Drive, set sharing to "Anyone with the link can view", and paste the link'
                    value={v.dpiitCertificate} onChange={set('dpiitCertificate')} error={errors.dpiitCertificate} />
                </div>
              )}
            </div>
          </>
        );

      case 'pitch':
        return (
          <>
            <StepTitle title="Pitch materials" intro={cfg.pitchIntro} />
            <div className="grid grid-cols-1 gap-6">
              <Text id="pitchDeck" label="Pitch deck (Google Drive link)" type="url" placeholder="https://drive.google.com/…"
                value={v.pitchDeck} onChange={set('pitchDeck')} error={errors.pitchDeck} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <Text id="demoVideo" label="Demo video link" type="url" placeholder="https://" hint="YouTube, Google Drive or a similar link"
                  value={v.demoVideo} onChange={set('demoVideo')} error={errors.demoVideo} />
                <Text id="productImages" label="Product / prototype images (Google Drive link)" type="url" placeholder="https://drive.google.com/…"
                  value={v.productImages} onChange={set('productImages')} error={errors.productImages} />
              </div>
              <Choice id="ipHeld" label="Patents or other intellectual property held" required columns={2} options={['Yes', 'No']}
                value={v.ipHeld} onChange={set('ipHeld')} error={errors.ipHeld} />
              {v.ipHeld === 'Yes' && (
                <div className="animate-fade-in">
                  <Area id="ipDetails" label="Brief details" rows={3}
                    hint="For example: patent granted or filed, registered trademark, copyright, design"
                    value={v.ipDetails} onChange={set('ipDetails')} error={errors.ipDetails} />
                </div>
              )}
            </div>
          </>
        );

      case 'terms':
        return (
          <>
            <StepTitle title="Terms and conditions" intro={`Please read the Registration Terms and Conditions of ${ORGANISER.name} carefully before submitting.`} />
            <a href={TERMS_URL} target="_blank" rel="noopener noreferrer"
              className="surface-card rounded-xl p-4 flex items-center gap-4 max-w-xl hover:border-line-strong transition-colors">
              <FileText {...ICON} className="w-5 h-5 text-fg-3 shrink-0" strokeWidth={1.5} />
              <span className="flex-1">
                <span className="block text-[15px] text-fg">Registration Terms and Conditions</span>
                <span className="block text-sm text-fg-2">{ORGANISER.name} · opens PDF</span>
              </span>
              <ExternalLink {...ICON} className="w-4 h-4 text-fg-3" />
            </a>
            <ul className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl">
              <li className="surface-card rounded-xl p-4"><span className="block text-sm text-fg-3">Registration fee</span><span className="block mt-1 text-gold-text font-semibold">Complimentary (₹0)</span></li>
              <li className="surface-card rounded-xl p-4"><span className="block text-sm text-fg-3">Valid for</span><span className="block mt-1 text-fg">2 years or 5 events</span></li>
              <li className="surface-card rounded-xl p-4"><span className="block text-sm text-fg-3">Each event</span><span className="block mt-1 text-fg">Separate terms and admission</span></li>
            </ul>
            <div className="mt-8">
              <Agree id="terms" label="Acceptance of terms and conditions" checked={v.terms} onChange={set('terms')} error={errors.terms}>
                {TERMS_TEXT}
              </Agree>
            </div>
          </>
        );

      case 'declaration':
        return (
          <>
            <StepTitle title="Declaration" intro="Both declarations below are mandatory." />
            <div className="grid grid-cols-1 gap-6">
              <Agree id="declAuthority" label="Authority and accuracy" checked={v.declAuthority} onChange={set('declAuthority')} error={errors.declAuthority}>
                {DECLARATION_AUTHORITY}
              </Agree>
              <Agree id="declData" label="Data and communications" checked={v.declData} onChange={set('declData')} error={errors.declData}>
                {DECLARATION_DATA}
              </Agree>
              <Choice id="heardFrom" label="How did you hear about us?" columns={3} options={HEARD_FROM}
                value={v.heardFrom} onChange={set('heardFrom')} />
            </div>
          </>
        );

      case 'review': {
        const designation = v.designation === '__other' ? v.designationOther : v.designation;
        const sectors = v.sectors.map((s) => (s === '__other' ? v.sectorOther : SECTORS.find((x) => x.value === s)?.label ?? s));
        const groups = [
          { step: 0, title: 'Contact', rows: [['Email', v.email]] },
          { step: 1, title: 'Applicant', rows: [['Name', v.fullName], ['Designation', designation], ['Email for communication', v.commEmail], ['Phone', v.phone], ['Address', v.address]] },
          { step: 2, title: cfg.reviewEntityTitle, rows: [...(variant === 'dpiit' ? [['Category', v.applicantCategory]] : []), ['Entity', v.entityName], ['Brands', v.brandNames], ['Type', v.entityType], ['Incorporated', v.incorporationDate], ['Sectors', sectors.join(', ')], ['Stage', v.stage], ['Website', v.website], ['Pitch', v.pitch], ['Description', v.description]] },
          { step: 3, title: 'Legal', rows: [['PAN', v.pan], ['CIN / LLPIN', v.regNumber], ['GSTIN', v.gstin], ['DPIIT', v.dpiitStatus], ['DPIIT number', v.dpiitStatus !== 'Not applied' ? v.dpiitNumber : ''], ['DPIIT certificate', v.dpiitStatus !== 'Not applied' ? v.dpiitCertificate : '']] },
          { step: 4, title: 'Pitch materials', rows: [['Pitch deck', v.pitchDeck], ['Demo video', v.demoVideo], ['Product images', v.productImages], ['IP held', v.ipHeld], ['IP details', v.ipHeld === 'Yes' ? v.ipDetails : '']] },
        ];
        return (
          <>
            <StepTitle title="Review and submit" intro="Check your answers. Use Edit to change a section; your progress is kept." />
            <div className="grid grid-cols-1 gap-4">
              {groups.map((g) => (
                <section key={g.title} className="surface-card rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[15px] font-medium text-fg">{g.title}</h3>
                    <button type="button" onClick={() => goTo(g.step)} className="text-sm text-fg-2 hover:text-fg underline underline-offset-4 decoration-line-strong cursor-pointer">Edit</button>
                  </div>
                  <dl className="mt-4 grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-x-6 gap-y-2 text-sm">
                    {g.rows.filter(([, val]) => val).map(([k, val]) => (
                      <div key={k} className="contents">
                        <dt className="text-fg-3">{k}</dt>
                        <dd className="text-fg break-words whitespace-pre-line">{val}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
              <section className="surface-card rounded-2xl p-6 text-sm text-fg-2">
                Registration fee: <span className="text-gold-text font-medium">Complimentary (₹0)</span> · Terms accepted and both declarations confirmed
              </section>

              <section className="surface-card rounded-2xl p-6 border-2 border-gold-foil/30 bg-gold-foil/5">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-gold-foil/20 flex items-center justify-center text-gold-text shrink-0 mt-0.5">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-fg">Official Registration ID Allocation</h4>
                    <p className="mt-1 text-xs text-fg-2 leading-relaxed">
                      Upon submission, your venture will be instantly assigned a permanent alphanumeric Accreditation ID formatted as{' '}
                      <span className="font-mono text-gold-text font-semibold">[{cfg.prefix}-numbers]</span> (starting sequentially from{' '}
                      <span className="font-mono text-fg font-semibold">{cfg.sampleId}</span>). This registration is complimentary (₹0) and remains valid for 2 years across 5 flagship events of {ORGANISER.name}.
                    </p>
                  </div>
                </div>
              </section>
            </div>
            {status === 'failed' && (
              <p className="mt-6 text-sm text-negative" role="alert">
                The registration could not be sent. Check your internet connection and try again.
              </p>
            )}
          </>
        );
      }
      default:
        return null;
    }
  };

  /* ── page ── */

  return (
    <div className="page-enter">
      <section className="pt-32 pb-12 bg-royal border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <p className="ref-line text-gold-text flex flex-wrap items-center gap-x-2">
            <span>18 to 19 Dec 2026</span>
            <span className="text-line-strong">/</span>
            <span>{cfg.pavilionName}</span>
            <span className="text-line-strong">/</span>
            <span>Yashobhoomi, New Delhi</span>
          </p>
          <h1 className="mt-4 font-serif text-4xl sm:text-5xl font-medium text-fg tracking-[-0.02em] max-w-3xl">
            {cfg.heroTitlePrefix} <span className="text-gold-text">{cfg.heroTitleHighlight}</span>
          </h1>
          <p className="mt-4 text-[17px] text-fg-2 leading-relaxed max-w-2xl">
            {cfg.heroDesc(ORGANISER.name)}
          </p>
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4 text-sm">
            <div><dt className="text-fg-3">Registration fee</dt><dd className="mt-1 text-gold-text font-medium">Complimentary (₹0)</dd></div>
            <div><dt className="text-fg-3">Valid for</dt><dd className="mt-1 text-fg">2 years or 5 events</dd></div>
            <div><dt className="text-fg-3">Reference prefix</dt><dd className="mt-1 text-fg font-mono text-gold-text">{cfg.prefix}</dd></div>
            <div><dt className="text-fg-3">Takes about</dt><dd className="mt-1 text-fg">8 minutes</dd></div>
          </dl>
        </div>
      </section>

      <section className="theme-ivory py-12 sm:py-16">
        <SignInGate
          title={cfg.gateTitle}
          reason={cfg.gateReason}
          portalType={cfg.portalType}
          onNavigate={onNavigate}
        >
          {!formOpen && (myAccreditations.length > 0 || status === 'sent') ? (
            <div className="space-y-6">
              {status === 'sent' && (
                <div className="max-w-7xl mx-auto px-4 sm:px-8">
                  <div className="surface-card rounded-2xl p-6 sm:p-8 border border-emerald-500/30 bg-emerald-500/[0.05] shadow-md animate-fade-in">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center shrink-0">
                          <CheckCircle2 className="w-6 h-6" />
                        </div>
                        <div>
                          <h3 className="font-serif text-2xl text-fg font-medium">{cfg.receivedTitle}</h3>
                          <p className="text-xs sm:text-sm text-fg-3 mt-0.5">
                            Your official Registration ID is <span className="font-mono text-gold-text font-bold text-sm sm:text-base">{assignedId}</span>. {cfg.welcomePortal}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => window.print()} className="btn-secondary h-10 px-4 text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                          <Printer className="w-4 h-4" /> Print Confirmation
                        </button>
                        <button type="button" onClick={() => setFormOpen(true)} className="btn-secondary h-10 px-4 text-xs font-semibold cursor-pointer">
                          {cfg.registerAnotherLabel}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <AimfPage onNavigate={onNavigate} variant={variant} />
            </div>
          ) : (
            <div>
              {myAccreditations.length > 0 && (
                <div className="max-w-7xl mx-auto px-4 sm:px-8 mb-6">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="inline-flex items-center gap-2 text-sm font-medium text-gold-text hover:text-gold-foil transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{cfg.returnDashboard}</span>
                  </button>
                </div>
              )}

              <div id={cfg.formId} className="scroll-mt-28 max-w-7xl mx-auto px-4 sm:px-8 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 lg:gap-12">
                {/* steps */}
                <aside className="lg:sticky lg:top-24 self-start">
                  <div className="lg:hidden mb-4">
                    <div className="flex items-center justify-between text-xs sm:text-sm text-fg-2 mb-2">
                      <span>Step {step + 1} of {STEPS.length} · <strong className="text-fg">{STEPS[step].label}</strong></span>
                      <span className="font-mono text-gold-text">{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-3 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-gold-foil to-coral transition-all duration-300" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto py-2.5 mt-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none [-webkit-overflow-scrolling:touch]">
                      {STEPS.map((s, i) => {
                        const active = i === step && status !== 'sent';
                        const done = i < reachable || status === 'sent';
                        const can = i <= reachable && status !== 'sent';
                        return (
                          <button
                            key={s.id}
                            type="button"
                            disabled={!can}
                            onClick={() => goTo(i)}
                            className={`shrink-0 min-h-[36px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer select-none ${
                              active
                                ? 'bg-surface-3 text-gold-text border border-gold-foil shadow-sm'
                                : done
                                ? 'bg-surface-2 text-fg border border-line-strong hover:bg-surface-3'
                                : 'bg-surface-1 text-fg-3 border border-line/40 opacity-60 cursor-not-allowed'
                            }`}
                          >
                            <span className={`w-4 h-4 rounded-full flex items-center justify-center font-mono text-[10px] ${
                              done && !active ? 'bg-gold-foil/20 text-gold-text font-bold' : 'border border-current'
                            }`}>
                              {done && !active ? '✓' : i + 1}
                            </span>
                            <span>{s.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <ol className="hidden lg:flex flex-col gap-1">
                    {STEPS.map((s, i) => {
                      const active = i === step && status !== 'sent';
                      const done = i < reachable || status === 'sent';
                      const can = i <= reachable && status !== 'sent';
                      return (
                        <li key={s.id}>
                          <button
                            type="button"
                            disabled={!can}
                            onClick={() => goTo(i)}
                            aria-current={active ? 'step' : undefined}
                            className={`w-full h-9 px-3 rounded-lg flex items-center gap-3 text-sm text-left transition-colors ${
                              active ? 'bg-surface-2 text-fg border border-line-strong' : can ? 'text-fg-2 hover:text-fg hover:bg-surface-2 cursor-pointer' : 'text-fg-3 cursor-not-allowed'
                            }`}
                          >
                            <span className={`w-5 h-5 rounded-md flex items-center justify-center font-mono text-[11px] ${done && !active ? 'bg-fg text-surface-1' : 'border border-line-strong'}`}>
                              {done && !active ? <Check className="w-3 h-3" strokeWidth={2} /> : i + 1}
                            </span>
                            {s.label}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                  <div className="hidden lg:block mt-8 pt-6 border-t border-line text-sm text-fg-2 space-y-2">
                    <p className="text-fg font-medium">Questions</p>
                    <a href={`mailto:${ORGANISER.email}`} className="flex items-center gap-2 hover:text-fg"><Mail {...ICON} />{ORGANISER.email}</a>
                    <a href={ORGANISER.phoneHref} className="flex items-center gap-2 hover:text-fg font-mono"><Phone {...ICON} />{ORGANISER.phone}</a>
                    <a href={ORGANISER.websiteHref} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-fg"><Globe {...ICON} />{ORGANISER.website}</a>
                  </div>
                </aside>

                {/* form */}
                <div ref={panelRef} className="scroll-mt-24 min-w-0">
                  {status === 'sent' ? (
                    <div className="surface-card rounded-2xl p-8 sm:p-12 motion-safe:animate-fade-in border border-line-strong shadow-2xl">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-line">
                        <div className="flex items-center gap-3">
                          <span className="w-12 h-12 rounded-xl bg-fg text-surface-1 flex items-center justify-center">
                            <Check className="w-6 h-6" strokeWidth={2.5} />
                          </span>
                          <div>
                            <span className="ref-line text-gold-text">Official Registration Confirmed</span>
                            <h2 className="font-serif text-2xl sm:text-3xl font-medium text-fg">
                              {cfg.confirmedHeading}
                            </h2>
                          </div>
                        </div>
                        <div className="sm:text-right">
                          <span className="text-xs text-fg-3 block">Organiser</span>
                          <span className="text-sm font-medium text-fg">{ORGANISER.name}</span>
                        </div>
                      </div>

                      <div className="my-8 p-6 sm:p-8 rounded-2xl bg-surface-0 border-2 border-gold-foil/50 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-positive animate-pulse" />
                            <span className="text-xs text-gold-text font-medium">
                              {cfg.idLabel}
                            </span>
                          </div>
                          <div className="mt-2 font-mono text-3xl sm:text-4xl font-semibold text-fg tracking-tight flex items-center gap-3">
                            <span>{assignedId || cfg.sampleId}</span>
                          </div>
                          <p className="mt-2 text-xs sm:text-sm text-fg-3">
                            {cfg.idDesc}
                          </p>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyId(assignedId || cfg.sampleId)}
                            className="btn-primary h-11 px-5 text-sm font-medium flex items-center gap-2 whitespace-nowrap cursor-pointer"
                          >
                            {copiedId ? (
                              <>
                                <Check className="w-4 h-4" />
                                <span>Copied!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4" />
                                <span>Copy ID</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm surface-raised rounded-xl p-5 border border-line">
                        <div>
                          <span className="text-fg-3 block text-xs">Registered Entity</span>
                          <span className="font-medium text-fg block mt-0.5">{v.entityName || 'Startup Entity'}</span>
                          {v.brandNames && <span className="text-xs text-fg-2">({v.brandNames})</span>}
                        </div>
                        <div>
                          <span className="text-fg-3 block text-xs">Founder / Applicant</span>
                          <span className="font-medium text-fg block mt-0.5">{v.fullName}</span>
                          <span className="text-xs text-fg-2">{v.designation === '__other' ? v.designationOther : v.designation}</span>
                        </div>
                        <div>
                          <span className="text-fg-3 block text-xs">Registration Fee</span>
                          <span className="font-mono text-fg block mt-0.5">Complimentary</span>
                          <span className="text-xs text-gold-text">₹0 · No Fee Required</span>
                        </div>
                        <div>
                          <span className="text-fg-3 block text-xs">Key Sectors</span>
                          <span className="text-fg block mt-0.5 text-xs line-clamp-1">
                            {v.sectors.length ? v.sectors.filter((s) => s !== '__other').join(', ') : 'Innovation'}
                          </span>
                        </div>
                        <div>
                          <span className="text-fg-3 block text-xs">Accreditation Validity</span>
                          <span className="text-fg block mt-0.5 font-medium">2 Years / 5 Events</span>
                        </div>
                        <div>
                          <span className="text-fg-3 block text-xs">Pavilion &amp; Venue</span>
                          <span className="text-fg block mt-0.5">{cfg.pavilionName} · Yashobhoomi, New Delhi</span>
                        </div>
                      </div>

                      <p className="mt-6 text-[14px] text-fg-2 leading-relaxed">
                        Thank you, <span className="text-fg font-medium">{v.fullName}</span>. An official confirmation with your assigned registration ID{' '}
                        <span className="font-mono font-semibold text-gold-text">{assignedId || cfg.sampleId}</span> has been recorded and transmitted to{' '}
                        <span className="text-fg font-medium">{v.commEmail || v.email}</span>. Please quote this ID for stall allocations, bilateral deal room entry, and fast-track badge issuance at Yashobhoomi.
                      </p>

                      <div className="mt-8 pt-6 border-t border-line flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onNavigate?.('home')}
                          className="btn-primary h-11 px-5 text-sm"
                        >
                          Back to the conclave
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setValues(EMPTY);
                            setStep(0);
                            setStatus('idle');
                            setAssignedId('');
                          }}
                          className="btn-secondary h-11 px-5 text-sm"
                        >
                          Register another startup
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="h-11 px-4 text-sm text-fg-2 hover:text-fg border border-line-strong rounded-xl transition-colors cursor-pointer sm:ml-auto"
                        >
                          Print confirmation
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {hasDraft && step === 0 && (
                        <p className="mb-6 text-sm text-fg-2 surface-card rounded-xl px-4 py-3">Your saved progress has been restored</p>
                      )}
                      <div key={step} className="animate-fade-in">{body()}</div>

                      <div className="mt-10 pt-6 border-t border-line flex flex-wrap items-center gap-3">
                        {step > 0 && (
                          <button type="button" onClick={() => goTo(step - 1)} className="btn-secondary h-11 px-5 text-sm">
                            <ArrowLeft {...ICON} /> Back
                          </button>
                        )}
                        {step < STEPS.length - 1 ? (
                          <button type="button" onClick={next} className="btn-primary h-11 px-6 text-sm">
                            Next <ArrowRight {...ICON} />
                          </button>
                        ) : (
                          <button type="button" onClick={submit} disabled={status === 'sending'} className="btn-primary h-11 px-6 text-sm">
                            {status === 'sending' ? 'Sending…' : 'Submit registration'}
                          </button>
                        )}
                        <span className="flex-1" />
                        <span className="hidden sm:inline text-sm text-fg-3">Progress saves automatically</span>
                        <button type="button" onClick={clearForm} className="h-11 px-3 text-sm text-fg-2 hover:text-fg cursor-pointer">Clear form</button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </SignInGate>
      </section>
    </div>
  );
}
