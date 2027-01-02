const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.startsWith('../utils/')) {
    return { Logger: class { info() {} warn() {} error() {} }, AITextService: class {} };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { SEOOptimizerAgent } = require('../../agents/seo-optimizer-agent');

async function run() {
  const agent = Object.create(SEOOptimizerAgent.prototype);
  agent.generateHashtags = async () => ['#test'];

  const description = await agent.generateDescription(
    {
      title: 'Test Video',
      mainContent: {
        sections: [
          { title: 'Intro Part', duration: '30' },
          { title: 'Float Part', duration: 45.6 },
          { title: 'Negative Part', duration: -15 },
          { title: 'Final Part', duration: 20 }
        ]
      }
    },
    { angle: 'Practical', topic: 'Testing', keywords: ['test'], targetAudience: 'devs' }
  );

  assert.match(description, /00:20 Intro Part/);
  assert.match(description, /00:50 Float Part/, 'string duration must not concatenate timestamps');
  assert.match(description, /01:36 Negative Part/, 'float duration must round to whole seconds');
  assert.match(description, /02:36 Final Part/, 'negative duration must fall back to 60s');

  console.log('seo-optimizer-safe-timestamps: PASS');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
