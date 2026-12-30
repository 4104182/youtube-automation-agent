// A release check must not count a fallback or a skipped fixture as speech recognition.
const MISSING_EVIDENCE = 'Missing recognition evidence';

function countSkipped(skipped) {
  if (Array.isArray(skipped)) {
    return skipped.length;
  }
  if (typeof skipped === 'number') {
    return Number.isFinite(skipped) ? skipped : 1;
  }
  return skipped ? 1 : 0;
}

function firstSkipReason(skipped) {
  if (!Array.isArray(skipped) || skipped.length === 0) {
    return null;
  }
  const first = skipped[0];
  if (typeof first === 'string' && first.trim()) {
    return first;
  }
  if (first && typeof first === 'object' && typeof first.reason === 'string' && first.reason.trim()) {
    return first.reason;
  }
  return `${skipped.length} skipped check(s)`;
}

function classifySpeechCheckResult(result) {
  if (!result || typeof result !== 'object') {
    return { ok: false, reason: MISSING_EVIDENCE };
  }
  const skippedCount = countSkipped(result.skipped);
  const passedCount = typeof result.passed === 'number' && Number.isFinite(result.passed) ? result.passed : 0;
  if (result.actualInstalledRecognizer !== true || skippedCount > 0 || !(passedCount > 0)) {
    const reason = result.blocker || firstSkipReason(result.skipped) || MISSING_EVIDENCE;
    return { ok: false, reason };
  }
  return { ok: true, reason: null };
}

function defaultChecks() {
  const { windowsSpeechAlignmentTests } = require('./windows-speech-alignment');
  const { aruVoiceAlignmentTests } = require('./aru-voice-alignment');
  return [windowsSpeechAlignmentTests, aruVoiceAlignmentTests];
}

async function verifyInstalledSpeech(checks = defaultChecks(), io = console) {
  let exitCode = 0;
  for (const check of checks) {
    const result = await check();
    const verdict = classifySpeechCheckResult(result);
    if (!verdict.ok) {
      io.error(`${check.name} unavailable. ${verdict.reason}`);
      exitCode = 2;
      continue;
    }
    io.log(`${check.name} passed with the installed recognizer.`);
  }
  return exitCode;
}

if (require.main === module) {
  verifyInstalledSpeech()
    .then(exitCode => {
      if (exitCode !== 0) {
        process.exitCode = exitCode;
      }
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}

module.exports = {
  MISSING_EVIDENCE,
  classifySpeechCheckResult,
  verifyInstalledSpeech,
};
