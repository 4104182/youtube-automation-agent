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
