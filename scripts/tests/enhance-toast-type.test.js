'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('enhance.js showToast allowlists type before interpolating into innerHTML and className', () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, '../../dashboard/enhance.js'),
    'utf8'
  );

  assert.doesNotMatch(
    src,
    /toast\.innerHTML\s*=\s*`<span class="toast-icon \$\{type\}">/,
    'toast.innerHTML must not interpolate unvalidated type'
  );
  assert.doesNotMatch(
    src,
    /toast\.className\s*=\s*`toast \$\{type\}`/,
    'toast.className must not interpolate unvalidated type'
  );
  assert.match(
    src,
    /const safeType = type === 'error' \|\| type === 'warning' \|\| type === 'info' \? type : 'success';/
  );
});
