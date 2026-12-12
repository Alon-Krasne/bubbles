import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { PAINTER_WORD_IDS } from '../prototype/shared/painter-content.mjs';
import { TRAIL_STAGES } from '../prototype/shared/trail-catalog.mjs';
import { pictureReactions } from '../src/pictureReactions.mjs';

const browser = (...args) => execFileSync('agent-browser', ['--session', 'game-rewards', ...args], { encoding: 'utf8' });
const evaluate = code => JSON.parse(browser('eval', code));
const count = selector => evaluate(`document.querySelectorAll('${selector}').length`);
const open = (game, selector) => {
  const stage = TRAIL_STAGES.find(s => s.game === game);
  const params = new URLSearchParams({
    host: 'world-map', activity: stage.activity, level: stage.level, stage: String(stage.id),
    profile: 'rewards-' + Date.now(), profileName: 'Test', profileEmoji: '🫧',
    destination: 'forest', profileCharacter: 'dinosaur', profileLanguage: 'he',
  });
  browser('open', 'http://127.0.0.1:8788/index.html?' + params);
  browser('wait', selector);
};

function checkMemory(reduced) {
  open('memory', '.memory-card');
  assert.equal(count('.memory-flower'), 0);
  for (const matches of [1, 2]) {
    evaluate(`(() => {
      const cards = [...document.querySelectorAll('.memory-card:not(.is-matched)')];
      cards.filter(c => c.dataset.wordId === cards[0].dataset.wordId).forEach(c => c.click());
      return true;
    })()`);
    assert.equal(count('.memory-flower'), matches);
    assert.equal(evaluate('getComputedStyle(document.querySelector(".memory-flower")).animationName') !== 'none', !reduced);
  }
  assert.ok(evaluate(`[...document.querySelectorAll('.memory-flower')].every(flower =>
    flower.getBoundingClientRect().bottom <= document.querySelector('.memory-card').getBoundingClientRect().top + 1)`));
  browser('click', '#memory-new-garden-btn');
  assert.equal(count('.memory-flower'), 0);
}

function checkShop(reduced) {
  open('shop', '.shop-item-tile');
  const coins = '.shop-coin-pile > .shop-item-art';
  assert.equal(count(coins), 0);
  for (const earned of [1, 2]) {
    browser('wait', '#shop-order-replay-btn:not(:disabled)');
    const item = evaluate('JSON.parse(render_game_to_text()).targets[0].itemId');
    browser('click', `[data-item-id="${item}"]`);
    assert.equal(count(coins), earned);
    assert.equal(evaluate(`getComputedStyle(document.querySelector('${coins}')).animationName`) !== 'none', !reduced);
    assert.equal(evaluate('Number(document.querySelector("#shop-round-coins").textContent)'), earned);
  }
}

function checkReveal(reduced) {
  open('reveal', '#reveal-keyboard button');
  const trail = '.reveal-trail path';
  assert.equal(count(trail), 0);
  const before = count('.revealed');
  const offered = evaluate('[...document.querySelectorAll("#reveal-keyboard button")].map(button => button.textContent)');
  browser('click', '#reveal-hint');
  assert.ok(offered.includes(evaluate('JSON.parse(render_game_to_text()).guesses.at(-1)')), 'Hint uses a visible letter');
  assert.ok(count('.revealed') > before);
  assert.equal(count(trail), reduced ? 0 : 1);
  const length = evaluate('JSON.parse(render_game_to_text()).wordLength');
  for (let i = 1; i < length && evaluate('document.querySelector("#reveal-next").hidden'); i++) {
    browser('click', '#reveal-hint');
  }
  assert.equal(evaluate('document.querySelector("#reveal-next").hidden'), false);
  browser('click', '#reveal-next');
  assert.equal(count(trail), 0);
}

function checkPainter(reduced) {
  open('painter', '#paint-canvas');
  const result = evaluate(`(async () => {
    const state = () => JSON.parse(render_game_to_text());
    const canvas = document.querySelector('#paint-canvas');
    const rect = canvas.getBoundingClientRect();
    for (let stroke = 0; !state().wordComplete && stroke < 40; stroke++) {
      const path = document.querySelector('#svg-stroke-path');
      const length = path.getTotalLength();
      function trace(type, distance) {
        const point = path.getPointAtLength(distance);
        canvas.dispatchEvent(new PointerEvent(type, {
          pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0,
          clientX: rect.left + point.x * rect.width / 320, clientY: rect.top + point.y * rect.height / 320,
        }));
      }
      trace('pointerdown', 0);
      for (let d = 4; d < length; d += 4) trace('pointermove', d);
      trace('pointermove', length);
      trace('pointerup', length);
      if (state().inputLocked) await new Promise(resolve => setTimeout(resolve, 750));
    }
    const art = document.querySelector('#finished-picture');
    const reaction = document.querySelector('#picture-reaction');
    return {
      picture: art.naturalWidth > 0 && art.alt === state().word && art.src.endsWith('/' + state().wordId + '.webp'),
      visible: reaction.clientWidth > 0 && reaction.childElementCount > 0,
      moving: reaction.getAnimations({subtree:true}).length > 0,
      reachable: document.querySelector('#painter-finish').getBoundingClientRect().bottom <= innerHeight,
    };
  })()`);
  assert.deepEqual(result, { picture: true, visible: true, moving: !reduced, reachable: true });
}

assert.deepEqual(Object.keys(pictureReactions).sort(), [...PAINTER_WORD_IDS].sort());
try {
  for (const reduced of [false, true]) {
    browser('set', 'viewport', ...(reduced ? ['844', '390'] : ['390', '844']));
    browser('set', 'media', 'light', ...(reduced ? ['reduced-motion'] : []));
    checkMemory(reduced);
    checkShop(reduced);
    checkReveal(reduced);
    checkPainter(reduced);
    assert.equal(browser('errors').trim(), '');
    console.log('PASS: Memory flowers, Store coins, Reveal trail and Painter picture. Reduced motion:', reduced);
  }
} finally {
  browser('close');
}
