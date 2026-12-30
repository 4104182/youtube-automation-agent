// Synthetic unit tests for the speech release-decision helper.
// Actual Windows speech recognition remains a separate mandatory Windows check.
const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const {
  MISSING_EVIDENCE,
  classifySpeechCheckResult,
  verifyInstalledSpeech,
} = require('./verify-installed-speech');

test('synthetic: importing verify-installed-speech has no side effects', () => {
  const modPath = path.resolve(__dirname, 'verify-installed-speech.js');
  const stdout = execFileSync(
    process.execPath,
    ['-e', `const m = require(${JSON.stringify(modPath)}); process.stdout.write(typeof m.classifySpeechCheckResult);`],
    { encoding: 'utf8' },
  );
  assert.equal(stdout, 'function');
});

test('synthetic: accepts a successful installed-recognizer result', () => {
  assert.deepEqual(
    classifySpeechCheckResult({ actualInstalledRecognizer: true, skipped: 0, passed: 2 }),
    { ok: true, reason: null },
  );
  assert.deepEqual(
    classifySpeechCheckResult({ actualInstalledRecognizer: true, skipped: [], passed: 1 }),
    { ok: true, reason: null },
  );
  assert.deepEqual(
    classifySpeechCheckResult({ actualInstalledRecognizer: true, passed: 3 }),
    { ok: true, reason: null },
  );
});

test('synthetic: rejects fallback results even when checks pass', () => {
  const verdict = classifySpeechCheckResult({
    actualInstalledRecognizer: false,
    skipped: 0,
    passed: 2,
    blocker: 'Windows speech recognizer unavailable; fell back to synthetic timing',
  });
  assert.equal(verdict.ok, false);
  assert.equal(verdict.reason, 'Windows speech recognizer unavailable; fell back to synthetic timing');

  const truthyNonBoolean = classifySpeechCheckResult({
    actualInstalledRecognizer: 'true',
    skipped: 0,
    passed: 1,
  });
  assert.deepEqual(truthyNonBoolean, { ok: false, reason: MISSING_EVIDENCE });
});

test('synthetic: rejects numeric and array skips', () => {
  assert.deepEqual(
    classifySpeechCheckResult({ actualInstalledRecognizer: true, skipped: 1, passed: 2 }),
    { ok: false, reason: MISSING_EVIDENCE },
  );
  assert.deepEqual(
    classifySpeechCheckResult({
      actualInstalledRecognizer: true,
      skipped: 2,
      passed: 1,
      blocker: '2 speech fixtures skipped',
    }),
    { ok: false, reason: '2 speech fixtures skipped' },
  );
  assert.deepEqual(
    classifySpeechCheckResult({
      actualInstalledRecognizer: true,
      skipped: ['No installed voice found'],
      passed: 2,
    }),
    { ok: false, reason: 'No installed voice found' },
  );
});

test('synthetic: rejects missing evidence and zero passed checks', () => {
  assert.deepEqual(classifySpeechCheckResult(null), { ok: false, reason: MISSING_EVIDENCE });
  assert.deepEqual(classifySpeechCheckResult(undefined), { ok: false, reason: MISSING_EVIDENCE });
  assert.deepEqual(classifySpeechCheckResult({}), { ok: false, reason: MISSING_EVIDENCE });
  assert.deepEqual(
    classifySpeechCheckResult({ actualInstalledRecognizer: true, skipped: 0, passed: 0 }),
    { ok: false, reason: MISSING_EVIDENCE },
  );
  assert.deepEqual(
    classifySpeechCheckResult({ actualInstalledRecognizer: true, skipped: [], passed: NaN }),
    { ok: false, reason: MISSING_EVIDENCE },
  );
});

test('synthetic: verifyInstalledSpeech returns exit code 2 when any check is unavailable', async () => {
  const logs = [];
  const errors = [];
  const io = {
    log: message => logs.push(message),
    error: message => errors.push(message),
  };

  async function installedOkCheck() {
    return { actualInstalledRecognizer: true, skipped: [], passed: 2 };
  }
  async function fallbackCheck() {
    return { actualInstalledRecognizer: false, skipped: 0, passed: 2, blocker: 'Used fallback voice' };
  }

  const passCode = await verifyInstalledSpeech([installedOkCheck], io);
  assert.equal(passCode, 0);
  assert.deepEqual(logs, ['installedOkCheck passed with the installed recognizer.']);
  assert.deepEqual(errors, []);

  logs.length = 0;
  errors.length = 0;

  const failCode = await verifyInstalledSpeech([installedOkCheck, fallbackCheck], io);
  assert.equal(failCode, 2);
  assert.deepEqual(logs, ['installedOkCheck passed with the installed recognizer.']);
  assert.deepEqual(errors, ['fallbackCheck unavailable. Used fallback voice']);
});
