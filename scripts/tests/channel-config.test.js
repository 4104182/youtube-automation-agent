'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadChannelConfig } = require('../../utils/channel-config');

test('channel configuration validates shape and names invalid fields without exposing values', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'channel-config-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'sample.json');
  assert.deepEqual(loadChannelConfig(file), { ownChannelId: null, competitors: [] });
  const entry = { handle: 'sample', name: 'Sample', category: 'History' };
  fs.writeFileSync(file, '\uFEFF' + JSON.stringify({ competitors: [entry] }));
  assert.deepEqual(loadChannelConfig(file).competitors, [{ ...entry, url: 'https://www.youtube.com/@sample' }]);
  for (const [value, field] of [
    [null, 'configuration object'], [[], 'configuration object'], [{ competitors: {} }, 'competitors'],
    [{ competitors: [null] }, 'competitors[0]'], [{ competitors: [entry, { ...entry, name: '   ' }] }, 'competitors[1].name'],
    [{ competitors: [{ ...entry, category: '  ' }] }, 'competitors[0].category'],
    [{ competitors: [{ ...entry, handle: 'private value' }] }, 'competitors[0].handle']
  ]) {
    fs.writeFileSync(file, JSON.stringify(value));
    assert.throws(() => loadChannelConfig(file), error =>
      error.message.includes(field) && !error.message.includes('private value'));
  }
});
