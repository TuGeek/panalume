import test from 'node:test';
import assert from 'node:assert/strict';
import { badgePoint, rectangle, validPolygon } from '../src/lib/roomGeometry.js';

test('opposite corners can be tapped in reverse order', () => {
  const box = rectangle([[.9, .8], [.1, 0]]);
  assert.deepEqual(box, [[.9,.8], [.1,.8], [.1,0], [.9,0]]);
  assert.ok(validPolygon(box));
  assert.deepEqual(badgePoint(box), [.5,.4]);
});

test('reject incomplete, out-of-bounds and zero-area regions', () => {
  for (const shape of [null, [], [[0,0],[1,1]], [[0,0],[.5,.5],[1,1]],
    ...[NaN, Infinity, -.1, 1.01, '1'].map(x => [[0,0],[x,0],[0,1]])]) {
    assert.equal(validPolygon(shape), false);
  }
});

test('the order badge stays inside an L-shaped region', () => {
  const [x,y] = badgePoint([[0,0],[1,0],[1,.2],[.2,.2],[.2,1],[0,1]]);
  assert.ok(x > 0 && x < 1 && y > 0 && y < 1 && (x < .2 || y < .2));
});
