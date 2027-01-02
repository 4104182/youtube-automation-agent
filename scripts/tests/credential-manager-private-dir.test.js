'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

function loadCredentialManager() {
  const origLoad = Module._load;
  Module._load = function (request) {
    if (request === 'googleapis') return { google: { auth: { OAuth2: class {} } } };
    if (request === 'inquirer') return {};
    if (request === 'chalk') return new Proxy({}, { get: () => s => s });
    if (request === './logger') return { Logger: class FakeLogger { info() {} warn() {} error() {} debug() {} } };
    if (request === './ai-text-service') return { PROVIDERS: {}, GEMINI_MODELS: [], GEMINI_DEFAULT_MODEL: 'gemini' };
    return origLoad.apply(this, arguments);
  };
  try {
    const resolved = require.resolve('../../utils/credential-manager');
    delete require.cache[resolved];
    return require('../../utils/credential-manager');
  } finally {
    Module._load = origLoad;
  }
}

test('CredentialManager creates credential and token directories with mode 0o700', async () => {
  const { CredentialManager } = loadCredentialManager();
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'yt-cred-'));
  const prevUmask = process.umask(0o022);
  try {
    const manager = new CredentialManager();
    manager.credentialsPath = path.join(root, 'creds-dir', 'credentials.json');
    manager.tokensPath = path.join(root, 'tokens-dir', 'tokens.json');
    manager.credentials = { test: true };
    manager.tokens = { token: 'x' };

    await manager.saveCredentials();
    await manager.saveTokens();

    const credsMode = (await fs.stat(path.dirname(manager.credentialsPath))).mode & 0o777;
    const tokensMode = (await fs.stat(path.dirname(manager.tokensPath))).mode & 0o777;
    assert.equal(credsMode, 0o700, `expected 0o700 for creds-dir, got 0o${credsMode.toString(8)}`);
    assert.equal(tokensMode, 0o700, `expected 0o700 for tokens-dir, got 0o${tokensMode.toString(8)}`);
  } finally {
    process.umask(prevUmask);
    await fs.rm(root, { recursive: true, force: true });
  }
});
