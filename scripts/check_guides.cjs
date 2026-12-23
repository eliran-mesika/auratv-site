const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');

(async () => {
  const site = process.argv[2];
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    const sitemap = await (await page.request.get(site+'/sitemap.xml')).text();
    const topics = ['iphone','android','google-tv','m3u','xtream','epg','troubleshooting'];
    for (const lang of ['he','pt-br','id']) {
      await page.goto(site+'/'+lang+'/');
      for (const topic of topics) {
        const path = '/'+lang+'/'+topic+'/';
        assert(await page.locator('a[href="'+path+'"]').count(),path);
      }
      for (const topic of topics) {
        const path = '/'+lang+'/'+topic+'/';
        const canonical = 'https://auratv.mesikalabs.com'+path;
        assert(sitemap.includes(canonical+'</loc>'),path);
        assert.equal((await page.goto(site+path+'?token=never')).status(),200);
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),canonical);
        assert.equal(await page.locator('html').getAttribute('lang'),lang);
        assert.equal(await page.locator('main h1').count(),1);
        for (const other of ['he','pt-BR','id']) {
          assert.equal(await page.locator('link[hreflang="'+other+'"]').getAttribute('href'),
            'https://auratv.mesikalabs.com/'+other.toLowerCase()+'/'+topic+'/');
        }
        await page.locator('main figure img').scrollIntoViewIfNeeded();
        await page.locator('main figure img').evaluate(img=>img.decode());
        const links = await page.locator('main a').evaluateAll(els=>els.map(a=>a.href));
        assert(!links.some(url=>url.includes('never')));
        if (lang!=='he'||topic==='troubleshooting') {
          assert(links.some(u=>u.startsWith('https://play.google.com/store/apps/details?id=com.aura.tv&')));
          assert(links.some(u=>u.startsWith('https://apps.apple.com/app/id6762010608?')));
        }
        for (const width of [320,390,1280]) {
          await page.setViewportSize({width,height:844});
          for (const colorScheme of ['light','dark']) {
            await page.emulateMedia({colorScheme});
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path);
          }
        }
      }
    }
    console.log('21 localized guides passed');
  } finally { await browser.close(); }
})().catch(err=>{ console.error(err); process.exitCode=1; });
