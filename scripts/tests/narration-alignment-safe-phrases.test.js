'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === './ffmpeg') return { runFFmpeg: async () => {}, getMediaDuration: async () => 1 };
  return origLoad.apply(this, arguments);
};

const { anchorRecognizedPhrases } = require('../../utils/narration-alignment-service');

test('anchorRecognizedPhrases skips null phrases and malformed words arrays safely', () => {
  const result = anchorRecognizedPhrases('hello world', [
    null,
    { phraseText: 'hello world', words: 'not-an-array' },
    { phraseText: 'hello world', words: [null, { text: 'world', start: 0.5, end: 1 }] },
    { phraseText: 'hello world', words: [{ text: 'hello', start: 0, end: 0.5 }, { text: 'world', start: 0.5, end: 1 }] }
  ]);

  assert.equal(result.length, 2);
  assert.equal(result[0].text, 'hello');
  assert.equal(result[1].text, 'world');
});
