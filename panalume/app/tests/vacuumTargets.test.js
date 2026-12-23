import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTargets, cleanTargets } from '../src/lib/vacuumTargets.js';

function fixture() {
  const options = ["Don't Clean", 'One Pass', 'Two Passes'];
  return [
    { id: 'select.hall', name: 'Hall', zone: false, state: "Don't Clean", options },
    { id: 'select.bench', name: 'Bench', zone: true, state: "Don't Clean", options },
  ];
}

test('device discovery handles JSON and native template results', () => {
  const list = fixture();
  assert.deepEqual(parseTargets(JSON.stringify(list)), list);
  assert.deepEqual(parseTargets(list), list);
  assert.deepEqual(parseTargets('unavailable'), []);
  assert.deepEqual(parseTargets([{ ...list[0], id: 'switch.other' }]), []);
});

test('missing or unavailable targets must never start the vacuum', async () => {
  const list = fixture();
  const calls = [];
  const clean = ids => cleanTargets('vacuum.test', ids, () => list, msg => calls.push(msg));
  await assert.rejects(clean([]));
  await assert.rejects(clean(['select.other']));
  list[0].state = 'unavailable';
  await assert.rejects(clean(['select.bench']));
  assert.deepEqual(calls, []);
});

test('a failed selector change never falls through to start', async () => {
  const list = fixture();
  const calls = [];
  await assert.rejects(cleanTargets('vacuum.test', ['select.bench'], () => list, async msg => {
    calls.push(msg.service);
    throw new Error('Rejected');
  }), /Rejected/);
  assert.deepEqual(calls, ['select_option']);
});

test('mixed room and zone jobs keep the requested IDs and start only after confirmation', async () => {
  const list = fixture();
  const calls = [];
  await cleanTargets('vacuum.test', ['select.bench', 'select.hall'], () => list, async msg => {
    calls.push(msg);
    if (msg.domain === 'select') for (const r of list) r.state = msg.service_data.option;
  });
  assert.deepEqual(calls[0].target.entity_id, ['select.bench', 'select.hall']);
  assert.equal(calls[1].service, 'start');
});
