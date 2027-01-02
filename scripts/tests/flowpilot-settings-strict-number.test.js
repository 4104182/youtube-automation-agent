'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const FlowSettings = require('../../integrations/flowpilot-local/extension/lib/settings');

function makeHarness(initialValue = '5') {
  const input = {
    tagName: 'INPUT',
    value: initialValue,
    disabled: false,
    getAttribute(name) {
      if (name === 'aria-label') return 'Seed';
      if (name === 'min') return '0';
      if (name === 'max') return '10';
      return null;
    },
    closest() { return null; },
    matches(selector) {
      return selector.includes('input[type="number"]');
    },
    blur() {},
  };
  let filledWith = null;
  const doc = {
    defaultView: { Event },
    getElementById() { return null; },
    querySelectorAll() { return []; },
  };
  const core = {
    normalize: s => String(s || '').replace(/\s+/g, ' ').trim(),
    domText: el => el?.textContent || '',
    domLabel: el => el?.getAttribute?.('aria-label') || '',
  };
  const settings = FlowSettings.create({
    document: doc,
    core,
    query: selector => selector.includes('input') ? [input] : [],
    click: async () => {},
    fill: async (el, val) => { filledWith = val; el.value = val; },
    until: async fn => { if (!fn()) throw Error('Timed out'); },
    getSettings: () => ({ trustedInput: false }),
  });
  return { settings, getFilled: () => filledWith };
}

test('FlowSettings.set rejects blank and boolean values for numeric inputs', async () => {
  const h = makeHarness('5');
  for (const bad of ['', '   ', null, false, true]) {
    await assert.rejects(
      () => h.settings.set('Seed', bad),
      /outside its displayed range/
    );
  }
  assert.equal(h.getFilled(), null);
});

test('FlowSettings.set accepts valid finite numeric strings inside range', async () => {
  const h = makeHarness('5');
  const res = await h.settings.set('Seed', '7');
  assert.equal(res.value, '7');
  assert.equal(h.getFilled(), '7');
});
