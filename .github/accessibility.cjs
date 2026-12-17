// Run against the local build or the deployed site. See the accessibility workflow.
const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const base = new URL(process.argv[2]);
const routes = fs.readdirSync('.', { recursive: true })
      .filter(f => !f.startsWith('.') && !f.includes('node_modules/') && f.endsWith('.html'))
      .map(f => f.replace(/index\.html$/, ''));
const errors = [];
async function scan(page, state) {
  const report = await page.evaluate(async () => {
    await document.fonts.ready;
    const { violations, incomplete } = await axe.run();
    return {
      failures: violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])]),
      review: incomplete.map(v => [v.id, v.nodes.map(n => n.target)]),
    };
  });
  console.log(JSON.stringify({ url: page.url(), state, ...report }));
  if (report.failures.length) errors.push([page.url(), state, report.failures]);
}

async function interact(page) {
  const next = page.locator('[data-step="1"]').first();
  if (await next.isVisible()) {
    const count = await page.locator('.showcase template').count() + 1;
    for (let i = 1; i <= count; i++) {
      await next.press('Enter');
      await page.waitForTimeout(80);
      assert.equal(await page.locator('.showcase .feature:not([inert])').count(), 1);
      if (i < count) await scan(page, 'slide ' + (i + 1));
    }
  }
  const summaries = await page.locator('details > summary:visible').all();
  for (const summary of summaries) await summary.press('Enter');
  if (summaries.length) await scan(page, 'disclosures');
  for (const selector of ['.feature:not([inert]) [data-demo]', '#skins .skin', '#try-remote', '.stage .screen']) {
    const trigger = page.locator(selector).first();
    if (!await trigger.isVisible()) continue;
    await trigger.press('Enter');
    const dialog = page.locator('dialog[open]');
    await dialog.waitFor();
    if (selector === '#try-remote' || selector === '#skins .skin') await page.keyboard.press('ArrowRight');
    await scan(page, selector);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert(await trigger.evaluate(el => el === document.activeElement), selector + ' lost focus');
  }
}

async function check(browser, route, locale) {
  const page = await browser.newPage({ locale, reducedMotion: 'reduce', viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(15000);
  try {
    page.on('pageerror', e => errors.push([route, e.message]));
    const response = await page.goto(new URL(route, base).href, { waitUntil: 'load' });
    assert(response.ok(), 'HTTP ' + response.status());
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    const lang = page.locator('html');
    const language = await lang.getAttribute('lang');
    await scan(page, language + ' desktop');
    assert.equal(await page.locator('main').count(), 1);
    assert.equal(await page.locator('h1').count(), 1);
    if (!route.includes('accessibility')) {
      const l = language;
      const target = (l === 'en' ? '' : '/' + l) + '/accessibility/';
      assert(await page.locator('a[href="' + target + '"]').first().isVisible(), 'Missing ' + target);
    } else {
      assert(await page.locator('address a[href^="mailto:"]').isVisible());
    }
    await page.keyboard.press('Tab');
    const skip = page.locator(':focus');
    await page.waitForTimeout(100);
    const id = await skip.getAttribute('href');
    assert(id && id.startsWith('#'), 'First tab must reach skip link');
    assert(await skip.evaluate(el => el.getBoundingClientRect().top >= 0), 'Hidden skip link');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), id.slice(1));
    await interact(page);
    await page.setViewportSize({ width: 320, height: 720 });
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at 320px');
    await scan(page, language + ' narrow');
    if (/^(?:he\/)?(?:support|privacy|terms)\//.test(route)) {
      await page.emulateMedia({ colorScheme: 'dark' });
      await scan(page, language + ' dark');
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at 200% root text');
  } catch (e) {
    errors.push([route, locale, e.message]);
  } finally {
    await page.close();
  }
}

(async () => {
  assert(routes.length > 0);
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL, args: ['--mute-audio'] });
  try {
    for (const route of routes) {
      await check(browser, route, 'en');
    }
  } finally {
    await browser.close();
  }
  if (errors.length) {
    console.error(JSON.stringify(errors, null, 2));
    process.exitCode = 1;
  }
})();
