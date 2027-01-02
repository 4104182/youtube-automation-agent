'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadChannelConfig } = require('../../utils/channel-config');

test('loadChannelConfig rejects symlink and oversized files while keeping ENOENT fallback', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-channel-cfg-'));
  try {
    const missing = path.join(dir, 'missing.json');
    assert.deepEqual(loadChannelConfig(missing), { ownChannelId: null, competitors: [] });

    const realFile = path.join(dir, 'real.json');
    fs.writeFileSync(realFile, JSON.stringify({ ownChannelId: 'UC123', competitors: [] }));
    const linkFile = path.join(dir, 'link.json');
    fs.symlinkSync(realFile, linkFile);

    assert.throws(() => loadChannelConfig(linkFile), /ELOOP|symlink|regular file/i);

    const bigFile = path.join(dir, 'big.json');
    fs.writeFileSync(bigFile, Buffer.alloc(1024 * 1024 + 1, ' '));
    assert.throws(() => loadChannelConfig(bigFile), /too large|exceeds/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
