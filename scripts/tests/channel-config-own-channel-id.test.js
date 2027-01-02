const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadChannelConfig } = require('../../utils/channel-config');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaa-chan-cfg-'));
function loadJson(obj) {
  const file = path.join(tmpDir, `cfg-${Math.random().toString(36).slice(2)}.json`);
  fs.writeFileSync(file, JSON.stringify(obj), 'utf8');
  return loadChannelConfig(file);
}

try {
  // Whitespace-only ownChannelId must normalize to null
  assert.equal(loadJson({ ownChannelId: '   ', competitors: [] }).ownChannelId, null);
  assert.equal(loadJson({ ownChannelId: '', competitors: [] }).ownChannelId, null);

  // Non-string ownChannelId must normalize to null
  assert.equal(loadJson({ ownChannelId: 12345, competitors: [] }).ownChannelId, null);
  assert.equal(loadJson({ ownChannelId: { id: 'x' }, competitors: [] }).ownChannelId, null);

  // Valid ownChannelId is trimmed and preserved
  assert.equal(loadJson({ ownChannelId: '  UC1234567890  ', competitors: [] }).ownChannelId, 'UC1234567890');

  console.log('channel-config-own-channel-id: PASS');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
