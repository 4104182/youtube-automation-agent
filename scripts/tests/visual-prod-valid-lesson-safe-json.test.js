const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => { throw new Error('unused'); };
  return origLoad.apply(this, arguments);
};

const { VisualProductionService } = require('../../utils/visual-production-service');

test('validLesson returns false instead of crashing on malformed or null JSON settings/metadata', async () => {
  const proof = { generationId: 'gen-1' };
  const lesson = {
    status: 'approved',
    evidence: { generationId: 'gen-1', referenceId: 'ref-1', inspectedMaterials: ['VIDEO_VISUALLY_REVIEWED'] }
  };

  const svcBadSetting = new VisualProductionService({
    async executeQuery() {},
    async getSetting() { return '{broken'; },
    async getRow() { return { archived: 0, metadata: JSON.stringify({ generationId: 'gen-1' }) }; }
  }, {});
  assert.equal(await svcBadSetting.validLesson(lesson, proof), false);

  const svcNullSetting = new VisualProductionService({
    async executeQuery() {},
    async getSetting() { return 'null'; },
    async getRow() { return { archived: 0, metadata: JSON.stringify({ generationId: 'gen-1' }) }; }
  }, {});
  assert.equal(await svcNullSetting.validLesson(lesson, proof), false);

  const svcBadMeta = new VisualProductionService({
    async executeQuery() {},
    async getSetting() { return JSON.stringify({ id: 'gen-1' }); },
    async getRow() { return { archived: 0, metadata: '{broken' }; }
  }, {});
  assert.equal(await svcBadMeta.validLesson(lesson, proof), false);
});

test('validLesson returns true for valid matching lesson, generation, and reference', async () => {
  const svc = new VisualProductionService({
    async executeQuery() {},
    async getSetting() { return JSON.stringify({ id: 'gen-1' }); },
    async getRow() { return { archived: 0, metadata: JSON.stringify({ generationId: 'gen-1' }) }; }
  }, {});
  const result = await svc.validLesson(
    { status: 'approved', evidence: { generationId: 'gen-1', referenceId: 'ref-1', inspectedMaterials: ['VIDEO_VISUALLY_REVIEWED'] } },
    { generationId: 'gen-1' }
  );
  assert.equal(result, true);
});
