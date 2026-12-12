import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const browser = (...args) => execFileSync('agent-browser', ['--session', 'reveal-check', ...args], { encoding: 'utf8' });
const read = code => JSON.parse(browser('eval', code));
const state = () => read('JSON.parse(window.render_game_to_text())');
const enabledKeys = '#reveal-keyboard button[data-letter]:enabled';
const visibleLetters = () => read(`[...document.querySelectorAll('${enabledKeys}')]
  .filter(button => button.checkVisibility()).map(button => button.textContent)`);
const tapLetter = letter => browser('click', `${enabledKeys}[data-letter="${letter}"]`);

function checkFreshGame() {
  browser('wait', enabledKeys);
  browser('wait', '--fn', 'document.querySelector("#recorded-speech")?.readyState >= 2');
  const current = state();
  const starters = current.letters.length >= 5 ? 2 : current.letters.length >= 3 ? 1 : 0;
  assert.equal(current.round, 0);
  assert.equal(current.mistakes, 0);
  assert.equal(current.hints, 0);
  assert.equal(current.guesses.length, Math.min(starters, new Set(current.letters).size - 1));
  assert.ok(current.guesses.every(letter => current.letters.includes(letter)), 'Only starter letters are revealed');
  assert.equal(current.complete, false);
  return current;
}

function offeredAnswer(current, letters) {
  const answers = letters.filter(letter => current.letters.includes(letter) && !current.guesses.includes(letter));
  assert.equal(answers.length, 1, 'Each turn offers one missing letter');
  return answers[0];
}

try {
  for (const language of ['en', 'he']) {
    const params = new URLSearchParams({
      host: 'world-map', activity: 'magic-reveal', level: 'trail-reveal-1', stage: '4',
      profile: 'reveal-check-' + language, profileName: 'Test', profileEmoji: '🌸',
      profileCharacter: 'princess', profileLanguage: language, destination: 'forest',
    });
    browser('open', 'http://127.0.0.1:8788/index.html?' + params);
    const initial = checkFreshGame();
    const wrong = visibleLetters().find(letter => !initial.letters.includes(letter));
    assert.ok(wrong, 'The keyboard offers a distractor');
    tapLetter(wrong);
    const missed = state();
    assert.equal(missed.tiles, initial.tiles);
    assert.equal(missed.mistakes, 1);
    assert.ok(!visibleLetters().includes(wrong));

    const hint = offeredAnswer(missed, visibleLetters());
    browser('click', '#reveal-hint');
    const helped = state();
    assert.equal(helped.hints, 1);
    assert.equal(helped.guesses.at(-1), hint);
    assert.ok(helped.revealed > initial.revealed);

    browser('reload');
    checkFreshGame();
    read(`(() => {
      window.results = [];
      window.addEventListener('message', event => {
        if (event.data?.type === 'bubbles.activity.complete') window.results.push(event.data);
      });
      return true;
    })()`);

    for (let round = 0; round < 3; round++) {
      let current = state();
      assert.equal(current.round, round);
      assert.equal(current.complete, false);
      while (!current.complete) {
        tapLetter(offeredAnswer(current, visibleLetters()));
        const next = state();
        assert.ok(next.revealed > current.revealed, 'A correct tap reveals at least one letter');
        current = next;
      }
      assert.equal(read('document.querySelectorAll(".reveal-curtain .revealed").length'), 12);
      assert.equal(read('document.querySelector("#reveal-image").naturalWidth > 0'), true);
      assert.equal(read('window.results.length'), 0);
      browser('click', '#reveal-next');
    }

    browser('wait', '--fn', 'window.results.length > 0');
    const results = read('window.results');
    assert.equal(results.length, 1);
    assert.equal(results[0].stageId, 4);
    assert.equal(results[0].stars, 3);
    console.log(`PASS ${language}: audio, wrong guess, visible hint, reload, three pictures and one three-star completion.`);
  }
} finally {
  browser('close');
}
