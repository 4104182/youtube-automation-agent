/* global navigator, Blob */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { draft } = require('../subtitle-drafts');
const sample = require('../../examples/storyboard.json');

async function verify() {
  const base = new URL(process.env.STUDIO_ACCEPTANCE_URL || 'http://127.0.0.1:3456');
  assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname));
  const health = await fetch(base.origin + '/health', { redirect: 'error' });
  assert.equal((await health.json()).setupRequired, true);
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      page.setDefaultTimeout(6000);
      const writes = [];
      await page.route('**/*', route => {
        const req = route.request();
        return req.method() === 'GET' && new URL(req.url()).origin === base.origin
          ? route.continue() : route.abort();
      });
      // Mock the clipboard boundary without changing the user's clipboard.
      await page.exposeFunction('captureCopy', value => writes.push(value));
      await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
        configurable: true, value: { writeText: value => window.captureCopy(value) }
      }));
      await page.goto(base.origin + '/#overview');
      await page.getByText('Import storyboard JSON', { exact: true }).click();
      const copy = page.locator('#copy-narration');
      assert.ok(await copy.isHidden());
      await page.locator('#storyboard-file').setInputFiles(path.resolve(__dirname, '../../examples/storyboard.json'));
      await copy.waitFor();
      assert.deepEqual(writes, []);
      await copy.focus();
      await page.keyboard.press('Enter');
      await page.getByText(/Narration copied/).waitFor();
      assert.deepEqual(writes, [sample.shots.map(s => s.text).join('\n\n')]);
      await page.evaluate(() => {
        navigator.clipboard.writeText = async () => { throw Error('permission denied'); };
      });
      await copy.press('Space');
      await page.getByText(/Clipboard unavailable/).waitFor();
      assert.equal(await page.locator('#storyboard-script').evaluate(el =>
        document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length), true);
      const cues = await page.evaluate(vtt => new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const track = document.createElement('track');
        track.kind = 'subtitles';
        track.src = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
        track.onload = () => resolve(Array.from(track.track.cues, cue =>
          [cue.startTime, cue.endTime, cue.getCueAsHTML().textContent]));
        track.onerror = () => reject(Error('WebVTT parsing failed'));
        video.append(track);
        document.body.append(video);
        track.track.mode = 'hidden';
      }), draft('A & <B> --> آج. Next!', 120, true));
      assert.deepEqual(cues, [[0, 2.5, 'A & <B> --> آج.'], [2.5, 3, 'Next!']]);
      console.log(width, 'keyboard copy, denied clipboard and WebVTT cues passed');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
