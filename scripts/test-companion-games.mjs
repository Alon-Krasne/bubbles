import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { companionRound, freePlayStages, playableStage } from '../prototype/shared/companion-games.mjs';
import { applyJourneyOrder, createJourneyOrder } from '../prototype/shared/journey-order.mjs';
import { TRAIL_STAGES, REEF_JOURNEY_STAGES } from '../prototype/shared/trail-catalog.mjs';
import { VOCABULARY } from '../prototype/shared/vocabulary-catalog.mjs';
import { SHOP_ART_IDS } from '../prototype/shared/shop-art-ids.mjs';
import { readHostedActivityContext } from '../src/hostedActivity.ts';

const forest = applyJourneyOrder(TRAIL_STAGES, createJourneyOrder(TRAIL_STAGES));
for (const route of [forest, REEF_JOURNEY_STAGES]) {
  const stages = route.map(playableStage);
  assert.equal(stages.length, 36);
  assert.equal(stages.filter(stage => stage.game === 'bubbles').length, 8);
  for (const [index, stage] of stages.entries()) {
    assert.equal(stage.id, route[index].id);
    assert.equal(stage.difficultyRank, route[index].difficultyRank);
    assert.notEqual(stage.game, 'house');
    assert.notEqual(stage.title, 'הבית הקסום');
    if (route[index].game !== 'house') assert.equal(stage, route[index]);
    const menu = freePlayStages(stages, stage);
    assert.deepEqual(menu.map(s => s.game), ['bubbles', 'hungry', 'painter', 'shop', 'memory', 'reveal']);
    for (const item of [stage, ...menu]) {
      assert.equal(item.difficultyRank, stage.difficultyRank);
      const params = new URLSearchParams({
        host: 'world-map', activity: item.activity, level: item.level, stage: item.id,
        profile: 'test', profileName: 'Test', profileEmoji: '🫧', profileCharacter: 'dinosaur',
        profileLanguage: 'he', companion: 'adva', destination: item.id > 36 ? 'reef' : 'forest',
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
console.log('PASS: 72 journey stops, all Free Play launches, both languages and eight ranks.');
