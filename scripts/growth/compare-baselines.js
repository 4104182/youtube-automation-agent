'use strict';

const fs = require('node:fs');
const fields = ['stars', 'forks', 'subscribers'];

function readBaseline(file) {
  const snapshot = JSON.parse(fs.readFileSync(file, 'utf8'));
  const repo = snapshot?.repository;
  if (snapshot?.schemaVersion !== 1 || typeof repo?.fullName !== 'string' || !repo.fullName.trim() ||
      typeof snapshot.capturedAt !== 'string' || !Number.isFinite(Date.parse(snapshot.capturedAt)) ||
      fields.some(key => !Number.isSafeInteger(repo[key]) || repo[key] < 0)) {
    throw new Error('Invalid baseline.');
  }
  return snapshot;
}

function compare(first, second) {
  const older = readBaseline(first);
  const newer = readBaseline(second);
  if (older.repository.fullName !== newer.repository.fullName) throw new Error('Different repositories.');
  if (Date.parse(older.capturedAt) >= Date.parse(newer.capturedAt)) throw new Error('Expected chronological baselines.');
  const changes = fields.map(key => {
    const delta = newer.repository[key] - older.repository[key];
    return key + ': ' + (delta > 0 ? '+' : '') + delta;
  });
  return [older.capturedAt + ' → ' + newer.capturedAt, ...changes].join('\n');
}

if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw new Error('Expected two filenames.');
    console.log(compare(...process.argv.slice(2)));
  } catch {
    console.error('Expected two chronological version 1 baselines for the same repository with valid counts.');
    process.exitCode = 1;
  }
}

module.exports = { compare };
