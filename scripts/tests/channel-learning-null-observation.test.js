'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  if (request === './scene-retention-engine') return { SceneRetentionEngine: class {} };
  return origLoad.apply(this, arguments);
};

const { ChannelLearningEngine } = require('../../utils/channel-learning-engine');

test('saveCreativeObservation rejects null observation before saving to DB', async () => {
  let saved = 0;
  const db = {
    async saveLearningRecommendation() {
      saved += 1;
      return { id: 'obs-1' };
    }
  };
  const engine = new ChannelLearningEngine(db);

  await assert.rejects(
    () => engine.saveCreativeObservation(null),
    { message: 'Creative observation must be an object' }
  );
  assert.equal(saved, 0);
});
