const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { brandedEmailHtml } = require('../backend/utils/brandedEmail');

// Even legacy callers cannot inject a tracking pixel through the old option.
const html = brandedEmailHtml({ title: 'Notification', intro: 'Votre séance est prête.', trackingPixel: '<img src="https://tracking.invalid/open">' });
assert(html.includes('Votre séance est prête.'));
assert(!html.includes('tracking.invalid'));

// Requests originating from old emails must have no database dependency or writes.
let route;
vm.runInNewContext(fs.readFileSync('backend/routes/emailTracking.js', 'utf8'), {
  Buffer, module: { exports: {} },
  require(name) {
    assert.equal(name, 'express', 'Legacy tracking route must not load storage or analytics');
    return { Router: () => ({ get(path, handler) { assert.equal(path, '/open/:eventId.gif'); route = handler; } }) };
  },
});
let status, body, headers;
const response = { set(value) { headers = value; }, status(value) { status = value; return this; }, end(value) { body = value; return this; } };
route({ params: { eventId: 'existing-recipient-id' } }, response);
assert.equal(status, 200);
assert.equal(headers['Content-Type'], 'image/gif');
assert(Buffer.isBuffer(body));
for (const file of ['backend/routes/adminEmails.js', 'functions/index.js']) {
  const source = fs.readFileSync(file, 'utf8');
  assert(!source.includes('/api/email-tracking/open/'), `${file}: no recipient pixel URL`);
  assert(!source.includes('withEmailTrackingPixel('), `${file}: no pixel injection`);
}
console.log('Email privacy: notification content preserved; new pixels absent; legacy pixels inert.');
