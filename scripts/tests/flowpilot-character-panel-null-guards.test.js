const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/flowpilot.js'),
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
  setInterval: () => {},
  confirm: () => true,
  showToast: () => {},
  escapeHTML: (v) => String(v ?? ''),
  encodeURIComponent,
  JSON,
  Error,
  Array,
  Boolean,
  refreshContentDialog: async () => {},
  loadFlowpilot: async () => {},
  refreshFlowpilotConnection: async () => {},
  navigator: {},
  api: async () => ({ result: {} }),
});

vm.runInContext(source, context);

const html = context.renderCharacterReferencePanel({
  id: 'm1',
  revision: 2,
  characterFlowpilot: {
    plan: null,
    jobs: null,
    connection: null,
    blockers: null,
  },
});

assert.ok(html.includes('character-reference-panel'));
assert.ok(html.includes('No job prepared.'));
assert.ok(html.includes('Extension heartbeat not current'));

console.log('flowpilot-character-panel-null-guards: PASS');
