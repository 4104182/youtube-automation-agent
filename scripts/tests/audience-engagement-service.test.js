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
