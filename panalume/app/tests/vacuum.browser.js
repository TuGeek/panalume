// Run from app/ with playwright-core installed and CHROMIUM set to the browser binary.
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' });
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  page.setDefaultTimeout(15000);
  page.on('pageerror', console.error);
  await page.addInitScript(() => {
    window.calls = [];
    window.WebSocket = class {
      send(raw) {
        const { type, id, ...data } = JSON.parse(raw);
        if (type === 'call_service') window.calls.push(data);
        const ids = ['gallery', 'studio', 'lobby', 'workshop', 'courtyard', 'shop', 'cafe'];
        const result = type === 'config/area_registry/list'
          ? ids.map(area_id => ({ area_id, name: area_id }))
          : { options: { vacuum: { area_mapping: Object.fromEntries(ids.map(key => [key, ['segment']])) } } };
        queueMicrotask(() => this.onmessage({ data: JSON.stringify({ type: 'result', id, success: true, result }) }));
      }
    };
  });
  await page.route('**/ha/local/demo.svg', route => route.fulfill({ path: 'public/vacuum-demo.svg', contentType: 'image/svg+xml' }));
  await page.goto(server.resolvedUrls.local[0] + 'tests/vacuum.html');
  const el = selector => page.locator(selector);
  async function tap(selector, x, y) {
    await el(selector).scrollIntoViewIfNeeded();
    const box = await el(selector).boundingBox();
    await page.touchscreen.tap(box.x + x * box.width, box.y + y * box.height);
  }
  await el('.canvas:enabled').waitFor();
  await tap('.canvas', .02, .04);
  await tap('.canvas', .48, .96);
  await page.getByText('Save region').tap();
  await el('#map_regions').selectOption('studio');
  await el('[aria-label=Shape]').selectOption('Polygon');
  for (const [x,y] of [[.52,.04],[.98,.04],[.98,.46],[.77,.46],[.77,.61],[.52,.61]]) await tap('.canvas', x, y);
  await page.getByText('Save region').tap();
  const regions = await page.evaluate(() => window.regions());
  assert.deepEqual(regions.map(r => [r.id, r.points.length]), [['gallery',4], ['studio',6]]);
  await el('#map_regions').selectOption('lobby');
  await el('[aria-label=Shape]').selectOption('Rectangle');
  for (const key of ['Space','Shift+ArrowRight','Shift+ArrowDown','Space']) await el('.canvas').press(key);
  await page.getByText('Save region').click();
  assert.equal(await page.evaluate(() => window.regions().length), 3);
  await el('[aria-label="Remove lobby"]').click();
  const gallery = el('.rooms button').first();
  const studio = el('.rooms button').nth(1);
  assert.ok(await el('.rooms').evaluate(node => node.scrollWidth <= node.clientWidth && node.lastElementChild.offsetTop > node.firstElementChild.offsetTop));
  await tap('.stage img', .25, .5);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'true');
  await studio.tap();
  assert.deepEqual(await el('.overlay b').allTextContents(), ['1','2']);
  await page.setViewportSize({ width: 800, height: 390 });
  await page.waitForFunction(() => document.querySelector('.stage img')?.width === document.querySelector('.overlay')?.offsetWidth);
  const image = await el('.stage img').boundingBox();
  assert.ok(Math.abs(image.width / image.height - 600 / 360) < .02);
  await tap('.stage img', .25, .5);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'false');
  await el('.overlay polygon').first().press('Space');
  assert.deepEqual(await el('.overlay b').allTextContents(), ['2','1']);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await el('.main').tap();
  assert.deepEqual(await page.evaluate(() => window.calls), [{
    domain: 'vacuum', service: 'clean_area', service_data: { cleaning_area_id: ['studio', 'gallery'] },
    target: { entity_id: 'vacuum.demo' },
  }]);
  await page.evaluate(() => window.update({ hide_room_chips: true, map_url: '', map_image: 'image.demo' }));
  await el('.rooms').waitFor({ state: 'hidden' });
  await tap('.stage img', .7, .3);
  assert.match(await el('.main').innerText(), /Clean studio/);
  await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 200;
    window.update({ map_url: canvas.toDataURL('image/png') });
  });
  await page.waitForFunction(() => document.querySelector('.stage img').naturalWidth === 120);
  await tap('.stage img', .7, .3);
  assert.match(await el('.main').innerText(), /Start/);
  await page.evaluate(() => window.update({ map_url: 'data:image/png,invalid' }));
  await el('.rooms').waitFor();
  assert.equal(await el('.overlay').count(), 0);
  await page.evaluate(() => window.update({ map_url: '', interactive_map: false }));
  await el('.rooms').waitFor();
  assert.equal(await el('.overlay').count(), 0);
  await el('img.map').waitFor();
  await gallery.click();
  await el('.main').click();
  assert.deepEqual(await page.evaluate(() => window.calls[1].service_data), { cleaning_area_id: ['gallery'] });
  await page.evaluate(() => window.update({ entity: 'vacuum.legacy', interactive_map: true }));
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await el('.main').click();
  assert.deepEqual(await page.evaluate(() => window.calls[2]), {
    domain: 'dreame_vacuum', service: 'vacuum_clean_segment', service_data: { segments: [17] },
    target: { entity_id: 'vacuum.legacy' },
  });
  console.log('Vacuum browser checks passed');
} finally {
  await browser?.close();
  await server.close();
}
