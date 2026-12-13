import emailjs from '@emailjs/browser';
import { FROM, SENDER_EMAIL, aimfDelegateEmail } from './emails.js';

/*
  Sends the emails in emails.js through EmailJS (emailjs.com), straight from the browser.

  Set up once in the EmailJS dashboard:
    1. Email Services → Add service → connect the info@bharatconnect.live mailbox → copy the Service ID.
    2. Email Templates → Create template:
         To email:  {{to_email}}      From name: Bharat Connect      Reply to: info@bharatconnect.live
         Subject:   {{subject}}
         Content:   code view (< >) → paste email-templates/emailjs-letterhead.html (it contains {{{html}}})
       → copy the Template ID.
    3. Account → General → copy the Public Key.
    4. Account → Security → allow only your website's domains, so other sites can't use your quota.
  Then paste the three values below. They are public by design (EmailJS keys are meant for browsers).

  shortcut: browser-sent email can be triggered by anyone who copies these keys (limited by the
  allowed-domains list and the EmailJS quota); move to a server (Cloud Functions) if that is ever abused.
*/
const EMAILJS = {
  serviceId: 'service_nc4451t',
  templateId: '',
  publicKey: 'z_0w3S5cSA7W4kWvq',
  welcomeTemplateId: 'template_6ot9999',
  submissionTemplateId: 'template_7t66wzf',
};

/*
  100% Free AIMF Mailer (₹0 / $0 — no EmailJS quota):
  Deploy email-templates/google-apps-script-mailer.gs from info@bharatconnect.live and paste the
  Web App URL below (or save it directly inside the Admin Portal AIMF Email modal).
*/
const FREE_MAILER = {
  appsScriptUrl: '',
};
const APPS_SCRIPT_STORAGE_KEY = 'bc-admin-apps-script-url';

export const OFFICIAL_SENDER_EMAIL = SENDER_EMAIL;
export const emailReady = () => Boolean(EMAILJS.serviceId && EMAILJS.templateId && EMAILJS.publicKey);

export function getFreeMailerUrl() {
  if (FREE_MAILER.appsScriptUrl) return FREE_MAILER.appsScriptUrl.trim();
  try {
    return (localStorage.getItem(APPS_SCRIPT_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setFreeMailerUrl(url) {
  try {
    const clean = String(url || '').trim();
    if (clean) localStorage.setItem(APPS_SCRIPT_STORAGE_KEY, clean);
    else localStorage.removeItem(APPS_SCRIPT_STORAGE_KEY);
  } catch { /* storage unavailable */ }
}

export const aimfEmailReady = () => Boolean(getFreeMailerUrl());

export function isAppsScriptEditorUrl(url) {
  const clean = String(url || '').trim();
  return /script\.google\.com\/(?:home\/projects\/|d\/).*(?:\/edit|$)/i.test(clean);
}

/**
 * Build a Gmail Web Compose URL (opens Gmail in browser instead of local mailto / Apple Mail).
 */
export function gmailComposeUrl({ to = '', bcc = '', subject = '', body = '', authuser = SENDER_EMAIL } = {}) {
  const sender = String(authuser || SENDER_EMAIL).trim() || SENDER_EMAIL;
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    authuser: sender,
  });
  if (to) params.set('to', to);
  if (bcc) params.set('bcc', bcc);
  if (subject) params.set('su', subject);
  if (body) params.set('body', body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/**
 * Copy rich HTML + plain-text fallback to clipboard so pasting into Gmail preserves images & layout.
 */
export async function copyRichEmailHtml(html, text = '') {
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator?.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text || html], { type: 'text/plain' }),
        }),
      ]);
      return true;
    }
  } catch { /* clipboard blocked or rich HTML unsupported */ }
  return false;
}

/**
 * Shared non-blocking EmailJS template sender with name fallback.
 */
