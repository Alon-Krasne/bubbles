import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createForestProgress } from '../prototype/shared/destinations.mjs';

const id = 'bridge-' + Date.now();
const browser = (...args) => execFileSync('agent-browser', ['--session', id, ...args], { encoding: 'utf8', timeout: 35000 });
const read = code => JSON.parse(browser('eval', code));
const click = selector => browser('click', selector);
const choose = length => click(`.bridge-tray [data-length="${length}"]`);
const waitFor = code => browser('wait', '--fn', code);
const enter = () => click('#free-play [data-game="bridge"]');
const equation = () => browser('get', 'text', '.bridge-equation').trim();
const routeKey = 'forest-route-' + id + '-he';
const saved = () => read(`JSON.parse(bubblesSaveClient.getItem('${routeKey}'))`);
const route = createForestProgress('adva');
route.seenVideos = route.unlockedVideos;

function dragPlank(length, target) {
  const move = selector => {
    const {x, y, width, height} = read(`document.querySelector('${selector}').getBoundingClientRect().toJSON()`);
    browser('mouse', 'move', String(Math.round(x + width / 2)), String(Math.round(y + height / 2)));
  };
  move(`.bridge-tray [data-length="${length}"]`);
  browser('mouse', 'down');
  move(target);
  browser('mouse', 'up');
}

try {
  browser('set', 'viewport', '320', '568');
  browser('open', 'http://127.0.0.1:8788/');
  browser('wait', '.gate-profile-choice');
  read(`(async () => {
    const saves = window.bubblesSaveClient;
    const key = 'bubble_world_map_profiles_v1';
    const profiles = JSON.parse(saves.getItem(key));
    profiles.push({id:'${id}',name:'QA',character:'puppy',learningLanguage:'he'});
    saves.setItem(key, JSON.stringify(profiles));
    saves.setItem('${routeKey}', JSON.stringify(${JSON.stringify(route)}));
    await saves.flush();
    return true;
  })()`);
  browser('reload');
  click(`.gate-profile-choice[data-profile="${id}"]`);
  click('#free-play-button');
  assert.equal(read('document.querySelectorAll("#free-play [data-game]").length'), 7);
  assert.ok(read('document.querySelector("#free-play [data-game=bridge]").getBoundingClientRect().bottom <= innerHeight'));
  enter();
  assert.equal(equation(), '2 + ? = 6');
  assert.ok(read(`[...document.querySelectorAll('.bridge-tray button, .bridge-back, .bridge-undo')].every(b => {
    const r = b.getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.width >= 44 && r.height >= 44;
  })`));
  choose(5);
  assert.equal(equation(), '2 + ? = 6');
  assert.match(browser('get', 'text', '#magic-bridge [role=status]'), /ארוך/);
  choose(4);
  click('.bridge-back');
  browser('wait', '#free-play[open]');
  assert.deepEqual(saved(), route);
  enter();
  assert.equal(equation(), '2 + ? = 6');
  dragPlank(4, '.bridge-span');
  waitFor('document.querySelector(".bridge-equation").textContent === "8 − 5 = 3"');
  assert.equal(read('document.querySelectorAll(".bridge-tray button").length'), 0, 'the example plays before the choices appear');
  waitFor('document.querySelector(".bridge-equation").textContent === "10 − ? = 4"');
  assert.equal(read('document.querySelectorAll(".bridge-counter .lit").length'), 1);
  assert.match(read('document.activeElement.className'), /bridge-choice/, 'keyboard focus moves to the new choices');
  choose(4);
  assert.equal(equation(), '10 − 4 = 6');
  assert.match(browser('get', 'text', '#magic-bridge [role=status]'), /נשארו 6.*ארוך/);
  dragPlank(6, '.bridge-bench');
  assert.equal(equation(), '10 − 6 = 4');
  waitFor('document.querySelector(".bridge-equation").textContent === "? + ? + ? = 10"');
  assert.equal(read('document.querySelectorAll(".bridge-goal .lit").length'), 2);
  choose(2);
  choose(5);
  click('.bridge-undo');
  assert.equal(equation(), '2 + ? + ? = 10');
  choose(4);
  for (const length of [3, 5]) {
    choose(length);
    assert.match(browser('get', 'text', '#magic-bridge [role=status]'), /להחליף/);
    assert.equal(equation(), '2 + 4 + ? = 10');
  }
  click('.bridge-span button[data-length="4"]:enabled');
  choose(3);
  choose(5);
  browser('wait', '.bridge-replay');
  assert.equal(read('document.querySelectorAll(".bridge-reward .star").length'), 3);
  click('.bridge-replay');
  assert.equal(equation(), '2 + ? = 6');
  assert.equal(read('document.querySelectorAll("#magic-bridge .lit").length'), 0);
  browser('set', 'media', 'light', 'reduced-motion');
  browser('set', 'viewport', '844', '390');
  choose(4);
  waitFor('document.querySelector(".bridge-equation").textContent === "10 − ? = 4"');
  choose(7);
  assert.match(browser('get', 'text', '#magic-bridge [role=status]'), /נשארו 3.*קצר/);
  choose(6);
  waitFor('document.querySelector(".bridge-equation").textContent === "? + ? + ? = 10"');
  choose(5);
  choose(3);
  choose(2);
  browser('wait', '.bridge-more');
  click('.bridge-more');
  waitFor('!document.querySelector("#magic-bridge")');
  assert.deepEqual(saved(), route);
  enter();
  browser('press', 'Escape');
  waitFor('!document.querySelector("#magic-bridge")');
  assert.equal(read('document.activeElement.dataset.game'), 'bridge');
  assert.deepEqual(saved(), route);
  assert.equal(browser('errors').trim(), '');
  console.log('Magic Bridge passed all crossings, retries, early exit, replay and save isolation.');
} finally {
  browser('close');
}
