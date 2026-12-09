import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { FirstPerson } from '../src/engine/first-person.ts';

test('first-person view follows mouse deltas and movement follows the new heading', () => {
  const player = new FirstPerson();
  const camera = new PerspectiveCamera();
  player.look(Math.PI / 2, -2);
  player.aim(camera, 1.64);
  const direction = camera.getWorldDirection(new Vector3());
  assert.ok(direction.x > .28 && direction.y > .95);
  assert.ok(Math.abs(direction.z) < 1e-6);
  const forward = { isActive: action => action === 'MOVE_FORWARD' };
  player.move(forward, .25, 4, x => x < 1.5);
  player.move(forward, .25, 4, x => x < 1.5);
  assert.equal(player.x, 1);
  assert.ok(Math.abs(player.z) < 1e-6);
});
