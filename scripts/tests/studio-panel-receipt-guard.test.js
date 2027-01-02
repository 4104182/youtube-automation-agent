'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(
  path.join(__dirname, '../../integrations/flowpilot-local/extension/studio-panel.js'),
  'utf8'
);

const elements = new Map();
const getEl = id => {
  if (!elements.has(id)) {
    elements.set(id, {
      id,
      value: '',
      textContent: '',
      innerHTML: '',
      hidden: false,
      checked: false,
      disabled: false,
      parentElement: { classList: { add() {} } },
      listeners: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(evt, fn) { this.listeners[evt] = fn; },
      after() {},
      append() {},
      replaceWith() {},
      replaceChildren() {},
      setAttribute() {},
      querySelector() { return null; }
    });
  }
  return elements.get(id);
};

let noticeError = null;
const sandbox = {
  document: {
    getElementById: getEl,
    querySelector: () => ({ after() {}, prepend() {} }),
    createElement: () => ({
      className: '',
      textContent: '',
      innerHTML: '',
      hidden: false,
      setAttribute() {},
      append() {}
    })
  },
  window: { addEventListener() {} },
  chrome: { runtime: { id: 'ext-id' }, permissions: { contains: async () => true, request: async () => true } },
  FlowPilotPanel: {
    api: async type => {
      if (type === 'STUDIO_POLL') return { connected: true, canImport: true, receipt: null, studioJobId: 'j1', scene: null };
      return {};
    },
    notice(msg, isErr) { if (isErr) noticeError = msg; },
    refresh: async () => {}
  },
  setInterval: () => 1,
  clearInterval: () => {},
  btoa: s => Buffer.from(s, 'binary').toString('base64')
};

vm.runInNewContext(src, sandbox);

(async () => {
  // Let initial STUDIO_POLL resolve
  await new Promise(resolve => setImmediate(resolve));
  const changeHandler = getEl('studioImportFile').listeners.change;
  assert.equal(typeof changeHandler, 'function', 'studioImportFile change handler should exist');
  await changeHandler({
    target: {
      value: 'shot.png',
      files: [{ name: 'shot.png', type: 'image/png', size: 123, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }]
    }
  });
  assert.equal(
    noticeError,
    "Select the exact filename and known size shown in this job's download receipt.",
    `Expected receipt validation error, got: ${noticeError}`
  );
  console.log('PASS: studioImportFile rejects missing receipt with domain error');
})();
