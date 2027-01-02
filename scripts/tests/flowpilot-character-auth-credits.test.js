const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', '..', 'dashboard', 'flowpilot.js'), 'utf8');

function loadCharacterAuthorizationReady(now = Date.parse('2027-01-02T12:00:00Z')) {
  const noop = () => {};
  const ctx = {
    document: { addEventListener: noop, querySelectorAll: () => [] },
    setInterval: noop,
    Date: class extends Date {
      static now() { return now; }
    },
    api: async () => ({}),
    $: () => null,
    escapeHTML: s => String(s),
    showToast: noop,
    refreshContentDialog: async () => {},
    visualChecks: () => '',
    navigator: { clipboard: { writeText: async () => {} } },
    renderVisualStudio: async () => {},
    visualStudioState: { masters: [] }
  };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  return ctx.characterAuthorizationReady;
}

function makePanel(creditsValue) {
  const nodes = {
    '[data-character-model]': { value: 'Imagen 3' },
    '[data-character-credits]': { value: creditsValue },
    '[data-character-settings-reviewed]': {
      checked: true,
      dataset: { reviewedAt: '2027-01-02T11:59:00Z' }
    },
    '[data-character-requirements]': { checked: true },
    '[data-character-credit-consent]': { checked: true }
  };
  return {
    dataset: { characterReady: 'true' },
    querySelector: sel => nodes[sel] || null
  };
}

const characterAuthorizationReady = loadCharacterAuthorizationReady();

assert.equal(characterAuthorizationReady(makePanel('0')), true);
assert.equal(characterAuthorizationReady(makePanel('12.5')), true);
assert.equal(characterAuthorizationReady(makePanel('')), false);
assert.equal(characterAuthorizationReady(makePanel('   ')), false, 'whitespace-only credits must not authorize as 0 credits');
assert.equal(characterAuthorizationReady(makePanel('\t\n ')), false, 'tab/newline credits must not authorize as 0 credits');
assert.equal(characterAuthorizationReady(makePanel('-1')), false);
assert.equal(characterAuthorizationReady(makePanel(undefined)), false);

console.log('flowpilot-character-auth-credits: PASS');
