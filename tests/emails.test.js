// node --test tests/emails.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import emailjs from '@emailjs/browser';
import { welcomeEmail, receivedEmail, adminAlertEmail, decisionEmail, aimfDelegateEmail, esc } from '../src/data/emails.js';
import { sendWelcomeEmail, sendFormSubmissionEmail, sendAimfBatchEmail, gmailComposeUrl, copyRichEmailHtml, OFFICIAL_SENDER_EMAIL } from '../src/data/mailer.js';

const app = { ref: 'BMF.BC-SEO-00007', type: 'startup', name: 'Asha <script>', email: 'a@example.com', organisation: 'Asha & Co', status: 'pending' };

test('welcome email says the account means agreeing to the terms', () => {
  const m = welcomeEmail({ name: 'Asha' });
  assert.equal(m.subject, 'Welcome to Bharat Connect');
  assert.match(m.html, /agreed to all of Bharat Connect's .*Terms and Conditions/);
  assert.match(m.text, /agreed to all of Bharat Connect's Terms and Conditions/);
});

test('received email carries the reference and the pending-approval steps', () => {
  const m = receivedEmail(app);
  assert.match(m.subject, /BMF\.BC-SEO-00007.*pending approval/);
  assert.match(m.html, /Waiting for approval/);
  assert.match(m.html, /#startup/);
});

test('whatever an applicant types is escaped in the HTML', () => {
  for (const m of [receivedEmail(app), adminAlertEmail(app), decisionEmail({ ...app, status: 'declined', note: '<b>x</b>' })]) {
    assert.doesNotMatch(m.html, /<script>|<b>x<\/b>/);
  }
  assert.equal(esc(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
});

test('admin alert links to the approvals view', () => {
  assert.match(adminAlertEmail(app).html, /\/admin#approvals/);
});

test('decision email differs for approved and declined', () => {
  assert.match(decisionEmail({ ...app, status: 'approved' }).subject, /^Approved/);
  assert.match(decisionEmail({ ...app, status: 'declined', note: 'Incomplete documents' }).text, /Reason: Incomplete documents/);
});

test('sendWelcomeEmail passes expected credentials, variables, and falls back gracefully', async (t) => {
  const sendMock = t.mock.method(emailjs, 'send', async () => ({ status: 200, text: 'OK' }));

  await sendWelcomeEmail('Asha Sharma', 'asha@example.com');
  assert.equal(sendMock.mock.callCount(), 1);
  assert.deepEqual(sendMock.mock.calls[0].arguments, [
    'service_nc4451t',
    'template_6ot9999',
    {
      to_name: 'Asha Sharma',
      name: 'Asha Sharma',
      to_email: 'asha@example.com',
      email: 'asha@example.com',
    },
    'z_0w3S5cSA7W4kWvq',
  ]);

  await sendWelcomeEmail('', 'delegate@bharat.in');
  assert.deepEqual(sendMock.mock.calls[1].arguments[2], {
    to_name: 'delegate',
    name: 'delegate',
    to_email: 'delegate@bharat.in',
    email: 'delegate@bharat.in',
  });

  await sendWelcomeEmail(null, '@invalid');
  assert.deepEqual(sendMock.mock.calls[2].arguments[2], {
    to_name: 'Member',
    name: 'Member',
    to_email: '@invalid',
    email: '@invalid',
  });

  // Should not throw if EmailJS fails
  t.mock.method(console, 'error', () => {});
  const failMock = t.mock.method(emailjs, 'send', async () => { throw new Error('network down'); });
  await assert.doesNotReject(() => sendWelcomeEmail('Test', 'test@example.com'));
  assert.equal(failMock.mock.callCount(), 1);
});

test('sendFormSubmissionEmail uses template_7t66wzf, Applicant fallback, and handles errors safely', async (t) => {
  const sendMock = t.mock.method(emailjs, 'send', async () => ({ status: 200, text: 'OK' }));

  await sendFormSubmissionEmail('Priya Nair', 'priya@startup.in');
  assert.equal(sendMock.mock.callCount(), 1);
  assert.deepEqual(sendMock.mock.calls[0].arguments, [
    'service_nc4451t',
    'template_7t66wzf',
    {
      to_name: 'Priya Nair',
      name: 'Priya Nair',
      to_email: 'priya@startup.in',
      email: 'priya@startup.in',
    },
    'z_0w3S5cSA7W4kWvq',
  ]);

  await sendFormSubmissionEmail('', 'founder@example.com');
  assert.deepEqual(sendMock.mock.calls[1].arguments[2], {
    to_name: 'founder',
    name: 'founder',
    to_email: 'founder@example.com',
    email: 'founder@example.com',
  });

  await sendFormSubmissionEmail(null, '@invalid');
  assert.deepEqual(sendMock.mock.calls[2].arguments[2], {
    to_name: 'Applicant',
    name: 'Applicant',
    to_email: '@invalid',
    email: '@invalid',
  });

  t.mock.method(console, 'error', () => {});
  const failMock = t.mock.method(emailjs, 'send', async () => { throw new Error('timeout'); });
  await assert.doesNotReject(() => sendFormSubmissionEmail('Test', 'test@example.com'));
  assert.equal(failMock.mock.callCount(), 1);
});

test('aimfDelegateEmail uses exact HTML template and official info@bharatconnect.live sender', () => {
  const m = aimfDelegateEmail();
  assert.equal(OFFICIAL_SENDER_EMAIL, 'info@bharatconnect.live');
  assert.equal(m.from, 'Bharat Connect <info@bharatconnect.live>');
  assert.equal(m.replyTo, 'info@bharatconnect.live');
  assert.equal(m.subject, 'AIMF Registration - Bharat Connect 2026');
  assert.match(m.html, /https:\/\/i\.ibb\.co\/twMGqQ11\/header\.jpg/);
  assert.match(m.html, /https:\/\/i\.ibb\.co\/R4MmDWyr\/footer\.jpg/);
  assert.match(m.html, /Dear <strong>AIMF Delegate<\/strong>/);
  assert.match(m.html, /Atal Innovation Mission Forum \(AIMF\)/);
  assert.match(m.html, /mailto:info@bharatconnect\.live/);
});

test('sendAimfBatchEmail posts HTML template to free Apps Script endpoint without EmailJS', async (t) => {
  const emailjsMock = t.mock.method(emailjs, 'send', async () => { throw new Error('EmailJS should not be called'); });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    status: 200,
    json: async () => ({ ok: true, sent: 2, failed: 0 }),
  }));

  const missing = await sendAimfBatchEmail(['a@example.com']);
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'missing-mailer-url');

  const res = await sendAimfBatchEmail(['A@example.com', 'b@example.com', 'a@example.com'], {
    idToken: 'tok-123',
    endpointUrl: 'https://script.google.com/macros/s/test-id/exec',
  });
  assert.deepEqual(res, { ok: true, sent: 2, failed: 0 });
  assert.equal(emailjsMock.mock.callCount(), 0);
  assert.equal(fetchMock.mock.callCount(), 1);
  const [calledUrl, init] = fetchMock.mock.calls[0].arguments;
  assert.equal(calledUrl, 'https://script.google.com/macros/s/test-id/exec');
  assert.equal(init.headers['Content-Type'], 'text/plain;charset=utf-8');
  const body = JSON.parse(init.body);
  assert.equal(body.idToken, 'tok-123');
  assert.deepEqual(body.recipients, ['a@example.com', 'b@example.com']);
  assert.equal(body.subject, 'AIMF Registration - Bharat Connect 2026');
  assert.match(body.html, /https:\/\/i\.ibb\.co\/twMGqQ11\/header\.jpg/);
});

test('gmailComposeUrl generates Gmail Web Compose URL targeting info@bharatconnect.live with optional body', () => {
  const { subject, text } = aimfDelegateEmail();
  const url = gmailComposeUrl({
    bcc: 'a@example.com,b@example.com',
    subject,
    body: text,
  });
  assert.match(url, /^https:\/\/mail\.google\.com\/mail\/\?/);
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('view'), 'cm');
  assert.equal(parsed.searchParams.get('fs'), '1');
  assert.equal(parsed.searchParams.get('authuser'), 'info@bharatconnect.live');
  assert.equal(parsed.searchParams.get('bcc'), 'a@example.com,b@example.com');
  assert.equal(parsed.searchParams.get('su'), 'AIMF Registration - Bharat Connect 2026');
  assert.equal(parsed.searchParams.get('body'), text);
  assert.match(parsed.searchParams.get('body'), /Dear AIMF Delegate/);
});

test('gmailComposeUrl and sendAimfBatchEmail support unlocked custom sender fields', async (t) => {
  const url = gmailComposeUrl({
    bcc: 'a@example.com',
    subject: 'Custom Sender',
    authuser: 'desk@bharatconnect.live',
  });
  assert.equal(new URL(url).searchParams.get('authuser'), 'desk@bharatconnect.live');

  const fetchMock = t.mock.method(globalThis, 'fetch', async () => ({
    ok: true,
    status: 200,
    json: async () => ({ ok: true, sent: 1, failed: 0 }),
  }));

  const res = await sendAimfBatchEmail(['a@example.com'], {
    idToken: 'tok-456',
    endpointUrl: 'https://script.google.com/macros/s/test-id/exec',
    fromName: 'AIMF Desk',
    fromEmail: 'desk@bharatconnect.live',
    replyTo: 'reply@bharatconnect.live',
  });
  assert.deepEqual(res, { ok: true, sent: 1, failed: 0 });
  const body = JSON.parse(fetchMock.mock.calls[0].arguments[1].body);
  assert.equal(body.fromName, 'AIMF Desk');
  assert.equal(body.fromEmail, 'desk@bharatconnect.live');
  assert.equal(body.replyTo, 'reply@bharatconnect.live');
});

test('copyRichEmailHtml returns false when rich ClipboardItem is unavailable instead of copying raw HTML source', async () => {
  const { html, text } = aimfDelegateEmail();
  const ok = await copyRichEmailHtml(html, text);
  assert.equal(ok, false);
});

test('sendAimfBatchEmail rejects Apps Script /edit editor URLs with clear Web App deployment guidance', async () => {
  const res = await sendAimfBatchEmail(['a@example.com'], {
    idToken: 'tok-789',
    endpointUrl: 'https://script.google.com/home/projects/1VO6ZDmGtdyJmMUN6cLY7vSDzsGWTsM286jfxxs5WrUBQ6m4jqfoEzUC7/edit',
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'invalid-editor-url');
  assert.match(res.error, /\/exec/);
});
