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
      const ariaState = () => page.evaluate(() => {
        const current = Array.from(document.querySelectorAll('.nav-item[aria-current="page"]'));
        return {
          count: current.length,
          views: current.map(item => item.dataset.view),
          active: Array.from(document.querySelectorAll('.nav-item.active')).map(item => item.dataset.view)
        };
      });
      assert.deepEqual(await ariaState(), { count: 1, views: ['pipeline'], active: ['pipeline'] });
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
        assert.deepEqual(await ariaState(), { count: 1, views: [view], active: [view] });
      }
      await page.locator('[data-view="analytics"].nav-item').click();
      await page.locator('[data-view="engagement"].nav-item').click();
      assert.match(await page.title(), /^Engagement · /);
      assert.deepEqual(await ariaState(), { count: 1, views: ['engagement'], active: ['engagement'] });
      await page.goBack();
      await page.locator('#analytics-view.active').waitFor();
      assert.deepEqual(await ariaState(), { count: 1, views: ['analytics'], active: ['analytics'] });
      await page.goForward();
      await page.locator('#engagement-view.active').waitFor();
      assert.deepEqual(await ariaState(), { count: 1, views: ['engagement'], active: ['engagement'] });
      const shareLinks = await page.evaluate(() => {
        const link = () => document.querySelector('#activation-list .activation-share a')?.href ?? null;
        renderActivation();
        const before = link();
        renderActivation({ milestones: { firstRealVideo: { achieved: true } } });
        return [before, link()];
      });
      assert.deepEqual(shareLinks, [null, repository + '/discussions/new?category=show-and-tell']);
      await page.locator('.nav-item[data-view="engagement"]').focus();
      await page.evaluate(() => refreshDashboard(true));
      assert.match(await page.title(), /^Engagement · /);
      assert.equal(await page.evaluate(() => document.activeElement?.dataset?.view), 'engagement');
      assert.deepEqual(await ariaState(), { count: 1, views: ['engagement'], active: ['engagement'] });
      await page.evaluate(() => document.activeElement?.blur());
      assert.deepEqual(errors, []);
      await page.close();
      console.log(width + 'px: ' + views.length + ' views, history and refresh passed');
    }
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    try {
      await page.goto(base.origin + '/');
      await page.locator('#loading.active').waitFor({ state: 'hidden' });
      const ages = await page.evaluate(() => {
        const realNow = Date.now;
        Date.now = () => Date.parse('2026-06-15T12:00:00Z');
        try {
          return {
            invalid: timeAgo('oops'),
            absent: timeAgo(null),
            recent: timeAgo('2026-06-15T11:59:30Z'),
            minute: timeAgo('2026-06-15T11:59:00Z'),
            hour: timeAgo('2026-06-15T11:00:00Z'),
            day: timeAgo('2026-06-14T12:00:00Z')
          };
        } finally {
          Date.now = realNow;
        }
      });
      assert.equal(ages.invalid, 'unknown');
      assert.equal(ages.absent, '');
      assert.equal(ages.recent, 'just now');
      assert.equal(ages.minute, '1m ago');
      assert.equal(ages.hour, '1h ago');
      assert.equal(ages.day, '1d ago');
      const rowText = await page.evaluate(() => {
        renderNotifications([{ level: 'info', title: 'Bad time', message: 'Malformed activity entry', created_at: 'oops' }], []);
        return document.querySelector('#notification-list').textContent;
      });
      assert.doesNotMatch(rowText, /NaN|Invalid Date/);
      assert.match(rowText, /unknown/);
      console.log('invalid timestamps: timeAgo and activity row passed');
    } finally {
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
checkNavigation().catch(error => { console.error(error); process.exitCode = 1; });
