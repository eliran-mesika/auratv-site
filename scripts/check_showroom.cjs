// Run against the local static server with playwright-core and Chrome installed.
const assert = require("node:assert/strict");
const { chromium, webkit, devices } = require("playwright-core");
const base = process.argv[2] || "http://127.0.0.1:8087";
const engine = process.env.WEBKIT ? webkit : chromium;

async function check(browser, lang, device) {
  const rtl = lang === "he";
  const mobile = Boolean(device);
  const page = await browser.newPage({
    ...(mobile ? devices[device] : { viewport: { width: 1440, height: 853 } }),
    reducedMotion: mobile ? "reduce" : "no-preference",
  });
  page.setDefaultTimeout(6000);
  const issues = [];
  page.on("pageerror", (e) => issues.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) issues.push([r.status(), r.url()]);
  });
  const loc = (selector) => page.locator(selector);
  const press = (selector) => (mobile ? loc(selector).tap() : loc(selector).click());
  await page.goto(new URL(rtl ? "/he/" : "/", base).href);
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await loc("html").getAttribute("dir"), rtl ? "rtl" : "ltr");
  assert.equal(await loc(".actions a").count(), 2);
  assert.match(await loc(".actions a").nth(0).getAttribute("href"), /apps.apple.com\/app\/id6762010608$/);
  assert.match(
    await loc(".actions a").nth(1).getAttribute("href"),
    /play.google.com\/store\/apps\/details\?id=com.aura.tv$/,
  );
  const highlighted = await loc(".actions a").evaluateAll((links) =>
    links.map((a) => getComputedStyle(a).backgroundColor),
  );
  assert.equal(highlighted[device === "Pixel 7" ? 1 : 0], "rgb(255, 218, 128)");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (mobile) assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  const links = loc(".switch a");
  assert.equal(await links.count(), 4);
  const expected = ["Blue Current", "Polar Light", "Rain in May", "Blue Current"];
  const current = () => loc(".selection").textContent();
  for (let i = 0; i < 4; i++) {
    const link = links.nth(i);
    await (mobile ? link.tap() : link.click());
    assert.equal(await link.getAttribute("aria-current"), "true");
    await loc(".screen img").evaluate((el) => el.decode());
    const url = await link.getAttribute("href");
    assert.ok(url.startsWith("/assets/screenshots/samsung/" + lang + "/"));
    assert.equal(
      await loc(".screen")
        .getAttribute("href")
        .then((u) => new URL(u, base).pathname),
      url,
    );
    await press(".screen");
    await loc("#zoom[open] img").evaluate((el) => el.decode());
    assert.equal(await loc("#zoom img").evaluate((img) => img.naturalWidth), 1920);
    await press("#zoom .close");
    await press("#try-remote");
    assert.equal(await current(), expected[i]);
    await press("#remote .close");
  }
  await links.last().focus();
  await page.keyboard.press(rtl ? "ArrowLeft" : "ArrowRight");
  assert.equal(await links.first().getAttribute("aria-current"), "true");
  await press("#try-remote");
  await press(rtl ? ".pad .left" : ".pad .right");
  assert.equal(await current(), "After Midnight");
  await press(".pad .down");
  assert.equal(await current(), "Wild Lines");
  await press(".pad .ok");
  assert.ok(await loc(".large").isVisible());
  await page.keyboard.press("ArrowUp");
  assert.equal(await current(), "After Midnight");
  await page.keyboard.press("Escape");
  await loc(".posters").waitFor();
  await press(".posters button:last-child");
  assert.equal(await current(), "Winter Sky");
  await press(".pad .ok");
  await page.keyboard.press("Escape");
  await loc("#remote").waitFor({ state: "hidden" });
  await loc(".showcase").scrollIntoViewIfNeeded();
  await loc(".arriving").waitFor();
  for (let i = 1; i <= 6; i++) {
    await press('[data-step="1"]');
    assert.equal(
      await loc(".feature:not([inert]) .phone").getAttribute("src"),
      "/assets/showroom/tv" + ((i % 6) + 1) + ".avif",
    );
  }
  assert.equal(await loc(".gallery a").count(), 12);
  for (const id of ["setup", "premium", "features", "privacy"]) {
    await press("#" + id + " summary");
    assert.ok(await loc("#" + id + " p").isVisible());
  }
  assert.deepEqual(issues, []);
  console.log(engine.name(), lang, device || "desktop", "passed");
  await page.close();
}
(async () => {
  const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
  try {
    for (const lang of ["he", "en"])
      for (const device of [null, engine === webkit ? "iPhone 13" : "Pixel 7"])
        await check(browser, lang, device);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
