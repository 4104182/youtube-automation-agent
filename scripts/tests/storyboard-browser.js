/* global navigator, Blob, renderManualIdentityPreview */
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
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
      await expect(page.locator('#storyboard-file')).toHaveAccessibleDescription(/version 2 JSON.*1 MiB.*1–500 shots/);
      assert.ok(await guidance.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= window.innerWidth));
      const copy = page.locator('#copy-narration');
      const download = page.locator('#download-narration');
      const search = page.locator('#storyboard-search');
      const count = page.locator('#storyboard-count');
      await expect(download).toBeHidden();
      await expect(search).toBeHidden();
      const clear = page.locator('#clear-storyboard');
      assert.ok(await clear.isHidden());
      assert.ok(await copy.isHidden());
      const picker = page.locator('#storyboard-file');
      await picker.setInputFiles(path.resolve(__dirname, '../../examples/storyboard.json'));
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
      const multilingual = { ...sample, shots: [
        { ...sample.shots[0], text: 'کیا وقت ہوا؟\n日本語 � Cafe\u0301' },
        { ...sample.shots[1], frameKind: 'Café' },
        sample.shots[2]
      ] };
      const fullText = multilingual.shots.map(s => s.text).join('\n\n');
      await picker.setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(multilingual)) });
      await expect(output).toHaveValue(fullText);
      await expect(output).toHaveCSS('direction', 'rtl');
      await expect(scenes.locator('li').first().locator('bdi').first()).toHaveCSS('direction', 'ltr');
      await expect(scenes.locator('li').first().locator('bdi').last()).toHaveCSS('direction', 'rtl');
      await expect(scenes.locator('li').nth(1).locator('bdi').last()).toHaveCSS('direction', 'ltr');
      await expect(search).toHaveAccessibleName('Search scene labels and narration');
      const visible = scenes.locator('li:visible');
      for (const query of ['CAFÉ', 'Cafe\u0301']) {
        await search.fill(query);
        await expect(visible).toHaveCount(2);
        await expect(count).toContainText('2 of 3 scenes');
      }
      assert.equal(await visible.first().locator('bdi').last().textContent(), multilingual.shots[0].text);
      assert.equal(await visible.nth(1).locator('bdi').first().textContent(), multilingual.shots[1].frameKind);
      await search.fill('Cafe');
      await expect(visible).toHaveCount(0);
      await search.fill('ClOcK');
      await expect(count).toContainText('1 of 3 scenes');
      await expect(visible).toHaveCount(1);
      await expect(visible).toHaveAttribute('value', '3');
      await search.fill('.*');
      await expect(count).toContainText('0 of 3 scenes');
      await expect(visible).toHaveCount(0);
      await search.fill('');
      await expect(visible).toHaveCount(3);
      await search.fill('STATION.');
      await expect(visible).toHaveAttribute('value', '2');
      await copy.press('Enter');
      await page.getByText(/Narration copied/).waitFor();
      assert.deepEqual(writes, [fullText]);
      writes.length = 0;
      await page.evaluate(() => { window.copyCount = 0; });
      await picker.setInputFiles({ name: 'large.json', mimeType: 'application/json', buffer: Buffer.alloc(1048577) });
      await expect(page.locator('#storyboard-status')).toContainText('up to 1 MiB');
      await expect(search).toHaveValue('STATION.');
      const [file] = await Promise.all([page.waitForEvent('download'), download.press('Enter')]);
      assert.equal(file.suggestedFilename(), 'narration.txt');
      assert.equal(await readFile(await file.path(), 'utf8'), fullText);
      await expect(output).toHaveValue(fullText);
      await picker.setInputFiles(path.resolve(__dirname, '../../examples/storyboard.json'));
      await page.getByText(/scenes imported/).waitFor();
      await expect(output).toHaveCSS('direction', 'ltr');
      await expect(search).toHaveValue('');
      await expect(visible).toHaveCount(3);
      await expect(count).toContainText('3 of 3 scenes');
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
      await search.fill('clock');
      await clear.focus();
      await page.keyboard.press('Enter');
      await page.getByText('Storyboard preview cleared.').waitFor();
      assert.ok(await picker.evaluate(el => document.activeElement === el && !el.value));
      assert.ok(await clear.isHidden() && await copy.isHidden());
      await expect(search).toBeHidden();
      await expect(download).toBeHidden();
      await expect(count).toBeHidden();
      await expect(search).toHaveValue('');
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
