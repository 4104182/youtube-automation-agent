'use strict';

const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const EXEC_TIMEOUT_MS = 60_000;

// GitHub can provide rel=next without rel=last. Let gh follow the cursor,
// return one compact row per record and never log issue or comment bodies.
function rows(endpoint) {
  return execFileSync('gh', ['api', '--paginate', endpoint, '--jq',
    '.[] | [.id, (.state // "comment")] | @tsv'], {
    encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], timeout: EXEC_TIMEOUT_MS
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
    frequency: items.size ? Math.round((count / items.size) * 100) / 100 : 0
  };
}

// Keep the dependency-free estimate for offline checks against v2.0.4.
// The live workflow also runs OpenSSF's own scorer with its embedded defaults.
const config = [
  ['created_since', 120, 1], ['updated_since', 120, 1],
  ['contributor_count', 5000, 2], ['org_count', 10, 1],
  ['commit_frequency', 1000, 1], ['recent_release_count', 26, 0.5],
  ['updated_issues_count', 5000, 0.5], ['closed_issues_count', 5000, 0.5],
  ['issue_comment_frequency', 15, 1], ['github_mention_count', 500000, 2]
];
const columns = config.map(([key]) => 'legacy.' + key);
const scorer = 'github.com/ossf/criticality_score/v2/cmd/scorer@v2.0.4';

function parseSignals(raw) {
  const required = [...columns, 'default_score'];
  const values = {};
  for (const line of raw.split(/\r?\n/)) {
    const index = line.indexOf(':');
    if (index < 0) continue;
    const key = line.slice(0, index).trim();
    if (!required.includes(key)) continue;
    if (Object.hasOwn(values, key)) throw Error('Duplicate scoring key: ' + key);
    const value = line.slice(index + 1).trim();
    if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(Number(value))) {
      throw Error('Missing or invalid signal ' + key);
    }
    values[key] = Number(value);
  }
  for (const key of required) {
    if (!Object.hasOwn(values, key)) throw Error('Missing or invalid signal ' + key);
  }
  return values;
}

function score(fields) {
  let sum = 0, weights = 0;
  for (const [key, limit, weight] of config) {
    const value = Math.min(fields['legacy.' + key], limit);
    sum += weight * Math.log1p(key === 'updated_since' ? limit - value : value) / Math.log1p(limit);
    weights += weight;
  }
  return (sum / weights).toFixed(5);
}

function withActivity(fields, counts) {
  const { updated, closed, frequency } = counts;
  if (![updated, closed].every(n => Number.isSafeInteger(n) && n >= 0) || closed > updated ||
      !Number.isFinite(frequency) || frequency < 0 || (updated === 0 && frequency !== 0)) {
    throw Error('Invalid activity counts');
  }
  return {
    ...fields,
    'legacy.updated_issues_count': updated,
    'legacy.closed_issues_count': closed,
    'legacy.issue_comment_frequency': frequency
  };
}

function estimate(raw, counts) {
  const fields = parseSignals(raw);
  if (Number(score(fields)) !== fields.default_score) throw Error('Unexpected upstream scoring result');
  return score(withActivity(fields, counts));
}

function runScorer(csv) {
  // The scorer needs no GitHub credentials. It only receives numeric signals.
  const { PATH, HOME, GOPATH, GOCACHE, GOMODCACHE, TMPDIR } = process.env;
  return execFileSync('go', ['run', scorer, '-column', 'score', '-'], {
    env: { PATH, HOME, GOPATH, GOCACHE, GOMODCACHE, TMPDIR },
    input: csv, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'], timeout: EXEC_TIMEOUT_MS
  });
}

function rescore(raw, counts, run = runScorer) {
  const fields = parseSignals(raw);
  const expected = estimate(raw, counts);
  const records = { original: fields, paginated: withActivity(fields, counts) };
  const header = ['source', ...columns].join(',');
  const rows = Object.entries(records).map(([label, data]) =>
    [label, ...columns.map(key => data[key])].join(','));
  // cmd/scorer sorts by score. Match each returned row by its inputs, not its position.
  const [outHeader, ...output] = run([header, ...rows, ''].join('\n')).trim().split(/\r?\n/);
  if (outHeader !== header + ',score' || output.length !== 2) throw Error('Invalid OpenSSF output');
  const [original, paginated] = rows.map(row => {
    const match = output.find(line => line.startsWith(row + ','));
    const value = match?.slice(row.length + 1);
    if (!/^[01]\.\d{5}$/.test(value) || Number(value) > 1) throw Error('Missing OpenSSF result');
    return value;
  });
  if (Number(original) !== fields.default_score || paginated !== expected) {
    throw Error('OpenSSF verification mismatch');
  }
  return { original, paginated };
}

// Reproduce the collector's one-row probe without logging headers, cursors or bodies.
function pageLinks(headers) {
  const links = headers.split(/\r?\n\r?\n/)[0].split(/\r?\n/).filter(line => /^link:/i.test(line)).join(',');
  return { next: /;\s*rel="next"/i.test(links), last: /;\s*rel="last"/i.test(links) };
}

function probe(endpoint) {
  const headers = execFileSync('gh', ['api', '--include', '--silent', endpoint], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: EXEC_TIMEOUT_MS
  });
  return pageLinks(headers);
}

function collect(repo, since, fetchRows = rows) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw Error('Set GITHUB_REPOSITORY to owner/repo');
  const endpoint = 'repos/' + repo + '/issues';
  const query = 'since=' + since + '&per_page=100';
  return activity(fetchRows(endpoint + '?state=all&' + query), fetchRows(endpoint + '/comments?' + query));
}

if (require.main === module) {
  const since = new Date(Date.now() - 90 * 86400000).toISOString().split('.')[0] + 'Z';
  const counts = collect(process.env.GITHUB_REPOSITORY, since);
  const report = [
    '### GitHub activity from all pages',
    '90 days since ' + since + ' (UTC). Includes pull requests and their conversation comments.',
    '', 'Updated records | Closed among updated | Comments | Comments per record',
    '--- | --- | --- | ---',
    [counts.updated, counts.closed, counts.comments, counts.frequency].join(' | '), ''
  ];
  if (process.argv[2]) {
    const raw = fs.readFileSync(process.argv[2], 'utf8');
    if (process.env.GITHUB_ACTIONS === 'true' || process.argv.includes('--verify')) {
      const endpoint = 'repos/' + process.env.GITHUB_REPOSITORY + '/issues';
      for (const [name, path] of [['Issues and PRs', '?state=all&'], ['Comments', '/comments?']]) {
        const links = probe(endpoint + path + 'since=' + since + '&per_page=1');
        report.push(name + ' (one row per page) — next link ' + (links.next ? 'present' : 'absent') +
          ', last link ' + (links.last ? 'present' : 'absent') + '.', '');
      }
      const result = rescore(raw, counts);
      report.push('### OpenSSF v2.0.4 with default weights',
        'Using paginated GitHub activity, the scorer returned **' + result.paginated + '**.',
        '', 'The unmodified collector returned **' + result.original + '**.',
        'Both rows were checked with the same OpenSSF scorer. Only updated records, closed records and comments per record are recalculated.',
        'This repository check does not change scores calculated by external services.');
    } else {
      report.push('Local estimate using counted rows: **' + estimate(raw, counts) + '**.');
    }
  }
  console.log(report.join('\n'));
}
module.exports = { activity, estimate, collect, pageLinks, rescore };
