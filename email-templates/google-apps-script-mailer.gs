/**
 * Free Bharat Connect AIMF Mailer (100% free via Google Workspace: up to 1,500 emails/day)
 *
 * Setup (2 minutes, logged in as info@bharatconnect.live):
 *   1. Open https://script.google.com while signed in as info@bharatconnect.live.
 *   2. Create a New Project and paste this entire file.
 *   3. Click Deploy -> New deployment -> Type: Web app
 *        - Execute as: Me (info@bharatconnect.live)
 *        - Who has access: Anyone
 *   4. Authorize Gmail permissions once, then copy the Web App URL (https://script.google.com/macros/s/.../exec).
 *   5. Paste that URL into FREE_MAILER.appsScriptUrl in src/data/mailer.js (or in the Admin Portal Email modal).
 */

var FIREBASE_API_KEY = 'AIzaSyBsP4LFJazWRJfgZo9SJNVGmqwi5PLk2xw';
var ADMIN_EMAILS = [
  'aryamansaxena04@gmail.com',
  'surishri03@gmail.com',
  'intouch.vijay@gmail.com',
  'amitabh2227@gmail.com',
  'ayushra6111@gmail.com',
  'info@bharatconnect.live',
];
var SENDER_NAME = 'Team Bharat Connect';
var REPLY_TO = 'info@bharatconnect.live';

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function verifyAdminToken(idToken) {
  if (!idToken) return null;
  var res = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(FIREBASE_API_KEY),
    {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true,
    }
  );
  if (res.getResponseCode() !== 200) return null;
  var data = JSON.parse(res.getContentText() || '{}');
  var user = data.users && data.users[0];
  var email = user && user.email ? String(user.email).toLowerCase() : '';
  return ADMIN_EMAILS.indexOf(email) !== -1 ? email : null;
}

function doPost(e) {
  try {
    var payload = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var adminEmail = verifyAdminToken(payload.idToken);
    if (!adminEmail) {
      return jsonOut({ ok: false, error: 'Unauthorized: sign in as an admin account.' });
    }

    var recipients = Array.isArray(payload.recipients) ? payload.recipients : [];
    var subject = String(payload.subject || 'AIMF Registration - Bharat Connect 2026');
    var html = String(payload.html || '');
    var text = String(payload.text || 'Please view this email in an HTML-compatible client.');
    var fromName = String(payload.fromName || SENDER_NAME).trim() || SENDER_NAME;
    var fromEmail = String(payload.fromEmail || '').trim();
    var replyTo = String(payload.replyTo || fromEmail || REPLY_TO).trim() || REPLY_TO;

    var aliases = [];
    try {
      aliases = GmailApp.getAliases();
    } catch (aliasErr) {
      aliases = [];
    }

    var mailOptions = {
      htmlBody: html,
      name: fromName,
      replyTo: replyTo,
    };
    if (fromEmail) {
      var targetFrom = fromEmail.toLowerCase();
      for (var a = 0; a < aliases.length; a++) {
        if (String(aliases[a] || '').trim().toLowerCase() === targetFrom) {
          mailOptions.from = String(aliases[a]).trim();
          break;
        }
      }
    }

    var sent = 0;
    var failed = 0;
    for (var i = 0; i < recipients.length; i++) {
      var to = String(recipients[i] || '').trim();
      if (!to) continue;
      try {
        GmailApp.sendEmail(to, subject, text, mailOptions);
        sent++;
      } catch (err) {
        failed++;
      }
    }

    return jsonOut({
      ok: failed === 0 && sent > 0,
      sent: sent,
      failed: failed,
      from: mailOptions.from || Session.getActiveUser().getEmail() || REPLY_TO,
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
