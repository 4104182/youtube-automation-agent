'use strict';

const fs = require('node:fs');
const { TextDecoder } = require('node:util');
const readStoryboard = require('../dashboard/storyboard-import');
const { buildShotPlan } = require('../utils/narration-shot-planner');

const HELP = `Usage: node scripts/import-storyboard.js export.json [--text | --tsv | --check | --narration] [--pace <words-per-minute>]

Import a storyboard export (JSON, up to 1 MiB) and print the scenes with an
estimated shot plan as JSON.

  --pace <wpm>  narration pace in words per minute, 40 to 400 (default 150)
  --narration   print only the scene narration, separated by blank lines
  --check       validate the export and print only the scene count
  --tsv         print spreadsheet columns with start and end times in seconds
  --text        print a numbered shot list instead of JSON
  -h, --help    show this text

Example:
  node scripts/import-storyboard.js examples/storyboard.json --narration | node scripts/subtitle-drafts.js - --vtt
  node scripts/import-storyboard.js examples/storyboard.json
  node scripts/import-storyboard.js examples/storyboard.json --text --pace 120`;

const USAGE = 'Usage: node scripts/import-storyboard.js export.json [--text | --tsv | --check | --narration] [--pace <words-per-minute>]';

function parsePace(value) {
  const text = typeof value === 'string' ? value.trim() : value;
  const pace = text === '' ? Number.NaN : Number(text);
  if (!Number.isFinite(pace) || pace < 40 || pace > 400) {
    throw new Error('Choose a pace between 40 and 400 words per minute.');
  }
  return pace;
}

function importPlan(data, options = {}) {
  const scenes = readStoryboard(data);
  const plannerOptions = options && options.wordsPerMinute !== undefined
    ? { wordsPerMinute: parsePace(options.wordsPerMinute) }
    : undefined;
  const plan = buildShotPlan(scenes, plannerOptions);
  return { scenes, plan };
}

function oneLine(value) {
  return String(value).replace(/[\t\r\n\u2028\u2029]+/gu, ' ');
}

function textPlan({ scenes, plan }) {
  const labels = new Map(scenes.map(scene => [scene.id, scene.frameKind]));
  return ['Shot list · estimated timing in seconds', ...plan.shots.map((shot, i) => {
    const label = oneLine(labels.get(shot.parentSceneId)).replace(/\s+/gu, ' ').trim();
    return [i + 1, shot.narrationStart + '–' + shot.narrationEnd + 's', label, oneLine(shot.spokenText)].join(' | ');
  })].join('\n');
}

function tsvPlan({ scenes, plan }) {
  const labels = new Map(scenes.map(scene => [scene.id, scene.frameKind]));
  function cell(value) {
    const text = value.replace(/[\t\r\n\u2028\u2029]+/gu, ' ');
    return /^\s*[=+@-]/u.test(text) ? "'" + text : text;
  }
  return ['shot\tstart_seconds\tend_seconds\tframe_kind\tspoken_text', ...plan.shots.map((shot, i) =>
    [i + 1, shot.narrationStart, shot.narrationEnd, cell(labels.get(shot.parentSceneId)), cell(shot.spokenText)].join('\t')
  )].join('\n');
}

function parseArgs(args) {
  let narration = false;
  let check = false;
  let text = false;
  let tsv = false;
  let wordsPerMinute;
  const files = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--narration') {
      if (narration) throw new Error('Pass --narration at most once.');
      narration = true;
    } else if (arg === '--check') {
      if (check) throw new Error('Pass --check at most once.');
      check = true;
    } else if (arg === '--text') {
      if (text) throw new Error('Pass --text at most once.');
      text = true;
    } else if (arg === '--tsv') {
      if (tsv) throw new Error('Pass --tsv at most once.');
      tsv = true;
    } else if (arg === '--pace' || arg.startsWith('--pace=')) {
      if (wordsPerMinute !== undefined) throw new Error('Pass --pace at most once.');
      let raw;
      if (arg === '--pace') {
        if (i + 1 >= args.length) throw new Error('Provide a words-per-minute value after --pace.');
        raw = args[++i];
      } else {
        raw = arg.slice('--pace='.length);
        if (!raw.trim()) throw new Error('Provide a words-per-minute value after --pace.');
      }
      wordsPerMinute = parsePace(raw);
    } else if (arg.startsWith('--')) {
      throw new Error(USAGE);
    } else {
      files.push(arg);
    }
  }

  if (narration && (text || tsv || check || wordsPerMinute !== undefined)) throw new Error('Use --narration on its own.');
  if (check && (text || tsv || wordsPerMinute !== undefined)) throw new Error('Use --check on its own.');
  if (text && tsv) throw new Error('Choose either --text or --tsv.');
  if (files.length !== 1) throw new Error(USAGE);
  return { file: files[0], narration, check, text, tsv, wordsPerMinute };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
      console.log(HELP);
    } else {
      const { file, narration, check, text, tsv, wordsPerMinute } = parseArgs(args);
      const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0);
      const fd = fs.openSync(file, flags);
      let bytes;
      try {
        const stat = fs.fstatSync(fd);
        if (!stat.isFile() || stat.size > 1048576) throw new Error('Expected a file up to 1 MiB.');
        bytes = fs.readFileSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      let source;
      try {
        source = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch {
        throw new Error('Expected a UTF-8 encoded storyboard.');
      }
      if (narration) {
        const scenes = readStoryboard(JSON.parse(source));
        process.stdout.write(scenes.map(scene => scene.scriptText).join('\n\n') + '\n');
        return;
      }
      if (check) {
        const scenes = readStoryboard(JSON.parse(source));
        console.log(scenes.length + ' scenes');
        return;
      }
      const result = importPlan(JSON.parse(source), { wordsPerMinute });
      console.log(tsv ? tsvPlan(result) : text ? textPlan(result) : JSON.stringify(result, null, 2));
    }
  } catch (error) {
    console.error('Storyboard import failed:', process.argv.includes('--check') ? 'Check the file and format.' : error.message);
    process.exitCode = 1;
  }
}
module.exports = importPlan;
module.exports.textPlan = textPlan;
module.exports.HELP = HELP;
module.exports.tsvPlan = tsvPlan;
module.exports.oneLine = oneLine;
