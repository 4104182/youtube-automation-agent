const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.startsWith('../utils/')) {
    return { Logger: class { info() {} warn() {} error() {} }, AIVideoGenerator: class {}, SceneRepairService: class {}, scriptScenes: () => [] };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { ProductionManagementAgent } = require('../../agents/production-management-agent');
const agent = Object.create(ProductionManagementAgent.prototype);

// Valid ISO string stays intact
const validIso = '2027-06-15T18:30:00.000Z';
assert.equal(agent.calculatePublishTime({ bestPublishTime: validIso }), validIso);

// Invalid date string must fall back to a valid ISO timestamp
const invalidResult = agent.calculatePublishTime({ bestPublishTime: 'not-a-date' });
assert.equal(Number.isNaN(Date.parse(invalidResult)), false, 'invalid bestPublishTime must fall back to valid ISO date');

// Whitespace-only date string must fall back to a valid ISO timestamp
const blankResult = agent.calculatePublishTime({ bestPublishTime: '   ' });
assert.equal(Number.isNaN(Date.parse(blankResult)), false, 'blank bestPublishTime must fall back to valid ISO date');

// Missing strategy / null strategy must return a valid ISO timestamp
assert.equal(Number.isNaN(Date.parse(agent.calculatePublishTime(null))), false);
assert.equal(Number.isNaN(Date.parse(agent.calculatePublishTime())), false);

console.log('production-calc-publish-time: PASS');
