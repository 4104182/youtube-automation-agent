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

test('only top-level comments move the sync marker', async () => {
  const at = time => `2026-12-01T${time}:00.000Z`;
  const comment = (id, publishedAt, textOriginal = `Comment ${id}`) => ({ id, snippet: { textOriginal, publishedAt } });
  const thread = (top, ...replies) => ({ id: top.id, snippet: { topLevelComment: top }, replies: { comments: replies } });
  const sync = async (stored, items, insight = null) => {
    const saved = [];
    const service = new AudienceEngagementService({
      getEngagementInsight: async () => insight,
      upsertAudienceComment: async row => {
        saved.push(row.commentId);
        stored.set(row.commentId, row);
      },
      countAudienceComments: async () => ({ total: stored.size }),
      saveEngagementInsight: async row => row
    }, null, null, { getChannelId: async () => 'channel', listCommentThreads: async () => ({ items }) });
    return { saved, insight: (await service.syncVideoComments('video-1')).insight };
  };

  const stored = new Map();
  const old = thread(comment('old', at('10:00')), comment('reply', at('12:00')));
  const first = await sync(stored, [old]);
  assert.equal(first.insight.newestCommentAt, at('10:00'));
  assert.equal(stored.get('reply').publishedAt, at('12:00'));

  const items = [thread(comment('new', at('11:00'))), old];
  const second = await sync(stored, items, first.insight);
  assert.deepEqual(second.saved, ['new']);
  assert.equal(second.insight.newestCommentAt, at('11:00'));

  const repeat = await sync(stored, items, second.insight);
  assert.deepEqual(repeat.saved, []);
  assert.deepEqual([...stored.keys()], ['old', 'reply', 'new']);

  // The first stored row of a thread is a reply when the top-level comment has no text.
  const empty = thread(comment('empty', at('10:30'), ''), comment('reply-to-empty', at('13:00')));
  assert.equal((await sync(new Map(), [empty])).insight.newestCommentAt, at('10:30'));

  for (const time of [undefined, 'not a date']) {
    const untimed = thread(comment('untimed', time), comment('early', at('09:00')), comment('late', at('14:00')));
    const alone = await sync(new Map(), [untimed]);
    assert.deepEqual(alone.saved, ['untimed', 'early', 'late']);
    assert.equal(alone.insight.newestCommentAt, null);
    const mixed = await sync(new Map(), [untimed, ...items], first.insight);
    assert.deepEqual(mixed.saved, ['untimed', 'early', 'late', 'new']);
    assert.equal(mixed.insight.newestCommentAt, at('11:00'));
  }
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

test('sync starts at publication and respects the four-hour refresh interval', () => {
  const now = new Date('2026-03-10T12:00:00Z');
  const tomorrow = '2026-03-11T12:00:00Z';
  const stale = { lastSyncedAt: '2026-03-10T08:00:00Z' };
  const due = (history, date) => AudienceEngagementService.prototype.isSyncDue(history, date, now);

  assert.equal(due(null, tomorrow), false);
  assert.equal(due(stale, tomorrow), false);
  assert.equal(due(null, now), true);
  assert.equal(due(null, null), true);
  assert.equal(due(null, 'invalid'), true);
  assert.equal(due(stale, 'invalid'), false);
  assert.equal(due(stale, '2026-03-10T07:00:00Z'), true);
  assert.equal(due({ lastSyncedAt: '2026-03-10T08:00:01Z' }, '2026-03-10T07:00:00Z'), false);
});
