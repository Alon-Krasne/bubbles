import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { companionRound, freePlayStages } from '../prototype/shared/companion-games.mjs';
import { applyJourneyOrder, createJourneyOrder } from '../prototype/shared/journey-order.mjs';
import { openReefRoute, setReefNextStage } from '../prototype/shared/reef-progress.mjs';
import { TRAIL_STAGES, REEF_JOURNEY_STAGES } from '../prototype/shared/trail-catalog.mjs';
import { VOCABULARY } from '../prototype/shared/vocabulary-catalog.mjs';
import { SHOP_ART_IDS } from '../prototype/shared/shop-art-ids.mjs';
import { readHostedActivityContext } from '../src/hostedActivity.ts';

const forest = applyJourneyOrder(TRAIL_STAGES, createJourneyOrder(TRAIL_STAGES));
const reef = applyJourneyOrder(REEF_JOURNEY_STAGES, createJourneyOrder(REEF_JOURNEY_STAGES));
for (const last of TRAIL_STAGES.slice(-7)) {
  const profile = { id: 'bridge', learningLanguage: 'he' };
  const stageOrder = TRAIL_STAGES.map(stage => stage.id);
  const index = stageOrder.indexOf(last.id);
  [stageOrder[index], stageOrder[stageOrder.length - 1]] = [stageOrder.at(-1), last.id];
  const saves = new Map([['forest-route-bridge-he', JSON.stringify({ progress: { [stageOrder.length]: 3 }, stageOrder })]]);
  const storage = { getItem: key => saves.get(key) ?? null, setItem: (key, value) => saves.set(key, value) };
  for (let attempt = 0; attempt < 20; attempt++) {
    if (attempt > 0) setReefNextStage(profile, { currentStage: 1, progress: {} }, storage);
    const route = openReefRoute(profile, storage);
    const first = applyJourneyOrder(REEF_JOURNEY_STAGES, route.stageOrder)[0];
    assert.notEqual(first.game, last.game, 'The first Reef game differs from the final Forest game');
    assert.deepEqual(openReefRoute(profile, storage), route);
  }
}
for (const stages of [forest, reef]) {
  assert.equal(stages.length, 42);
  for (const game of ['bubbles', 'hungry', 'painter', 'shop', 'memory', 'reveal', 'bridge']) {
    assert.equal(stages.filter(stage => stage.game === game).length, 6);
  }
  for (const stage of stages) {
    assert.notEqual(stage.game, 'house');
    assert.notEqual(stage.title, 'הבית הקסום');
    const menu = freePlayStages(stages, stage);
    assert.deepEqual(menu.map(s => s.game), ['bubbles', 'hungry', 'painter', 'shop', 'memory', 'reveal']);
    const hosted = stage.game === 'bridge' ? menu : [stage, ...menu];
    for (const item of hosted) {
      assert.equal(item.difficultyRank, stage.difficultyRank);
      const params = new URLSearchParams({
        host: 'world-map', activity: item.activity, level: item.level, stage: item.id,
        profile: 'test', profileName: 'Test', profileEmoji: '🫧', profileCharacter: 'dinosaur',
        profileLanguage: 'he', companion: 'adva', destination: item.id > TRAIL_STAGES.length ? 'reef' : 'forest',
      });
      if (menu.includes(item)) params.set('mode', 'free');
      globalThis.window = { location: { search: '?' + params } };
      assert.equal(readHostedActivityContext().activityId, item.activity);
      if (item.game === 'hungry' || item.game === 'bubbles') {
        params.set('companion', 'missing');
        window.location.search = '?' + params;
        assert.throws(readHostedActivityContext, /Invalid companion/);
      }
    }
  }
}
for (const activity of ['bubble-pop', 'hungry-companion']) {
  for (const language of ['en', 'he']) {
    for (let rank = 1; rank <= 8; rank++) {
      const { round, state } = companionRound(activity, rank, language, null);
      const replay = companionRound(activity, rank, language, state);
      assert.equal(new Set([...round, ...replay.round].map(item => item.target)).size, 10,
        `${activity} ${language} rank ${rank} should give two fresh rounds`);
      assert.equal(new Set(round.map(item => item.target)).size, 5);
      for (const { ids, target } of round) {
        assert.equal(ids.length, rank <= 2 ? 3 : rank <= 4 ? 4 : 5);
        assert.equal(new Set(ids).size, ids.length);
        assert.ok(ids.includes(target));
        for (const id of ids) {
          assert.ok(SHOP_ART_IDS.includes(id));
          assert.ok(existsSync(new URL(`../src/assets/audio/vocabulary/${language}/words/${id}.mp3`, import.meta.url)));
          if (activity === 'hungry-companion') assert.equal(VOCABULARY.find(w => w.id === id).category, 'food');
        }
      }
    }
  }
}
console.log('PASS: 84 journey stops, all Free Play launches, both languages and eight ranks.');
