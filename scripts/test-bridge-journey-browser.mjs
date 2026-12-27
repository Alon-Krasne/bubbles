// Run after npm run build, with scripts/serve-save-test.mjs running locally.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { REEF_CONTENT_VERSION, TRAIL_CONTENT_VERSION } from '../prototype/shared/track-progress.mjs';
import { REEF_JOURNEY_STAGES, TRAIL_STAGES, getGameLevel } from '../prototype/shared/trail-catalog.mjs';

const id = 'bridge-journey-' + Date.now();
const shots = process.env.BRIDGE_SHOTS;
const browser = (...args) => execFileSync('agent-browser', ['--session', id, ...args], { encoding: 'utf8', timeout: 35000 });
const read = code => JSON.parse(browser('eval', code));
const click = selector => browser('click', selector);
const waitFor = code => browser('wait', '--fn', code);
const saved = world => read(`JSON.parse(bubblesSaveClient.getItem('${world}-route-${id}-he'))`);
const shoot = name => { if (shots) browser('screenshot', `${shots}/${name}.png`); };
const threeStars = count => Object.fromEntries(Array.from({ length: count }, (_, i) => [i + 1, 3]));

// browser click scrolls the stop into the corner under the map header, so bring it to the middle and tap there.
function tapStop(id) {
  const { x, y, reachable } = read(`(() => {
    const stop = document.querySelector('.world-stage[data-stage="${id}"]');
    stop.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const box = stop.getBoundingClientRect();
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    return { x, y, reachable: stop.contains(document.elementFromPoint(x, y)) };
  })()`);
  assert.ok(reachable, `stop ${id} can be scrolled clear and tapped`);
  browser('mouse', 'move', String(x), String(y));
  browser('mouse', 'down');
  browser('mouse', 'up');
}

function openMap(routes) {
  read(`(async () => {
    const saves = window.bubblesSaveClient;
    const routes = ${JSON.stringify(routes)};
    for (const world of ['forest', 'reef']) {
      if (routes[world]) saves.setItem(world + '-route-${id}-he', JSON.stringify(routes[world]));
    }
    await saves.flush();
    return true;
  })()`);
  browser('reload');
  click(`.gate-profile-choice[data-profile="${id}"]`);
  browser('wait', '.world-stage.is-current');
}

function solve({ kind, from, width, pieces, planks, initial }) {
  if (kind === 'subtraction') return [from - width];
  const search = (chosen, rest) => {
    const total = chosen.reduce((sum, plank) => sum + plank, 0);
    if (chosen.length === pieces) return total === width ? chosen : null;
    for (const [i, plank] of rest.entries()) {
      const found = search([...chosen, plank], rest.slice(i + 1));
      if (found) return found;
    }
    return null;
  };
  return search(initial, planks.filter(plank => !initial.includes(plank))).slice(initial.length);
}

function missBothWays({ from, width, planks }, name) {
  if (shots) browser('wait', '300');
  shoot(`${name}-start`);
  for (const [plank, advice] of [
    [planks.find(length => from - length > width), /גדול יותר/],
    [planks.find(length => from - length < width), /קטן יותר/],
  ]) {
    click(`.bridge-tray [data-length="${plank}"]`);
    assert.equal(browser('get', 'text', '.bridge-equation').trim(), `${from} − ${plank} = ${from - plank}`, 'a miss shows what is really left');
    assert.match(browser('get', 'text', '#magic-bridge [role=status]'), advice);
    assert.equal(browser('get', 'text', '.bench-cover').trim(), String(plank), 'both planks stay on the bench');
    browser('wait', '300');
    assert.ok(read(`(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const [bench, cover, left] = ['.bridge-bench', '.bench-cover', '.bench-left'].map(box);
      const outline = box('.bridge-outline');
      const gap = document.querySelectorAll('.bridge-span')[1].getBoundingClientRect();
      const close = (a, b) => Math.abs(a - b) < 1.5;
      const choices = [...document.querySelectorAll('.bridge-tray button')].map(button => button.getBoundingClientRect());
      return bench.left >= 0 && close(cover.left, bench.left) && close(left.left, cover.right) && close(left.right, bench.right)
        && close(outline.left, left.left) && close(outline.right, gap.right)
        && close(bench.right, gap.right) && close(cover.width / ${plank}, gap.width / ${width})
        && choices.every(choice => choice.top >= bench.bottom);
    })()`), `${name}: the planks share the gap's scale, line up under it, and clear the choices`);
  }
  shoot(`${name}-miss`);
}

