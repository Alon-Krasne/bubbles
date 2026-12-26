// Plans a walk between trail stops, the way a 90s overworld map does it.
// `points` are the stops in pixels. `from` may be fractional (3.4 is part of the
// way from stop 3 to stop 4) so a new tap can redirect a walk already under way.
const WALK_CYCLE = ['walk_1', 'walk_2', 'walk_3', 'walk_2'];
const FRAME_MS = 130;
const PIXELS_PER_SECOND = 95;
const LONGEST_WALK_MS = 3000;
// Steeper legs than this keep the current facing instead of flickering.
const TURN_PIXELS = 4;

export function pointOnTrail(points, position) {
  const index = Math.min(Math.floor(position), points.length - 1);
  const next = points[Math.min(index + 1, points.length - 1)];
  const share = position - index;
  return {
    x: points[index].x + (next.x - points[index].x) * share,
    y: points[index].y + (next.y - points[index].y) * share,
  };
}

export function planTrailWalk(points, from, to, facing) {
  const direction = Math.sign(to - from);
  const legs = [];
  let distance = 0;
  let start = from;
  while (start !== to) {
    const nextStop = direction > 0 ? Math.floor(start) + 1 : Math.ceil(start) - 1;
    const end = direction > 0 ? Math.min(nextStop, to) : Math.max(nextStop, to);
    const a = pointOnTrail(points, start);
    const b = pointOnTrail(points, end);
    if (Math.abs(b.x - a.x) > TURN_PIXELS) facing = b.x > a.x ? 1 : -1;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    legs.push({ start, end, length, before: distance, facing });
    distance += length;
    start = end;
  }
  const duration = Math.min((distance / PIXELS_PER_SECOND) * 1000, LONGEST_WALK_MS);
  return {
    duration,
    at(elapsed) {
      if (elapsed >= duration) return { position: to, facing, pose: 'idle_1' };
      const walked = distance * (elapsed / duration);
      const leg = legs.findLast(candidate => candidate.before <= walked);
      return {
        position: leg.start + (leg.end - leg.start) * ((walked - leg.before) / leg.length),
        facing: leg.facing,
        pose: WALK_CYCLE[Math.floor(elapsed / FRAME_MS) % WALK_CYCLE.length],
      };
    },
  };
}
