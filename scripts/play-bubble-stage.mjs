import assert from 'node:assert/strict';
import { VOCABULARY } from '../prototype/shared/vocabulary-catalog.mjs';

export function playBubbleStage(browser, language, turns = 5) {
  const frame = 'document.querySelector("#activity-frame").contentDocument';
  const read = code => JSON.parse(browser('eval', `(() => { const d = ${frame}; ${code} })()`));
  const wait = selector => browser('wait', '--fn', `${frame}.querySelector('${selector}') !== null`);
  for (let i = 0; i < turns; i++) {
    wait('.friend-listen:not(:disabled)');
    const prompt = read('const word = d.querySelector(".friend-listen strong"); return [word.lang, word.textContent]');
    assert.equal(prompt[0], language);
    const word = VOCABULARY.find(item => item[language === 'en' ? 'english' : 'hebrew'] === prompt[1]);
    assert.ok(word, 'The prompt must be in the selected language');
    const balloons = read(`d.querySelector('.pop-choice[data-item-id="${word.id}"]').click();
      return d.querySelectorAll('.pop-balloon').length`);
    assert.equal(balloons, i + 1);
  }
  if (turns < 5) {
    wait('.friend-listen:not(:disabled)');
    return;
  }
  wait('.friend-finish[open]');
  assert.equal(read('return d.querySelector(".friend-stars").textContent'), '★★★');
  read('d.querySelector(".friend-finish button").click(); return true');
}
