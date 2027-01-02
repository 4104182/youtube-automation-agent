'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(
  path.join(__dirname, '../../integrations/flowpilot-local/extension/controls-panel.js'),
  'utf8'
);

const elements = new Map();
const getEl = id => {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      value: '',
      innerHTML: '',
      classList: { remove() {}, add() {}, toggle() {} },
      addEventListener() {},
      querySelector() { return null; }
    });
  }
  return elements.get(id);
};

let scanHandler;
const scanBtn = getEl('scanFlowSettings');
scanBtn.addEventListener = (_evt, fn) => { scanHandler = fn; };

const sandbox = {
  document: { getElementById: getEl },
  FlowCore: { optionKey: v => String(v), safeStem: v => String(v), validateInstruction: v => v, downloadExtension: () => 'png' },
  FlowAssets: { get: async () => null, put: async () => {} },
  FlowPilotPanel: {
    esc: v => String(v ?? ''),
    notice() {},
    show() {},
    refresh: async () => {},
    loadAssets: async () => {},
    api: async () => ({
      settings: [{ name: 'Video resolution', kind: 'text', value: '1080p' }]
    })
  },
  prompt: () => null
};

vm.runInNewContext(src, sandbox);

(async () => {
  assert.ok(typeof scanHandler === 'function', 'scanFlowSettings handler should be registered');
  let err = null;
  try {
    await scanHandler();
  } catch (e) {
    err = e;
  }
  // controls-panel binds swallow errors into P.notice; check notice calls instead
  let noticeMsg = null;
  sandbox.FlowPilotPanel.notice = (msg, isErr) => { if (isErr) noticeMsg = msg; };
  await scanHandler();
  if (err) {
    console.error(`FAIL: threw ${err.message}`);
    process.exit(1);
  }
  if (noticeMsg) {
    console.error(`FAIL: renderSettings reported error -> ${noticeMsg}`);
    process.exit(1);
  }
  assert.equal(getEl('resolutionSuggestions').innerHTML, '');
  console.log('PASS: renderSettings handles field without options array');
})();
