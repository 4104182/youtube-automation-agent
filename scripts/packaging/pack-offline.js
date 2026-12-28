// Package only the offline tools. Never package the working directory or channel data.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../..');
const source = require('../../package.json');
const output = path.join(root, 'temp');
fs.mkdirSync(output, { recursive: true });
const stage = fs.mkdtempSync(path.join(output, 'offline-'));
const commands = { 'storyboard-plan': 'scripts/import-storyboard.js', 'draft-captions': 'scripts/subtitle-drafts.js' };
const files = ['LICENSE', 'utils/narration-shot-planner.js', 'dashboard/storyboard-import.js',
  'examples/train.txt', 'examples/storyboard.json', ...Object.values(commands)];
for (const file of files) {
  const dest = path.join(stage, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const data = fs.readFileSync(path.join(root, file), 'utf8');
  if (Object.values(commands).includes(file)) {
    fs.writeFileSync(dest, '#!/usr/bin/env node\n' + data.replace(/\r\n/g, '\n'), { mode: 0o755 });
  } else fs.writeFileSync(dest, data);
}
fs.copyFileSync(path.join(root, 'scripts/packaging/README.md'), path.join(stage, 'README.md'));
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({
  name: 'youtube-automation-offline-tools', version: source.version, private: true,
  description: 'Offline SRT, WebVTT and storyboard drafts from local files',
  license: 'MIT', repository: source.repository, engines: source.engines, bin: commands
}, null, 2));
// Use the npm CLI that launched the script, including on Windows.
const npm = process.env.npm_execpath;
if (!npm) throw Error('Run npm run pack:offline from the project root.');
const [archive] = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--offline', '--ignore-scripts', '--json'],
  { cwd: stage, encoding: 'utf8' }));
const allowed = new Set([...files, 'README.md', 'package.json']);
if (archive.files.length !== allowed.size || archive.files.some(entry => !allowed.has(entry.path))) {
  throw Error('Unexpected offline archive contents.');
}
console.log(path.join(stage, archive.filename));
console.log(archive.integrity);
