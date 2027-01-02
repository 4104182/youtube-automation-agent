const fs = require('node:fs');
const path = require('node:path');

const PRIVATE_CONFIG = path.join(__dirname, '..', 'config', 'channel-private.json');
const EXAMPLE_CONFIG = path.join(__dirname, '..', 'config', 'channel-private.example.json');
const MAX_CONFIG_BYTES = 1024 * 1024;
const SAFE_OPEN_FLAGS =
  fs.constants.O_RDONLY |
  (fs.constants.O_NOFOLLOW || 0) |
  (fs.constants.O_NONBLOCK || 0);

function readConfigFileSafe(file) {
  const fd = fs.openSync(file, SAFE_OPEN_FLAGS);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile()) {
      throw new Error(`${path.basename(file)}: expected a regular file.`);
    }
    if (stat.size > MAX_CONFIG_BYTES) {
      throw new Error(`${path.basename(file)}: file size exceeds ${MAX_CONFIG_BYTES} bytes.`);
    }
    return fs.readFileSync(fd, 'utf8');
  } finally {
    fs.closeSync(fd);
  }
}

// A missing private file means "nothing configured"; the example is never used as real data.
function loadChannelConfig(file = PRIVATE_CONFIG) {
  let raw;
  try {
    raw = readConfigFileSafe(file);
  } catch (error) {
    if (error.code === 'ENOENT') return { ownChannelId: null, competitors: [] };
    throw error;
  }
  let config;
  try {
    config = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`${path.basename(file)} is not valid JSON: ${error.message}`);
  }
  const name = path.basename(file);
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error(name + ': expected a configuration object.');
  }
  const entries = config.competitors === undefined ? [] : config.competitors;
  if (!Array.isArray(entries)) throw new Error(name + ': competitors must be an array.');
  const competitors = entries.map((item, index) => {
    const field = name + ': competitors[' + index + ']';
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(field + ' must be an object.');
    }
    for (const key of ['handle', 'name', 'category']) {
      if (typeof item[key] !== 'string' || !item[key].trim()) {
        throw new Error(field + '.' + key + ' must be a nonblank string.');
      }
    }
    if (!/^[\w.-]{3,30}$/.test(item.handle)) throw new Error(field + '.handle is invalid.');
    return { ...item, url: `https://www.youtube.com/@${item.handle}` };
  });
  return { ownChannelId: config.ownChannelId || null, competitors };
}

module.exports = { loadChannelConfig, PRIVATE_CONFIG, EXAMPLE_CONFIG };
