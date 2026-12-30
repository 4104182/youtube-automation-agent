'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildShotPlan } = require('../../utils/narration-shot-planner');

function assertInvalidScene(scenes, pattern) {
  assert.throws(
    () => buildShotPlan(scenes),
    (error) => {
      assert.equal(error.code, 'INVALID_NARRATION_TIMING');
      assert.equal(error.status, 400);
      assert.match(error.message, pattern);
      return true;
    }
  );
}

test('buildShotPlan rejects null, non-object, missing, and blank parent scene IDs with scene position', () => {
  assertInvalidScene([null], /scene 1/i);
  assertInvalidScene([undefined], /scene 1/i);
  assertInvalidScene(['not-an-object'], /scene 1/i);
  assertInvalidScene([[]], /scene 1/i);
  assertInvalidScene([{ id: 's1', scriptText: 'First.' }, null], /scene 2/i);
  assertInvalidScene([{ scriptText: 'Missing id.' }], /scene 1/i);
  assertInvalidScene([{ id: 42, scriptText: 'Numeric id.' }], /scene 1/i);
  assertInvalidScene([{ id: '', scriptText: 'Empty id.' }], /scene 1/i);
  assertInvalidScene([{ id: '   \t\n ', scriptText: 'Blank id.' }], /scene 1/i);
  assertInvalidScene(
    [{ id: 's1', scriptText: 'First.' }, { id: '  ', scriptText: 'Second.' }],
    /scene 2/i
  );
});

test('buildShotPlan rejects duplicate parent scene IDs without reassigning IDs', () => {
  const scenes = [
    { id: 's', scriptText: 'First line.' },
    { id: 's', scriptText: 'Second line.' }
  ];
  assertInvalidScene(scenes, /scene 2.*duplicate|duplicate.*scene 2/i);
  assert.deepEqual(scenes.map((scene) => scene.id), ['s', 's']);

  assertInvalidScene(
    [
      { id: 'scene_a', scriptText: 'First line.' },
      { id: 'scene_b', scriptText: 'Second line.' },
      { id: ' scene_a ', scriptText: 'Third line.' }
    ],
    /scene 3/i
  );
});

test('buildShotPlan keeps distinct parent scene IDs with identical narration in order', () => {
  const scenes = [
    { id: 'scene_1', scriptText: 'The doors close. The train pulls away.' },
    { id: 'scene_2', scriptText: 'The doors close. The train pulls away.' }
  ];
  const before = JSON.stringify(scenes);
  const plan = buildShotPlan(scenes, { duration: 8 });
  assert.equal(JSON.stringify(scenes), before);
  assert.equal(plan.shots.length, 4);
  assert.deepEqual(
    plan.shots.map((shot) => ({
      parentSceneId: shot.parentSceneId,
      parentPosition: shot.parentPosition,
      spokenText: shot.spokenText
    })),
    [
      { parentSceneId: 'scene_1', parentPosition: 0, spokenText: 'The doors close.' },
      { parentSceneId: 'scene_1', parentPosition: 0, spokenText: 'The train pulls away.' },
      { parentSceneId: 'scene_2', parentPosition: 1, spokenText: 'The doors close.' },
      { parentSceneId: 'scene_2', parentPosition: 1, spokenText: 'The train pulls away.' }
    ]
  );
});
