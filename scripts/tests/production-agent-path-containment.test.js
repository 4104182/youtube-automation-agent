'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs').promises;
const path = require('node:path');
const Module = require('node:module');

function loadAgent() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === '../utils/logger') {
      return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    }
    if (request === '../utils/ai-video-generator') {
      return { AIVideoGenerator: class FakeGenerator {} };
    }
    if (request === '../utils/scene-repair-service') {
      return { SceneRepairService: class FakeRepair {}, scriptScenes: () => [] };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/production-management-agent');
    delete require.cache[resolved];
    return require('../../agents/production-management-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('ProductionManagementAgent rejects production IDs that escape data subdirectories', async () => {
  const { ProductionManagementAgent } = loadAgent();
  const agent = Object.create(ProductionManagementAgent.prototype);
  agent.logger = { info() {}, warn() {}, error() {}, debug() {} };
  agent.createSRTCaptions = async () => '1\n00:00:00,000 --> 00:00:01,000\nTest\n';

  const escapedFile = path.resolve(__dirname, '../../data/escape_captions.srt');
  try {
    await assert.rejects(
      agent.generateCaptions({ id: '../escape', assets: {}, timeline: {} }),
      error => error.status === 403
    );
  } finally {
    await fs.unlink(escapedFile).catch(() => {});
  }
});
