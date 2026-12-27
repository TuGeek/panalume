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
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.calls = [];
    const targets = ['gallery', 'desk', 'bench'].map((name, i) => ({
      id: 'select.' + name, name, zone: i > 0, state: i === 2 ? 'Two Passes' : "Don't Clean",
      options: ["Don't Clean", 'One Pass', 'Two Passes'],
    }));
    window.WebSocket = class {
      static CONNECTING = 0;
      static OPEN = 1;
      readyState = 1;
      publish() {
        this.onmessage({ data: JSON.stringify({ type: 'event', id: this.subscription,
          event: { result: JSON.stringify(targets) } }) });
      }
      send(raw) {
        const { type, id, ...data } = JSON.parse(raw);
        if (type === 'render_template' && data.variables.robot === 'vacuum.robot') {
          this.subscription = id;
          queueMicrotask(() => this.publish());
        }
        if (type === 'call_service') {
          window.calls.push(data);
          if (data.domain === 'select') {
            for (const r of targets) if (data.target.entity_id.includes(r.id)) r.state = data.service_data.option;
            queueMicrotask(() => this.publish());
          }
        }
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
  await tap('img.map', .5, .5);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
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
  await page.getByText('Test map', { exact: true }).click();
  await el('.preview .surface').waitFor();
  await tap('.preview img', .25, .35);
  assert.deepEqual(await el('.preview b').allTextContents(), ['1']);
  assert.equal(await el('.vc .overlay b').count(), 0);
  await page.getByText('Back to drawing').click();
  const gallery = el('.rooms button').first();
  await el('.card').evaluate(node => node.parentElement.style.zoom = '0.78');
  await tap('.stage img', .25, .35);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'true');
  await tap('.stage img', .25, .35);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'false');
  await el('.card').evaluate(node => node.parentElement.style.zoom = '1');
  const studio = el('.rooms button').nth(1);
  assert.ok(await el('.rooms').evaluate(node => node.scrollWidth <= node.clientWidth && node.lastElementChild.offsetTop > node.firstElementChild.offsetTop));
  await el('.stage img').scrollIntoViewIfNeeded();
  const start = await el('.stage img').boundingBox();
  const background = () => el('.overlay button').first().evaluate(node => getComputedStyle(node).backgroundColor);
  assert.equal(await background(), 'rgba(0, 0, 0, 0)');
  const original = await el('.stage').screenshot({ animations: 'disabled' });
  for (let i = 0; i < 10; i++) {
    for (const x of [.25, .65, .25, .65]) {
      await page.touchscreen.tap(start.x + start.width * x, start.y + start.height * .35);
      assert.deepEqual(await el('.stage img').boundingBox(), start);
    }
    assert.equal(await el('.overlay b').count(), 0);
  }
  const after = await el('.stage').screenshot({ animations: 'disabled' });
  // Chromium can anti-alias a few edge pixels differently after a repaint.
  const changedPixels = await page.evaluate(async images => {
    const [a,b] = await Promise.all(images.map(async data => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + data;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return ctx.getImageData(0, 0, img.width, img.height).data;
    }));
    return a.filter((v, i) => Math.abs(v - b[i]) > 15).length;
  }, [original, after].map(buffer => buffer.toString('base64')));
  assert.equal(changedPixels, 0);
  await tap('.stage img', .25, .5);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'true');
  await page.evaluate(() => window.setLanguage('es'));
  await page.getByText('Probar mapa', { exact: true }).waitFor();
  assert.match(await el('.main').innerText(), /Limpiar gallery/);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'true');
  await page.evaluate(() => window.setLanguage('en'));
  await studio.tap();
  assert.notEqual(await background(), 'rgba(0, 0, 0, 0)');
  assert.deepEqual(await el('.overlay b').allTextContents(), ['1','2']);
  await page.setViewportSize({ width: 800, height: 390 });
  await page.waitForFunction(() => document.querySelector('.stage img')?.width === document.querySelector('.overlay')?.offsetWidth);
  const image = await el('.stage img').boundingBox();
  assert.ok(Math.abs(image.width / image.height - 600 / 360) < .02);
  await tap('.stage img', .25, .5);
  assert.equal(await gallery.getAttribute('aria-pressed'), 'false');
  await el('.overlay button').first().press('Space');
  assert.deepEqual(await el('.overlay b').allTextContents(), ['2','1']);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await el('.main').tap();
  assert.deepEqual(await page.evaluate(() => window.calls), [{
    domain: 'vacuum', service: 'clean_area', service_data: { cleaning_area_id: ['studio', 'gallery'] },
    target: { entity_id: 'vacuum.demo' },
  }]);
  for (const id of ['gallery', 'studio']) {
    const field = el('[aria-label="Group for ' + id + '"]');
    await field.fill('Day');
    await field.blur();
  }
  const mode = el('[aria-label="Select by"]');
  await studio.click();
  await mode.selectOption({ label: 'Groups' });
  const day = el('.rooms button').filter({ hasText: 'Day' });
  assert.equal(await day.getAttribute('aria-pressed'), 'mixed');
  await tap('.stage img', .25, .5);
  assert.deepEqual(await el('.overlay b').allTextContents(), ['2','1']);
  await day.click();
  assert.equal(await el('.overlay b').count(), 0);
  await tap('.stage img', .7, .3);
  assert.equal(await day.getAttribute('aria-pressed'), 'true');
  await mode.selectOption({ label: 'Rooms' });
  assert.equal(await gallery.getAttribute('aria-pressed'), 'true');
  assert.equal(await studio.getAttribute('aria-pressed'), 'true');
  assert.equal(await page.evaluate(() => window.calls.length), 1);
  await el('.main').tap();
  assert.deepEqual(await page.evaluate(() => window.calls.at(-1).service_data), { cleaning_area_id: ['gallery','studio'] });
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
  assert.deepEqual(await page.evaluate(() => window.calls.at(-1).service_data), { cleaning_area_id: ['gallery'] });
  await page.evaluate(() => window.update({ entity: 'vacuum.legacy', interactive_map: true }));
  await page.getByRole('button', { name: 'Gallery', exact: true }).click();
  await el('.main').click();
  assert.deepEqual(await page.evaluate(() => window.calls.at(-1)), {
    domain: 'dreame_vacuum', service: 'vacuum_clean_segment', service_data: { segments: [17] },
    target: { entity_id: 'vacuum.legacy' },
  });
  await page.evaluate(() => {
    window.calls = [];
    // The zone is nested inside the room. Only one should receive the tap.
    window.update({ entity: 'vacuum.robot', hide_room_chips: false, map_regions: [
      { id: 'old_area', points: [[0,0],[1,0],[1,1],[0,1]] },
      { id: 'select.desk', points: [[.1,.1],[.5,.1],[.5,.8],[.1,.8]] },
    ] });
  });
  await el('#map_regions optgroup[label=Zones] option').first().waitFor({ state: 'attached' });
  assert.equal(await el('#map_regions optgroup[label=Zones] option').count(), 2);
  await el('[aria-label="Reassign old_area"]').selectOption('select.gallery');
  assert.deepEqual(await page.evaluate(() => window.regions()[0].points), [[0,0],[1,0],[1,1],[0,1]]);
  await el('.overlay button').first().waitFor();
  await tap('.stage img', .25, .35);
  assert.match(await el('.main').innerText(), /Clean gallery/);
  await mode.selectOption({ label: 'Zones' });
  await tap('.stage img', .25, .35);
  assert.deepEqual(await el('.overlay b').allTextContents(), ['2']);
  assert.equal(await el('.rooms button').first().getAttribute('aria-pressed'), 'true');
  await mode.selectOption({ label: 'Rooms' });
  await tap('.stage img', .25, .35);
  assert.match(await el('.main').innerText(), /Clean desk/);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await el('.main').tap();
  await page.waitForFunction(() => window.calls.length === 3);
  assert.deepEqual(await page.evaluate(() => window.calls), [
    { domain: 'select', service: 'select_option', target: { entity_id: ['select.bench'] }, service_data: { option: "Don't Clean" } },
    { domain: 'select', service: 'select_option', target: { entity_id: ['select.desk'] }, service_data: { option: 'One Pass' } },
    { domain: 'vacuum', service: 'start', target: { entity_id: 'vacuum.robot' }, service_data: {} },
  ]);
  await page.evaluate(() => { window.calls = []; });
  const chooseEntity = async (selector, id) => {
    const input = el(selector + ' .ep input');
    await input.focus();
    await input.fill(id);
    await el(selector + ' .ep .list button').filter({ hasText: id }).first().click();
  };
  await chooseEntity('.entity', 'vacuum.demo');
  assert.equal(await page.evaluate(() => window.settings().battery), 'sensor.demo_battery');
  await chooseEntity('.entity', 'vacuum.robot');
  assert.equal(await page.evaluate(() => window.settings().battery), 'sensor.robot_battery');
  await page.evaluate(() => window.update({ battery: 'sensor.manual', error: '' }));
  await page.getByText('Auto-detect entities').click();
  assert.equal(await page.evaluate(() => window.settings().battery), 'sensor.manual');
  assert.equal(await page.evaluate(() => window.settings().error), 'sensor.robot_error_message');
  await chooseEntity('.room_action', 'script.demo');
  await page.getByLabel('Send numeric IDs').check();
  for (const [name, id] of [['Gallery', '12'], ['Desk', '0']]) {
    await page.getByLabel('Room name', { exact: true }).fill(name);
    await page.getByLabel('Room ID', { exact: true }).fill(id);
    if (id === '0') await page.getByLabel('Saved zone').check();
    await page.getByText('Add room or zone', { exact: true }).click();
  }
  await el('[aria-label="Reassign select.gallery"]').selectOption('12');
  await el('[aria-label="Reassign select.desk"]').selectOption('0');
  await mode.selectOption({ label: 'Zones' });
  await tap('.stage img', .25, .35);
  await mode.selectOption({ label: 'Rooms' });
  await el('.rooms button').first().click();
  assert.deepEqual(await el('.overlay b').allTextContents(), ['2']);
  assert.deepEqual(await page.evaluate(() => window.calls), []);
  await el('.main').click();
  assert.deepEqual(await page.evaluate(() => window.calls), [{
    domain: 'script', service: 'turn_on', target: { entity_id: 'script.demo' },
    service_data: { variables: { rooms: [0, 12] } },
  }]);
  await page.evaluate(() => window.robotState('cleaning'));
  await el('.main').click();
  await page.getByText('Dock', { exact: true }).click();
  await page.evaluate(() => window.robotState('docked'));
  await el('.main').click();
  assert.deepEqual(await page.evaluate(() => window.calls.slice(1)), ['pause','return_to_base','start'].map(service =>
    ({ domain: 'vacuum', service, target: { entity_id: 'vacuum.robot' }, service_data: {} })));
  await page.getByLabel('Send numeric IDs').uncheck();
  await page.getByPlaceholder('rooms', { exact: true }).fill('places');
  await page.getByPlaceholder('rooms', { exact: true }).blur();
  await page.evaluate(() => window.update({ interactive_map: false }));
  await el('.rooms button').first().click();
  await el('.main').click();
  assert.deepEqual(await page.evaluate(() => window.calls.at(-1)), {
    domain: 'script', service: 'turn_on', target: { entity_id: 'script.demo' },
    service_data: { variables: { places: ['12'] } },
  });
  await page.evaluate(() => window.update({ interactive_map: true }));
  await el('.room_action .clear').click();
  await el('#map_regions optgroup[label=Zones] option').first().waitFor({ state: 'attached' });
  assert.equal(await el('#map_regions optgroup[label=Zones] option').count(), 2);
  assert.deepEqual(errors, []);
  console.log('Vacuum browser checks passed');
} finally {
  await browser?.close();
  await server.close();
}
