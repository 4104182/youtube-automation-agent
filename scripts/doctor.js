// Local installation checks only. Never load channel data or provider credentials.
const { checkFFmpeg, ffmpegInstallHint } = require('../utils/ffmpeg');

async function doctor() {
  async function check(name, probe, hint) {
    try {
      const detail = await probe();
      console.log('OK', name, detail || '');
    } catch (error) {
      console.error('FAILED', name, error.code || '', hint);
      process.exitCode = 1;
    }
  }
  await check('Node.js', () => {
    const [major, minor] = process.versions.node.split('.').map(Number);
    if (major < 18 || (major === 18 && minor < 17)) throw Error();
    return process.version;
  }, 'Install a current Node.js LTS release.');
  await check('SQLite', async () => {
    const sqlite = require('sqlite3');
    const db = new sqlite.Database(':memory:');
    try {
      await new Promise((resolve, reject) => db.get('SELECT 1 AS ok', (error, row) =>
        error || row?.ok !== 1 ? reject(error || Error()) : resolve()));
    } finally {
      await new Promise((resolve, reject) => db.close(error => error ? reject(error) : resolve()));
    }
  }, 'Run npm ci with a supported Node.js version.');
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
  }, 'Run npm ci and npx playwright install chromium. Check the browser libraries on Linux.');
  console.log('Optional Windows speech, live providers and YouTube access are not checked.');
}
doctor().catch(error => { console.error(error.message); process.exitCode = 1; });
