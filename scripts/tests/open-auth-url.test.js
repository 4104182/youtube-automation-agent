'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

// modern-auth.js needs installed packages; the helper itself does not.
const source = fs.readFileSync(path.resolve(__dirname, '..', '..', 'modern-auth.js'), 'utf8');
const [helper] = source.match(/function openUrlCommand\([\s\S]*?\n}\n/) || [];

test('the whole authorization address reaches the browser on every system', () => {
  assert.ok(helper, 'openUrlCommand not found in modern-auth.js');
  const openUrlCommand = vm.runInNewContext(`${helper}\nopenUrlCommand;`);
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?access_type=offline&scope=a%20b&prompt=consent&client_id=x';
  for (const platform of ['win32', 'darwin', 'linux']) {
    const [command, args] = openUrlCommand(platform, url);
    assert.equal(args.at(-1), url);
    // cmd.exe ends a command at "&", so it would open only the part before the first parameter separator.
    assert.doesNotMatch(command, /cmd|powershell|sh$/i);
  }
  assert.equal(openUrlCommand('aix', url), null);
});
