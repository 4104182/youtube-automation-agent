/* global DOMParser */
// Run the actual dashboard importer in isolation. Never open a user's studio or database.
const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { runFFmpeg, getMediaDuration } = require('../../utils/ffmpeg');

async function record() {
  const root = path.resolve(__dirname, '../..');
  const dashboard = path.join(root, 'dashboard');
  const demo = path.join(root, 'examples/storyboard.json');
  const sample = JSON.parse(await fs.readFile(demo, 'utf8'));
  const html = await fs.readFile(path.join(dashboard, 'index.html'), 'utf8');
  const dir = path.join(root, 'temp');
  await fs.mkdir(dir, { recursive: true });
  const out = await fs.mkdtemp(path.join(dir, 'storyboard-'));
  const browser = await chromium.launch();
  const size = { width: 1280, height: 720 };
  let recording;
  try {
    const context = await browser.newContext({ viewport: size, recordVideo: { dir: out, size }, offline: true });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    await page.setContent('<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><main style="max-width:960px;margin:44px auto;font:18px/1.5 system-ui,Arial,sans-serif"><strong>YouTube Automation Agent · Offline demo</strong><h1>Open a storyboard</h1><section></section></main></body></html>');
    await page.addStyleTag({ path: path.join(dashboard, 'styles.css') });
    await page.addStyleTag({ content: 'body{display:block;padding:0 32px} summary{cursor:pointer} textarea{width:100%} textarea[hidden]{display:none}' });
    await page.evaluate(source => {
      const doc = new DOMParser().parseFromString(source, 'text/html');
      document.querySelector('section').append(doc.querySelector('#storyboard-file').closest('details'));
    }, html);
    await page.addScriptTag({ path: path.join(dashboard, 'storyboard-import.js') });
    const heading = page.locator('h1');
    assert.equal(await page.evaluate(() => document.compatMode), 'CSS1Compat');
    async function checkVisible(locator) {
      await locator.waitFor({ state: 'visible' });
      const box = await locator.boundingBox();
      assert.ok(box && box.width > 0 && box.height > 0);
    }
    await checkVisible(heading);
    await checkVisible(page.locator('summary'));
    // Hold each step for viewers. Assertions below wait for the actual UI state.
    await page.waitForTimeout(1700);
    await page.locator('summary').click();
    await heading.evaluate(el => { el.textContent = 'Select examples/storyboard.json'; });
    await page.waitForTimeout(2400);
    await page.locator('#storyboard-file').setInputFiles(demo);
    const expectedCount = sample.shots.length;
    await page.getByText(`${expectedCount} scenes imported.`, { exact: false }).waitFor();
    assert.equal(await page.locator('#storyboard-scenes li').count(), expectedCount);
    await checkVisible(page.locator('#storyboard-status'));
    const narration = page.locator('#storyboard-script');
    assert.equal(await narration.inputValue(), sample.shots.map(s => s.text).join('\n\n'));
    await heading.evaluate(el => { el.textContent = 'Review the shots and estimated timing'; });
    await page.waitForTimeout(4300);
    await heading.evaluate(el => { el.textContent = 'Select the narration to copy it'; });
    await narration.selectText();
    await page.waitForTimeout(3200);
    recording = page.video();
    await context.close();
  } finally {
    await browser.close();
  }
  const mp4 = path.join(out, 'storyboard.mp4');
  await runFFmpeg(['-i', await recording.path(), '-an', '-c:v', 'libx264', '-threads', '2',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  await runFFmpeg(['-v', 'error', '-xerror', '-i', mp4, '-f', 'null', '-']);
  const seconds = await getMediaDuration(mp4);
  assert(seconds > 10);
  console.log('Decoded dashboard import demo:', mp4, seconds, 'seconds');
}

record().catch(error => { console.error(error.message); process.exitCode = 1; });
