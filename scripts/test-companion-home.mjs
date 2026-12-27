import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { getRouteKey } from '../prototype/shared/destinations.mjs';
import {
  COMPANION_SPOT, HOME_ITEMS, HOME_WORLDS, SCENE_ASPECT,
  addStars, buyItem, clampToScene, findOpenSpot, getHome, getShopItems, moveItem, openHomeSave, unlockItem, writeHomeSave,
} from '../prototype/shared/companion-home.mjs';
import { VOCABULARY } from '../prototype/shared/vocabulary-catalog.mjs';

const records = new Map();
const storage = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
const setRoute = (profile, world, language, progress) =>
  storage.setItem(getRouteKey(profile, world, language), JSON.stringify({ progress }));

assert.equal(openHomeSave('new-child', storage).stars, 0, 'A child with no journey stars starts with an empty wallet');

setRoute('lotem', 'forest', 'en', { 1: 3, 2: 2 });
setRoute('lotem', 'forest', 'he', { 1: 1 });
setRoute('lotem', 'reef', 'en', { 1: 3 });
let save = openHomeSave('lotem', storage);
assert.equal(save.stars, 9, 'Stars from both worlds and both languages are spendable');
assert.equal(openHomeSave('lotem', storage).stars, 9, 'Opening the home again adds nothing');
assert.equal(openHomeSave('tom', storage).stars, 0, 'Wallets are separate per child');

const home = getHome(save, 'forest', 'nevet');
assert.throws(() => buyItem(save, home, 'forest', 'octopus'), /locked/);
unlockItem(home, 'octopus');
assert.equal(save.stars, 9, 'Unlocking is free');
buyItem(save, home, 'forest', 'octopus');
assert.equal(save.stars, 4);
assert.throws(() => buyItem(save, home, 'forest', 'octopus'), /already/);
moveItem(home, 'forest', 'octopus', { x: 9, y: 40 });
assert.equal(save.stars, 4, 'Moving is free');
writeHomeSave('lotem', save, storage);

save = openHomeSave('lotem', storage);
assert.deepEqual(getHome(save, 'forest', 'nevet').items.octopus, { x: 9, y: 40 }, 'Purchases and positions survive a reload');
assert.equal(getHome(save, 'forest', 'adva').items.octopus, undefined, 'Each companion has a separate home');
assert.equal(getHome(save, 'reef', 'nevet').items.shark, undefined, 'Each world has a separate home');

setRoute('lotem', 'forest', 'en', {});
assert.equal(openHomeSave('lotem', storage).stars, 0, 'A track reset removes its stars and never leaves a debt');
setRoute('lotem', 'forest', 'en', { 1: 2 });
assert.equal(openHomeSave('lotem', storage).stars, 2, 'Playing the course again earns stars again');
setRoute('lotem', 'forest', 'en', { 1: 3 });
assert.equal(openHomeSave('lotem', storage).stars, 3, 'A better score adds the difference');

const poor = openHomeSave('poor', storage);
const poorHome = getHome(poor, 'forest', 'nevet');
unlockItem(poorHome, 'moon');
assert.throws(() => buyItem(poor, poorHome, 'forest', 'moon'), /costs 3/);
assert.equal(poor.stars, 0);

addStars('gift', 10, storage);
setRoute('gift', 'forest', 'en', { 1: 3 });
assert.equal(openHomeSave('gift', storage).stars, 13, 'Stars from the settings join the course stars');
setRoute('gift', 'forest', 'en', {});
assert.equal(openHomeSave('gift', storage).stars, 10, 'A track reset removes only the course stars');

const pile = getHome(openHomeSave('pile', storage), 'forest', 'nevet');
pile.items.moon = { x: 26, y: 40 };
moveItem(pile, 'forest', 'shark', { x: 17, y: 40 });
assert.notDeepEqual(moveItem(pile, 'forest', 'rocket', { x: 34, y: 40 }), { x: 34, y: 40 }, 'Two larger items cannot cover a smaller one between them');

const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / SCENE_ASPECT);
for (const world of Object.keys(HOME_WORLDS)) {
  const items = Object.keys(HOME_ITEMS);
  const full = { unlocked: [], items: Object.fromEntries(items.map(id => [id, { x: HOME_ITEMS[id][world].x, y: HOME_ITEMS[id][world].y }])) };
  for (const id of items) {
    assert.deepEqual(findOpenSpot(full, world, id, full.items[id]), full.items[id], `${id} starts in an open ${world} spot`);
  }
  for (const id of items) {
    for (const wanted of [COMPANION_SPOT, ...items.filter(other => other !== id).map(other => full.items[other])]) {
      const spot = findOpenSpot(full, world, id, wanted);
      assert.ok(gap(spot, COMPANION_SPOT) >= 10, `${id} dropped on the ${world} companion leaves it visible`);
      for (const other of items.filter(other => other !== id)) {
        assert.ok(gap(spot, full.items[other]) >= 7, `${id} does not bury ${other} in ${world}`);
      }
    }
  }
  for (const id of items) {
    let previous = clampToScene(world, id, { x: 0, y: 100 });
    for (let x = 0; x <= 100; x += 0.5) {
      const next = clampToScene(world, id, { x, y: 100 });
      assert.ok(gap(previous, next) <= 0.51, `${id} drags along the ${world} floor without jumping`);
      previous = next;
    }
  }
  assert.equal(getShopItems(world).length, 3);

  // Each item can lie under several larger ones, so check what the whole pile leaves uncovered.
  const visibleShare = (id, placed) => {
    const box = other => {
      const { x, y } = placed[other];
      const { size } = HOME_ITEMS[other][world];
      return { left: x - size / 2, top: y - size / 2 * SCENE_ASPECT, width: size, height: size * SCENE_ASPECT };
    };
    const own = box(id);
    const above = items.filter(other => other !== id).map(box).filter(other => other.top + other.height >= own.top + own.height);
    let visible = 0;
    for (let point = 0; point < 400; point += 1) {
      const x = own.left + (point % 20 + 0.5) / 20 * own.width;
      const y = own.top + (Math.floor(point / 20) + 0.5) / 20 * own.height;
      if (!above.some(other => x > other.left && x < other.left + other.width && y > other.top && y < other.top + other.height)) visible += 1;
    }
    return visible / 400;
  };
  let seed = 7;
  const random = () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  };
  const crowd = structuredClone(full);
  for (let drop = 0; drop < 600; drop += 1) {
    if (drop % 6 === 0) crowd.target = { x: random() * 100, y: random() * 100 };
    const moved = items[Math.floor(random() * items.length)];
    moveItem(crowd, world, moved, { x: crowd.target.x + random() * 24 - 12, y: crowd.target.y + random() * 24 - 12 });
    for (const id of items) assert.ok(visibleShare(id, crowd.items) >= 0.2, `${id} can still be grabbed after ${moved} joins a ${world} pile`);
  }
}

for (const id of Object.keys(HOME_ITEMS)) {
  assert.ok(VOCABULARY.some(word => word.id === id), `${id} is a vocabulary word`);
  for (const language of ['en', 'he']) {
    assert.ok(existsSync(new URL(`../src/assets/audio/vocabulary/${language}/words/${id}.mp3`, import.meta.url)));
  }
}
console.log('PASS: home stars, purchases, separate rooms, saved layouts and open placement.');
