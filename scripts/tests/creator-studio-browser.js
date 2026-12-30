// Run only from dashboard-suite in its throwaway Setup Mode server.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');

async function exportSrt(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#sub-export-srt')]);
  return readFile(await download.path(), 'utf8');
}

async function checkThumbnailDrag(page) {
  const canvas = page.locator('#thumb-canvas');
  const snapshot = () => canvas.evaluate(el => el.toDataURL());
  for (const end of ['pointercancel', 'lostpointercapture', 'pointerup']) {
    await canvas.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await canvas.boundingBox();
    const before = await snapshot();
    await page.mouse.move(x + width / 3, y + height / 3);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, y + height / 2);
    const moved = await snapshot();
    assert.ok(moved !== before, 'the selected layer should move');
    if (end !== 'pointerup') await canvas.dispatchEvent(end, { pointerId: 1 });
    else await page.mouse.up();
    await page.mouse.move(x + width * 0.6, y + height * 0.6);
    assert.ok(await snapshot() === moved, `movement after ${end} changed the layer`);
    if (end !== 'pointerup') await page.mouse.up();
    await canvas.dispatchEvent('lostpointercapture', { pointerId: 1 });
    await page.click('#thm-undo');
    assert.ok(await snapshot() === before, `one undo should reverse the drag after ${end}`);
  }
}

async function checkCueSplit(page) {
  await page.click('#sub-add');
  const cue = page.locator('[data-cue-text]');
  const split = page.locator('[data-cue-split]');
  for (const text of ['Hello', '電車が出発しました。', '  Hello  ', '   ']) {
    await cue.fill(text);
    await split.click();
    assert.equal(await cue.count(), 1);
    assert.equal(await cue.inputValue(), text);
    assert.match(await page.locator('#toast').innerText(), /two words/i);
    assert.equal(await exportSrt(page), `1\n00:00:00,000 --> 00:00:03,000\n${text.trim()}\n`);
  }
  await cue.fill('The last train left');
  await split.click();
  assert.equal(await exportSrt(page),
    '1\n00:00:00,000 --> 00:00:01,500\nThe last\n\n2\n00:00:01,500 --> 00:00:03,000\ntrain left\n');
}

async function checkCueImport(page) {
  const picker = page.locator('#sub-import-file');
  const cue = page.locator('[data-cue-text]').first();
  const upload = (name, text) => picker.setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const selection = () => cue.evaluate(el => [el.selectionStart, el.selectionEnd]);

  const draft = '1\n00:00:00,000 --> 00:00:02,000\nFirst\n\n2\n00:00:02,000 --> 00:00:04,000\nSecond\n';
  await upload('draft.srt', draft);
  await page.locator('#toast').filter({ hasText: 'Imported 2 subtitle' }).waitFor();
  await cue.fill('Unsaved line');
  const before = draft.replace('First', 'Unsaved line');
  await cue.focus();
  await cue.evaluate(el => el.setSelectionRange(2, 6));
  await upload('notes.txt', 'No timestamps here');
  await page.locator('#toast').filter({ hasText: /no subtitle cues/i }).waitFor();
  assert.equal(await page.locator('[data-cue-text]').count(), 2);
  assert.equal(await cue.inputValue(), 'Unsaved line');
  assert.deepEqual(await selection(), [2, 6]);
  assert.equal(await page.locator('[data-cue-end]').last().inputValue(), '00:00:04.000');

  const prefix = '1\n00:00:00,000 --> 00:00:01,000\nHi';
  await upload('captions.srt', Buffer.concat([Buffer.from(prefix), Buffer.from([0xff])]));
  await page.locator('#toast').filter({ hasText: /UTF-8|Imported 1 subtitle/ }).waitFor();
  assert.equal(await cue.inputValue(), 'Unsaved line');
  assert.match(await page.locator('#toast').innerText(), /UTF-8/);
  assert.equal(await picker.inputValue(), '');
  assert.equal(await page.locator('[data-cue-text]').count(), 2);
  assert.deepEqual(await selection(), [2, 6]);
  assert.equal(await exportSrt(page), before);

  const srt = `${prefix}\uFFFD\n`;
  await upload('captions.srt', srt);
  await page.locator('#toast').filter({ hasText: 'Imported 1 subtitle' }).waitFor();
  assert.equal(await exportSrt(page), srt);

  await upload('empty.vtt', 'WEBVTT\n\nNOTE no cues\n');
  await page.locator('#toast').filter({ hasText: /no subtitle cues/i }).waitFor();
  assert.equal(await exportSrt(page), srt);
  await upload('valid.vtt', 'WEBVTT\n\n00:00:07.125 --> 00:00:08.500\n日本語\n');
  await page.locator('#toast').filter({ hasText: 'Imported 1 subtitle' }).waitFor();
  assert.equal(await exportSrt(page), '1\n00:00:07,125 --> 00:00:08,500\n日本語\n');
}

