const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const src = fs.readFileSync('dashboard/manual-shots.js', 'utf8');
const line = src.split('\n').find(l => l.startsWith('const manualShotTime='));
assert.ok(line, 'manualShotTime helper not found');
const context = {};
vm.runInNewContext(`${line}\nthis.manualShotTime = manualShotTime;`, context);

test('manualShotTime treats empty strings, booleans, arrays, and nullish values as Not aligned', () => {
  assert.equal(context.manualShotTime(0), '0.00s');
  assert.equal(context.manualShotTime(3.5), '3.50s');
  assert.equal(context.manualShotTime('4.2'), '4.20s');
  assert.equal(context.manualShotTime(null), 'Not aligned');
  assert.equal(context.manualShotTime(undefined), 'Not aligned');
  assert.equal(context.manualShotTime(''), 'Not aligned');
  assert.equal(context.manualShotTime('   '), 'Not aligned');
  assert.equal(context.manualShotTime(false), 'Not aligned');
  assert.equal(context.manualShotTime([]), 'Not aligned');
});
