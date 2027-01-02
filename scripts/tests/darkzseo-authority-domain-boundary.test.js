const { test } = require('node:test');
const assert = require('node:assert/strict');
const { auditContent } = require('../../utils/discoverability-adapters/darkzseo');

const LONG_TRANSCRIPT = Array.from({ length: 1005 }, () => 'word').join(' ');

function hasTrustNetworkFinding(urls) {
  const result = auditContent({
    id: 'test-content',
    transcript: LONG_TRANSCRIPT,
    sources: urls.map(url => ({ url }))
  });
  return result.findings.some(f => f.ruleId === 'geo.trust_network');
}

test('rejects spoofed authority domains and non-HTTP(S) schemes', () => {
  assert.equal(hasTrustNetworkFinding(['https://fake.gov.attacker.com/article']), true);
  assert.equal(hasTrustNetworkFinding(['https://evilwikipedia.org/wiki/Test']), true);
  assert.equal(hasTrustNetworkFinding(['https://nature.com.evil.example/paper']), true);
  assert.equal(hasTrustNetworkFinding(['javascript://.gov/']), true);
  assert.equal(hasTrustNetworkFinding(['https://.gov/']), true);
});

test('accepts real authority domains and subdomains', () => {
  assert.equal(hasTrustNetworkFinding(['https://www.cdc.gov/x']), false);
  assert.equal(hasTrustNetworkFinding(['https://en.wikipedia.org/wiki/Test']), false);
  assert.equal(hasTrustNetworkFinding(['https://wikipedia.org/wiki/Test']), false);
  assert.equal(hasTrustNetworkFinding(['https://www.nature.com./articles/1']), false);
});
