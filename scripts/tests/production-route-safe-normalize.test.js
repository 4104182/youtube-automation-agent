const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '../utils/logger') return { Logger: class { info() {} warn() {} error() {} } };
  if (request === '../utils/ai-video-generator') return { AIVideoGenerator: class {} };
  if (request === '../utils/scene-repair-service') return { SceneRepairService: class {}, scriptScenes: () => [] };
  return origLoad.apply(this, arguments);
};

const { ProductionManagementAgent } = require('../../agents/production-management-agent');

test('resolveProductionRoute handles null contentData and trimmed productionRoute values', async () => {
  const agent = new ProductionManagementAgent({}, {});

  assert.equal(await agent.resolveProductionRoute(null), false);
  assert.equal(await agent.resolveProductionRoute({ productionRoute: '  manual_google_flow  ' }), true);
  assert.equal(await agent.resolveProductionRoute({ productionRoute: 'MANUAL-GOOGLE-FLOW' }), true);
  assert.equal(await agent.resolveProductionRoute({ productionRoute: 'auto' }), false);
});
