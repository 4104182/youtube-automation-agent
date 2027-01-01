'use strict';

// Runs the dashboard request helpers with a fake clock and a fake server. No browser and no dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.resolve(__dirname, '..', '..', name), 'utf8');

function helper(file, pattern, name) {
  const [source] = read(file).match(pattern) || [];
  assert.ok(source, `${name} not found in ${file}`);
  const timers = [];
  const requests = [];
  const context = {
    AbortController,
    apiKey: () => '', localApiKey: () => '', requestApiKey: () => null,
    setTimeout: (fn, ms) => timers.push({ fn, ms }),
    clearTimeout: id => { if (id) timers[id - 1] = null; },
    fetch: (url, options) => new Promise((resolve, reject) => {
      requests.push({ url, options, answer: body => resolve({ ok: true, status: 200, json: async () => body }) });
      options.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    })
  };
  const call = vm.runInNewContext(`${source}\n${name};`, context);
  const passHour = () => { for (const timer of timers.splice(0)) if (timer && timer.ms <= 3600000) timer.fn(); };
  return { call, requests, passHour };
}

const appApi = () => helper('dashboard/app.js', /async function api\([\s\S]*?\n}\n/, 'api');
const studioUpload = () => helper('dashboard/studio-tools.js', /async function apiRaw\([\s\S]*?\n {2}}\n/, 'apiRaw');

test('publishing, rendering and other changes are not abandoned while the server works', async () => {
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const { call, requests, passHour } = appApi();
    const pending = call('/api/content/1/publish-now', { method, body: '{}' });
    passHour();
    requests[0].answer({ success: true });
    assert.deepEqual(await pending, { success: true });
  }
});

test('a large studio upload is not cut off', async () => {
  const { call, requests, passHour } = studioUpload();
  const pending = call('/api/studio/assets', 'POST', 'bytes');
  passHour();
  requests[0].answer({ success: true });
  assert.deepEqual(await pending, { success: true });
});

test('a read still times out', async () => {
  const { call, passHour } = appApi();
  const pending = call('/api/dashboard');
  passHour();
  await assert.rejects(pending, /aborted/);
});
