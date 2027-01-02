const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/manual-shots.js'),
  'utf8'
);

const context = vm.createContext({
  window: {},
  document: {
    addEventListener: () => {},
    querySelector: () => null,
    querySelectorAll: () => [],
  },
  api: async () => ({}),
  escapeHTML: (v) => String(v ?? ''),
  showToast: () => {},
  navigator: {},
  URLSearchParams,
  Map,
});

vm.runInContext(source, context);
const lookup = vm.runInContext('manualShotScene', context);

assert.equal(lookup(null, { parentSceneId: 's1' }), undefined);
assert.equal(lookup(undefined, { parentSceneId: 's1' }), undefined);
assert.equal(lookup({ sceneSummaries: 'invalid' }, { parentSceneId: 's1' }), undefined);
assert.equal(lookup({ sceneSummaries: [null, undefined, { id: 's1', title: 'Intro' }] }, { parentSceneId: 's1' }).title, 'Intro');
assert.equal(lookup({ sceneSummaries: [{ id: 's1' }] }, null), undefined);

console.log('manual-shots-safe-scene-lookup: PASS');
