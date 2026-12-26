import assert from 'node:assert/strict';
import { FREE_PLAY_BRIDGES } from '../prototype/shared/bridge-levels.mjs';
import { upgradeRoute, upgradeSavedRoutes } from '../prototype/shared/bridge-route-upgrade.mjs';
import { applyJourneyOrder, createJourneyOrder } from '../prototype/shared/journey-order.mjs';
import { REEF_CONTENT_VERSION, TRAIL_CONTENT_VERSION } from '../prototype/shared/track-progress.mjs';
import { REEF_JOURNEY_STAGES, TRAIL_STAGES, getGameLevel } from '../prototype/shared/trail-catalog.mjs';

const seeded = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const total = planks => planks.reduce((sum, plank) => sum + plank, 0);

function solutions({ width, pieces, planks, initial }) {
  const choose = (from, count) => count === 0 ? [[]]
    : from.flatMap((plank, i) => choose(from.slice(i + 1), count - 1).map(rest => [plank, ...rest]));
  return choose(planks, pieces).filter(set => total(set) === width && initial.every(plank => set.includes(plank)));
}

const journey = [...TRAIL_STAGES, ...REEF_JOURNEY_STAGES];
const bridgeStops = journey.filter(stage => stage.game === 'bridge');
assert.deepEqual(bridgeStops.map(stage => stage.chapterIndex), Array.from({ length: 12 }, (_, i) => i), 'one bridge stop per chapter');

const rounds = bridgeStops.map(stage => getGameLevel('bridge', stage.level).crossings);
assert.ok(rounds.every(round => round.length === 3));
for (const crossing of [...rounds.flat(), ...FREE_PLAY_BRIDGES]) {
  assert.equal(new Set(crossing.planks).size, crossing.planks.length, `${crossing.width}: planks must differ`);
  assert.ok(crossing.initial.every(plank => crossing.planks.includes(plank)));
  assert.ok(solutions(crossing).length > 0, `a gap of ${crossing.width} must be solvable from its starting planks`);
}
const nondecreasing = values => values.every((value, i) => i === 0 || value >= values[i - 1]);
const widths = rounds.flat().map(crossing => crossing.width);
assert.ok(widths.every((width, i) => i === 0 || width > widths[i - 1]), 'all 36 sums must grow through the whole course');
assert.ok(nondecreasing(rounds.flat().map(crossing => crossing.pieces)), 'plank count must not drop');
assert.ok(nondecreasing(rounds.flat().map(crossing => crossing.planks.length)), 'the number of choices must not drop');

// Route saves from the six-game course: 36 stops per world, Forest ids 1-36 and Reef ids 37-72.
const sixGameChapters = [
  ['memory', 'shop', 'bubbles', 'reveal', 'painter', 'hungry'],
  ['reveal', 'hungry', 'memory', 'painter', 'bubbles', 'shop'],
  ['bubbles', 'memory', 'reveal', 'shop', 'painter', 'hungry'],
  ['reveal', 'hungry', 'memory', 'bubbles', 'painter', 'shop'],
  ['memory', 'shop', 'reveal', 'hungry', 'painter', 'bubbles'],
];
const sixGameRoute = (firstId, prefix, finale) => {
  const appearances = {};
  return [...sixGameChapters, finale].flatMap((games, chapterIndex) => games.map((game, i) => {
    appearances[game] = (appearances[game] ?? 0) + 1;
    return { id: firstId + chapterIndex * 6 + i, chapterIndex, game, level: `${prefix}-${game}-${appearances[game]}` };
  }));
};
const worlds = {
  forest: { before: sixGameRoute(1, 'trail', ['reveal', 'shop', 'memory', 'bubbles', 'hungry', 'painter']), after: TRAIL_STAGES, version: TRAIL_CONTENT_VERSION },
  reef: { before: sixGameRoute(37, 'reef', ['reveal', 'painter', 'hungry', 'memory', 'shop', 'bubbles']), after: REEF_JOURNEY_STAGES, version: REEF_CONTENT_VERSION },
};

