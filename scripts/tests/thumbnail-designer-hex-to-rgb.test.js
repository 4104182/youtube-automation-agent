const assert = require('node:assert/strict');
const Module = require('node:module');

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'sharp') return () => {};
  if (request.startsWith('../utils/')) {
    return { Logger: class { info() {} warn() {} error() {} } };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { ThumbnailDesignerAgent } = require('../../agents/thumbnail-designer-agent');
const agent = Object.create(ThumbnailDesignerAgent.prototype);

// Valid colors (including case/whitespace variations)
assert.equal(agent.hexToRgb('blue'), '#0066CC');
assert.equal(agent.hexToRgb('  RED  '), '#CC0000');
assert.equal(agent.hexToRgb('dark blue'), '#003366');

// Unknown and prototype keys must safely return '#000000'
assert.equal(agent.hexToRgb('unknown'), '#000000');
assert.equal(agent.hexToRgb('toString'), '#000000', 'prototype key toString must not leak Function');
assert.equal(agent.hexToRgb('constructor'), '#000000', 'prototype key constructor must not leak Function');
assert.equal(agent.hexToRgb(null), '#000000');

console.log('thumbnail-designer-hex-to-rgb: PASS');
