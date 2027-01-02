'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(
  path.join(__dirname, '../../integrations/flowpilot-local/extension/panel.js'),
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
      className: '',
      hidden: false,
      checked: false,
      disabled: false,
      selectedOptions: [],
      classList: { remove() {}, add() {}, toggle() {} },
      addEventListener() {}
    });
  }
  return elements.get(id);
};

let storageListener;
const initialState = {
  mode: 'idle',
  bound: null,
  jobs: [],
  logs: [],
  lastMessage: '',
  settings: {
    intervalSeconds: 5, timeoutMinutes: 5, maxSubmissions: 1,
    downloadLabel: '', imageDownloadLabel: '', autoDownload: false,
    trustedInput: false, agentExpanded: false, downloadFolder: '',
    filenameTemplate: '', requireFilenameMatch: false, selectors: {},
    inputMode: 'Image', videoType: 'Text', ratio: '16:9', outputs: 1, model: ''
  }
};

const sandbox = {
  document: {
    getElementById: getEl,
    querySelectorAll: () => [],
    createElement: () => ({ className: '', textContent: '', click() {} }),
    body: { prepend() {} }
  },
  window: { addEventListener() {} },
  chrome: {
    runtime: {
      id: 'ext-id',
      sendMessage: async () => ({ ok: true, data: initialState }),
      getURL: p => p
    },
    storage: {
      onChanged: {
        addListener: fn => { storageListener = fn; }
      }
    }
  },
  FlowCore: {
    TERMINAL: ['complete', 'generated', 'skipped'],
    initialState: () => structuredClone(initialState),
    exportPlan: () => ({})
  },
  FlowAgent: {},
  FlowAssets: { list: async () => [] },
  setInterval: () => 1,
  setTimeout: () => 1,
  clearTimeout: () => {},
  URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
  Blob: class {}
};

vm.runInNewContext(src, sandbox);

assert.equal(typeof storageListener, 'function', 'storage.onChanged listener should be registered');
assert.doesNotThrow(
  () => storageListener({ flowpilot: { oldValue: initialState, newValue: undefined } }, 'local'),
  'removing flowpilot key from storage must not crash panel render'
);
assert.equal(sandbox.FlowPilotPanel.getState().mode, 'idle');
console.log('PASS: panel ignores flowpilot storage deletion without crashing');
