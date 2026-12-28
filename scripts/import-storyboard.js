'use strict';

const fs = require('node:fs');
const readStoryboard = require('../dashboard/storyboard-import');
const { buildShotPlan } = require('../utils/narration-shot-planner');

function importPlan(data) {
  const scenes = readStoryboard(data);
  const plan = buildShotPlan(scenes);
  return { scenes, plan };
}

if (require.main === module) {
  try {
    const file = process.argv[2];
    if (!file) throw new Error('Usage: node scripts/import-storyboard.js export.json');
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 1048576) throw new Error('Expected a file up to 1 MiB.');
    const result = importPlan(JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')));
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('Storyboard import failed:', error.message);
    process.exitCode = 1;
  }
}
module.exports = importPlan;
