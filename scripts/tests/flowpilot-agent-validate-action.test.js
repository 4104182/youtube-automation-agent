'use strict';
const assert = require('node:assert/strict');
const { validateAIAction } = require('../../integrations/flowpilot-local/extension/lib/agent');

let failed = false;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed = true;
    console.error(`FAIL: ${name} -> ${err.message}`);
  }
}

check('rejects blank rename_media newName', () => {
  assert.throws(
    () => validateAIAction({ op: 'rename_media', newName: '   ' }),
    /Use a new title between 1 and 200 characters\./
  );
});

check('rejects non-string rename_project newName', () => {
  assert.throws(
    () => validateAIAction({ op: 'rename_project', newName: { bad: true } }),
    /Use a new title between 1 and 200 characters\./
  );
});

check('rejects blank generate prompt', () => {
  assert.throws(
    () => validateAIAction({ op: 'generate', job: { prompt: '   ' } }),
    /Generate requires a complete scene prompt\./
  );
});

check('accepts valid rename_project and generate actions', () => {
  assert.equal(validateAIAction({ op: 'rename_project', newName: 'Episode 1' }).newName, 'Episode 1');
  assert.equal(validateAIAction({ op: 'generate', job: { prompt: 'A calm lake at dawn.' } }).job.prompt, 'A calm lake at dawn.');
});

if (failed) process.exit(1);
