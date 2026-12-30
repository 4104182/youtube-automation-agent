'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

test('only identical expanded excerpts are dropped', () => {
  function excerpts(durations) {
    const scenes = durations.map((duration, i) => ({ id: 'abc'[i], duration }));
    return ShortsRepurposingService.prototype.selectWindows(scenes, 2)
      .map(window => [window.scenes.map(s => s.id), window.startSeconds, window.duration]);
  }
  assert.deepEqual(excerpts([5, 5]), [[['a', 'b'], 0, 10]]);
  assert.deepEqual(excerpts([5]), [[['a'], 0, 5]]);
  assert.deepEqual(excerpts([25, 25]), [[['a'], 0, 25], [['b'], 25, 25]]);
});
