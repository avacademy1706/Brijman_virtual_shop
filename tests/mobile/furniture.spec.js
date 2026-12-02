// The furniture shop on every device profile: the catalogue, a piece in 3D, every assembly step, the bag and the
// room preview (AR falls back to a camera preview in test browsers, which have no AR).
import { test, expect } from '@playwright/test';

test('furniture shop', async ({ page, browserName }, info) => {
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/GPU stall|WebGL: |GroupMarkerNotSet|INFO: /.test(m.text()))
      errors.push(m.text().slice(0, 200));
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message.slice(0, 200)));
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      window.__csp.push(e.violatedDirective + ' ' + e.blockedURI),
    );
  });
  const touch = !!info.project.use.hasTouch;

  // Catalogue
  await page.goto('/furniture/');
  await expect(page.locator('.fu-card')).toHaveCount(10);
  const m = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll('a, button')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        if (!r.width || e.matches('.skip, .fu-card-link')) return false;
        return r.height < 44 || r.width < 44;
      })
      .map((e) => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)),
  }));
  expect.soft(m.overflow, 'no horizontal scrolling').toBeLessThanOrEqual(0);
  if (touch) expect.soft(m.small, 'tap targets 44 px or more').toEqual([]);
  await page.click('.fu-chip:has-text("Seating")');
  await expect(page.locator('.fu-card')).toHaveCount(2);
  await page.click('.fu-chip:has-text("All pieces")');

  // A piece, then every assembly step
  await page.click('.fu-card-link:has-text("Mira Bedside Cabinet")');
  await expect(page.locator('.fu-title')).toHaveText('Mira Bedside Cabinet');
  await page.click('.fu-swatch[aria-label="Walnut"]');
  await expect(page.locator('.fu-finish-name')).toHaveText('Walnut');
  await page.click('a:has-text("Assembly guide")');
  for (let n = 1; n <= 6; n++) {
    await expect(page.locator('#panel .fu-eyebrow')).toHaveText('Step ' + n + ' of 6');
    const next = n < 6 ? page.locator('a[aria-label="Next step"]') : page.locator('a:has-text("Finish")');
    // the step buttons stick to the bottom of a phone screen; scroll to the end first, as a person would
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    // the step buttons stick to the bottom of the screen on phones; scroll to the end first, as a person would
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    if (touch) {
      // a finger tap where the button is (the bar sticks to the bottom of short screens)
      await next.scrollIntoViewIfNeeded();
      const b = await next.boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    } else await next.click();
  }
  await expect(page.locator('.fu-title')).toContainText('is ready');
  // the step pages never scroll sideways either
  expect
    .soft(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      'no horizontal scrolling on the steps',
    )
    .toBeLessThanOrEqual(0);
  // Back returns through the steps
  await page.goBack();
  await expect(page.locator('#panel .fu-eyebrow')).toHaveText('Step 6 of 6');

  // Bag
  await page.goto('/furniture/#/p/f07');
  await page.click('button:has-text("Add to bag")');
  await expect(page.locator('#bag-n')).toHaveText('1');
  await page.click('#bag-btn');
  await expect(page.locator('.fu-bag-list li')).toHaveCount(1);
  await page.click('.fu-sheet-head .fu-tool');

  // Room preview (Chromium can give the page a fake camera)
  if (browserName === 'chromium') {
    await page.context().grantPermissions(['camera']);
    await page.click('#ar-btn');
    await expect(page.locator('.ar-preview')).toBeVisible();
    await page.click('.ar-preview .ar-btn');
    await expect(page.locator('.ar-preview')).toHaveCount(0);
  }

  expect.soft(await page.evaluate(() => window.__csp), 'no CSP violations').toEqual([]);
  expect.soft(errors, 'no console errors').toEqual([]);
});

// iPhone and iPad (WebKit, Safari's engine): AR Quick Look. Test browsers cannot open Quick Look, so the page is told
// it is available and the link it opens is caught: it must be an rel="ar" link to a USDZ file made on the device,
// whose first file is the scene (what Quick Look reads).
test('furniture AR Quick Look link (iPhone and iPad)', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'webkit' || !info.project.use.hasTouch, 'iPhone and iPad profiles');
  await page.addInitScript(() => {
    const supports = DOMTokenList.prototype.supports;
    DOMTokenList.prototype.supports = function (t) {
      return t === 'ar' ? true : supports.call(this, t);
    };
    const make = URL.createObjectURL;
    URL.createObjectURL = (blob) => {
      window.__usdz = blob;
      return make.call(URL, blob);
    };
    HTMLAnchorElement.prototype.click = function () {
      window.__arLink = { rel: this.rel, href: this.href, img: !!this.querySelector('img') };
    };
  });
  await page.goto('/furniture/#/p/f02');
  await expect(page.locator('#ar-btn')).toContainText('View in your room (AR)');
  await page.click('#ar-btn');
  await page.waitForFunction(() => window.__arLink, null, { timeout: 30000 });
  const r = await page.evaluate(async () => {
    const b = window.__usdz;
    const bytes = new Uint8Array(await b.arrayBuffer());
    // a zip whose first entry is model.usda
    const nameLen = bytes[26] | (bytes[27] << 8);
    const first = new TextDecoder().decode(bytes.slice(30, 30 + nameLen));
    return { link: window.__arLink, type: b.type, size: b.size, zip: bytes[0] === 0x50 && bytes[1] === 0x4b, first };
  });
  expect(r.link.rel).toBe('ar');
  expect(r.link.img, 'Quick Look needs an <img> inside the link').toBe(true);
  expect(r.link.href).toMatch(/^blob:.*#allowsContentScaling=0$/);
  expect(r.type).toBe('model/vnd.usdz+zip');
  expect(r.zip).toBe(true);
  expect(r.first).toBe('model.usda');
  expect(r.size).toBeGreaterThan(5000);
});
