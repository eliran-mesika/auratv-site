const {chromium} = require('playwright-core');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const site = process.argv[2];
    const page = await browser.newPage({reducedMotion:'reduce'});
    const sitemap = await (await page.request.get(site+'/sitemap.xml')).text();
    for (const lang of ['en','he']) {
      const prefix = lang==='he'?'/he/':'/';
      for (const topic of ['android','m3u','xtream','epg']) {
        const path = prefix+topic+'/';
        assert(sitemap.includes('https://auratv.mesikalabs.com'+path+'</loc>'));
        assert.equal((await page.goto(site+path+'?token=never')).status(),200);
        assert.equal(await page.locator('html').getAttribute('lang'),lang);
        assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://auratv.mesikalabs.com'+path);
        assert.equal(await page.locator('main ul a').count(),5);
        const url = new URL(await page.locator('main a.support-button').getAttribute('href'));
        assert.equal(url.origin,'https://play.google.com');
        assert.equal(url.searchParams.get('id'),'com.aura.tv');
        assert.equal(new URLSearchParams(url.searchParams.get('referrer')).get('utm_campaign'),'atv1_'+topic+'_'+lang);
        assert(!url.href.includes('never'));
        for (const width of [320,390,1280]) {
          await page.setViewportSize({width,height:844});
          for (const colorScheme of ['dark','light']) {
            await page.emulateMedia({colorScheme});
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path);
          }
        }
      }
    }
    for (const market of ['pt-br','id']) {
      const path = '/' + market + '/';
      assert(sitemap.includes('https://auratv.mesikalabs.com'+path+'</loc>'));
      assert.equal((await page.goto(site+path+'?token=never')).status(),200);
      assert.equal(await page.locator('html').getAttribute('lang'),market);
      assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'),'https://auratv.mesikalabs.com'+path);
      assert.equal(await page.locator('link[hreflang]').count(),5);
      const [play,apple] = await page.locator('.stores a').evaluateAll(links=>links.map(a=>a.href));
      assert.equal(new URL(play).searchParams.get('id'),'com.aura.tv');
      assert.equal(new URLSearchParams(new URL(play).searchParams.get('referrer')).get('utm_campaign'),'atv1_'+market);
      assert(new URL(apple).pathname.endsWith('/app/id6762010608'));
      assert(![play,apple].some(url=>url.includes('never')));
      assert(await page.locator('figure img').evaluate(img=>img.naturalWidth===1280));
      for (const width of [320,390,1280]) {
        await page.setViewportSize({width,height:844});
        for (const colorScheme of ['dark','light']) {
          await page.emulateMedia({colorScheme});
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path);
        }
      }
    }
    console.log('Organic routes, referral attribution and layouts passed');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
