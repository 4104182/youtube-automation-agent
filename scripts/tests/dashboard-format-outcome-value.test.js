'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '../../dashboard/app.js'), 'utf8');
const match = src.match(/function formatOutcomeValue\([\s\S]*?\n\}/);
assert.ok(match, 'formatOutcomeValue function not found');

const formatOutcomeValue = vm.runInNewContext(`(${match[0]})`, { Intl });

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

check('empty string returns Unavailable', () => {
  assert.equal(formatOutcomeValue('', 'currency', 'USD'), 'Unavailable');
});
check('whitespace string returns Unavailable', () => {
  assert.equal(formatOutcomeValue('   ', 'percent'), 'Unavailable');
});
check('boolean false returns Unavailable', () => {
  assert.equal(formatOutcomeValue(false, 'hours'), 'Unavailable');
});
check('empty array returns Unavailable', () => {
  assert.equal(formatOutcomeValue([], 'number'), 'Unavailable');
});
check('valid numeric values still format', () => {
  assert.equal(formatOutcomeValue(0, 'percent'), '0.0%');
  assert.equal(formatOutcomeValue('12.5', 'hours'), '12.5h');
});

if (failed) process.exit(1);
