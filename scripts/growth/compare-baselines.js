'use strict';

const fs = require('node:fs');
const fields = ['stars', 'forks', 'subscribers'];
const MAX_BASELINE_BYTES = 1024 * 1024;

function validCapture(value) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!match) return false;
  const date = new Date(match[1] + '-' + match[2] + '-' + match[3] + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value.slice(0, 10);
}

function readBaseline(file) {
  const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0);
  const fd = fs.openSync(file, flags);
  let raw;
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_BASELINE_BYTES) throw new Error('Invalid baseline.');
    raw = fs.readFileSync(fd, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
  const snapshot = JSON.parse(raw);
  const repo = snapshot?.repository;
  if (snapshot?.schemaVersion !== 1 || typeof repo?.fullName !== 'string' || !repo.fullName.trim() ||
      !validCapture(snapshot.capturedAt) ||
      fields.some(key => !Number.isSafeInteger(repo[key]) || repo[key] < 0)) {
    throw new Error('Invalid baseline.');
  }
  return snapshot;
}

function compare(first, second, json = false) {
  const older = readBaseline(first);
  const newer = readBaseline(second);
  if (older.repository.fullName !== newer.repository.fullName) throw new Error('Different repositories.');
  if (Date.parse(older.capturedAt) >= Date.parse(newer.capturedAt)) throw new Error('Expected chronological baselines.');
  const deltas = Object.fromEntries(fields.map(key => [key, newer.repository[key] - older.repository[key]]));
  if (json) {
    return JSON.stringify({ repository: older.repository.fullName, from: older.capturedAt, to: newer.capturedAt, deltas });
  }
  const changes = fields.map(key => {
    const delta = deltas[key];
    return key + ': ' + (delta > 0 ? '+' : '') + delta;
  });
  return [older.capturedAt + ' → ' + newer.capturedAt, ...changes].join('\n');
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const json = args[0] === '--json';
    if (json) args.shift();
    if (args.length !== 2) throw new Error('Expected two filenames.');
    console.log(compare(args[0], args[1], json));
  } catch {
    console.error('Expected two chronological version 1 baselines for the same repository with valid counts.');
    process.exitCode = 1;
  }
}

module.exports = { compare };
