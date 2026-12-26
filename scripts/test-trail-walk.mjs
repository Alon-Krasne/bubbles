import assert from 'node:assert/strict';
import { planTrailWalk, pointOnTrail } from '../prototype/shared/trail-walk.mjs';

const points = [{ x: 0, y: 0 }, { x: 95, y: 0 }, { x: 95, y: 95 }, { x: 0, y: 95 }];

const step = planTrailWalk(points, 0, 1, 1);
assert.equal(step.duration, 1000);
assert.deepEqual([0, 130, 260, 390, 520].map(ms => step.at(ms).pose), ['walk_1', 'walk_2', 'walk_3', 'walk_2', 'walk_1']);
assert.equal(step.at(500).position, 0.5);
assert.deepEqual(step.at(1000), { position: 1, facing: 1, pose: 'idle_1' }, 'arrives standing on the stop');

const around = planTrailWalk(points, 0, 3, 1);
assert.deepEqual(pointOnTrail(points, around.at(1500).position), { x: 95, y: 47.5 }, 'follows the trail instead of cutting across');
assert.deepEqual([500, 1500, 2500].map(ms => around.at(ms).facing), [1, 1, -1], 'turns with the trail and keeps facing on vertical legs');

const back = planTrailWalk(points, 1, 0, 1);
assert.equal(back.at(500).facing, -1);
assert.equal(back.at(back.duration).position, 0);

const redirected = planTrailWalk(points, 1.5, 0, 1);
assert.equal(redirected.at(0).position, 1.5, 'a new tap continues from where the character is');
assert.equal(redirected.at(redirected.duration).position, 0);

const long = Array.from({ length: 36 }, (_, i) => ({ x: i * 70, y: 0 }));
assert.equal(planTrailWalk(long, 0, 35, 1).duration, 3000, 'crossing the map never keeps a child waiting');
assert.equal(planTrailWalk(points, 2, 2, -1).at(0).pose, 'idle_1', 'tapping the current stop stays put');
console.log('PASS: trail walks follow stops, cycle frames, turn, redirect, and stay short.');
