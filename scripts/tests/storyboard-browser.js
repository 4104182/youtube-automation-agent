/* global navigator, Blob, renderManualIdentityPreview */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { expect } = require('playwright/test');
const { draft } = require('../subtitle-drafts');
const sample = require('../../examples/storyboard.json');

async function verifyImages(page) {
  const path = '/api/visual-production/masters/fixture/assets/front';
  const png = await require('sharp')({
    create: { width: 80, height: 60, channels: 3, background: '#00aaff' }
  }).png().toBuffer();
  await page.route('**' + path + '?*', route => route.fulfill({
    contentType: 'image/png',
    body: route.request().url().endsWith('valid') ? png : Buffer.from('broken')
  }));
  for (const state of ['valid', 'corrupt']) {
    const url = path + '?' + state;
    await page.evaluate(frontUrl => {
      const box = document.createElement('div');
      box.id = 'identity-fixture';
      box.innerHTML = renderManualIdentityPreview({ id: 'fixture', revision: 1, frontUrl });
      document.body.append(box);
    }, url);
    const box = page.locator('#identity-fixture');
    assert.equal(await box.locator('a').getAttribute('href'), url);
    if (state === 'valid') {
      const image = box.locator('img');
      await image.waitFor();
      assert.deepEqual(await image.evaluate(async img => {
        await img.decode();
        return [img.naturalWidth, img.naturalHeight];
      }), [80, 60]);
    } else {
      await box.getByRole('alert').waitFor();
      assert.equal(await box.locator('img').count(), 0);
    }
    await box.evaluate(element => element.remove());
  }
}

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
        configurable: true, value: { writeText: async value => {
          await window.captureCopy(value);
          window.copyCount = (window.copyCount || 0) + 1;
        } }
      }));
      await page.goto(base.origin + '/#overview');
      await verifyImages(page);
      console.log(width + 'px: PNG decoding and corrupt image warning passed');
      await page.getByText('Import storyboard JSON', { exact: true }).click();
      const guidance = page.locator('#storyboard-requirements');
      await expect(guidance).toBeVisible();
      await expect(page.locator('#storyboard-file')).toHaveAccessibleDescription(/version 2 JSON.*1 MiB.*1â€“500 shots/);
      assert.ok(await guidance.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= window.innerWidth));
      const copy = page.locator('#copy-narration');
      const clear = page.locator('#clear-storyboard');
      assert.ok(await clear.isHidden());
      assert.ok(await copy.isHidden());
      await page.locator('#storyboard-file').setInputFiles(path.resolve(__dirname, '../../examples/storyboard.json'));
      const picker = page.locator('#storyboard-file');
      const output = page.locator('#storyboard-script');
      const scenes = page.locator('#storyboard-scenes');
      await copy.waitFor();
      const previousText = await output.inputValue();
      const previousRows = await scenes.innerText();
      const source = Buffer.from(JSON.stringify(sample));
      source[source.indexOf(sample.shots[0].text)] = 0xff;
      await picker.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: source });
      await page.getByText(/Expected a UTF-8 encoded storyboard/).waitFor();
      assert.equal(await output.inputValue(), previousText);
      assert.equal(await scenes.innerText(), previousRows);
      assert.equal(await picker.isEnabled(), true);
      const multilingual = { ...sample, shots: [{ ...sample.shots[0], text: 'æ—¥æœ¬èªž ï¿½' }, ...sample.shots.slice(1)] };
      await picker.setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(multilingual)) });
      await page.getByText(/æ—¥æœ¬èªž ï¿½/).first().waitFor();
      assert.ok((await output.inputValue()).startsWith('æ—¥æœ¬èªž ï¿½'));
      await picker.setInputFiles({ name: 'large.json', mimeType: 'application/json', buffer: Buffer.alloc(1048577) });
      await page.getByText(/up to 1 MiB/).waitFor();
      await picker.setInputFiles(path.resolve(__dirname, '../../examples/storyboard.json'));
      await page.getByText(/scenes imported/).waitFor();
      await copy.waitFor();
      const status = page.locator('#storyboard-status');
      assert.match(await status.textContent(), /3 scenes imported.*Estimated duration: 9\.5 seconds/);
      const narration = page.locator('#storyboard-script');
      const previous = await narration.inputValue();
      await page.locator('#storyboard-file').setInputFiles({
        name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{')
      });
      await page.getByText(/Import failed.*Previous storyboard retained/).waitFor();
      assert.match(await status.textContent(), /Import failed.*Previous storyboard retained/);
      assert.equal(await narration.inputValue(), previous);
      assert.equal(await page.locator('#storyboard-scenes li').count(), 3);
      assert.deepEqual(writes, []);
      await copy.focus();
      const copiedText = sample.shots.map(s => s.text).join('\n\n');
      for (const [index, key] of ['Enter', 'Space'].entries()) {
        await page.keyboard.press(key);
        await page.waitForFunction(count => window.copyCount === count, index + 1);
        await page.getByText(/Narration copied/).waitFor();
        assert.equal(await copy.evaluate(el => document.activeElement === el), true);
        assert.deepEqual(writes, Array(index + 1).fill(copiedText));
      }
      await page.evaluate(() => {
        navigator.clipboard.writeText = async () => { throw Error('permission denied'); };
      });
      await copy.press('Space');
      await page.getByText(/Clipboard unavailable/).waitFor();
      assert.equal(await page.locator('#storyboard-script').evaluate(el =>
        document.activeElement === el && el.selectionStart === 0 && el.selectionEnd === el.value.length), true);
      await clear.focus();
      await page.keyboard.press('Enter');
      await page.getByText('Storyboard preview cleared.').waitFor();
      const picker = page.locator('#storyboard-file');
      assert.ok(await picker.evaluate(el => document.activeElement === el && !el.value));
      assert.ok(await clear.isHidden() && await copy.isHidden());
      assert.ok(await page.locator('#storyboard-script').isHidden());
      assert.equal(await page.locator('#storyboard-script').inputValue(), '');
      assert.equal(await page.locator('#storyboard-scenes li').count(), 0);
      assert.equal(writes.length, 2);
      await picker.setInputFiles(path.resolve(__dirname, '../../examples/storyboard.json'));
      await clear.waitFor();
      assert.equal(await page.locator('#storyboard-scenes li').count(), sample.shots.length);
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
      }), draft('A & <B> --> Ø¢Ø¬. Next!', 120, true));
      assert.deepEqual(cues, [[0, 2.5, 'A & <B> --> Ø¢Ø¬.'], [2.5, 3, 'Next!']]);
      console.log(width, 'keyboard copy, denied clipboard and WebVTT cues passed');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
