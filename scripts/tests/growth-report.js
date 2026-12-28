const assert = require('node:assert/strict');
const { repositoryName, formatPercent, percent } = require('../growth/snapshot-github');

module.exports = function growthReport() {
  const slug = repositoryName();
  assert.equal(require('../../package.json').repository.url, 'git+https://github.com/' + slug + '.git');
  assert.equal(repositoryName('other/my-fork'), 'other/my-fork');
  assert.throws(() => repositoryName('other/my-fork/issues'));
  assert.equal(formatPercent(percent(1, 0)), 'N/A');
  assert.equal(formatPercent(percent(0, 5)), '0%');
  assert.equal(formatPercent(percent(1, 4)), '25%');
};
