'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

function loadLoggerWithStubs() {
  const capturedFiles = [];
  const origLoad = Module._load;

  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === 'winston') {
      return {
        format: {
          combine: (...args) => args,
          timestamp: () => ({}),
          errors: () => ({}),
          json: () => ({}),
        },
        transports: {
          File: class MockFile {
            constructor(opts) {
              capturedFiles.push(opts.filename);
            }
          },
        },
        createLogger: () => ({
          info() {},
          warn() {},
          error() {},
          debug() {},
        }),
      };
    }
    if (request === 'chalk') {
      return new Proxy(
        (s) => s,
        {
          get: () => (s) => s,
        }
      );
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const loggerPath = path.resolve(__dirname, '../../utils/logger.js');
    delete require.cache[loggerPath];
    const { Logger } = require(loggerPath);
    return { Logger, capturedFiles, logDir: path.resolve(__dirname, '../../logs') };
  } finally {
    Module._load = origLoad;
  }
}

test('sanitizes path traversal in Logger component filename', () => {
  const { Logger, capturedFiles, logDir } = loadLoggerWithStubs();
  new Logger('../../tmp/escape');

  assert.equal(capturedFiles.length, 3);
  const componentLog = capturedFiles[2];
  assert.equal(path.dirname(componentLog), logDir);
  assert.equal(path.basename(componentLog).includes('..'), false);
  assert.equal(path.basename(componentLog), 'tmp-escape.log');
});

test('handles separators, empty/punctuation-only names, and preserves normal names', () => {
  const { Logger, capturedFiles, logDir } = loadLoggerWithStubs();

  new Logger('MainAgent');
  assert.equal(capturedFiles[2], path.join(logDir, 'mainagent.log'));

  new Logger('..\\\\/..///');
  assert.equal(capturedFiles[5], path.join(logDir, 'system.log'));

  new Logger('API_Worker-1');
  assert.equal(capturedFiles[8], path.join(logDir, 'api_worker-1.log'));
});
