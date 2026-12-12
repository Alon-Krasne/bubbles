import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createForestProgress } from '../prototype/shared/destinations.mjs';
import { TRAIL_STAGES } from '../prototype/shared/trail-catalog.mjs';
import { VOCABULARY } from '../prototype/shared/vocabulary-catalog.mjs';

const id = 'picnic-' + Date.now();
const browser = (...args) => execFileSync('agent-browser', ['--session', id, ...args], { encoding: 'utf8', timeout: 35000 });
const read = code => JSON.parse(browser('eval', code));
const wait = test => browser('wait', '--fn', test);
const frame = 'document.querySelector("#activity-frame").contentDocument';
const game = code => read(`(() => { const d = ${frame}; ${code} })()`);
const routeKey = 'forest-route-' + id + '-en';
const saved = () => read(`JSON.parse(bubblesSaveClient.getItem('${routeKey}'))`);
const enter = () => {
  browser('reload');
  browser('click', '.gate-profile-choice[data-profile="' + id + '"]');
  browser('wait', '.world-stage.is-current');
};
const play = selector => {
  browser('click', selector);
  browser('wait', '#activity-overlay.is-visible');
};

function complete(activity, { homeDuringFinale = false } = {}) {
  const hungry = activity === 'hungry';
  for (let turn = 0; turn < 5; turn++) {
    wait(`${frame}.querySelector('.friend-listen:not(:disabled)') !== null`);
    const word = game('return d.querySelector(".friend-listen strong").textContent');
    const target = VOCABULARY.find(w => w.english === word).id;
    const selector = '[data-item-id="' + target + '"]';
    if (turn === 1) {
      assert.ok(game('return d.activeElement.matches("[data-item-id]")'), 'Keep the keyboard on the choices');
      assert.equal(game('return d.querySelector(".friend-translation").offsetHeight'), 0, 'A hint applies to one word');
      assert.equal(game('return d.querySelector(".friend-hint").getAttribute("aria-pressed")'), 'false');
    }
    if (turn === 0) {
      assert.equal(game(`return d.querySelector('${selector}').getAttribute('aria-label')`), word);
      assert.equal(game('return d.querySelector(".friend-translation").offsetHeight'), 0);
      game('d.querySelector(".friend-hint").click(); return true');
      assert.ok(game('return d.querySelector(".friend-translation").offsetHeight') > 0);
      assert.equal(game('return d.querySelector(".friend-translation").textContent'), VOCABULARY.find(w => w.id === target).hebrew);
      wait(`${frame}.querySelector('#recorded-speech')?.readyState >= 2`);
      assert.ok(game(`return d.querySelector('audio').src.includes('/${target}-')`));
      game(`d.querySelector('[data-item-id]:not(${selector})').click(); return true`);
      assert.equal(game('return d.querySelector(".friend-progress").textContent'), '0 / 5');
    }
    game(`const button = d.querySelector('${selector}'); button.focus(); button.click(); button.click(); return true`);
    assert.equal(game('return d.querySelector(".friend-progress").textContent'), (turn + 1) + ' / 5');
    if (hungry) assert.ok(game('return d.querySelector(".hungry-picnic").classList.contains("is-chewing")'));
    else assert.equal(game('return d.querySelectorAll(".pop-balloon").length'), turn + 1);
  }
  if (homeDuringFinale) {
    assert.equal(game('return d.querySelector(".friend-finish").open'), false);
    game('d.querySelector(".friend-back").click(); return true');
  } else {
    wait(`${frame}.querySelector('dialog[open]') !== null`);
    assert.equal(game('return d.querySelector(".friend-stars").textContent'), '★★★');
    game('d.querySelector(".friend-finish button").click(); return true');
  }
  wait('!document.querySelector("#activity-overlay").classList.contains("is-visible")');
}

function checkNarrowPicnic() {
  browser('set', 'viewport', '320', '568');
  browser('set', 'media', 'light', 'reduced-motion');
  const params = new URLSearchParams({
    host: 'world-map', activity: 'hungry-companion', level: 'reef-hungry-6', mode: 'free',
    stage: '72', destination: 'reef', companion: 'adva', profile: id, profileName: 'QA',
    profileLanguage: 'he', profileCharacter: 'dinosaur', profileEmoji: '🫧',
  });
  browser('open', 'http://127.0.0.1:8788/index.html?' + params);
  browser('wait', '.hungry-plate');
  assert.equal(read('document.querySelector(".friend-hint").offsetHeight'), 0);
  assert.equal(read('Boolean(document.querySelector("#recorded-speech")?.src)'), false, 'Hebrew prompt stays silent until tapped so the child reads first');
  browser('click', '.friend-listen');
  wait('document.querySelector("#recorded-speech")?.readyState >= 2');
  assert.match(read('document.querySelector("#recorded-speech").src'), /\.mp3$/);
  const plates = read(`[...document.querySelectorAll('.hungry-plate')].map(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return { x, y, width, height, word: button.getAttribute('aria-label') };
  })`);
  assert.equal(plates.length, 5);
  for (const p of plates) {
    assert.ok(p.x >= 0 && p.x + p.width <= 320 && p.y >= 0 && p.y + p.height <= 568);
    assert.ok(p.width >= 44 && p.height >= 44);
  }
  const word = read('document.querySelector(".friend-listen strong").textContent');
  const plate = plates.find(p => p.word === word);
  const mouth = read('document.querySelector(".hungry-mouth").getBoundingClientRect().toJSON()');
  const move = rect => browser('mouse', 'move', String(Math.round(rect.x + rect.width / 2)), String(Math.round(rect.y + rect.height / 2)));
  move(plate);
  browser('mouse', 'down');
  move(mouth);
  browser('mouse', 'up');
  assert.equal(read('document.querySelector(".friend-progress").textContent'), '1 / 5');
  assert.equal(read('document.querySelector(".friend-scene").getAnimations({subtree:true}).length'), 0);
  browser('wait', '.friend-listen:not(:disabled)');
  const next = read(`[...document.querySelectorAll('.hungry-plate')].find(b => b.ariaLabel === document.querySelector('.friend-listen strong').textContent).getBoundingClientRect().toJSON()`);
  move(next);
  browser('mouse', 'down');
  move({ ...next, x: next.x + 12 });
  browser('mouse', 'up');
  assert.equal(read('document.querySelector(".friend-progress").textContent'), '2 / 5', 'A drifting tap still feeds the friend');
}

