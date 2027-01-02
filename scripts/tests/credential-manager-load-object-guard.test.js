const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'openai') return class {};
  if (request === 'inquirer') return {};
  if (request === 'chalk') return new Proxy({}, { get: () => x => x });
  if (request === 'googleapis') return { google: { auth: { OAuth2: class {} } } };
  if (request === './logger') {
    return { Logger: class { info() {} warn() {} error() {} debug() {} } };
  }
  return origLoad.apply(this, arguments);
};

const { CredentialManager } = require('../../utils/credential-manager');

test('loadCredentials and loadTokens fall back to {} when file contains JSON null or array', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cred-guard-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const cm = new CredentialManager();
  cm.credentialsPath = path.join(dir, 'credentials.json');
  cm.tokensPath = path.join(dir, 'tokens.json');

  await fs.writeFile(cm.credentialsPath, 'null', 'utf8');
  await fs.writeFile(cm.tokensPath, '[]', 'utf8');

  await cm.loadCredentials();
  await cm.loadTokens();

  assert.deepEqual(cm.credentials, {});
  assert.deepEqual(cm.tokens, {});
});
