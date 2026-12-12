import { SHOP_ART_IDS } from './shop-art-ids.mjs';
import { VOCABULARY } from './vocabulary-catalog.mjs';
import { drawVocabularyRound } from './vocabulary-deck.mjs';
import { getVocabularyPool } from './vocabulary-progression.mjs';

export function freePlayStages(stages, current) {
  const byDistance = stages.filter(slot => slot.difficultyRank === current.difficultyRank)
    .sort((a, b) => Math.abs(a.id - current.id) - Math.abs(b.id - current.id));
  return ['bubbles', 'hungry', 'painter', 'shop', 'memory', 'reveal']
    .map(game => byDistance.find(slot => slot.game === game));
}

export const ROUND_LENGTH = 5;
const illustrated = VOCABULARY.filter(word => SHOP_ART_IDS.includes(word.id));

export function companionRound(activity, rank, language, state) {
  const pool = illustrated.filter(word => activity === 'bubble-pop' || word.category === 'food').map(word => word.id);
  const targets = getVocabularyPool({ pool, rank, language, activity: activity === 'bubble-pop' ? 'shop' : 'picnic' });
  const choices = getVocabularyPool({ pool, rank, language, activity: 'shop-shelf' });
  const draw = (items, count) => drawVocabularyRound({ pool: items, count, state: null }).selection;
  const size = rank <= 2 ? 3 : rank <= 4 ? 4 : 5;
  const deck = drawVocabularyRound({ pool: targets, count: ROUND_LENGTH, state });
  const round = deck.selection.map(target => {
    const distractors = draw(choices.filter(id => id !== target), size - 1);
    return { target, ids: draw([target, ...distractors], size) };
  });
  return { round, state: deck.state };
}
