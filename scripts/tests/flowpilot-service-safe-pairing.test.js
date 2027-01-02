const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => { throw new Error('unused'); };
  return origLoad.apply(this, arguments);
};

const { FlowPilotService } = require('../../utils/flowpilot-service');

test('pairing returns null on malformed or non-object JSON setting', async () => {
  for (const raw of ['{broken', 'null', '42', '[]']) {
    const service = new FlowPilotService({ async executeQuery() {}, async getSetting() { return raw; } }, {});
    assert.equal(await service.pairing(), null);
  }
});

test('pairing returns parsed object for valid setting', async () => {
  const expected = { id: 'pair-1', origin: 'chrome-extension://' + 'a'.repeat(32) };
  const service = new FlowPilotService({ async executeQuery() {}, async getSetting() { return JSON.stringify(expected); } }, {});
  assert.deepEqual(await service.pairing(), expected);
});
