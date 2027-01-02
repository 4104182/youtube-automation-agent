const assert = require('assert');
const fs = require('fs').promises;
const Module = require('module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'winston') {
    return {
      createLogger: () => ({ info() {}, warn() {}, error() {}, debug() {} }),
      format: { combine() {}, timestamp() {}, errors() {}, json() {}, colorize() {}, simple() {}, printf() {} },
      transports: { Console: function () {}, File: function () {} },
    };
  }
  if (request === 'chalk') {
    return new Proxy({}, { get: () => (s) => s });
  }
  if (request === '../utils/ai-video-generator') {
    return {
      AIVideoGenerator: class {
        async generateThumbnail() {
          return { simulated: true };
        }
      },
    };
  }
  if (request === '../utils/scene-repair-service') {
    return { SceneRepairService: class {}, scriptScenes: () => [] };
  }
  return origLoad.apply(this, arguments);
};

const { ProductionManagementAgent } = require('../../agents/production-management-agent');

(async () => {
  const agent = new ProductionManagementAgent({}, {});
  const origMkdir = fs.mkdir;
  const origWriteFile = fs.writeFile;
  fs.mkdir = async () => {};
  fs.writeFile = async () => {};
  try {
    // 1. manualFlowStage: true with null thumbnail
    const manualRes = await agent.processThumbnail(null, { title: 'Demo' }, { manualFlowStage: true });
    assert.strictEqual(manualRes.path, null);
    assert.strictEqual(manualRes.status, 'awaiting_manual_image');

    // 2. Fallback placeholder path with null thumbnail
    const fallbackRes = await agent.processThumbnail(null, { title: 'Demo' }, { manualFlowStage: false });
    assert.strictEqual(fallbackRes.simulated, true);
    assert.strictEqual(fallbackRes.originalPath, undefined);
    assert.deepStrictEqual(fallbackRes.dimensions, { width: 1792, height: 1024 });

    console.log('production-management-null-thumbnail: PASS');
  } finally {
    fs.mkdir = origMkdir;
    fs.writeFile = origWriteFile;
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
