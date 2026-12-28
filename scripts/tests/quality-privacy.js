const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { Logger } = require('../../utils/logger');
const { OperatorService } = require('../../utils/operator-service');
const { GrowthExperimentService } = require('../../utils/growth-experiment-service');

module.exports = async function qualityPrivacy() {
  const logger = new Logger('PrivacyFixture');
  const msg = 'Request failed ?key=fixtureSecret&v=1 Bearer fixtureSecret';
  const meta = { message: msg, level: 'warn', nested: { apiKey: 'fixtureSecret', cookie: 'fixtureSecret', access_token: 'fixtureSecret' } };
  const output = logger.winston.format.transform(meta)[Symbol.for('message')];
  assert.ok(!output.includes('fixtureSecret'));
  assert.ok(!logger.formatConsoleMessage('WARN', msg, String).includes('fixtureSecret'));
  assert.equal(JSON.parse(output).nested.apiKey, '[REDACTED]');
  logger.winston.close();

  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'review-'));
  try {
    const operator = new OperatorService({}, { dataRoot: root });
    const file = path.join(root, 'cover.png');
    await sharp({ create: { width: 320, height: 320, channels: 3, background: 'black' } }).png().toFile(file);
    const sentence = 'An unexpected change in the weather left the entire team waiting outside. ';
    const result = await operator.runQualityChecks({ script: { title: '🎥'.repeat(100), fullScript: sentence.repeat(3),
      mainContent: { sections: [
        { visualType: 'story_scene', action: 'Opens the door' },
        { visualType: 'supporting_diagram' },
        { visualType: 'story_scene', action: 'opens  the door' },
        { visualType: 'story_scene' }
      ] } },
      assets: { thumbnail: { path: file } } });
    const byId = id => result.checks.find(item => item.id === id);
    assert.equal(byId('title').passed, true);
    assert.match(byId('story_progression').message, /Scenes 1 and 3.*scene 4/);
    assert.equal(byId('story_progression').blocking, false);
    assert.equal(byId('script_repetition').passed, false);
    assert.equal(byId('script_repetition').blocking, false);
    assert.match(byId('thumbnail_image').message, /low resolution.*crop.*low contrast/);
    assert.equal((await operator.inspectThumbnail(path.join(__dirname, 'quality-privacy.js'))).ok, false);
    await sharp(Buffer.from('<svg width="1280" height="720"><rect width="1280" height="720" fill="black"/><rect width="640" height="720" fill="white"/></svg>')).png().toFile(file);
    assert.equal((await operator.inspectThumbnail(file)).ok, true);
    const experiments = new GrowthExperimentService({
      listGrowthExperiments: async () => [],
      getProductionBundle: async () => ({ schedule: { status: 'published', youtube_id: 'fixture' },
        editorData: { packagingExperiment: { sourceRecommendationId: 'r', titleVariants: [{ title: 'A' }, { title: 'B' }],
          thumbnailVariants: [{ path: file }, { path: file }] } } }),
      getLearningRecommendation: async () => ({ status: 'approved' })
    });
    await assert.rejects(experiments.create({ productionId: 'p', minImpressions: 0 }), /Minimum impressions/);
    await assert.rejects(experiments.create({ productionId: 'p', armDurationHours: 0 }), /24 to 168/);
    await assert.rejects(experiments.create({ productionId: 'p' }), { code: 'EXPERIMENT_CONTROL_MISSING' });
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
};