try {
  browser('set', 'viewport', '390', '844');
  browser('open', 'http://127.0.0.1:8788/');
  browser('wait', '.gate-profile-choice');
  const route = createForestProgress('zohar');
  route.currentStage = 2;
  route.progress = {1: 2};
  route.seenVideos = route.unlockedVideos;
  route.stageOrder = TRAIL_STAGES.map(stage => stage.id);
  // Place Bubble Pop at stage 2 and Hungry Companion at stage 3 to exercise both on the route.
  [route.stageOrder[1], route.stageOrder[2]] = [3, 6];
  [route.stageOrder[5]] = [2];
  read(`(async () => {
    const saves = window.bubblesSaveClient;
    const key = 'bubble_world_map_profiles_v1';
    const profiles = JSON.parse(saves.getItem(key));
    profiles.push({id:'${id}',name:'QA',character:'puppy',learningLanguage:'en'});
    saves.setItem(key, JSON.stringify(profiles));
    saves.setItem('${routeKey}', JSON.stringify(${JSON.stringify(route)}));
    await saves.flush();
    return true;
  })()`);
  enter();
  assert.equal(read('document.querySelector(".world-stage.is-current").dataset.game'), 'bubbles');
  browser('click', '#free-play-button');
  assert.equal(read('document.querySelectorAll("#free-games button").length'), 6);
  read(`(() => {
    document.querySelector('#free-games [data-game=bubbles]').click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return true;
  })()`);
  assert.equal(read('document.querySelector("#launch-overlay").classList.contains("is-visible")'), false);
  browser('wait', '#free-play[open]');
  for (const [name, back] of [['painter','#painter-back'],['memory','#memory-back-btn'],['shop','#shop-level-list-btn'],['reveal','#reveal-back']]) {
    play('#free-games [data-game=' + name + ']');
    if (name === 'memory' || name === 'shop') {
      assert.doesNotMatch(game('return d.querySelector(".screen.active").innerText'), /שלב\s*\d+/);
    }
    if (name === 'reveal') {
      const gallery = () => read(`bubblesSaveClient.getItem('gallery-${id}')`);
      const before = gallery();
      assert.ok(game(`
        const hint = d.querySelector('#reveal-hint');
        for (let i = 0; i < 26 && !hint.disabled; i++) hint.click();
        return !d.querySelector('#reveal-next').hidden;
      `));
      assert.equal(gallery(), before, 'Practice must not unlock journey gallery pictures');
    }
    game(`d.querySelector('${back}').click(); return true`);
    browser('wait', '#free-play[open]');
  }
  play('#free-games [data-game=hungry]');
  assert.ok(game('return d.querySelector(".hungry-body img").src.endsWith("companion-zohar.webp")'));
  complete('hungry');
  browser('wait', '#free-play[open]');
  assert.deepEqual(saved(), route);
  play('#free-games [data-game=bubbles]');
  complete('bubbles');
  browser('wait', '#free-play[open]');
  assert.deepEqual(saved(), route);
  browser('click', '#free-close');
  play('#play-button');
  game('d.querySelector(".friend-back").click(); return true');
  wait('!document.querySelector("#activity-overlay").classList.contains("is-visible")');
  assert.deepEqual(saved(), route);
  play('#play-button');
  complete('bubbles', { homeDuringFinale: true });
  const won = { ...route, currentStage: 3, progress: {1: 2, 2: 3} };
  assert.deepEqual(saved(), won, 'Home at 5/5 must keep the win');
  browser('wait', '.world-stage.is-current.is-selected[data-stage="3"]');
  assert.equal(read('document.querySelector(".world-stage.is-current").dataset.game'), 'hungry');
  play('#play-button');
  complete('hungry');
  const wonBoth = { ...route, currentStage: 4, progress: {1: 2, 2: 3, 3: 3} };
  assert.deepEqual(saved(), wonBoth, 'Hungry Companion advances the journey route too');
  browser('wait', '.world-stage.is-current.is-selected[data-stage="4"]');
  browser('click', '.world-stage[data-stage="2"]');
  play('#play-button');
  complete('bubbles');
  read('bubblesSaveClient.flush().then(()=>true)');
  enter();
  assert.deepEqual(saved(), wonBoth);
  checkNarrowPicnic();
  assert.equal(browser('errors').trim(), '');
  console.log('PASS: six games, both companion finales, no Free Play or exit progress, saved stars and order after reload.');
} finally {
  browser('close');
}
