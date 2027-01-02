'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const FlowAgent = require('../../integrations/flowpilot-local/extension/lib/agent');

test('localPlan reports a clear error for malformed Flow settings JSON', () => {
  assert.throws(
    () => FlowAgent.localPlan('Image\nFlow settings: {bad json}\nPrompt: A calm lake.'),
    { message: 'Flow settings must be a valid JSON object.' }
  );
});

test('localPlan rejects non-object Flow settings values', () => {
  assert.throws(
    () => FlowAgent.localPlan('Image\nFlow settings: {"a":1} trailing\nPrompt: A calm lake.'),
    { message: 'Flow settings must be a valid JSON object.' }
  );
});

test('localPlan parses valid Flow settings JSON object', () => {
  const plan = FlowAgent.localPlan('Image\nFlow settings: {"Style":"Flat"}\nPrompt: A calm lake.');
  assert.deepEqual(plan.steps[0].job.flowSettings, { Style: 'Flat' });
});
