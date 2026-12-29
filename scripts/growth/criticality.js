'use strict';

const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

// GitHub can provide rel=next without rel=last. Let gh follow the cursor,
// return one compact row per record and never log issue or comment bodies.
function rows(endpoint) {
  return execFileSync('gh', ['api', '--paginate', endpoint, '--jq',
    '.[] | [.id, (.state // "comment")] | @tsv'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe']
  });
}

function uniqueRows(text, allowed) {
  const records = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const [id, state, ...extra] = line.split('\t');
    if (!/^\d+$/.test(id) || !allowed.includes(state) || extra.length) throw Error('Invalid API row');
    records.set(id, state);
  }
  return records;
}

function activity(issues, comments) {
  const items = uniqueRows(issues, ['open', 'closed']);
  const count = uniqueRows(comments, ['comment']).size;
  return {
    updated: items.size,
    closed: [...items.values()].filter(value => value === 'closed').length,
    comments: count,
    frequency: items.size ? Math.round(100 * count / items.size) / 100 : 0
  };
}

// Mirror v2.0.4 internal/scorer/default_config.yml. Refuse to estimate if
// any inputs are missing or the raw result cannot be reproduced.
function estimate(raw, counts) {
  const config = [
    ['created_since', 120, 1], ['updated_since', 120, 1],
    ['contributor_count', 5000, 2], ['org_count', 10, 1],
    ['commit_frequency', 1000, 1], ['recent_release_count', 26, 0.5],
    ['updated_issues_count', 5000, 0.5], ['closed_issues_count', 5000, 0.5],
    ['issue_comment_frequency', 15, 1], ['github_mention_count', 500000, 2]
  ];
  const entries = raw.trim().split(/\r?\n/).map(line => line.split(': '));

const scoringKeys = new Set([
  'default_score',
  ...config.map(([key]) => 'legacy.' + key)
]);

const seen = new Set();

for (const [key] of entries) {
  if (scoringKeys.has(key)) {
    if (seen.has(key)) {
      throw Error('Duplicate scoring key: ' + key);
    }
    seen.add(key);
  }
}

const fields = Object.fromEntries(entries);
  function score(overrides) {
    let sum = 0, weights = 0;
    for (const [key, limit, weight] of config) {
      const input = overrides[key] ?? fields['legacy.' + key];
      if (input === '' || !Number.isFinite(Number(input)) || input < 0) throw Error('Missing or invalid signal ' + key);
      const value = Math.min(Number(input), limit);
      sum += weight * Math.log1p(key === 'updated_since' ? limit - value : value) / Math.log1p(limit);
      weights += weight;
    }
    return (sum / weights).toFixed(5);
  }
  if (Number(score({})) !== Number(fields.default_score)) throw Error('Unexpected upstream scoring result');
  return score({ updated_issues_count: counts.updated, closed_issues_count: counts.closed,
    issue_comment_frequency: counts.frequency });
}

if (require.main === module) {
  const since = new Date(Date.now() - 90 * 86400000).toISOString().split('.')[0] + 'Z';
  const endpoint = 'repos/' + process.env.GITHUB_REPOSITORY + '/issues';
  const query = 'since=' + since + '&per_page=100';
  const counts = activity(rows(endpoint + '?state=all&' + query), rows(endpoint + '/comments?' + query));
  const report = [
    '### Independent GitHub activity check',
    '90 days since ' + since + ' (UTC). Includes pull requests and their conversation comments.',
    '', 'Updated records | Closed among updated | Comments | Comments per record',
    '--- | --- | --- | ---',
    [counts.updated, counts.closed, counts.comments, counts.frequency].join(' | '), ''
  ];
  if (process.argv[2]) {
    const value = estimate(fs.readFileSync(process.argv[2], 'utf8'), counts);
    report.push('Local estimate using counted rows: **' + value + '**. The upstream OpenSSF result above remains unchanged.');
  }
  console.log(report.join('\n'));
}
module.exports = { activity, estimate };
