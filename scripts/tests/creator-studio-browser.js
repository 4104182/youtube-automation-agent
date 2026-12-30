// Run only from dashboard-suite in its throwaway Setup Mode server.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');

async function exportSrt(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#sub-export-srt')]);
  return readFile(await download.path(), 'utf8');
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
    for (const tab of ['script','thumbnails','assets','audio','exports','free']) {
      await page.click('[data-studio-tab="' + tab + '"]');
      await page.waitForSelector('#studio-panel-' + tab + '.active > *:visible');
      if (tab === 'audio') await checkCueSplit(page);
    }
    assert.deepEqual(errors, []);
    console.log('Creator Tools direct entry, Unicode revision reload and six tabs passed');
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
