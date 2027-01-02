const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'utils', 'scene-repair-service.js'), 'utf8');
const templateMatch = src.match(/const templateLine=[^\n]+;/);
const fnMatch = src.match(/function textFromSection\(section = \{\}\) \{[\s\S]*?\n\}/);
assert.ok(templateMatch && fnMatch, 'textFromSection must exist');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(`${templateMatch[0]}\n${fnMatch[0]}`, ctx);
const { textFromSection } = ctx;

// null section must return '' instead of throwing TypeError
assert.equal(textFromSection(null), '');
assert.equal(textFromSection(undefined), '');

// null/undefined entries in items/steps must be ignored
assert.equal(
  textFromSection({ items: [null, { title: 'A', description: 'B' }, undefined] }),
  'A. B'
);
assert.equal(
  textFromSection({ steps: [null, { title: 'S1', description: 'D1', tip: 'T1' }] }),
  'S1. D1 T1'
);

// Normal string and array content preserved
assert.equal(textFromSection({ content: 'Spoken narration line.' }), 'Spoken narration line.');
assert.equal(textFromSection({ content: ['Line 1.', '[Insert example]', 'Line 2.'] }), 'Line 1. Line 2.');

console.log('scene-repair-text-from-section: PASS');
