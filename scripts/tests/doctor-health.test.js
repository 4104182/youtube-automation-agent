'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { dashboardStatus } = require('../doctor');

test('configured dashboards must confirm initialization with a boolean', () => {
  const configured = { setupRequired: false, status: 'healthy' };
  assert.throws(() => dashboardStatus(configured));
  for (const initialized of ['false', 'true', false]) {
    assert.throws(() => dashboardStatus({ ...configured, initialized }));
  }
  assert.equal(dashboardStatus({ ...configured, initialized: true }), 'healthy');
});

test('setup mode does not require initialization', () => {
  assert.equal(dashboardStatus({ setupRequired: true, status: 'setup_required' }), 'setup_required');
  assert.throws(() => dashboardStatus({ setupRequired: true, status: 'healthy' }));
});

test('non-object health payloads fail with domain error instead of TypeError', () => {
  for (const invalid of [null, undefined, 'healthy', 123]) {
    assert.throws(
      () => dashboardStatus(invalid),
      error => !(error instanceof TypeError)
    );
  }
});
