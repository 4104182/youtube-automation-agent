const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'dashboard', 'intelligence.js'), 'utf8');
const fnMatch = src.match(/function renderChannelEvidence\(channel[\s\S]*?\n\}/);
assert.ok(fnMatch, 'renderChannelEvidence must exist');

const nodes = {
  '#refresh-channel-evidence': { disabled: false },
  '#channel-evidence': { innerHTML: '' }
};

const ctx = {
  $: sel => nodes[sel],
  ui: { state: { profile: {}, pipeline: [] } },
  escapeHTML: s => String(s),
  intelText: s => String(s || 'Unavailable'),
  intelDate: () => 'Not retrieved',
  formatIdentityBinding: () => 'Unspecified'
};
vm.createContext(ctx);
vm.runInContext(fnMatch[0], ctx);

// Must not throw when API returns channel: null
assert.doesNotThrow(() => ctx.renderChannelEvidence(null), 'renderChannelEvidence(null) must not throw');
assert.equal(nodes['#refresh-channel-evidence'].disabled, true);
assert.match(nodes['#channel-evidence'].innerHTML, /No public channel context saved/);

// Must not throw when videos is null
assert.doesNotThrow(() => ctx.renderChannelEvidence({ channelId: 'UC123', videos: null }), 'videos: null must not throw');
assert.equal(nodes['#refresh-channel-evidence'].disabled, false);

// Undefined still works
assert.doesNotThrow(() => ctx.renderChannelEvidence(undefined));

console.log('intelligence-null-channel-evidence: PASS');