function playBridge(chapterIndex, name, { example = false } = {}) {
  const stage = [...TRAIL_STAGES, ...REEF_JOURNEY_STAGES].find(stop => stop.game === 'bridge' && stop.chapterIndex === chapterIndex);
  const { crossings } = getGameLevel('bridge', stage.level);
  click('#play-button');
  browser('wait', '#magic-bridge[open]');
  read(`(() => {
    const game = document.querySelector('#magic-bridge');
    window.sawExample = false;
    new MutationObserver(() => { if (game.dataset.phase === 'example') window.sawExample = true; }).observe(game, { attributeFilter: ['data-phase'] });
    return true;
  })()`);
  crossings.forEach((crossing, i) => {
    waitFor(`document.querySelector('#magic-bridge').dataset.phase === 'building' && document.querySelector('.bridge-equation').textContent.endsWith('= ${crossing.width}')`);
    assert.ok(read(`[...document.querySelectorAll('.bridge-tray button, .bridge-back, .bridge-undo')].filter(button => button.offsetParent).every(button => {
      const r = button.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && r.width >= 44 && r.height >= 44;
    })`), `${name} ${crossing.width}: controls fit and stay touch-sized`);
    if (i === 0) assert.ok(read(`(() => {
      const back = document.querySelector('.bridge-back').getBoundingClientRect();
      const nevet = document.querySelector('.nevet').getBoundingClientRect();
      return back.bottom <= nevet.top || back.right <= nevet.left;
    })()`), `${name}: the close button stays clear of Nevet`);
    if (crossing.kind === 'addition') assert.ok(read(`(() => {
      const gap = document.querySelectorAll('.bridge-span')[${i}].getBoundingClientRect();
      return [...document.querySelectorAll('.bridge-tray button')].every(button =>
        Math.abs(button.firstElementChild.getBoundingClientRect().width - gap.width * button.dataset.length / ${crossing.width}) < 1.5);
    })()`), `${name} ${crossing.width}: every plank in the tray is drawn at its true length`);
    if (crossing.kind === 'subtraction') {
      assert.equal(read('window.sawExample'), example, `${name}: the example plays only until a child has finished a subtraction bridge`);
      missBothWays(crossing, `${name}-${i + 1}`);
    }
    const [first, ...rest] = solve(crossing);
    click(`.bridge-tray [data-length="${first}"]`);
    if (rest.length && shots) browser('wait', '300');
    if (rest.length) shoot(`${name}-${i + 1}`);
    for (const plank of rest) click(`.bridge-tray [data-length="${plank}"]`);
  });
  waitFor("document.querySelector('#magic-bridge').dataset.phase === 'complete'");
  if (shots) browser('wait', '900');
  shoot(`${name}-reward`);
}

