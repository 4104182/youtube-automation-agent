const assert = require('node:assert/strict');
const { ShortsRepurposingService } = require('../../utils/shorts-repurposing-service');

function milliseconds(timestamp) {
  assert.match(timestamp, /^\d{2,}:\d{2}:\d{2},\d{3}$/);
  const [hours, minutes, seconds, millis] = timestamp.split(/[:,]/).map(Number);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

function testShortsCaptions() {
  const service = new ShortsRepurposingService(null, null, { logger: {} });
  const text = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen';
  const scenes = [{ scriptText: text }];

  function check(input, duration, expectedText, count) {
    const srt = service.buildCaptions(input, duration);
    const cues = srt.trim().split('\n\n').map((cue, index) => {
      const [number, times, ...lines] = cue.split('\n');
      assert.equal(number, String(index + 1));
      const bounds = times.split(' --> ');
      assert.equal(bounds.length, 2);
      return { start: milliseconds(bounds[0]), end: milliseconds(bounds[1]), text: lines.join(' ') };
    });
    assert.equal(cues.length, count);
    assert.equal(cues[0].start, 0);
    assert.equal(cues.map(cue => cue.text).join(' '), expectedText);
    let previousEnd = 0;
    for (const cue of cues) {
      assert.ok(cue.start >= previousEnd, `overlap at ${cue.start}ms (previous end ${previousEnd}ms)`);
      assert.ok(cue.end > cue.start, 'cue must have positive duration');
      assert.ok(cue.end <= duration * 1000, 'cue exceeds clip duration');
      previousEnd = cue.end;
    }
    return cues.map(({ start, end }) => [start, end]);
  }

  assert.deepEqual(check(scenes, 1, text, 3), [[0, 333], [333, 667], [667, 1000]]);
  assert.deepEqual(check(scenes, 6, text, 3), [[0, 2000], [2000, 4000], [4000, 6000]]);
  assert.deepEqual(check(scenes, 1.0019, text, 3), [[0, 334], [334, 668], [668, 1001]]);
  assert.deepEqual(check(scenes, 0.0039, text, 3), [[0, 1], [1, 2], [2, 3]]);
  assert.deepEqual(check(scenes, 0.002, text, 2), [[0, 1], [1, 2]]);
  assert.deepEqual(check(scenes, 0.001, text, 1), [[0, 1]]);
  check([{ label: 'First label' }, { scriptText: 'नमस्ते दुनिया' }], 4, 'First label नमस्ते दुनिया', 2);
  check([], 1, 'Watch the full video for more.', 1);
  assert.equal(service.buildCaptions([{ narrationStatus: 'intentional_silence', scriptText: '', label: 'Backstage notes' }], 5), '');
  assert.equal(service.buildCaptions([{ narrationStatus: 'intentional_silence', label: 'Backstage notes' }], 5), '');
  const mixed = service.buildCaptions([
    { narrationStatus: 'intentional_silence', scriptText: '', label: 'Backstage notes' },
    { narrationStatus: 'current', scriptText: 'Spoken words remain visible.' }
  ], 4);
  assert.match(mixed, /Spoken words remain visible\./);
  assert.doesNotMatch(mixed, /Backstage notes|Watch the full video/);
  for (const layout of ['crop', 'stacked', 'blur']) {
    const silentFilter = service.videoFilter(layout, null);
    assert.match(silentFilter, /\[shortv\]$/);
    assert.doesNotMatch(silentFilter, /subtitles=/);
    assert.ok(!silentFilter.includes(',,'));
    const emptyFilter = service.videoFilter(layout, '');
    assert.equal(emptyFilter, silentFilter);
    const captionFilter = service.videoFilter(layout, 'captions.srt');
    assert.match(captionFilter, /subtitles=/);
    assert.match(captionFilter, /format=yuv420p\[shortv\]$/);
  }
  assert.throws(() => service.buildCaptions(scenes, 0.0009), /at least one millisecond/);
}

if (require.main === module) {
  testShortsCaptions();
  console.log('Shorts caption timing checks passed.');
}
module.exports = testShortsCaptions;
