const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/visual-production.js'),
  'utf8'
);

const escapeHTML = (value) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const context = vm.createContext({
  window: {},
  document: {
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  },
  $: () => null,
  ui: {},
  api: async () => ({}),
  escapeHTML,
  showToast: () => {},
  openContent: async () => {},
  refreshContentDialog: async () => {},
  navigator: {},
  renderFlowpilotQC: () => '',
  renderCharacterReferencePanel: () => '',
  encodeURIComponent,
  Boolean,
  Object,
  String,
});

vm.runInContext(source, context);

const master = {
  id: 'm1',
  revision: 1,
  status: 'proposed',
  assets: {},
  approval: { locked: false },
};
const slot = {
  key: 'front" onmouseover="alert(1)',
  label: 'Front',
  prompt: 'Draw front',
  asset: null,
};

const html = context.renderMasterSlot(master, slot);
assert.ok(!html.includes('onmouseover="alert(1)"'), 'slot.key must be HTML-escaped in attributes');
assert.ok(html.includes('data-master-reference="front&quot; onmouseover=&quot;alert(1)"'));
assert.ok(html.includes('data-master-upload="front&quot; onmouseover=&quot;alert(1)"'));

console.log('visual-production-escape-slot-key: PASS');
