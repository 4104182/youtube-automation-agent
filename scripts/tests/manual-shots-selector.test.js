'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('dashboard/manual-shots.js looks up [data-manual-production] without CSS selector injection', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../dashboard/manual-shots.js'), 'utf8');
  const match = src.match(/^const manualShotNode=.*$/m);
  assert.ok(match, 'manualShotNode must be defined');

  const evilId = 'a"][data-evil="1';
  const target = { dataset: { manualProduction: evilId } };
  const other = { dataset: { manualProduction: 'prod-1' } };
  const document = {
    querySelector(selector) {
      if (selector.includes('"][data-evil="1')) {
        throw new Error(`Unsafe interpolated CSS selector: ${selector}`);
      }
      return null;
    },
    querySelectorAll(selector) {
      return selector === '[data-manual-production]' ? [other, target] : [];
    }
  };

  const manualShotNode = vm.runInNewContext(`${match[0]}\nmanualShotNode;`, { document });
  assert.equal(manualShotNode(evilId), target);
  assert.equal(manualShotNode('prod-1'), other);
  assert.equal(manualShotNode('missing'), null);
});
