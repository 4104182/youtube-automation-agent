'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './visual-proof-plan') return { VISUAL_CHECKS: [] };
  if (request === './ffmpeg') {
    return { getMediaDuration: async () => 1, runFFmpeg: async () => {} };
  }
  if (request === './narration-shot-planner') {
    return { buildShotPlan: () => [], validateAlignment: () => ({}), reconcileShotTiming: () => [] };
  }
  if (request === './narration-alignment-service') {
    return {
      NarrationAlignmentService: class {},
      makeSegments: () => [],
      textHash: () => 'hash'
    };
  }
  return origLoad.apply(this, arguments);
};

const { ManualProductionService } = require('../../utils/manual-production-service');

test('importImage preserves original error and unlinks temp file if shot lookup fails during cleanup', async () => {
  const dataRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'manual-import-test-'));
  try {
    const shot = {
      id: 'shot_1',
      parentSceneId: 'scene_1',
      position: 0,
      revision: 1,
      prompt: 'Prompt',
      spokenText: 'Hello',
      requiredSlots: [],
      characterImportance: 'none',
      approval: { status: 'pending' },
      asset: null
    };
    let shotCalls = 0;
    const db = {
      async getProductionBundle() {
        return { id: 'prod_1', status: 'awaiting_artwork', assets: {}, scenes: [], timeline: {} };
      },
      async getAllRows() {
        return [{ id: shot.id, scene_id: shot.parentSceneId, position: 0, revision: 1, data: JSON.stringify(shot) }];
      },
      async getRow() {
        shotCalls += 1;
        // First lookup succeeds (line 118); cleanup lookup (line 129) returns null (shot deleted).
        if (shotCalls === 1) {
          return { id: shot.id, scene_id: shot.parentSceneId, position: 0, revision: 1, data: JSON.stringify(shot) };
        }
        return null;
      },
      async executeQuery() {
        throw new Error('DB_WRITE_FAILED');
      }
    };
    const scenes = {
      dataRoot,
      async getEditableBundle() {
        return {
          id: 'prod_1',
          status: 'awaiting_artwork',
          scenes: [],
          timeline: {},
          assets: { manualFlow: { version: 1, prepared: true, storyboard: { approved: true, planHash: '' } } }
        };
      },
      proofService() {
        return {
          async image() {
            return { format: 'png', sha256: 'abc123', width: 100, height: 100 };
          }
        };
      }
    };

    const service = new ManualProductionService(db, scenes, { dataRoot });
    const planHash = service.planHash([shot]);
    scenes.getEditableBundle = async () => ({
      id: 'prod_1',
      status: 'awaiting_artwork',
      scenes: [],
      timeline: {},
      assets: { manualFlow: { version: 1, prepared: true, storyboard: { approved: true, planHash } } }
    });

    await assert.rejects(
      () => service.importImage('prod_1', 'shot_1', {
        expectedRevision: 1,
        rightsConfirmed: true,
        buffer: Buffer.from([137, 80, 78, 71])
      }),
      /DB_WRITE_FAILED/
    );

    const shotDir = path.join(dataRoot, 'manual-flow', 'prod_1', 'shot_1');
    const leftover = await fs.readdir(shotDir);
    assert.deepEqual(leftover, []);
  } finally {
    await fs.rm(dataRoot, { recursive: true, force: true });
  }
});
