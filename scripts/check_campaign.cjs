// Run against a local copy. No real store traffic or conversions.
const { chromium, webkit } = require("playwright-core");
const assert = require("node:assert/strict");
const { sources, links } = require("../assets/campaign");
const base = process.argv[2] || "http://127.0.0.1:8087";
const engine = process.env.WEBKIT ? webkit : chromium;
assert.equal(new Set(sources).size, sources.length);
for (const k of sources) {
  const {play, apple, campaign} = links(k);
  assert.match(campaign, /^atv1_[a-z0-9]{1,25}$/);
  const a = new URL(apple), p = new URL(play);
  assert.equal(a.searchParams.get("ct"), campaign);
  assert.equal(a.searchParams.get("pt"), "128617862");
  assert.equal(p.searchParams.get("id"), "com.aura.tv");
  const r = new URLSearchParams(p.searchParams.get("referrer"));
  for (const [field, expected] of [["utm_source",k],["utm_campaign",campaign]]) {
    assert.equal(p.searchParams.get(field), expected);
    assert.equal(r.get(field), expected);
  }
}
(async () => {
  const browser = await engine.launch(engine === chromium ? {channel:"chrome"} : {});
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    const outgoing = [], errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    await page.route("**/*", route=>{
      const url = new URL(route.request().url());
      if (url.origin===new URL(base).origin) return route.continue();
      outgoing.push(url.href);
      return route.fulfill({body:"stub",contentType:"text/plain"});
    });
    for (const path of ["/","/he/","/google-tv/","/he/google-tv/"]) {
      await page.goto(base + path + "?utm_source=ideavalu&token=never&email=never&utm_campaign=never");
      const all = await page.locator("a").evaluateAll(a=>a.filter(l=>!l.getAttribute("href")?.startsWith("#")).map(l=>l.href));
      assert.ok(all.includes(links("ideavalu").play));
      if (!path.includes("google-tv")) assert.ok(all.includes(links("ideavalu").apple));
      assert.ok(!all.some(a=>a.includes("never")));
      assert.ok(all.some(a=>a.startsWith(base) && a.endsWith("?utm_source=ideavalu")));
      assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    }
    await page.goto(base+"/?ref=indie-apps.com");
    assert.equal(await page.locator(".actions a").first().getAttribute("href"),links("indieapps").apple);
    for(const q of ["?utm_source=anonymous","?utm_source=ideavalu&utm_source=iptvapps","?utm_source=__proto__"]) {
      await page.goto(base+"/"+q);
      assert.equal(await page.locator(".actions a").first().getAttribute("href"),"https://apps.apple.com/app/id6762010608");
    }
    for(const q of ["?play=https://example.org","?apple=iptvapps&to=bad","?constructor=ideavalu","?play=unknown","?apple=iptvapps&apple=iptvapps"]) {
      await page.goto(base+"/get/"+q);
      assert.equal(page.url(),base+"/get/"+q);
    }
    assert.deepEqual(outgoing,[]);
    for(const source of ["frandroid", "androidforumseu"]) {
      await page.goto(base+"/?utm_source="+source);
      const hrefs = await page.locator("a").evaluateAll(items=>items.map(a=>a.href));
      assert.ok(hrefs.includes(links(source).play));
      assert.ok(hrefs.includes(links(source).apple));
    }
    for(const store of ["apple","play"]) {
      const destination = links("iptvapps")[store];
      await page.goto(base+"/get/?"+store+"=iptvapps",{waitUntil:"commit"});
      await page.waitForURL(destination);
      assert.equal(outgoing.at(-1),destination);
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(),sources.length,"sources, 4 pages, redirects, fallback and privacy checks passed");
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
