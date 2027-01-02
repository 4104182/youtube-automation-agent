'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadControlsPanel() {
  const elements = new Map();
  const getEl = id => {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        value: '',
        innerHTML: '',
        checked: false,
        classList: { remove() {}, add() {} },
        addEventListener() {},
        querySelector() { return null; },
      });
    }
    return elements.get(id);
  };
  let lastHandler = null;
  const origGet = getEl('scanFlowSettings');
  origGet.addEventListener = (type, fn) => { if (type === 'click') lastHandler = fn; };

  const notices = [];
  const context = {
    document: { getElementById: getEl },
    FlowPilotPanel: {
      esc: s => String(s ?? ''),
      notice: (msg, isErr) => notices.push({ msg, isErr }),
      show() {},
      refresh: async () => {},
      loadAssets: async () => {},
      api: async method => {
        if (method === 'SETTINGS_SCAN') {
          return {
            settings: [
              { name: 'Video resolution', kind: 'text', value: '1080p' },
              { name: 'Video duration', kind: 'select', value: '5s', options: [{ label: '5s', value: '5s' }] },
            ],
          };
        }
        return {};
      },
    },
    FlowCore: { optionKey: s => String(s ?? '').toLowerCase() },
    FlowAssets: {},
  };
  const src = fs.readFileSync(path.resolve(__dirname, '../../integrations/flowpilot-local/extension/controls-panel.js'), 'utf8');
  vm.runInNewContext(src, context);
  return { scanClick: () => lastHandler(), getEl, notices };
}

test('controls-panel renderSettings tolerates suggestion fields without options array', async () => {
  const panel = loadControlsPanel();
  await panel.scanClick();
  assert.deepEqual(panel.notices, []);
  assert.equal(panel.getEl('durationSuggestions').innerHTML, '<option value="5s">');
});
