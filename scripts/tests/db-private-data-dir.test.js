'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadDatabase() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'sqlite3') {
      return {
        verbose: () => ({
          Database: class FakeDb {
            constructor(_p) {}
          }
        })
      };
    }
    if (request === '../utils/logger') {
      return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} success() {} } };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../database/db');
    delete require.cache[resolved];
    return require('../../database/db');
  } finally {
    Module._load = origLoad;
  }
}

test('Database.initialize creates data directory with mode 0o700', async () => {
  const { Database } = loadDatabase();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-db-'));
  const prevUmask = process.umask(0o022);
  try {
    const db = new Database();
    db.dbPath = path.join(root, 'data-dir', 'youtube_automation.db');
    db.createTables = async () => {};
    await db.initialize();
    const mode = (await fs.stat(path.dirname(db.dbPath))).mode & 0o777;
    assert.equal(mode, 0o700, `expected 0o700 for data-dir, got 0o${mode.toString(8)}`);
  } finally {
    process.umask(prevUmask);
    await fs.rm(root, { recursive: true, force: true });
  }
});
