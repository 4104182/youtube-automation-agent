const assert = require('node:assert/strict');
const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

module.exports = function testShortsWindows() {
  const service = new ShortsRepurposingService(null, null, { logger: {} });

  const longScene = service.selectWindows([{ id: 'a', duration: 200 }, { id: 'b', duration: 20 }], 2);
  assert.deepEqual(longScene.map(window => window.startSeconds), [0, 200]);
  assert.deepEqual(longScene.map(window => window.duration), [180, 20]);
  assert.deepEqual(longScene.map(window => window.scenes.map(scene => scene.id)), [['a'], ['b']]);

  const ordinary = service.selectWindows([{ id: 'a', duration: 10 }, { id: 'b', duration: 15 }], 2);
  assert.deepEqual(ordinary.map(window => window.startSeconds), [0, 10]);
  assert.deepEqual(ordinary.map(window => window.duration), [25, 15]);

  const fractional = service.selectWindows([{ id: 'a', duration: 20.5 }, { id: 'b', duration: 1.5 }], 2);
  assert.deepEqual(fractional.map(window => window.startSeconds), [0, 0]);
  assert.deepEqual(fractional.map(window => window.duration), [20.5, 22]);
  assert.equal(fractional[1].scenes[0].id, 'a');
  assert.equal(fractional[1].scenes[1].startSeconds, 20.5);

  const missing = service.selectWindows([{ id: 'a' }, { id: 'b', duration: 2 }], 2);
  assert.equal(missing.length, 1, "identical expanded windows must collapse");
  assert.deepEqual(missing[0].scenes.map(scene => scene.startSeconds), [0, 5]);
  assert.equal(missing[0].scenes[0].duration, 5);
  assert.equal(missing[0].scenes[1].duration, 2);

  const clamped = service.selectWindows([{ id: 'a', duration: 100 }, { id: 'b', duration: 100 }], 1);
  assert.equal(clamped[0].duration, 100);
  const three = service.selectWindows([{ id: 'a', duration: 100 }, { id: 'b', duration: 100 }, { id: 'c', duration: 100 }], 3);
  for (const window of three) assert.ok(window.duration <= 180, 'clip exceeds 180 seconds');
};

if (require.main === module) {
  module.exports();
  console.log('Shorts window source offset checks passed.');
}
