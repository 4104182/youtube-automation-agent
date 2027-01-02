const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/enhance.js'),
  'utf8'
);

const start = source.indexOf('  function renderNotifCenter(state) {');
const end = source.indexOf('  function closeNotifDrawer() {', start);
assert.ok(start >= 0 && end > start, 'renderNotifCenter block not found');
const fnSource = source.slice(start, end);

const notifBody = { innerHTML: '' };
const notifBadge = { classList: { toggle: () => {} } };
const items = [
  {
    group: 'Alerts <script>1</script>',
    key: 'k" onmouseover="alert(1)',
    level: 'warn" onclick="alert(2)',
    view: 'queue" data-x="3',
    contentId: 'c1"><img src=x onerror=alert(4)>',
    title: 'Title <ok>',
    message: 'Msg & more',
    ts: '2027-01-01T00:00:00Z',
  },
];

const context = vm.createContext({
  notifBody,
  notifBadge,
  getReadNotifs: () => new Set(),
  buildNotificationItems: () => items,
  window: { timeAgo: () => '1m <b>ago</b>' },
  String,
  Set,
});

vm.runInContext(fnSource + '\nrenderNotifCenter({});', context);

assert.ok(!notifBody.innerHTML.includes('<script>1</script>'), 'group must be escaped');
assert.ok(!notifBody.innerHTML.includes('onmouseover="alert(1)"'), 'key must be escaped');
assert.ok(!notifBody.innerHTML.includes('onclick="alert(2)"'), 'level must be escaped');
assert.ok(!notifBody.innerHTML.includes('data-x="3'), 'view must be escaped');
assert.ok(!notifBody.innerHTML.includes('<img src=x onerror=alert(4)>'), 'contentId must be escaped');
assert.ok(!notifBody.innerHTML.includes('<b>ago</b>'), 'timeText must be escaped');
assert.ok(notifBody.innerHTML.includes('Title &lt;ok&gt;'));
assert.ok(notifBody.innerHTML.includes('Msg &amp; more'));

console.log('enhance-escape-notif-attributes: PASS');