async function checkCueOffsets(page) {
  const load = async (text, count) => {
    await page.locator('#sub-import-file').setInputFiles({ name: 'times.srt', mimeType: 'text/plain', buffer: Buffer.from(text) });
    await page.locator('#toast').filter({ hasText: `Imported ${count} subtitle` }).waitFor();
  };
  const times = () => page.locator('[data-cue-start], [data-cue-end]').evaluateAll(fields => fields.map(field => field.value));

  // The second cue blocks the entire shift, including the safe first cue.
  await load('1\n00:00:02,000 --> 00:00:03,000\nLater\n\n2\n00:00:00,100 --> 00:00:00,200\nEarly\n', 2);
  await page.click('#sub-offset-neg');
  assert.deepEqual(await times(), ['00:00:02.000', '00:00:03.000', '00:00:00.100', '00:00:00.200']);
  assert.match(await page.locator('#toast').innerText(), /Cue 2.*before zero/);

  await page.click('#sub-offset-btn');
  assert.deepEqual(await times(), ['00:00:02.500', '00:00:03.500', '00:00:00.600', '00:00:00.700']);

  // An exact move to zero must preserve the 100 ms duration.
  await load('1\n00:00:00,500 --> 00:00:00,600\nShort\n', 1);
  await page.click('#sub-offset-neg');
  assert.equal(await exportSrt(page), '1\n00:00:00,000 --> 00:00:00,100\nShort\n');
}

async function checkAutosave(page) {
  const key = 'yaa_script_draft_local_workspace';
  const drafts = '**/api/studio/drafts/**';
  const status = page.locator('#studio-save-status');
  const blockStorage = blocked => page.evaluate(block => {
    const storage = window.Storage.prototype;
    window.realSetItem ||= storage.setItem;
    storage.setItem = block ? () => { throw new window.DOMException('Blocked', 'SecurityError'); } : window.realSetItem;
  }, blocked);
  const original = await page.locator('#scr-body').inputValue();

  for (const [local, server, message, wizardMessage] of [
    [true, true, /^Draft autosaved /, 'Incomplete video draft saved.'],
    [true, false, /^Saved locally in browser$/, 'Saved draft locally in browser.'],
    [false, true, /^Saved on the server, not in this browser$/, 'Incomplete video draft saved.'],
    [false, false, /^Not saved\. Copy or download the script\.$/, 'Draft not saved.']
  ]) {
    await page.evaluate(name => window.localStorage.removeItem(name), key);
    await blockStorage(!local);
    if (!server) await page.route(drafts, route => route.abort());
    const text = `Draft with local ${local} and server ${server}`;
    await page.locator('#scr-body').fill(text);
    await status.filter({ hasText: message }).waitFor();
    assert.equal(await page.locator('#scr-body').inputValue(), text);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await status.evaluate(el => el.getBoundingClientRect().right <= window.innerWidth), 'the status should fit on a phone');
    await page.setViewportSize({ width: 1280, height: 720 });
    // The browser still asks before the tab is closed.
    assert.equal(await page.evaluate(() => window.dispatchEvent(new window.Event('beforeunload', { cancelable: true }))), false);

    await page.evaluate(() => document.querySelector('#wizard-save-draft').click());
    await page.locator('#toast').filter({ hasText: wizardMessage }).waitFor();

    await page.unroute(drafts);
    await blockStorage(false);
    const stored = await page.evaluate(name => JSON.parse(window.localStorage.getItem(name)), key);
    assert.equal(stored?.body, local ? text : undefined);
  }
  // The draft is still editable after the double failure, and a successful retry clears the message.
  await page.locator('#scr-body').fill(original);
  await status.filter({ hasText: /^Draft autosaved / }).waitFor();
  assert.doesNotMatch(await status.innerText(), /Not saved/);
}

async function check() {
  const origin = process.env.STUDIO_ACCEPTANCE_URL;
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(origin + '/#studio');
    const text = 'Example مثال 日本語';
    await page.locator('#scr-body').fill(text);
    const saved = page.waitForResponse(r => r.url().endsWith('/scripts') && r.request().method() === 'POST');
    await page.click('#scr-save-rev');
    assert.ok((await saved).ok());
    await page.reload();
    await page.waitForFunction(value => document.querySelector('#scr-body')?.value === value, text);
    await checkAutosave(page);
    for (const tab of ['script','thumbnails','assets','audio','exports','free']) {
      await page.click('[data-studio-tab="' + tab + '"]');
      await page.waitForSelector('#studio-panel-' + tab + '.active > *:visible');
      if (tab === 'thumbnails') await checkThumbnailDrag(page);
      if (tab === 'audio') {
        await checkCueSplit(page);
        await checkCueImport(page);
        await checkCueOffsets(page);
      }
    }
    assert.deepEqual(errors, []);
    console.log('Creator Tools direct entry, Unicode revision reload and six tabs passed');
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
