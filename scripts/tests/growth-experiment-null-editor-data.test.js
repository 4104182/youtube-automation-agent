const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { GrowthExperimentService } = require('../../utils/growth-experiment-service');

test('getSummary handles JSON null or non-object editor_data without crashing', async () => {
  const db = {
    async listGrowthExperiments() { return []; },
    async getAllRows() {
      return [
        { production_id: 'p-null', youtube_id: 'vid1', title: 'Null data', editor_data: 'null' },
        { production_id: 'p-num', youtube_id: 'vid2', title: 'Num data', editor_data: '42' },
        {
          production_id: 'p-valid',
          youtube_id: 'vid3',
          title: 'Valid candidate',
          editor_data: JSON.stringify({ packagingExperiment: { sourceRecommendationId: 'rec-1' } })
        }
      ];
    },
    async getLearningRecommendation(id) {
      return id === 'rec-1' ? { id, status: 'approved' } : null;
    }
  };

  const service = new GrowthExperimentService(db, {}, {});
  const summary = await service.getSummary();

  assert.deepEqual(summary.candidates, [
    { productionId: 'p-valid', videoId: 'vid3', title: 'Valid candidate' }
  ]);
});
