const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/app.js'),
  'utf8'
);

const escapeHTML = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const helperMatch = source.match(/function safeExternalUrl\(value\)\s*\{[\s\S]*?\n\}/);
assert.ok(helperMatch, 'safeExternalUrl helper must exist in dashboard/app.js');

const context = vm.createContext({ URL, String });
vm.runInContext(helperMatch[0], context);

assert.equal(context.safeExternalUrl('https://www.youtube.com/watch?v=abc'), 'https://www.youtube.com/watch?v=abc');
assert.equal(context.safeExternalUrl('http://example.com/a'), 'http://example.com/a');
assert.equal(context.safeExternalUrl('javascript:alert(1)'), '');
assert.equal(context.safeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
assert.equal(context.safeExternalUrl('//evil.example/x'), '');
assert.equal(context.safeExternalUrl(null), '');

assert.ok(source.includes('safeExternalUrl(flag.permalink)'), 'flag.permalink must use safeExternalUrl');
assert.ok(source.includes('safeExternalUrl(clip.youtubeUrl)'), 'clip.youtubeUrl must use safeExternalUrl');

const line797 = source.split('\n').find((l) => l.includes('flag.permalink'));
assert.ok(line797 && escapeHTML(line797).includes('safeExternalUrl'));

console.log('dashboard-safe-external-urls: PASS');
