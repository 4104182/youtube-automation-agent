'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const IGNORED_DIRS = new Set(['.git', 'node_modules', 'tests', 'docs', 'assets', 'reports']);

function walkJs(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJs(full, out);
    } else if (entry.name.endsWith('.js')) {
      const rel = path.relative(REPO_ROOT, full).replace(/\\/g, '/');
      if (rel.startsWith('scripts/tests/') || entry.name === 'test.js' || entry.name.endsWith('.test.js')) {
        continue;
      }
      out.push({ full, rel });
    }
  }
  return out;
}

test('active JS files contain no eval, new Function, shell: true, or execSync', () => {
  const files = walkJs(REPO_ROOT);
  assert.ok(files.length > 0);
  const violations = [];
  for (const { full, rel } of files) {
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(line)) {
        violations.push(`${rel}:${idx + 1}: dynamic code execution`);
      }
      if (/\bshell\s*:\s*true\b|\bexecSync\s*\(/.test(line)) {
        violations.push(`${rel}:${idx + 1}: shell:true or execSync`);
      }
    });
  }
  assert.deepEqual(violations, []);
});

test('all active JS fetch() calls specify timeout or AbortSignal', () => {
  const files = walkJs(REPO_ROOT);
  const violations = [];
  for (const { full, rel } of files) {
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;
      if (/\bfetch\s*\(/.test(line)) {
        const win = lines.slice(Math.max(0, idx), Math.min(lines.length, idx + 8)).join('\n');
        if (!/signal|AbortSignal|timeout/.test(win)) {
          violations.push(`${rel}:${idx + 1}: fetch() without timeout/signal`);
        }
      }
    });
  }
  assert.deepEqual(violations, []);
});
