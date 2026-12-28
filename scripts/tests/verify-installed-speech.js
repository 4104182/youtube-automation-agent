// A release check must not count a fallback or a skipped fixture as speech recognition.
const { windowsSpeechAlignmentTests } = require('./windows-speech-alignment');
const { aruVoiceAlignmentTests } = require('./aru-voice-alignment');

async function verifyInstalledSpeech() {
  for (const check of [windowsSpeechAlignmentTests, aruVoiceAlignmentTests]) {
    const result = await check();
    const skipped = Array.isArray(result.skipped) ? result.skipped.length : result.skipped;
    if (result.actualInstalledRecognizer !== true || skipped || !(result.passed > 0)) {
      const reason = result.blocker || result.skipped?.[0] || 'Missing recognition evidence';
      console.error(`${check.name} unavailable. ${reason}`);
      process.exitCode = 2;
      continue;
    }
    console.log(`${check.name} passed with the installed recognizer.`);
  }
}

verifyInstalledSpeech().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
