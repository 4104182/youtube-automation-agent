const test = require('node:test');
const assert = require('node:assert/strict');
const { parseSubtitles } = require('../../utils/creator-studio-service');

test('parseSubtitles skips zero-duration and reversed-time cues', () => {
  const input = [
    '1',
    '00:00:05,000 --> 00:00:02,000',
    'Reversed cue',
    '',
    '2',
    '00:00:06,000 --> 00:00:06,000',
    'Zero duration cue',
    '',
    '3',
    '00:00:07,000 --> 00:00:09,500',
    'Valid cue'
  ].join('\n');

  const cues = parseSubtitles(input);
  assert.equal(cues.length, 1);
  assert.equal(cues[0].text, 'Valid cue');
  assert.equal(cues[0].start, 7);
  assert.equal(cues[0].end, 9.5);
});
