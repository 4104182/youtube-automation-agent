'use strict';

const { TextDecoder } = require('node:util');
const fs = require('node:fs');
const { buildShotPlan } = require('../utils/narration-shot-planner');

const HELP = `Usage: node scripts/subtitle-drafts.js script.txt [words-per-minute] [--vtt] [--offset-ms 2500]

Draft SRT subtitles from a plain text script (up to 128 KiB), timing the cues
from the words. The draft goes to stdout; review it against the audio before use.

  words-per-minute  narration pace, 40 to 400 (default 150)
  --offset-ms N     delay all cues by N whole milliseconds (default 0)
  --vtt             write WebVTT instead of SRT
  -h, --help        show this text

Example:
  node scripts/subtitle-drafts.js examples/train.txt
  node scripts/subtitle-drafts.js examples/train.txt 150 --offset-ms 2500
  node scripts/subtitle-drafts.js examples/train.txt 130 --vtt`;

function timestamp(seconds, separator = ',', offsetMs = 0) {
  const ms = Math.round(seconds * 1000) + offsetMs;
  if (!Number.isSafeInteger(ms)) throw Error('Cue time exceeds the safe millisecond range.');
  const pad = n => String(n).padStart(2, '0');
  return pad(Math.floor(ms / 3600000)) + ':' + pad(Math.floor(ms / 60000) % 60) +
    ':' + pad(Math.floor(ms / 1000) % 60) + separator + String(ms % 1000).padStart(3, '0');
}

function draft(text, wordsPerMinute = 150, webVtt = false, offsetMs = 0) {
  if (!Number.isSafeInteger(offsetMs) || offsetMs < 0) throw Error('Expected a nonnegative integer for --offset-ms.');
  const separator = webVtt ? '.' : ',';
  const cue = value => webVtt
    ? value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    : value;
  if (!Number.isFinite(wordsPerMinute) || wordsPerMinute < 40 || wordsPerMinute > 400) {
    throw Error('Choose a pace between 40 and 400 words per minute.');
  }
  if (!text.trim() || text.includes('\0')) throw Error('Provide a nonempty plain text script.');
  const plan = buildShotPlan([{ id: 'draft', scriptText: text }], { wordsPerMinute });
  return (webVtt ? 'WEBVTT\n\n' : '') + plan.shots.map((shot, index) => [
    index + 1,
    timestamp(shot.narrationStart, separator, offsetMs) + ' --> ' + timestamp(shot.narrationEnd, separator, offsetMs),
    cue(shot.spokenText)
  ].join('\n')).join('\n\n') + '\n';
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
      console.log(HELP);
    } else {
      const index = args.indexOf('--offset-ms');
      let offsetMs = 0;
      if (index !== -1) {
        const value = args[index + 1];
        if (index !== args.lastIndexOf('--offset-ms') || !/^\d+$/.test(value || '')) {
          throw Error('Supply --offset-ms once with a nonnegative whole number.');
        }
        offsetMs = Number(value);
        args.splice(index, 2);
      }
      const webVtt = args.includes('--vtt');
      if (webVtt) args.splice(args.indexOf('--vtt'), 1);
      const [file, pace, extra] = args;
      if (!file || extra !== undefined) throw Error('Usage: node scripts/subtitle-drafts.js script.txt [words-per-minute] [--vtt] [--offset-ms 2500]');
      const stat = fs.statSync(file);
      if (!stat.isFile() || stat.size > 131072) throw Error('Choose a text file up to 128 KiB.');
      const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
      const output = draft(text, pace === undefined ? 150 : Number(pace), webVtt, offsetMs);
      console.error('Draft only. Timing is estimated from text. Review against audio before use.');
      process.stdout.write(output);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { draft, timestamp, HELP };