try {
  browser('set', 'viewport', '390', '844');
  browser('open', 'http://127.0.0.1:8788/');
  browser('wait', '.gate-profile-choice');
  read(`(async () => {
    const saves = window.bubblesSaveClient;
    const key = 'bubble_world_map_profiles_v1';
    const profiles = JSON.parse(saves.getItem(key));
    profiles.push({ id: '${id}', name: 'QA', character: 'puppy', learningLanguage: 'he' });
    saves.setItem(key, JSON.stringify(profiles));
    return true;
  })()`);

  // A child from the six-game course, seven stops in with mixed stars.
  const forestStories = ['forest-video-01', 'forest-video-02'];
  const stars = { 1: 3, 2: 2, 3: 1, 4: 3, 5: 2, 6: 3, 7: 1 };
  openMap({ forest: {
    currentStage: 8, progress: stars, stageOrder: Array.from({ length: 36 }, (_, i) => i + 1),
    character: 'nevet', unlockedVideos: forestStories, seenVideos: forestStories, contentVersion: 2,
  } });
  const movedStars = { 1: 3, 2: 2, 3: 1, 4: 3, 5: 2, 6: 3, 8: 1 };
  assert.deepEqual(saved('forest').progress, movedStars);
  assert.equal(read('document.querySelectorAll(".world-stage").length'), 42);
  assert.equal(read('document.querySelector(".world-stage.is-current").dataset.stage'), '9');
  assert.equal(read('document.querySelector(".world-stage.is-current").dataset.game'), 'hungry', 'the next game is the one they had');
  assert.equal(read('document.querySelector("[data-stage=\\"7\\"]").className'), 'world-stage is-future', 'the past bridge is open without stars');
  shoot('map-upgraded');

  click('.world-stage[data-stage="7"]');
  assert.equal(browser('get', 'text', '#panel-title').trim(), 'גשר הקסם');
  shoot('panel');
  click('#play-button');
  browser('wait', '#magic-bridge[open]');
  click('.bridge-back');
  waitFor('!document.querySelector("#magic-bridge")');
  assert.deepEqual(saved('forest').progress, movedStars, 'leaving early records nothing');
  playBridge(0, 'chapter-1');
  click('.bridge-continue');
  waitFor('!document.querySelector("#magic-bridge")');
  assert.deepEqual(saved('forest').progress, { ...movedStars, 7: 3 });
  assert.equal(saved('forest').currentStage, 9, 'an optional bridge does not move the child');

  browser('set', 'media', 'light', 'reduced-motion');

  // A bridge at the frontier opens the next stop. This child has not finished a subtraction bridge yet.
  const seen = Array.from({ length: 9 }, (_, i) => `forest-video-0${i + 1}`);
  const sourceOrder = TRAIL_STAGES.map(stage => stage.id);
  browser('set', 'viewport', '320', '568');
  openMap({ forest: {
    currentStage: 28, progress: { ...threeStars(27), 21: undefined }, stageOrder: sourceOrder, character: 'nevet',
    unlockedVideos: seen.slice(0, 5), seenVideos: seen.slice(0, 5), contentVersion: TRAIL_CONTENT_VERSION,
  } });
  playBridge(3, 'chapter-4', { example: true });
  browser('press', 'Escape');
  waitFor('document.querySelector("#traveller").dataset.stage === "29"');
  assert.equal(saved('forest').currentStage, 29, 'closing the finished game still counts');
  assert.equal(saved('forest').progress[28], 3);

  // The last Reef chapter has the largest sums.
  const reefStories = ['bridge-forest-reef', ...Array.from({ length: 8 }, (_, i) => `reef-video-0${i + 1}`)];
  const reefBridge = REEF_JOURNEY_STAGES.findLast(stage => stage.game === 'bridge').id - TRAIL_STAGES.length;
  browser('set', 'viewport', '1280', '720');
  openMap({
    forest: { currentStage: 42, progress: threeStars(42), stageOrder: sourceOrder, character: 'adva', unlockedVideos: seen, seenVideos: seen, contentVersion: TRAIL_CONTENT_VERSION },
    reef: { currentStage: reefBridge, progress: threeStars(reefBridge - 1), stageOrder: REEF_JOURNEY_STAGES.map(stage => stage.id), unlocked: true, unlockedVideos: reefStories, seenVideos: reefStories, contentVersion: REEF_CONTENT_VERSION },
  });
  shoot('map-reef');
  playBridge(11, 'chapter-12');
  click('.bridge-continue');
  waitFor(`document.querySelector("#traveller").dataset.stage === "${TRAIL_STAGES.length + reefBridge + 1}"`);
  assert.equal(saved('reef').progress[reefBridge], 3);
  waitFor('!document.querySelector("#launch-overlay").classList.contains("is-visible")');
  browser('set', 'viewport', '320', '568');
  tapStop(TRAIL_STAGES.length + reefBridge);
  playBridge(11, 'chapter-12-phone');
  click('.bridge-continue');
  waitFor('!document.querySelector("#magic-bridge")');
  waitFor('!document.querySelector("#launch-overlay").classList.contains("is-visible")');
  browser('set', 'viewport', '844', '390');
  tapStop(TRAIL_STAGES.length + reefBridge);
  playBridge(11, 'chapter-12-landscape');
  click('.bridge-continue');
  waitFor('!document.querySelector("#magic-bridge")');
  assert.equal(browser('errors').trim(), '');
  console.log('PASS: six-game saves open on the same game, past bridges are optional, and journey bridges earn stars and open the next stop.');
} finally {
  browser('close');
}
