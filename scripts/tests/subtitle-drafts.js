const assert = require('node:assert/strict');
const { draft, timestamp } = require('../subtitle-drafts');

function testDrafts() {
  for (const web of [false, true]) {
    for (const [input, expected] of [
      ['先生です。元気ですか？', ['先生です。', '元気ですか？']],
      ['先生です。', ['先生です。']],
      ['代金は3.50です。お茶を買います。', ['代金は3.50です。', 'お茶を買います。']],
      ['先生です。 元気ですか？', ['先生です。', '元気ですか？']],
      ['「先生です。」元気ですか？', ['「先生です。」', '元気ですか？']],
      ['少し待ちます。。。次に進みます。', ['少し待ちます。。。', '次に進みます。']],
      ['Il dit «Bonjour !» Puis il part.', ['Il dit «Bonjour !»', 'Puis il part.']],
      ['Le mot «train» est court.', ['Le mot «train» est court.']],
      ['«Bonjour !»Puis il part.', ['«Bonjour !»Puis il part.']],
      ['Meet at 3 p.m. today. Bring tea.', ['Meet at 3 p.m. today.', 'Bring tea.']],
      ['At 8 a.m. sharp.', ['At 8 a.m. sharp.']],
      ['It was 3 p.m. We left.', ['It was 3 p.m.', 'We left.']],
      ['At 8 a.m.\n\ntoday.', ['At 8 a.m.', 'today.']],
      ['e.g. apples and pears.', ['e.g. apples and pears.']],
      ['Use one tool, i.e. a hammer. Bring nails.', ['Use one tool, i.e. a hammer.', 'Bring nails.']],
      ['Bring fruit, e.g.\n\napples and pears.', ['Bring fruit, e.g.', 'apples and pears.']],
      ['First sentence. Second sentence.', ['First sentence.', 'Second sentence.']]
    ]) {
      const cues = draft(input, 120, web).trim().split('\n\n').slice(web ? 1 : 0);
      assert.deepEqual(cues.map(cue => cue.split('\n')[2]), expected);
      for (let i = 1; i < cues.length; i++) {
        const previousEnd = cues[i - 1].split('\n')[1].split(' --> ')[1];
        assert.equal(cues[i].split('\n')[1].split(' --> ')[0], previousEnd);
      }
    }
  }
  for (const lines of [
    ['Dr. Shah arrived.', 'The ticket cost $3.50.'],
    ['کیا ہوا؟', 'علی گھر گیا۔', 'بارش آئی۔'],
    ['क्या हुआ?', 'बारिश आई।', 'वह चला गया।'],
    ['Dr.', 'New paragraph.']
  ]) {
    const output = draft(lines.join(lines[0] === 'Dr.' ? '\r\n\r\n' : ' '));
    assert.deepEqual(output.trim().split('\n\n').map(cue => cue.split('\n')[2]), lines);
  }
  assert.equal(draft('Go now. Stop!', 120), '1\n00:00:00,000 --> 00:00:01,000\nGo now.\n\n2\n00:00:01,000 --> 00:00:01,500\nStop!\n');
  assert.equal(timestamp(3599.9999), '01:00:00,000');
  assert.equal(timestamp(3599.9999, '.'), '01:00:00.000');
  assert.equal(draft('A & <B> --> آج', 120, true),
    'WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.500\nA &amp; &lt;B&gt; --&gt; آج\n');
  assert.throws(() => draft(' '));
  for (const pace of [0, Infinity, NaN, 401]) assert.throws(() => draft('Hello', pace));
}
if (require.main === module) {
  testDrafts();
  console.log('Subtitle draft checks passed.');
}
module.exports = testDrafts;

(() => {
  const { draft } = require('../subtitle-drafts');
  assert.equal(draft('One\rTwo'), draft('One\nTwo'));
  assert.equal(draft('One\r\nTwo\r\n'), draft('One\nTwo\n'));
  assert.equal(draft('One\rTwo', 150, true), draft('One\nTwo', 150, true));
})();
