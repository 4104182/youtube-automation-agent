'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs').promises;
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadDailyAutomation() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'node-cron') return { schedule: () => ({ stop() {} }) };
    if (request === '../utils/logger') {
      return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../schedules/daily-automation');
    delete require.cache[resolved];
    return require('../../schedules/daily-automation');
  } finally {
    Module._load = origLoad;
  }
}

test('cleanDirectoryOldFiles skips directories and symlinks instead of aborting cleanup', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-cleanup-'));
  try {
    const oldTime = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    // Name the subdir so readdir processes it before the old file in common locales
    const subDir = path.join(dir, 'a-subdir');
    await fs.mkdir(subDir);
    await fs.utimes(subDir, oldTime, oldTime);

    const oldFile = path.join(dir, 'z-old.tmp');
    await fs.writeFile(oldFile, 'old');
    await fs.utimes(oldFile, oldTime, oldTime);

    const freshFile = path.join(dir, 'z-fresh.tmp');
    await fs.writeFile(freshFile, 'fresh');

    const { DailyAutomation } = loadDailyAutomation();
    const automation = Object.create(DailyAutomation.prototype);
    await automation.cleanDirectoryOldFiles(dir, 7);

    const remaining = (await fs.readdir(dir)).sort();
    assert.deepEqual(remaining, ['a-subdir', 'z-fresh.tmp']);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