async function sendTemplateEmail(templateId, userName, userEmail, defaultName, label) {
  const to_email = typeof userEmail === 'string' ? userEmail.trim() : '';
  if (!to_email) return;

  const trimmedName = typeof userName === 'string' ? userName.trim() : '';
  const emailPrefix = to_email.includes('@') ? to_email.split('@')[0].trim() : '';
  const to_name = trimmedName || emailPrefix || defaultName;

  try {
    await emailjs.send(
      EMAILJS.serviceId,
      templateId,
      {
        to_name,
        name: to_name,
        to_email,
        email: to_email,
      },
      EMAILJS.publicKey,
    );
  } catch (err) {
    console.error(`${label} not sent:`, err?.text || err);
  }
}

/**
 * Send a welcome email on sign-in using EmailJS without blocking auth flow.
 */
export function sendWelcomeEmail(userName, userEmail) {
  return sendTemplateEmail(EMAILJS.welcomeTemplateId, userName, userEmail, 'Member', 'Welcome email');
}

/**
 * Send a confirmation email after form submission using EmailJS without blocking the UI.
 */
export function sendFormSubmissionEmail(userName, userEmail) {
  return sendTemplateEmail(EMAILJS.submissionTemplateId, userName, userEmail, 'Applicant', 'Confirmation email');
}

/* Best effort: a failed email is logged and never blocks a sign-up, registration or decision. */
export async function sendEmail(to, { subject, html }) {
  if (!emailReady() || !to || (Array.isArray(to) && !to.length)) return;
  try {
    await emailjs.send(
      EMAILJS.serviceId,
      EMAILJS.templateId,
      {
        to_email: Array.isArray(to) ? to.join(',') : to,
        from: FROM,
        from_email: SENDER_EMAIL,
        from_name: 'Team Bharat Connect',
        reply_to: SENDER_EMAIL,
        subject,
        html,
      },
      { publicKey: EMAILJS.publicKey },
    );
  } catch (err) {
    console.warn('Email not sent:', subject, err?.text || err);
  }
}

/**
 * Send the official AIMF HTML template email for free via Google Workspace Apps Script (info@bharatconnect.live).
 */
export async function sendAimfBatchEmail(
  recipients,
  { subject, html, idToken, endpointUrl, fromName, fromEmail, replyTo } = {},
) {
  const list = [...new Set((recipients || []).map((e) => String(e || '').trim().toLowerCase()).filter(Boolean))];
  if (!list.length) return { ok: false, reason: 'no-recipients', sent: 0, failed: 0 };

  const url = String(endpointUrl || getFreeMailerUrl() || '').trim();
  if (!url) {
    return { ok: false, reason: 'missing-mailer-url', sent: 0, failed: 0 };
  }
  if (isAppsScriptEditorUrl(url)) {
    return {
      ok: false,
      reason: 'invalid-editor-url',
      error: 'That is the Apps Script editor link (/edit). In Google Apps Script click Deploy -> New deployment -> Web app (Who has access: Anyone) and paste the Web app URL ending in /exec.',
      sent: 0,
      failed: list.length,
    };
  }

  const mail = aimfDelegateEmail({ subject });
  const bodyHtml = html || mail.html;
  const payload = {
    idToken: idToken || '',
    recipients: list,
    subject: mail.subject,
    html: bodyHtml,
    text: mail.text,
  };
  if (fromName && String(fromName).trim()) payload.fromName = String(fromName).trim();
  if (fromEmail && String(fromEmail).trim()) payload.fromEmail = String(fromEmail).trim();
  if (replyTo && String(replyTo).trim()) payload.replyTo = String(replyTo).trim();

  try {
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      // Simple text/plain Content-Type avoids CORS preflight against Google Apps Script Web Apps
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        reason: 'send-failed',
        error: data.error || `HTTP ${res.status}`,
        sent: Number(data.sent || 0),
        failed: Number(data.failed || list.length),
      };
    }
    return { ok: true, sent: Number(data.sent || list.length), failed: Number(data.failed || 0) };
  } catch (err) {
    console.error('Free AIMF mailer failed:', err);
    return { ok: false, reason: 'network-error', error: err?.message || 'Request failed', sent: 0, failed: list.length };
  }
}
