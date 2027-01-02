'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DarkzSEOAdapter } = require('../../utils/discoverability-adapters/darkzseo');

test('auditExternal rejects JSON null report with DARKZSEO_SCHEMA_MISMATCH', async () => {
  const adapter = new DarkzSEOAdapter();
  const command = {
    executable: process.execPath,
    args: ['-e', 'process.stdout.write("null")']
  };

  await assert.rejects(
    () => adapter.auditExternal(command, { id: 'test-1' }),
    (err) => {
      assert.equal(err.code, 'DARKZSEO_SCHEMA_MISMATCH');
      return true;
    }
  );
});
