'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { DarkzSEOAdapter } = require('../../utils/discoverability-adapters/darkzseo');

function makeFakeChild() {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.stdin = new EventEmitter();
  child.stdin.end = () => {};
  child.kill = () => {};
  return child;
}

test('DarkzSEOAdapter bounds stderr to maxOutputBytes and guards stdin EPIPE errors', async () => {
  const adapter = new DarkzSEOAdapter({
    scriptPath: '/fake/darkzseo.py',
    maxOutputBytes: 64,
    spawnProcess: () => {
      const child = makeFakeChild();
      setImmediate(() => {
        child.stdin.emit('error', Object.assign(new Error('broken pipe'), { code: 'EPIPE' }));
        child.stderr.emit('data', Buffer.from('x'.repeat(200)));
        child.stderr.emit('data', Buffer.from('y'.repeat(200)));
        child.emit('close', 1);
      });
      return child;
    }
  });

  await assert.rejects(
    adapter.auditExternal({ executable: 'python3', args: [] }, { title: 'Test' }),
    error => {
      assert.equal(error.code, 'DARKZSEO_FAILED');
      assert.ok(error.message.length < 160, `expected bounded stderr in error message, got length ${error.message.length}`);
      return true;
    }
  );
});
