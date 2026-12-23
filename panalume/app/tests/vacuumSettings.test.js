import test from 'node:test';
import assert from 'node:assert/strict';
import { detectVacuum, mergeVacuum } from '../src/lib/vacuumDiscovery.js';
import { manualRooms, scriptRequest } from '../src/lib/vacuumScript.js';

const entity = 'vacuum.demo';
const states = new Map([
  [entity, { attributes: {} }],
  ['sensor.demo_battery', { attributes: {} }],
  ['sensor.renamed', { attributes: { device_class: 'battery' } }],
  ['sensor.custom_job_elapsed_time', { attributes: {} }],
  ['sensor.custom_total_area', { attributes: { device_class: 'area', state_class: 'total' } }],
  ['camera.floor', { attributes: {} }],
]);

test('discovery scopes renamed sensors to the device and recognizes REST980 cameras', () => {
  const siblings = [...states.keys()].filter(id => id !== 'sensor.demo_battery');
  const found = detectVacuum(entity, states, siblings, 'roomba_rest980');
  assert.equal(found.battery, 'sensor.renamed');
  assert.equal(found.map_image, 'camera.floor');
  assert.equal(found.time, 'sensor.custom_job_elapsed_time');
  assert.equal(found.area, '');
  assert.equal(detectVacuum(entity, states, siblings, 'other').map_image, '');
  assert.equal(detectVacuum(entity, states, []).battery, 'sensor.demo_battery');
});

test('refill replaces prior automatic bindings, clears missing ones and preserves overrides', () => {
  const props = mergeVacuum({}, entity, { battery: 'sensor.battery', time: 'sensor.time', error: 'sensor.error' });
  props.time = 'sensor.manual';
  const next = { ...props, ...mergeVacuum(props, 'vacuum.other', { battery: 'sensor.new', time: 'sensor.auto', error: '' }) };
  assert.equal(next.battery, 'sensor.new');
  assert.equal(next.time, 'sensor.manual');
  assert.equal(next.error, '');
  assert.deepEqual(next.vacuum_auto, { battery: 'sensor.new' });
});

test('custom scripts receive ordered string IDs in the configured variable', () => {
  const action = { script: 'script.test', variable: 'places', rooms: [{ id: '01', name: 'Gallery' }, { id: 'west', name: 'Studio' }] };
  assert.deepEqual(scriptRequest(action, ['west', '01']).service_data.variables, { places: ['west', '01'] });
  assert.throws(() => scriptRequest({ ...action, numbers: true }, ['01']));
  assert.throws(() => scriptRequest({ ...action, script: 'vacuum.test' }, ['west']));
  assert.throws(() => scriptRequest({ ...action, variable: 'bad.key' }, ['west']));
  assert.throws(() => scriptRequest(action, []));
  assert.throws(() => scriptRequest(action, ['unknown']));
  assert.equal(manualRooms({ rooms: [...action.rooms, ...action.rooms, null] }).length, 2);
});