for (const [world, { before, after, version }] of Object.entries(worlds)) {
  for (let currentStage = 1; currentStage <= 36; currentStage++) {
    for (const finished of currentStage === 36 ? [false, true] : [false]) {
      const stageOrder = createJourneyOrder(before, seeded(currentStage));
      const progress = Object.fromEntries(Array.from({ length: finished ? 36 : currentStage - 1 }, (_, i) => [i + 1, 1 + i % 3]));
      const stories = ['story-a', 'story-b'];
      const saved = { currentStage, progress, stageOrder, character: 'adva', unlockedVideos: stories, seenVideos: ['story-a'], contentVersion: version - 1 };
      const upgraded = upgradeRoute(world, saved);
      const played = stageOrder.map(id => before.find(stage => stage.id === id).level);
      const stops = applyJourneyOrder(after, upgraded.stageOrder);
      assert.equal(stops[upgraded.currentStage - 1].level, played[currentStage - 1], `${world} ${currentStage}: the next game stays the same`);
      assert.deepEqual(stops.filter(stop => stop.game !== 'bridge').map(stop => stop.level), played, 'every other game keeps its order');
      const starsByLevel = new Map(stops.map((stop, i) => [stop.level, upgraded.progress[i + 1]]));
      played.forEach((level, i) => assert.equal(starsByLevel.get(level), progress[i + 1], `${level} keeps its stars`));
      stops.forEach((stop, i) => {
        if (stop.game !== 'bridge') return;
        assert.equal(upgraded.progress[i + 1], undefined, 'bridges start without stars');
        const passed = stop.chapterIndex % 6 < Math.floor((currentStage - 1) / 6);
        if (passed) assert.ok(i + 1 < upgraded.currentStage, 'a bridge in a past chapter is open');
      });
      assert.equal(Boolean(upgraded.progress[42]), finished, 'only a finished world stays finished');
      assert.deepEqual(upgraded.unlockedVideos, stories);
      assert.deepEqual(upgraded.seenVideos, ['story-a']);
      assert.equal(upgraded.character, 'adva');
      assert.equal(upgradeRoute(world, upgraded), upgraded, 'an upgraded route is left alone');
    }
  }
}

const saves = new Map(Object.entries({
  'route-kid': { currentStage: 20, progress: { 1: 3 } },
  'route-new-kid': { currentStage: 6, progress: { 1: 3 } },
  'forest-route-kid-en': { currentStage: 8, progress: { 7: 2 }, contentVersion: 2 },
  'reef-route-kid-he': { currentStage: 2, progress: { 1: 3 }, contentVersion: 1 },
  'forest-kid-en-other': { currentStage: 8 },
}).map(([key, value]) => [key, JSON.stringify(value)]));
const storage = { keys: () => [...saves.keys()], getItem: key => saves.get(key), setItem: (key, value) => saves.set(key, value) };
upgradeSavedRoutes(storage);
const read = key => JSON.parse(saves.get(key));
assert.equal(read('route-kid').currentStage, 23);
assert.equal(read('route-new-kid').currentStage, 1, 'the retired 15-stop trail still restarts');
assert.deepEqual(read('forest-route-kid-en').progress, { 8: 2 });
assert.equal(read('forest-route-kid-en').currentStage, 9);
assert.equal(read('reef-route-kid-he').currentStage, 2);
assert.deepEqual(read('forest-kid-en-other'), { currentStage: 8 });
for (const key of ['route-kid', 'route-new-kid', 'forest-route-kid-en']) applyJourneyOrder(TRAIL_STAGES, read(key).stageOrder);
applyJourneyOrder(REEF_JOURNEY_STAGES, read('reef-route-kid-he').stageOrder);
const settled = new Map(saves);
upgradeSavedRoutes(storage);
assert.deepEqual(saves, settled);
console.log('PASS: 12 bridge stops with 36 rising, solvable sums, and six-game saves keep their place, games, stars and stories.');
