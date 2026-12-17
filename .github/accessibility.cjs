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
  const map = page.locator('#site-map');
  assert(await map.locator('details[open]').count(), 'Keyboard must open the site map');
  const paths = await map.locator('a:visible').evaluateAll(links => links.map(a => a.pathname));
  assert(paths.includes('/') && paths.includes('/he/'), 'Missing home page');
  assert.equal(new Set(paths).size, paths.length, 'Duplicate site map destination');
  await scan(page, 'disclosures');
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

async function preferences(page, language) {
  const open = page.locator('#access-open');
  const panel = page.locator('#access-panel');
  const size = panel.locator('select');
  const target = (language === 'en' ? '' : '/' + language) + '/accessibility/';
  const textSize = () => page.locator('h1').evaluate(e => parseFloat(getComputedStyle(e).fontSize));
  const original = await textSize();
  await page.evaluate(() => scrollTo(0, 0));
  const box = await open.boundingBox();
  assert(box && box.y >= 0 && box.y + box.height <= 720 && box.height >= 44);
  await open.press('Enter');
  await panel.waitFor();
  const label = (await open.innerText()).trim();
  assert.equal(await open.getAttribute('aria-controls'), 'access-panel');
  assert.equal(await panel.getByRole('heading', { name: label, level: 2 }).count(), 1);
  assert.equal(await page.getByRole('dialog', { name: label }).count(), 1);
  assert.match(await panel.locator('#access-hint').textContent(), /Esc/);
  assert.equal(await panel.getAttribute('aria-describedby'), 'access-hint');
  assert.equal(await panel.locator('a').getAttribute('href'), target);
  assert(await panel.locator('button[autofocus]').evaluate(e => e === document.activeElement));
  assert.equal(await panel.getAttribute('aria-modal'), 'true');
  await page.keyboard.press('Shift+Tab');
  assert(await panel.locator('a').evaluate(e => e === document.activeElement));
  await page.keyboard.press('Tab');
  assert(await panel.locator('button[autofocus]').evaluate(e => e === document.activeElement));
  await open.focus();
  assert(await panel.locator('button[autofocus]').evaluate(e => e === document.activeElement));
  assert(await open.evaluate(e => {
    const r = e.getBoundingClientRect();
    return !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }));
  await page.mouse.click(2, 2);
  assert(await panel.locator('button[autofocus]').evaluate(e => e === document.activeElement));
  await scan(page, 'settings');
  await page.keyboard.press('Tab');
  assert(await size.evaluate(e => e === document.activeElement));
  await size.selectOption('2');
  for (const name of ['contrast', 'links', 'motion']) {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert(await panel.locator('[name="' + name + '"]').isChecked());
    assert(await page.locator('html').evaluate((el, n) => el.hasAttribute('data-' + n), name));
  }
  assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.keyboard.press('Escape');
  await panel.waitFor({ state: 'hidden' });
  assert(await open.evaluate(el => el === document.activeElement));
  assert(Math.abs(await textSize() - original * 2) < 0.1);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '200% narrow');
  assert(await page.evaluate(() => {
    const targets = [...document.querySelectorAll('header a, #access-open, .intro, .switcher, .conversion a, .actions a, .switch a')]
      .filter(el => el.offsetWidth && !el.closest('[inert]'));
    return targets.every((el, i) => {
      const a = el.getBoundingClientRect();
      return a.left >= -1 && a.right <= innerWidth + 1 && targets.slice(i + 1).every(other => {
        if (el.contains(other) || other.contains(el)) return true;
        const b = other.getBoundingClientRect();
        return Math.min(a.right, b.right) <= Math.max(a.left, b.left) + 1 ||
          Math.min(a.bottom, b.bottom) <= Math.max(a.top, b.top) + 1;
      });
    });
  }), 'Overlapping controls or text at 200%');
  await scan(page, '200% high contrast');
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  assert(await page.locator('html[data-motion][data-links][data-contrast][data-enlarged]').count());
  assert(Math.abs(await textSize() - original * 2) < 0.1);
  assert(await page.locator('header a, main a').first().evaluate(e =>
    getComputedStyle(e).textDecorationLine.includes('underline')));
  await open.click();
  assert.equal(await size.inputValue(), '2');
  await panel.locator('button[type=button]').click();
  assert.equal(await size.inputValue(), '1');
  assert.equal(await panel.locator(':checked:not(option)').count(), 0);
  await panel.locator('button[autofocus]').press('Enter');
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await textSize(), original);
  assert(await page.evaluate(() => !localStorage.getItem('mesikalabs.accessibility.v1')));
  await page.keyboard.press('Tab');
  assert(!await panel.evaluate(el => el.contains(document.activeElement)));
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
    await preferences(page, language);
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
