const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8087';
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    for(const lang of ['en','he']) {
      const prefix=lang==='he'?'/he/':'/';
      const page=await browser.newPage();
      await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
      await page.goto(base+prefix);
      assert.equal(await page.locator('#setup a[href="'+prefix+'iphone/"]').count(),1);
      await page.goto(base+prefix+'iphone/?token=never');
      const target=new URL(await page.locator('main a.support-button').getAttribute('href'));
      assert.equal(target.host,'apps.apple.com');
      assert.ok(target.pathname.endsWith('/id6762010608'));
      assert.equal(target.searchParams.get('ct'),'atv1_iphone_'+lang);
      assert.ok(!target.search.includes('never'));
      for(const width of [320,390,1024,1440]){
        await page.setViewportSize({width,height:844});
        for(const colorScheme of ['light','dark']){
          await page.emulateMedia({colorScheme});
          assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
          for(const id of ['m3u','xtream']) assert.ok(await page.locator('#'+id).isVisible());
        }
      }
      await page.close();
    }
    console.log('iPhone guides passed');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
