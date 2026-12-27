// The child's own character walks the trail: to a tapped stop, and on to the next stop after a win.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createForestProgress } from '../prototype/shared/destinations.mjs';
const browser = (...args) => execFileSync('agent-browser', ['--session', 'map-walk', ...args], { encoding: 'utf8' });
const evaluate = code => JSON.parse(browser('eval', code));
// The bridge sits at stop 2: it opens on the map itself, and this test plays stops 3-7 in the activity frame.
const stageOrder = [1, 7, 2, 3, 4, 5, 6, ...Array.from({ length: 35 }, (_, i) => i + 8)];
const route = { ...createForestProgress('nevet'), stageOrder, currentStage: 4, progress: { 1: 3, 2: 2, 3: 1 }, seenVideos: ['forest-video-01'] };
const profiles = [{ id: 'lotem', name: 'לוטם', character: 'girl', learningLanguage: 'en' }];
// Records what is drawn each frame until the character has walked and stopped again.
const recordWalk = trigger => evaluate(`new Promise((resolve, reject) => {
  const traveller = document.querySelector('#traveller');
  const seen = [];
  const deadline = setTimeout(() => reject(new Error('The character never finished walking')), 8000);
  const watch = () => {
    if (traveller.classList.contains('is-walking')) seen.push({
      pose: document.querySelector('#traveller-image').src.split('/').at(-1),
      x: parseFloat(traveller.style.translate), y: parseFloat(traveller.style.translate.split(' ')[1]), facingLeft: traveller.classList.contains('is-facing-left'),
      celebrating: document.querySelector('#launch-overlay').classList.contains('is-visible'),
    });
    else if (seen.length) { clearTimeout(deadline); resolve({ seen, rest: document.querySelector('#traveller-image').src.split('/').at(-1), x: parseFloat(traveller.style.translate), y: parseFloat(traveller.style.translate.split(' ')[1]) }); return; }
    requestAnimationFrame(watch);
  };
  ${trigger};
  watch();
})`);
const stop = id => evaluate(`(() => { const node = document.querySelector('.world-stage[data-stage="${id}"]').style, map = document.querySelector('.map-stage');
  return { x: parseFloat(node.left) / 100 * map.clientWidth, y: parseFloat(node.top) / 100 * map.clientHeight }; })()`);
