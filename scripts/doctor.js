// Local installation checks only. Never load channel data or provider credentials.
const HELP = `Usage: node scripts/doctor.js [--health] [--json]

Run local installation checks for Node.js (>=22.9), SQLite, FFmpeg, and
Chromium image decoding. Provider credentials, optional Windows speech, live
providers, and YouTube access are not checked.

  --health    also check a running local dashboard at http://127.0.0.1:<port>/health
              (default port 3456; override with PORT)
  --json      print a single JSON report with safe version numbers and repair hints
  -h, --help  show this text

Example:
  npm run doctor
  npm run doctor -- --health`;

const hints = new Map([
  ['Node.js', 'Install a current Node.js LTS release.'],
  ['SQLite', 'Run npm ci with a supported Node.js version.'],
  ['FFmpeg', 'Install FFmpeg or check your FFMPEG_PATH setting.'],
  ['Chromium image decoding', 'Run npm ci and npx playwright install chromium. Check the browser libraries on Linux.'],
  ['Local dashboard', 'Check the running server and PORT. Setup Mode is a valid offline state.']
]);

// Only fixed names, predefined hints and numeric versions cross the JSON boundary.
function formatReport(records) {
  const checks = records.map(({ name, ok, detail }) => {
    if (!hints.has(name)) throw Error('Unknown check');
    if (ok !== true) return { name, ok: false, hint: hints.get(name) };
    const result = { name, ok: true };
    if (typeof detail === 'string' && /^v?\d+(?:\.\d+){1,3}$/.test(detail)) result.version = detail;
    return result;
  });
  return { ok: checks.length > 0 && checks.every(check => check.ok), checks };
}

async function doctor({ json, health }) {
  const records = [];
  const { checkFFmpeg, ffmpegInstallHint } = require('../utils/ffmpeg');
  async function check(name, probe, hint = hints.get(name)) {
    try {
      const detail = await probe();
      records.push({ name, ok: true, detail });
      if (!json) console.log('OK', name, detail || '');
    } catch (error) {
      records.push({ name, ok: false });
      if (!json) console.error('FAILED', name, error.code || '', hint);
      process.exitCode = 1;
    }
  }
  await check('Node.js', () => {
    const [major, minor] = process.versions.node.split('.').map(Number);
    if (major < 22 || (major === 22 && minor < 9)) throw Error();
    return process.version;
  });
  await check('SQLite', async () => {
    const sqlite = require('sqlite3');
    const db = new sqlite.Database(':memory:');
    try {
      await new Promise((resolve, reject) => db.get('SELECT 1 AS ok', (error, row) =>
        error || row?.ok !== 1 ? reject(error || Error()) : resolve()));
    } finally {
      await new Promise((resolve, reject) => db.close(error => error ? reject(error) : resolve()));
    }
  });
  await check('FFmpeg', async () => {
    if (!await checkFFmpeg()) throw Error();
  }, ffmpegInstallHint());
  await check('Chromium image decoding', async () => {
    const png = await require('sharp')({ create: { width: 16, height: 9, channels: 3, background: '#ff7700' } }).png().toBuffer();
    const browser = await require('playwright').chromium.launch();
    try {
      const page = await browser.newPage();
      await page.setContent('<img src="data:image/png;base64,' + png.toString('base64') + '">');
      if (!await page.locator('img').evaluate(img => img.complete && img.naturalWidth === 16 && img.naturalHeight === 9)) throw Error();
      return browser.version();
    } finally {
      await browser.close();
    }
  });
  if (health) {
    await check('Local dashboard', async () => {
      const port = Number(process.env.PORT || 3456);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error();
      const response = await fetch('http://127.0.0.1:' + port + '/health', {
        signal: AbortSignal.timeout(4000), redirect: 'error'
      });
      if (!response.ok) throw Error();
      const health = await response.json();
      return dashboardStatus(health);
    });
  }
  if (json) console.log(JSON.stringify(formatReport(records)));
  else console.log('Optional Windows speech, live providers and YouTube access are not checked.');
}
function dashboardStatus(health) {
  if (!health || typeof health !== 'object' || Array.isArray(health)) throw Error('Invalid dashboard health response');
  const expected = health.setupRequired ? 'setup_required' : 'healthy';
  if (typeof health.setupRequired !== 'boolean' || health.status !== expected ||
    (!health.setupRequired && health.initialized !== true)) throw Error();
  return expected;
}

module.exports = { dashboardStatus, formatReport };

if (require.main === module) {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const unknown = args.find(arg => arg !== '--health' && arg !== '--json');
  function fail(message) {
    if (json) console.log(JSON.stringify(formatReport([])));
    else console.error(message);
    process.exitCode = 1;
  }
  if (args.length === 1 && (args[0] === '--help' || args[0] === '-h')) {
    console.log(HELP);
  } else if (unknown !== undefined) {
    fail('Unknown or misplaced argument: ' + unknown + '\n' + HELP.split('\n')[0]);
  } else {
    doctor({ json, health: args.includes('--health') }).catch(error => fail(error.message));
  }
}
