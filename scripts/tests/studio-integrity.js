const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Database } = require('../../database/db');
const { CredentialManager } = require('../../utils/credential-manager');
const { OperatorService } = require('../../utils/operator-service');
const { ScriptWriterAgent } = require('../../agents/script-writer-agent');

module.exports = async function studioIntegrity() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'integrity-'));
  const db = new Database();
  db.dbPath = path.join(dir, 'test.db');
  try {
    const manager = new CredentialManager();
    manager.credentialsPath = path.join(dir, 'credentials.json');
    manager.tokensPath = path.join(dir, 'tokens.json');
    for (const revision of [1, 2]) {
      manager.credentials = { revision };
      manager.tokens = { revision };
      await Promise.all([manager.saveCredentials(), manager.saveTokens()]);
      for (const file of [manager.credentialsPath, manager.tokensPath]) {
        assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')), { revision });
        if (process.platform !== 'win32') assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
      }
    }
    manager.tokensPath = path.join(dir, 'blocked');
    await fs.mkdir(manager.tokensPath);
    await assert.rejects(manager.saveTokens());
    assert.deepEqual((await fs.readdir(dir)).sort(), ['blocked', 'credentials.json', 'tokens.json']);

    const normalize = ScriptWriterAgent.prototype.normalizeAIClaims;
    const claims = Array.from({ length: 100 }, (_, i) => ({ text: 'Fact ' + i }));
    assert.equal(normalize(claims, []).at(-1).text, 'Fact 99');
    for (const invalid of [[...claims, claims[0]], [{ text: 'a'.repeat(1001) }], [null], 'bad']) {
      assert.throws(() => normalize(invalid, []), { code: 'CLAIM_REVIEW_REQUIRED' });
    }

    await db.initialize();
    const operator = new OperatorService(db);
    const script = Array.from({ length: 80 }, (_, i) => 'لفظ' + i).join(' ');
    await db.saveProductionData({ id: 'p', status: 'needs_review', assets: {}, timeline: {}, estimatedDuration: '1:00' });
    await db.saveProductionSnapshot({ id: 'p', script: { fullScript: script } });
    assert.equal(await operator.compareRecentScripts('p', script), null);
    assert.deepEqual(await operator.compareRecentScripts('new', script), { count: 1, percent: 100 });
    assert.equal((await operator.compareRecentScripts('new', script.split(' ').reverse().join(' '))).percent, 0);
  } finally {
    if (db.db) await db.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
};
