/* global refreshDashboard, innerWidth, renderActivation */
// Run against a local Setup Mode server. Only read requests to that server are allowed.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const repository = require('../../package.json').repository.url.replace(/^git\+|\.git$/g, '');

async function checkNavigation() {
  const base = new URL(process.env.STUDIO_ACCEPTANCE_URL || 'http://127.0.0.1:3456');
  assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname));
  const health = await fetch(base.origin + '/health', { redirect: 'error' });
  assert.equal((await health.json()).setupRequired, true, 'Use a local Setup Mode instance');
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const errors = [];
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      page.setDefaultTimeout(10000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('response', r => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
      });
      await page.route('**/*', route => {
        const request = route.request();
        return new URL(request.url()).origin === base.origin && request.method() === 'GET'
          ? route.continue() : route.abort();
      });
      await page.goto(base.origin + '/#pipeline');
      await page.locator('#loading.active').waitFor({ state: 'hidden' });
      assert.match(await page.title(), /^Pipeline · /);
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'skip-navigation');
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'workspace');
      assert.equal(new URL(page.url()).hash, '#pipeline');
      assert.ok(await page.locator('#generate-button').isDisabled());
      for (const id of ['run-readiness-button','paid-image-probe','paid-video-probe']) {
        assert.ok(await page.locator('#' + id).isDisabled(), id);
      }
      assert.match(await page.locator('#readiness-access').textContent(), /Setup Mode/);
      const views = await page.locator('.nav-item').evaluateAll(items => items.map(item => item.dataset.view));
      assert.ok(views.includes('engagement'));
      for (const view of views) {
        await page.locator('.nav-item[data-view="' + view + '"]').click();
        await page.locator('#' + view + '-view.active').waitFor();
        assert.equal(new URL(page.url()).hash, '#' + view);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, view);
      }
      await page.locator('[data-view="analytics"].nav-item').click();
      await page.locator('[data-view="engagement"].nav-item').click();
      assert.match(await page.title(), /^Engagement · /);
      await page.goBack();
      await page.locator('#analytics-view.active').waitFor();
      await page.goForward();
      await page.locator('#engagement-view.active').waitFor();
      const shareLinks = await page.evaluate(() => {
        const link = () => document.querySelector('#activation-list .activation-share a')?.href ?? null;
        renderActivation();
        const before = link();
        renderActivation({ milestones: { firstRealVideo: { achieved: true } } });
        return [before, link()];
      });
      assert.deepEqual(shareLinks, [null, repository + '/discussions/new?category=show-and-tell']);
      await page.evaluate(() => refreshDashboard(true));
      assert.match(await page.title(), /^Engagement · /);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(width + 'px: ' + views.length + ' views, history and refresh passed');
    }
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.goto(base.origin + '/');
      await page.locator('#loading.active').waitFor({ state: 'hidden' });
      const dates = await page.evaluate(() => {
        const original = { profile: { ...(ui.state?.profile || {}) } };
        const setZone = zone => { ui.state = { ...(ui.state || {}), profile: { ...original.profile, timezone: zone } }; };
        setZone('Bad/Zone');
        const invalidZone = formatDate('2025-06-20T00:00:00Z');
        const invalidZoneDateOnly = formatDate('2025-06-20T00:00:00Z', false);
        const savedZone = ui.state.profile.timezone;
        const invalidDate = formatDate('not-a-date');
        const unscheduled = formatDate(null);
        setZone('Asia/Karachi');
        const validZone = formatDate('2025-06-20T00:00:00Z');
        const nearMidnight = formatDate('2025-06-19T20:00:00Z');
        setZone(undefined);
        const noZone = formatDate('2025-06-20T00:00:00Z', false);
        setZone('Bad/Zone');
        const afterInvalid = formatDate('2025-06-20T12:30:00Z');
        ui.state = { ...(ui.state || {}), profile: original.profile };
        return { invalidZone, invalidZoneDateOnly, savedZone, invalidDate, unscheduled, validZone, nearMidnight, noZone, afterInvalid };
      });
      assert.match(dates.invalidZone, /UTC/);
      assert.match(dates.invalidZoneDateOnly, /UTC/);
      assert.equal(dates.savedZone, 'Bad/Zone');
      assert.equal(dates.invalidDate, 'Not scheduled');
      assert.equal(dates.unscheduled, 'Not scheduled');
      assert.doesNotMatch(dates.validZone, /UTC/);
      assert.ok(dates.validZone.length > 0 && dates.nearMidnight.length > 0);
      assert.ok(dates.noZone.length > 0);
      assert.match(dates.afterInvalid, /UTC/);
      console.log('invalid time zone: formatDate fallback passed');
    } finally {
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
checkNavigation().catch(error => { console.error(error); process.exitCode = 1; });
