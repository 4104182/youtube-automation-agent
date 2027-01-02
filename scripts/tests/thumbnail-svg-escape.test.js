'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadAgent(sharpCapture) {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'sharp') {
      return (input) => {
        if (Buffer.isBuffer(input)) sharpCapture.svg = input.toString('utf8');
        return {
          png() { return { async toBuffer() { return Buffer.from('png'); } }; },
          composite() { return { async toFile(out) { sharpCapture.out = out; } }; }
        };
      };
    }
    if (request === '../utils/logger') {
      return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    }
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../agents/thumbnail-designer-agent');
    delete require.cache[resolved];
    return require('../../agents/thumbnail-designer-agent');
  } finally {
    Module._load = origLoad;
  }
}

test('ThumbnailDesignerAgent.addTextOverlay escapes XML in text/accent and sanitizes suffix', async () => {
  const capture = {};
  const { ThumbnailDesignerAgent } = loadAgent(capture);
  const agent = Object.create(ThumbnailDesignerAgent.prototype);

  const out = await agent.addTextOverlay('/tmp/in.png', {
    primaryText: 'Q&A <script>',
    secondaryText: 'Tips & "Tricks"',
    colors: { accent: 'white;background:url(x)' }
  }, '../../escape');

  assert.match(capture.svg, /Q&amp;A &lt;script&gt;/);
  assert.match(capture.svg, /Tips &amp; &quot;Tricks&quot;/);
  assert.doesNotMatch(capture.svg, /<script>/);
  assert.doesNotMatch(out, /\.\./);
});
