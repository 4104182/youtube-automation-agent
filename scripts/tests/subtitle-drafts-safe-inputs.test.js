'use strict';
const assert = require('node:assert/strict');
const { draft, timestamp } = require('../subtitle-drafts');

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

check('timestamp rejects negative seconds', () => {
  assert.throws(() => timestamp(-1), /nonnegative|safe/i);
});

check('timestamp rejects negative total ms from offsetMs', () => {
  assert.throws(() => timestamp(0, ',', -500), /nonnegative|safe/i);
});

check('draft rejects non-string script text with domain error', () => {
  assert.throws(() => draft(null), /Provide a nonempty plain text script\./);
});

if (failed) process.exit(1);
