// Plans a walk between trail stops. The route is one smooth curve through every
// stop, and `position` runs along it: 3 is stop 3, 3.4 is part of the way to
// stop 4, so a new tap can redirect a walk already under way.
const WALK_CYCLE = ['walk_1', 'walk_2', 'walk_3', 'walk_2'];
const PIXELS_PER_SECOND = 95;
const LONGEST_WALK_MS = 3000;
const EASE_MS = 260;
// The legs move with the ground covered, but never faster than the eye can follow.
const STEP_PIXELS = 12;
const FASTEST_STEP_MS = 85;
const SAMPLES_PER_STOP = 16;
// On stretches steeper than this the character keeps facing the same way.
const TURN_SLOPE = 0.35;

export function pointOnTrail(points, position) {
  const index = Math.min(Math.floor(position), points.length - 2);
  const t = position - index;
  const [before, start, end, after] = [index - 1, index, index + 1, index + 2]
    .map(stop => points[Math.max(0, Math.min(stop, points.length - 1))]);
  const along = axis => 0.5 * (2 * start[axis]
    + (end[axis] - before[axis]) * t
    + (2 * before[axis] - 5 * start[axis] + 4 * end[axis] - after[axis]) * t ** 2
    + (3 * start[axis] - before[axis] - 3 * end[axis] + after[axis]) * t ** 3);
  return { x: along('x'), y: along('y') };
}

export function planTrailWalk(points, from, to, facing, { alreadyMoving = false } = {}) {
  const count = Math.max(1, Math.ceil(Math.abs(to - from) * SAMPLES_PER_STOP));
  let point = pointOnTrail(points, from);
  const route = [{ position: from, distance: 0, facing }];
  for (let index = 1; index <= count; index += 1) {
    const position = index === count ? to : from + (to - from) * (index / count);
    const next = pointOnTrail(points, position);
    const length = Math.hypot(next.x - point.x, next.y - point.y);
    if (Math.abs(next.x - point.x) > length * TURN_SLOPE) facing = next.x > point.x ? 1 : -1;
    route.push({ position, distance: route.at(-1).distance + length, facing });
    point = next;
  }
  const distance = route.at(-1).distance;
  const walkMs = (distance / PIXELS_PER_SECOND) * 1000;
  // A walk too short for the full easing spends all of its ground on it.
  const easeOut = Math.min(EASE_MS, alreadyMoving ? walkMs * 2 : walkMs);
  const easeIn = alreadyMoving ? 0 : easeOut;
  const easing = (easeIn + easeOut) / 2;
  const duration = Math.min(walkMs + easing, LONGEST_WALK_MS);
  const speed = distance / (duration - easing);
  const stepLength = Math.max(STEP_PIXELS, speed * FASTEST_STEP_MS);

  const distanceAt = (elapsed) => {
    if (elapsed < easeIn) return speed * elapsed ** 2 / (2 * easeIn);
    const left = duration - elapsed;
    if (left < easeOut) return distance - speed * left ** 2 / (2 * easeOut);
    return speed * (elapsed - easeIn / 2);
  };
  return {
    duration,
    at(elapsed) {
      if (elapsed >= duration) return { position: to, facing, pose: 'idle_1' };
      const walked = distanceAt(elapsed);
      const end = Math.max(1, route.findIndex(sample => sample.distance >= walked));
      const [a, b] = [route[end - 1], route[end]];
      return {
        position: a.position + (b.position - a.position) * ((walked - a.distance) / (b.distance - a.distance)),
        facing: b.facing,
        pose: WALK_CYCLE[Math.floor(walked / stepLength) % WALK_CYCLE.length],
      };
    },
  };
}
