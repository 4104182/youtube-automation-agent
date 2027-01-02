const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../dashboard/flowpilot.js'),
  'utf8'
);

let clickHandler = null;
const calls = [];

const context = vm.createContext({
  window: {},
  document: {
    addEventListener: (event, fn) => {
      if (event === 'click') clickHandler = fn;
    },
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
  refreshContentDialog: async () => {},
  loadFlowpilot: async () => {},
  refreshFlowpilotConnection: async () => {},
  navigator: { clipboard: { writeText: async () => {} } },
  api: async (url, options) => {
    calls.push({ url, options });
    return { result: {} };
  },
});

vm.runInContext(source, context);
assert.equal(typeof clickHandler, 'function');

function makeEvent(attr, dataset) {
  const card = {
    dataset,
    querySelector: (sel) => {
      if (sel === '[data-flowpilot-requirements]') return { checked: true };
      return null;
    },
  };
  const button = {
    disabled: false,
    dataset: {},
    hasAttribute: (name) => name === attr,
    closest: (sel) => (sel === '[data-flowpilot-scene]' ? card : button),
  };
  return { target: { closest: () => button } };
}

(async () => {
  const dataset = {
    productionId: 'prod/1?x=2',
    flowpilotScene: 'scene#3',
    flowpilotJob: 'job/4?y=5',
  };

  calls.length = 0;
  await clickHandler(makeEvent('data-flowpilot-prepare', dataset));
  assert.equal(calls[0].url, '/api/flowpilot/local/productions/prod%2F1%3Fx%3D2/scenes/scene%233/prepare');

  calls.length = 0;
  await clickHandler(makeEvent('data-flowpilot-authorize', dataset));
  assert.equal(calls[0].url, '/api/flowpilot/local/jobs/job%2F4%3Fy%3D5/authorize');

  calls.length = 0;
  await clickHandler(makeEvent('data-flowpilot-cancel', dataset));
  assert.equal(calls[0].url, '/api/flowpilot/local/jobs/job%2F4%3Fy%3D5/cancel');

  calls.length = 0;
  await clickHandler(makeEvent('data-flowpilot-reject', dataset));
  assert.equal(calls[0].url, '/api/content/prod%2F1%3Fx%3D2/scenes/scene%233');

  console.log('flowpilot-dashboard-encode-ids: PASS');
})();
