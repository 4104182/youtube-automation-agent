const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/intelligence.js'),
  'utf8'
);

const elements = {
  '#reference-filter': { value: 'all' },
  '#reference-list': { innerHTML: '' },
};

const context = vm.createContext({
  window: {},
  document: {
    addEventListener: () => {},
    querySelector: (selector) => elements[selector] || { innerHTML: '', value: '', dataset: {}, addEventListener: () => {} },
    querySelectorAll: () => [],
  },
  ui: { state: { intelligence: { references: null } } },
  $: (selector) => elements[selector] || { innerHTML: '', value: '', dataset: {}, addEventListener: () => {} },
  escapeHTML: (v) => String(v ?? ''),
  intelText: (v) => String(v ?? ''),
  intelDate: (v) => String(v ?? ''),
  Object,
});

vm.runInContext(source, context);

assert.doesNotThrow(() => context.renderReferences(null), 'null references must not throw');
assert.match(elements['#reference-list'].innerHTML, /No tracked references/);

assert.doesNotThrow(() => context.renderReferences('invalid'), 'non-array references must not throw');
assert.match(elements['#reference-list'].innerHTML, /No tracked references/);

const mixed = [
  null,
  undefined,
  {
    id: 'ref-1',
    category: 'direct_psychology',
    kind: 'video',
    archived: false,
    external_id: 'abc123',
    metadata: { title: 'Valid Ref', retrievedAt: '2027-01-01T00:00:00Z' },
    notes: 'Useful',
    reviewStates: {},
    updated_at: '2027-01-01T00:00:00Z',
  },
];

assert.doesNotThrow(() => context.renderReferences(mixed), 'null items in references must not throw');
assert.match(elements['#reference-list'].innerHTML, /Valid Ref/);

console.log('intelligence-safe-references: PASS');