const isAt = (point, id) => { const target = stop(id); return Math.hypot(point.x - target.x, point.y - target.y) < 0.5; };
const checkWalk = (walk, destination) => {
  assert.deepEqual([...new Set(walk.seen.map(frame => frame.pose))].sort(), ['girl_walk_1.webp', 'girl_walk_2.webp', 'girl_walk_3.webp']);
  assert.equal(walk.rest, 'girl_idle_1.webp');
  assert.ok(isAt(walk, destination), `stops on stage ${destination}`);
  assert.ok(new Set(walk.seen.map(frame => frame.x)).size > 10, 'moves smoothly between stops');
};
try {
  browser('open', 'http://127.0.0.1:8788/prototype/world-map.html');
  browser('wait', '.gate-profile-choice');
  evaluate(`(async () => { const s = bubblesSaveClient; s.setItem('bubble_world_map_profiles_v1', ${JSON.stringify(JSON.stringify(profiles))});
    s.setItem('forest-route-lotem-en', ${JSON.stringify(JSON.stringify(route))}); await s.flush(); return true; })()`);
  browser('reload');
  browser('click', '.gate-profile-choice[data-profile="lotem"]');
  assert.equal(evaluate(`document.querySelector('#traveller').dataset.friend`), 'nevet', 'the journey friend comes along');

  const back = recordWalk(`document.querySelector('.world-stage[data-stage="1"]').click()`);
  checkWalk(back, 1);
  assert.equal(back.seen.at(-1).facingLeft, stop(1).x < stop(2).x, 'faces the way it walks');
  // Play during a walk to a tapped stop waits for the character, then opens that stop.
  const early = evaluate(`new Promise((resolve, reject) => {
    const tap = id => document.querySelector('.world-stage[data-stage="' + id + '"]').click();
    const traveller = document.querySelector('#traveller'), frame = document.querySelector('#activity-frame');
    const deadline = setTimeout(() => reject(new Error('Play never opened the stage')), 8000);
    let openedMidWalk = false, pressed = false, locked = false;
    tap(1);
    setTimeout(() => tap(3), 200);
    setTimeout(() => { document.querySelector('#play-button').click(); pressed = true;
      locked = document.querySelector('#route').inert && document.querySelector('.world-chrome').inert; }, 300);
    const watch = () => {
      const open = document.querySelector('#launch-overlay').classList.contains('is-visible') || frame.hasAttribute('src');
      if (open && traveller.classList.contains('is-walking')) openedMidWalk = true;
      if (pressed && frame.hasAttribute('src')) { clearTimeout(deadline);
        const [x, y] = traveller.style.translate.split(' ').map(parseFloat);
        resolve({ openedMidWalk, locked, x, y, stage: new URL(frame.src).searchParams.get('stage') }); return; }
      requestAnimationFrame(watch);
    };
    watch();
  })`);
  assert.equal(early.openedMidWalk, false, 'Play waits until the character arrives');
  assert.equal(early.locked, true, 'nothing else can be opened while Play is waiting');
  assert.equal(early.stage, '3', 'Play opens the stop tapped last');
  assert.ok(isAt(early, 3), 'the character is standing on it');
  browser('wait', '#activity-overlay.is-visible');
  evaluate(`(() => { const frame = document.querySelector('#activity-frame'); const params = new URL(frame.src).searchParams;
    frame.contentWindow.eval('parent.postMessage(' + JSON.stringify({ type: 'bubbles.activity.exit', version: 1, stageId: 3,
      activityId: params.get('activity'), levelId: params.get('level'), profileId: 'lotem' }) + ', location.origin)'); return true; })()`);
  browser('wait', '300');
  assert.equal(evaluate(`document.querySelector('#route').inert || document.querySelector('.world-chrome').inert`), false, 'the map unlocks afterwards');
  checkWalk(recordWalk(`document.querySelector('.world-stage[data-stage="4"]').click()`), 4);

  browser('click', '#play-button');
  browser('wait', '#activity-overlay.is-visible');
  const win = stage => recordWalk(`(() => {
    const frame = document.querySelector('#activity-frame');
    const params = new URL(frame.src).searchParams;
    const result = { type: 'bubbles.activity.complete', version: 1, stars: 3, stageId: ${stage},
      activityId: params.get('activity'), levelId: params.get('level'), profileId: 'lotem' };
    frame.contentWindow.eval('parent.postMessage(' + JSON.stringify(result) + ', location.origin)');
    ${stage === 5 ? "addEventListener('message', () => setTimeout(() => document.querySelector('#play-button').click(), 300), { once: true });" : ''}
  })()`);
  const won = win(4);
  checkWalk(won, 5);
  assert.ok(won.seen.every(frame => !frame.celebrating), 'the walk waits until the celebration has cleared');
  assert.equal(evaluate(`document.querySelector('#route').inert || document.querySelector('#stage-panel').inert`), false, 'the map unlocks on arrival');
  assert.equal(evaluate('document.activeElement.id'), 'play-button', 'keyboard focus stays on Play');

  browser('click', '#play-button');
  browser('wait', '#activity-overlay.is-visible');
  // Stage 5 unlocks a story, which wins over an early press on Play.
  checkWalk(win(5), 6);
  assert.equal(evaluate(`document.querySelector('#forest-milestone-dialog').hidden`), false);
  browser('click', '#forest-milestone-play-btn');
  browser('click', '#play-button');
  browser('wait', '#activity-overlay.is-visible');
  evaluate(`(() => { const frame = document.querySelector('#activity-frame'); const params = new URL(frame.src).searchParams;
    frame.contentWindow.eval('parent.postMessage(' + JSON.stringify({ type: 'bubbles.activity.complete', version: 1, stars: 3, stageId: 6,
      activityId: params.get('activity'), levelId: params.get('level'), profileId: 'lotem' }) + ', location.origin)');
    setTimeout(() => document.querySelector('#play-button').click(), 400); return true; })()`);
  browser('wait', '1000');
  assert.equal(evaluate(`document.querySelector('#activity-frame').hasAttribute('src')`), false, 'an early press waits for the walk');
  browser('wait', '#activity-overlay.is-visible');
  assert.equal(evaluate(`new URL(document.querySelector('#activity-frame').src).searchParams.get('stage')`), '7', 'and then opens the next stage');
  evaluate(`(() => { const frame = document.querySelector('#activity-frame'); const params = new URL(frame.src).searchParams;
    frame.contentWindow.eval('parent.postMessage(' + JSON.stringify({ type: 'bubbles.activity.exit', version: 1, stageId: 7,
      activityId: params.get('activity'), levelId: params.get('level'), profileId: 'lotem' }) + ', location.origin)'); return true; })()`);

  browser('wait', '300');
  browser('set', 'media', 'light', 'reduced-motion');
  evaluate(`(() => { document.querySelector('.world-stage[data-stage="1"]').click(); return true; })()`);
  browser('wait', '100');
  assert.ok(isAt(evaluate(`(([x, y]) => ({ x: parseFloat(x), y: parseFloat(y) }))(document.querySelector('#traveller').style.translate.split(' '))`), 1), 'reduced motion skips the walk');
  assert.equal(browser('errors').trim(), '');
  console.log('PASS: the chosen character walks to tapped stops and onward after a win.');
} finally {
  browser('close');
}
