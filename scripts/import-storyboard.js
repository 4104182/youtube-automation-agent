'use strict';

const fs = require('node:fs');
const readStoryboard = require('../dashboard/storyboard-import');
const { buildShotPlan } = require('../utils/narration-shot-planner');

function importPlan(data) {
  const scenes = readStoryboard(data);
  const plan = buildShotPlan(scenes);
  return { scenes, plan };
}

function textPlan({ scenes, plan }) {
  const labels = new Map(scenes.map(scene => [scene.id, scene.frameKind]));
  return ['Shot list · estimated timing in seconds', ...plan.shots.map((shot, i) => {
    const label = labels.get(shot.parentSceneId).replace(/\s+/gu, ' ').trim();
    return [i + 1, shot.narrationStart + '–' + shot.narrationEnd + 's', label, shot.spokenText].join(' | ');
  })].join('\n');
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const text = args.includes('--text');
    if (text) args.splice(args.indexOf('--text'), 1);
    const [file] = args;
    if (args.length !== 1 || file.startsWith('--')) throw new Error('Usage: node scripts/import-storyboard.js export.json [--text]');
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 1048576) throw new Error('Expected a file up to 1 MiB.');
    const result = importPlan(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
    console.log(text ? textPlan(result) : JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Storyboard import failed:', error.message);
    process.exitCode = 1;
  }
}
module.exports = importPlan;
module.exports.textPlan = textPlan;
