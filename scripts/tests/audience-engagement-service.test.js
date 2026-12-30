'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AudienceEngagementService } = require('../../utils/audience-engagement-service');

test('duplicate classifications cannot undo quarantine in either order', () => {
  const known = ['a', 'b', 'c'].map(commentId => ({ commentId }));
  const flagged = { commentId: 'a', flags: ['spam', 'spam', 'unknown'] };
  const clean = { commentId: 'a', flags: [] };
  for (const pair of [[flagged, clean], [clean, flagged]]) {
    const { perComment, themes } = AudienceEngagementService.prototype.normalizeAnalysis({
      comments: [...pair, { commentId: 'd', flags: ['spam'] }, { commentId: 'a', flags: ['question'] }],
      themes: [
        { title: 'Too few', commentIds: ['a', 'b', 'b', 'd'] },
        { title: 'Enough', commentIds: ['a', 'b', 'c', 'c'] }
      ]
    }, known);
    assert.deepEqual(perComment.get('a').flags, ['spam', 'question']);
    assert.equal(perComment.has('d'), false);
    assert.deepEqual(themes.map(theme => theme.commentIds), [['b', 'c']]);
  }
});

test('topics keep the letters, marks and numbers of every script', () => {
  const topic = title => AudienceEngagementService.prototype.normalizedTopic(title);
  assert.equal(topic('سفر'), 'سفر');
  assert.notEqual(topic('سفر'), topic('موسم'));
  assert.equal(topic('  سفر،   کے لیے؟ '), 'سفر کے لیے');
  assert.equal(topic('「京都」の旅、2日間！'), '京都 の旅 2日間');
  assert.equal(topic('हिन्दी में सिखाओ'), 'हिन्दी में सिखाओ');
  assert.equal(topic('Cafe\u0301 tour'), topic('CAFÉ tour'));

  assert.equal(topic('How do I  START? (Part 2)'), 'how do i start part 2');
  assert.equal(topic("Don't-stop_now"), 'don t stop now');
  assert.equal(topic('1️⃣Budget tips ❤️'), '1 budget tips');
  for (const empty of ['?!… —', '。、！', '❤️ 👨‍👩‍👧', '   ', '', null, undefined]) assert.equal(topic(empty), '');
});

test('a request in Urdu is saved as a recommendation of its own', async () => {
  const saved = [];
  const service = Object.assign(Object.create(AudienceEngagementService.prototype), {
    db: {
      getAudienceComment: async () => null,
      saveLearningRecommendation: async recommendation => {
        saved.push(recommendation);
        return recommendation;
      }
    }
  });
  const theme = title => ({ title, kind: 'request', count: 3, summary: 'Synthetic example', commentIds: [] });
  await service.refreshAudienceRecommendations('video-1', { analysisMethod: 'ai', themes: ['سفر', 'موسم', '؟؟'].map(theme) });
  assert.deepEqual(saved.map(item => item.proposedChange.topic), ['سفر', 'موسم']);
  assert.notEqual(saved[0].fingerprint, saved[1].fingerprint);
});

test('fallback analysis recognizes ASCII, Urdu and full-width question marks', () => {
  const comments = [
    { commentId: 'ascii', text: 'Ready?' },
    { commentId: 'urdu', text: 'کیا ہوا؟' },
    { commentId: 'fullwidth', text: '元気ですか？' },
    { commentId: 'repeated', text: 'کیا؟!؟؟' },
    { commentId: 'plain', text: 'Great video, thanks for sharing.' }
  ];
  const originalTexts = comments.map(c => c.text);
  const { perComment, themes } = AudienceEngagementService.prototype.buildFallbackAnalysis(comments);
  assert.deepEqual(themes, []);
  assert.deepEqual(comments.map(c => c.text), originalTexts);
  for (const id of ['ascii', 'urdu', 'fullwidth', 'repeated']) {
    assert.deepEqual(perComment.get(id), { flags: ['question'], sentiment: 'neutral' });
  }
  assert.deepEqual(perComment.get('plain'), { flags: [], sentiment: 'neutral' });
});
