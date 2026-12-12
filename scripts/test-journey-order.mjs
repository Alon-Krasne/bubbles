import assert from 'node:assert/strict';
import { REEF_JOURNEY_STAGES, TRAIL_STAGES } from '../prototype/shared/trail-catalog.mjs';
import { createJourneyOrder, applyJourneyOrder } from '../prototype/shared/journey-order.mjs';

const random = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

const ALL_GAMES = ['memory', 'shop', 'bubbles', 'hungry', 'reveal', 'painter'];

for (const [label, routeStages] of [['Forest', TRAIL_STAGES], ['Reef', REEF_JOURNEY_STAGES]]) {
  const orders = Array.from({ length: 100 }, (_, seed) => createJourneyOrder(routeStages, random(seed + 1)));
  assert.ok(new Set(orders.map(order => order.join(','))).size > 90, `${label}: different journeys should receive different orders`);

  for (const order of orders) {
    const stages = applyJourneyOrder(routeStages, order);
    assert.deepEqual(stages.map(stage => stage.id), routeStages.map(stage => stage.id));
    assert.equal(new Set(stages.map(stage => stage.level)).size, routeStages.length, 'each challenge plays exactly once');
    assert.ok(stages.every((stage, index) => stage.chapter === routeStages[index].chapter), 'chapter content stays in its chapter');
    assert.ok(stages.every((stage, index) => stage.x === routeStages[index].x && stage.y === routeStages[index].y), 'map positions stay put');
    assert.ok(stages.every((stage, index) => index < 1 || stage.game !== stages[index - 1].game), `${label}: no consecutive stages of the same game`);
    for (const game of ALL_GAMES) {
      const matching = stages.filter(stage => stage.game === game);
      assert.equal(matching.length, 6, `${label}: ${game} appears 6 times`);
      const ranks = matching.map(stage => stage.difficultyRank);
      assert.ok(ranks.every((rank, index) => index === 0 || rank >= ranks[index - 1]), `${label} ${game} difficulty must not drop`);
    }
    assert.deepEqual(applyJourneyOrder(routeStages, order), stages, 'saved order must restore exactly');
  }
  assert.throws(() => applyJourneyOrder(routeStages, orders[0].slice(1)), /Invalid journey order/);
}
console.log('PASS: 100 varied Forest and Reef journeys keep equal 6-game chapters, rising difficulty, and zero back-to-back repeats.');

// Orders already saved by earlier routes stay valid; no progress reset.
const previousGames = [
  'memory','shop','house','reveal','memory','shop',
  'house','reveal','memory','reveal','house','shop',
  'memory','memory','reveal','shop','shop','house',
  'reveal','reveal','memory','house','house','shop',
  'shop','memory','reveal','house','memory','house',
  'reveal','shop','memory','house','shop','reveal',
];
const previousStages = TRAIL_STAGES.map((stage, index) => ({...stage, game: previousGames[index]}));
for (let seed=1; seed<=100; seed++) {
  const savedOrder = createJourneyOrder(previousStages, random(seed));
  const restored = applyJourneyOrder(TRAIL_STAGES, savedOrder);
  assert.deepEqual(restored.map(stage => stage.sourceStageId), savedOrder);
  for (const game of ALL_GAMES) assert.equal(restored.filter(stage => stage.game === game).length, 6);
}
console.log('PASS: 100 existing saved journey orders remain usable with all 6 games without resetting progress.');
