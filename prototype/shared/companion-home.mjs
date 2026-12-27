import { getRouteKey } from './destinations.mjs';

export const HOME_WORLDS = {
  forest: { title: 'יער', starters: ['shark', 'cactus', 'rocket'] },
  reef: { title: 'שונית', starters: ['octopus', 'moon', 'volcano'] },
};

// `size` is a share of the scene width. `x` and `y` are the item's center, as shares of the scene's width and height.
export const HOME_ITEMS = {
  shark: { cost: 5, hebrewWithThe: 'הכריש', forest: { size: 21, x: 26, y: 59 }, reef: { size: 15, x: 9, y: 64 } },
  cactus: { cost: 3, hebrewWithThe: 'הקקטוס', forest: { size: 15, x: 87, y: 36 }, reef: { size: 15, x: 15, y: 30 } },
  rocket: { cost: 4, hebrewWithThe: 'הטיל', forest: { size: 17, x: 72, y: 61 }, reef: { size: 15, x: 91, y: 64 } },
  volcano: { cost: 4, hebrewWithThe: 'הר הגעש', forest: { size: 15, x: 90, y: 64 }, reef: { size: 19, x: 73, y: 59 } },
  octopus: { cost: 5, hebrewWithThe: 'התמנון', forest: { size: 15, x: 9, y: 64 }, reef: { size: 19, x: 27, y: 59 } },
  moon: { cost: 3, hebrewWithThe: 'הירח', forest: { size: 14, x: 66, y: 29 }, reef: { size: 14, x: 68.5, y: 29 } },
};

export const SCENE_ASPECT = 1.6;
export const COMPANION_SPOT = { x: 50, y: 54, size: 16 };
const SCENE_TOP = 15.5;
const SCENE_FLOOR = 76.5;
const ITEM_SPACING = 0.5;
const COMPANION_SPACING = 0.75;
// Every item keeps an uncovered patch this share of its own width and height, so a finger can always grab it.
const GRAB_PATCH = 0.5;
const PATCH_OFFSETS = [0, 0.1, 0.2, 0.3, 0.4, 0.5];

export const getHomeKey = profileId => `home-${profileId}`;

export function openHomeSave(profileId, storage) {
  const saved = storage.getItem(getHomeKey(profileId));
  const save = saved === null
    ? { stars: 0, countedRoutes: {}, hasMovedItem: false, homes: {} }
    : JSON.parse(saved);
  countCourseStars(save, profileId, storage);
  writeHomeSave(profileId, save, storage);
  return save;
}

export function writeHomeSave(profileId, save, storage) {
  storage.setItem(getHomeKey(profileId), JSON.stringify(save));
}

function countCourseStars(save, profileId, storage) {
  for (const world of Object.keys(HOME_WORLDS)) {
    for (const language of ['en', 'he']) {
      const key = getRouteKey(profileId, world, language);
      const route = storage.getItem(key);
      if (route === null) continue;
      const earned = Object.values(JSON.parse(route).progress).reduce((total, stars) => total + stars, 0);
      save.stars += earned - (save.countedRoutes[key] ?? 0);
      save.countedRoutes[key] = earned;
    }
  }
  // A track reset can remove stars that the child already spent.
  save.stars = Math.max(0, save.stars);
}

export function addStars(profileId, amount, storage) {
  const save = openHomeSave(profileId, storage);
  save.stars += amount;
  writeHomeSave(profileId, save, storage);
}

export function getHome(save, world, companion) {
  save.homes[`${world}-${companion}`] ??= {
    unlocked: [],
    items: Object.fromEntries(HOME_WORLDS[world].starters.map(id => {
      const { x, y } = HOME_ITEMS[id][world];
      return [id, { x, y }];
    })),
  };
  return save.homes[`${world}-${companion}`];
}

export const getShopItems = world => Object.keys(HOME_ITEMS).filter(id => !HOME_WORLDS[world].starters.includes(id));

export function unlockItem(home, id) {
  if (!home.unlocked.includes(id)) home.unlocked.push(id);
}

export function buyItem(save, home, world, id) {
  const { cost, [world]: spot } = HOME_ITEMS[id];
  if (home.items[id]) throw new Error(`${id} is already in this home`);
  if (!home.unlocked.includes(id)) throw new Error(`${id} is still locked`);
  if (save.stars < cost) throw new Error(`${id} costs ${cost} stars`);
  save.stars -= cost;
  home.items[id] = findOpenSpot(home, world, id, spot);
}

export function clampToScene(world, id, { x, y }) {
  const { size } = HOME_ITEMS[id][world];
  const halfHeight = size / 2 * SCENE_ASPECT;
  return {
    x: Math.min(Math.max(x, size / 2), 100 - size / 2),
    y: Math.min(Math.max(y, SCENE_TOP + halfHeight), SCENE_FLOOR - halfHeight),
  };
}

// Items lower in the scene stand in front of higher ones.
export const depthAt = (world, id, y) => Math.round((y + HOME_ITEMS[id][world].size / 2 * SCENE_ASPECT) * 10);

function canGrabEveryItem(items, world) {
  const boxes = Object.entries(items).map(([id, { x, y }]) => {
    const { size } = HOME_ITEMS[id][world];
    const height = size * SCENE_ASPECT;
    return { left: x - size / 2, top: y - height / 2, width: size, height, depth: depthAt(world, id, y) };
  });
  return boxes.every(box => {
    const inFront = boxes.filter(other => other !== box && other.depth >= box.depth);
    return PATCH_OFFSETS.some(across => PATCH_OFFSETS.some(down => {
      const left = box.left + across * box.width;
      const top = box.top + down * box.height;
      return inFront.every(other => (
        other.left >= left + GRAB_PATCH * box.width || other.left + other.width <= left
        || other.top >= top + GRAB_PATCH * box.height || other.top + other.height <= top
      ));
    }));
  });
}

const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / SCENE_ASPECT);

// Returns the closest spot that leaves the companion and every other item visible and easy to grab.
export function findOpenSpot(home, world, id, wanted) {
  const { size } = HOME_ITEMS[id][world];
  const neighbors = [
    { ...COMPANION_SPOT, gap: (size + COMPANION_SPOT.size) / 2 * COMPANION_SPACING },
    ...Object.entries(home.items).filter(([other]) => other !== id).map(([other, spot]) => ({
      ...spot, gap: (size + HOME_ITEMS[other][world].size) / 2 * ITEM_SPACING,
    })),
  ];
  const target = clampToScene(world, id, wanted);
  const candidates = [target];
  for (let x = 0; x <= 100; x += 1) {
    for (let y = 0; y <= 100; y += 1) {
      const spot = clampToScene(world, id, { x, y });
      if (spot.x === x && spot.y === y) candidates.push(spot);
    }
  }
  const crowding = spot => neighbors.reduce((total, other) => total + Math.max(0, other.gap - distance(spot, other)), 0);
  const ranked = candidates.map(spot => ({ spot, crowding: crowding(spot), moved: distance(spot, target) }));
  ranked.sort((a, b) => a.crowding - b.crowding || a.moved - b.moved);
  return ranked.find(({ spot }) => canGrabEveryItem({ ...home.items, [id]: spot }, world)).spot;
}

export function moveItem(home, world, id, wanted) {
  home.items[id] = findOpenSpot(home, world, id, wanted);
  return home.items[id];
}
