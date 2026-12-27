import assert from 'node:assert/strict';
import { planTrailWalk, pointOnTrail } from '../prototype/shared/trail-walk.mjs';
import { REEF_JOURNEY_STAGES, TRAIL_STAGES } from '../prototype/shared/trail-catalog.mjs';

const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual} vs ${expected}`);
const line = Array.from({ length: 36 }, (_, i) => ({ x: i * 95, y: 0 }));
const corner = [{ x: 0, y: 0 }, { x: 95, y: 0 }, { x: 95, y: 95 }, { x: 0, y: 95 }];

for (const [name, stages] of [['Forest', TRAIL_STAGES], ['Reef', REEF_JOURNEY_STAGES]]) {
  const stops = stages.map(({ x, y }) => ({ x: x * 15, y: y * 11.25 }));
  stops.forEach((stop, index) => {
    const point = pointOnTrail(stops, index);
    near(point.x, stop.x, `${name} stop ${index}`); near(point.y, stop.y, `${name} stop ${index}`);
  });
  for (let position = 0.05; position < stops.length - 1.05; position += 0.05) {
    const [a, b, c] = [position - 0.05, position, position + 0.05].map(at => pointOnTrail(stops, at));
    const turn = Math.atan2((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y));
    assert.ok(Math.abs(turn) < Math.PI / 9, `${name} has a sharp corner at ${position.toFixed(2)}: ${(turn * 57.3).toFixed(0)}°`);
  }
}

const step = planTrailWalk(line, 3, 4, 1);
const speeds = Array.from({ length: Math.floor(step.duration / 20) }, (_, i) => step.at((i + 1) * 20).position - step.at(i * 20).position);
assert.ok(speeds[0] < 0.005 && speeds.at(-1) < 0.005, 'eases away from one stop and into the next');
assert.ok(speeds.every(speed => speed > 0), 'never pauses or steps back on the way');
assert.deepEqual([...new Set(Array.from({ length: Math.floor(step.duration / 20) }, (_, i) => step.at(i * 20).pose))].sort(), ['walk_1', 'walk_2', 'walk_3']);
assert.deepEqual(step.at(step.duration), { position: 4, facing: 1, pose: 'idle_1' }, 'arrives standing on the stop');

const around = planTrailWalk(corner, 0, 3, 1);
assert.deepEqual([0.2, 0.5, 0.9].map(share => around.at(around.duration * share).facing), [1, 1, -1], 'turns with the trail and keeps facing on vertical stretches');
assert.equal(planTrailWalk(corner, 1, 0, 1).at(400).facing, -1);

const redirected = planTrailWalk(line, 4.5, 2, 1, { alreadyMoving: true });
assert.equal(redirected.at(0).position, 4.5, 'a new tap continues from where the character is');
assert.ok(4.5 - redirected.at(20).position > 0.015, 'and keeps its pace');
assert.equal(redirected.at(redirected.duration).position, 2);

for (const alreadyMoving of [false, true]) {
  for (const from of [3.7, 3.8, 3.9, 3.99, 3.999, 4.001, 4.01, 4.1, 4.2, 4.3]) {
    const name = `a short walk from ${from}${alreadyMoving ? ' while moving' : ''}`;
    const short = planTrailWalk(line, from, 4, 1, { alreadyMoving });
    const frames = Array.from({ length: 101 }, (_, i) => short.at(short.duration * (i / 100)));
    near(frames[0].position, from, `${name} starts where the character is`);
    assert.deepEqual(frames.at(-1), { position: 4, facing: from < 4 ? 1 : -1, pose: 'idle_1' }, `${name} arrives`);
    const left = frames.map(frame => Math.abs(4 - frame.position));
    assert.ok(left.every((gap, i) => i === 0 || gap < left[i - 1]), `${name} only ever gets closer`);
    assert.ok(frames.every(frame => (frame.position - 4) * (from - 4) >= 0), `${name} never overshoots`);
    assert.ok(frames.slice(0, -1).every(frame => /^walk_[123]$/.test(frame.pose)), `${name} always shows a walk frame`);
  }
}

assert.equal(planTrailWalk(line, 0, 35, 1).duration, 3000, 'crossing the map never keeps a child waiting');
assert.equal(planTrailWalk(line, 35, 35, -1).at(0).pose, 'idle_1', 'tapping the current stop stays put');
console.log('PASS: trail walks curve through every stop, ease, cycle frames, turn, redirect, and stay short.');
