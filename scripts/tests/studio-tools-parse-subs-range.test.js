const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'dashboard', 'studio-tools.js'), 'utf8');
const parseTsMatch = src.match(/  function parseTs\(str\) \{[\s\S]*?\n  \}/);
const parseSubsMatch = src.match(/  function parseSubsText\(raw\) \{[\s\S]*?\n  \}/);
assert.ok(parseTsMatch && parseSubsMatch, 'functions must exist in studio-tools.js');

const ctx = { Date, Math, Number, String };
vm.createContext(ctx);
vm.runInContext(`${parseTsMatch[0]}\n${parseSubsMatch[0]}`, ctx);
const { parseSubsText } = ctx;

// Valid cue accepted
const valid = parseSubsText('1\n00:00:01,000 --> 00:00:03,500\nHello world\n');
assert.equal(valid.cues.length, 1);
assert.equal(valid.invalidBlock, undefined);

// Reversed range must be rejected and flagged as invalidBlock
const reversed = parseSubsText('1\n00:00:05,000 --> 00:00:02,000\nBackwards\n');
assert.equal(reversed.cues.length, 0, 'reversed cue range must not be accepted');
assert.equal(reversed.invalidBlock, 1, 'reversed cue range must set invalidBlock');

// Zero-duration range must be rejected and flagged as invalidBlock
const zeroDur = parseSubsText('1\n00:00:04,000 --> 00:00:04,000\nZero\n');
assert.equal(zeroDur.cues.length, 0, 'zero-duration cue must not be accepted');
assert.equal(zeroDur.invalidBlock, 1, 'zero-duration cue must set invalidBlock');

// Mixed valid and invalid cues
const mixed = parseSubsText([
  '1\n00:00:01,000 --> 00:00:02,000\nFirst',
  '2\n00:00:04,000 --> 00:00:03,000\nBad',
  '3\n00:00:05,000 --> 00:00:06,500\nThird'
].join('\n\n'));
assert.equal(mixed.cues.length, 2);
assert.equal(mixed.invalidBlock, 2);

console.log('studio-tools-parse-subs-range: PASS');
