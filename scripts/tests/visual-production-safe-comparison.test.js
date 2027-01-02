const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/visual-production.js'),
  'utf8'
);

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
  escapeHTML: (v) => String(v ?? ''),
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
  Array,
});

vm.runInContext(source, context);

assert.doesNotThrow(() => context.renderMasterComparison({ id: 'm1' }, null), 'null masters must not throw');

const html = context.renderMasterComparison(
  { id: 'm1', revision: 1 },
  [
    null,
    { id: 'm1', revision: 1, status: 'proposed', spec: { name: 'Hero' }, assets: {}, created_at: null },
    { id: 'm2', revision: 1, lineage: { rootId: 'm1', reason: 'alt' }, status: 'proposed', spec: { name: 'Hero' }, assets: {} },
  ]
);
assert.ok(html.includes('Compare revisions (2)'));

console.log('visual-production-safe-comparison: PASS');
