const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

const execCalls = [];
const execFileCalls = [];
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'child_process') {
    return {
      exec(cmd, cb) { execCalls.push(cmd); if (cb) cb(null); },
      execFile(bin, args, opts, cb) {
        execFileCalls.push({ bin, args, opts });
        const done = typeof opts === 'function' ? opts : cb;
        if (done) done(null);
      }
    };
  }
  if (request === 'dotenv') return { config() {} };
  if (request === 'inquirer') return {};
  if (request === 'chalk') return new Proxy({}, { get: () => s => s });
  if (request === './utils/credential-manager') return { CredentialManager: class {} };
  if (request === './utils/ai-text-service') return { AITextService: class {}, PROVIDERS: { openai: { models: [] }, openrouter: { models: [] }, kimi: { models: [] }, mimo: { models: [] }, glm: { models: [] }, deepseek: { models: [] }, minimax: { models: [] } }, GEMINI_MODELS: [], GEMINI_DEFAULT_MODEL: '' };
  if (request === './database/db') return { Database: class {} };
  if (request === './utils/ffmpeg') return { checkFFmpeg: async () => true, ffmpegInstallHint: () => '' };
  if (request === './utils/video-providers') return { VideoProviderRegistry: class {} };
  return origLoad.apply(this, arguments);
};

const { SetupWalkthrough } = require('../../walkthrough');

test('openBrowser uses execFile without shell and rejects non-HTTP(S) URLs', () => {
  execCalls.length = 0;
  execFileCalls.length = 0;
  const walkthrough = new SetupWalkthrough();

  walkthrough.openBrowser('javascript:alert(1)');
  walkthrough.openBrowser('https://example.com/"$(id)"');

  assert.equal(execCalls.length, 0, 'must not invoke shell exec()');
  assert.equal(execFileCalls.length, 1, 'must only open valid http/https URLs');
  assert.equal(execFileCalls[0].args.at(-1), 'https://example.com/%22$(id)%22');
});
