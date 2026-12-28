'use strict';

const { TextDecoder } = require('node:util');
const fs = require('node:fs');
const { buildShotPlan } = require('../utils/narration-shot-planner');

function timestamp(seconds) {
  const ms = Math.round(seconds * 1000);
  const pad = n => String(n).padStart(2, '0');
  return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms / 60000) % 60) +
    ':' + pad(Math.floor(ms / 1000) % 60) + ',' + String(ms % 1000).padStart(3, '0');
}

function draft(text, wordsPerMinute = 150) {
  if (!Number.isFinite(wordsPerMinute) || wordsPerMinute < 40 || wordsPerMinute > 400) {
    throw Error('Choose a pace between 40 and 400 words per minute.');
  }
  if (!text.trim() || text.includes('\0')) throw Error('Provide a nonempty plain text script.');
  const plan = buildShotPlan([{ id: 'draft', scriptText: text }], { wordsPerMinute });
  return plan.shots.map((shot, index) => [
    index + 1,
    timestamp(shot.narrationStart) + ' --> ' + timestamp(shot.narrationEnd),
    shot.spokenText
  ].join('\n')).join('\n\n') + '\n';
}

if (require.main === module) {
  try {
    const [file, pace, extra] = process.argv.slice(2);
    if (!file || extra !== undefined) throw Error('Usage: node scripts/subtitle-drafts.js script.txt [words-per-minute]');
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 131072) throw Error('Choose a text file up to 128 KiB.');
    const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
    const srt = draft(text, pace === undefined ? 150 : Number(pace));
    console.error('Draft only. Timing is estimated from text. Review against audio before use.');
    process.stdout.write(srt);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { draft, timestamp };
