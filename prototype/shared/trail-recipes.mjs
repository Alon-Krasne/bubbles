import { BRIDGE_CHAPTERS } from './bridge-levels.mjs';
import { PAINTER_WORD_IDS } from './painter-content.mjs';
import { MAGIC_HOUSE_REQUESTS } from './magic-house-content.mjs';
import { SHOP_ART_IDS } from './shop-art-ids.mjs';
import { VOCABULARY } from './vocabulary-catalog.mjs';

const SHOP_ART_SET = new Set(SHOP_ART_IDS);

export const DIFFICULTY_LABELS = Object.freeze({
  1: 'התחלה',
  2: 'קל',
  3: 'מתקדם',
  4: 'מאתגר',
  5: 'אליפות',
  6: 'מומחים',
  7: 'אלופי השונית',
  8: 'אגדת השונית',
});

export const MAGIC_REQUEST_TARGET_IDS = Object.freeze(Object.fromEntries(
  MAGIC_HOUSE_REQUESTS.map((request) => [request.id, Object.freeze(request.targets.map((target) => target.objectId))]),
));

export const TRAIL_GAME_SEQUENCE = Object.freeze([
  'memory', 'shop', 'bubbles', 'reveal', 'painter', 'hungry', 'bridge',
  'reveal', 'hungry', 'memory', 'painter', 'bubbles', 'shop', 'bridge',
  'bubbles', 'memory', 'reveal', 'shop', 'painter', 'hungry', 'bridge',
  'reveal', 'hungry', 'memory', 'bubbles', 'painter', 'shop', 'bridge',
  'memory', 'shop', 'reveal', 'hungry', 'painter', 'bubbles', 'bridge',
  'reveal', 'shop', 'memory', 'bridge', 'bubbles', 'hungry', 'painter',
]);
export const STAGES_PER_CHAPTER = 7;
const RANK_BY_CHAPTER = Object.freeze([1, 2, 3, 4, 5, 5, 6, 6, 7, 7, 8, 8]);
const LEVEL_ID_PREFIX = Object.freeze({
  bridge: 'trail-bridge',
  memory: 'trail-memory',
  shop: 'trail-shop',
  bubbles: 'trail-bubbles',
  hungry: 'trail-hungry',
  reveal: 'trail-reveal',
  painter: 'trail-painter',
});

const LEVEL_DIFFICULTY_BY_RANK = Object.freeze({ 1: 'easy', 2: 'medium', 3: 'medium', 4: 'hard', 5: 'hard' });
const SHOP_MODE_BY_RANK = Object.freeze({ 1: 'single', 2: 'single', 3: 'quantity', 4: 'color', 5: 'double' });
const MEMORY_PAIRS_BY_RANK = Object.freeze([0, 4, 5, 6, 7, 8, 9, 10, 12]);

// Quantity orders speak recorded plural words, so quantity-mode Shop levels may
// only stock items that already have a committed plural clip.
export const SHOP_PLURAL_ITEM_IDS = Object.freeze([
  'apple', 'ball', 'banana', 'cake', 'carrot', 'cookie', 'doughnut', 'egg',
  'mushroom', 'notebook', 'orange', 'peach', 'pear', 'potato', 'strawberry', 'tomato',
]);

// Percent anchors tracing the winding path of the approved moonlit map art,
// from the lower-left meadow through the market, wood, railway and village up
// to the hilltop finale. Each chapter's seven stops interpolate toward the next.
const CHAPTER_ANCHORS = Object.freeze([
  Object.freeze({ x: 15, y: 80 }),
  Object.freeze({ x: 24, y: 44 }),
  Object.freeze({ x: 45, y: 72 }),
  Object.freeze({ x: 60, y: 50 }),
  Object.freeze({ x: 77, y: 62 }),
  Object.freeze({ x: 72, y: 38 }),
  Object.freeze({ x: 84, y: 12 }),
]);

export const TRAIL_CHAPTERS = Object.freeze([
  Object.freeze({ id: 'chapter-1', title: 'עמק החיות', subtitle: 'חיות, קולות ומילים ראשונות', categories: Object.freeze(['animals', 'food']), symbol: '🐾' }),
  Object.freeze({ id: 'chapter-2', title: 'השוק הצבעוני', subtitle: 'אוכל, צבעים וקניות', categories: Object.freeze(['food', 'colors']), symbol: '🍎' }),
  Object.freeze({ id: 'chapter-3', title: 'יער הטבע', subtitle: 'עצים, שמיים והבית', categories: Object.freeze(['nature', 'home']), symbol: '🌳' }),
  Object.freeze({ id: 'chapter-4', title: 'דרך ההרפתקאות', subtitle: 'נסיעות, בגדים וצעצועים', categories: Object.freeze(['transport', 'clothes', 'toys']), symbol: '🚂' }),
  Object.freeze({ id: 'chapter-5', title: 'בית הספר והעיר', subtitle: 'לימודים, מקומות וגוף', categories: Object.freeze(['school', 'places', 'body', 'people']), symbol: '🏫' }),
  Object.freeze({ id: 'chapter-6', title: 'ממלכת הגיבורים', subtitle: 'ספורט, תנועה ואתגר גדול', categories: Object.freeze(['sports', 'actions']), symbol: '🏆' }),
]);

function requireDifficultyRank(difficultyRank) {
  if (!Number.isInteger(difficultyRank) || !Object.prototype.hasOwnProperty.call(DIFFICULTY_LABELS, difficultyRank)) {
    throw new Error(`Invalid difficulty rank ${difficultyRank}`);
  }
}

function freezeLevel(level) {
  requireDifficultyRank(level.difficultyRank);
  return Object.freeze(level);
}

export function createMemoryLevel({ id, difficulty, difficultyRank, title, subtitle, pairs, icon, wordPool, locked, reward }) {
  if (!id || !['easy', 'medium', 'hard'].includes(difficulty) || !Number.isInteger(pairs) || pairs < 2) {
    throw new Error(`Invalid Memory Garden level ${id}`);
  }
  if (!Array.isArray(wordPool) || wordPool.length < pairs || new Set(wordPool).size !== wordPool.length) {
    throw new Error(`Invalid word pool for ${id}`);
  }
  return freezeLevel({
    id,
    difficulty,
    difficultyRank,
    title,
    subtitle,
    pairs,
    icon,
    wordPool: Object.freeze([...wordPool]),
    locked,
    ...(reward ? { reward } : {}),
  });
}

export function createShopLevel({ id, difficultyRank, title, subtitle, icon, customerCount, shelfSize, mode, itemPool }) {
  if (!id
    || !Number.isInteger(customerCount)
    || customerCount < 1
    || !Number.isInteger(shelfSize)
    || shelfSize < 2
    || !Array.isArray(itemPool)
    || itemPool.length < shelfSize
    || new Set(itemPool).size !== itemPool.length
    || !['single', 'quantity', 'color', 'double'].includes(mode)) {
    throw new Error(`Invalid Store level ${id}`);
  }
  return freezeLevel({ id, difficultyRank, title, subtitle, icon, customerCount, shelfSize, mode, itemPool: Object.freeze([...itemPool]) });
}

export function getLargestMagicHouseTargetCount(requestIds, requestCount) {
  let largestTargetCount = 0;

  function visit(startIndex, selectedRequestIds) {
    if (selectedRequestIds.length === requestCount) {
      const targetIds = new Set(selectedRequestIds.flatMap((requestId) => MAGIC_REQUEST_TARGET_IDS[requestId]));
      largestTargetCount = Math.max(largestTargetCount, targetIds.size);
      return;
    }

    for (let index = startIndex; index <= requestIds.length - (requestCount - selectedRequestIds.length); index += 1) {
      visit(index + 1, [...selectedRequestIds, requestIds[index]]);
    }
  }

  visit(0, []);
  return largestTargetCount;
}

export function createMagicHouseLevel({ id, difficultyRank, title, requestIds, requestCount, drawerSize, maxHelpLevel }) {
  if (!id
    || !Array.isArray(requestIds)
    || new Set(requestIds).size !== requestIds.length
    || requestIds.some((requestId) => !Object.prototype.hasOwnProperty.call(MAGIC_REQUEST_TARGET_IDS, requestId))
    || !Number.isInteger(requestCount)
    || requestCount < 1
    || requestCount > requestIds.length
    || !Number.isInteger(drawerSize)
    || drawerSize < getLargestMagicHouseTargetCount(requestIds, requestCount)
    || !Number.isInteger(maxHelpLevel)
    || maxHelpLevel < 0
    || maxHelpLevel > 3) {
    throw new Error(`Invalid Magic House level ${id}`);
  }
  return freezeLevel({
    id,
    difficultyRank,
    title,
    requestIds: Object.freeze([...requestIds]),
    requestCount,
    drawerSize,
    maxHelpLevel,
  });
}

export function difficultyRankForStage(stageId) {
  const rank = RANK_BY_CHAPTER[Math.floor((stageId - 1) / STAGES_PER_CHAPTER)];
  if (!Number.isInteger(stageId) || rank === undefined) throw new Error(`Invalid journey stage ${stageId}`);
  return rank;
}

function rotate(items, offset) {
  if (items.length === 0) {
    return items;
  }
  const shift = ((offset % items.length) + items.length) % items.length;
  return [...items.slice(shift), ...items.slice(0, shift)];
}

function unique(ids) {
  return [...new Set(ids)];
}

export function buildVocabularyIndex(vocabulary = VOCABULARY) {
  const byCategory = new Map();
  const wordById = new Map();
  for (const word of vocabulary) {
    if (!byCategory.has(word.category)) {
      byCategory.set(word.category, []);
    }
    byCategory.get(word.category).push(word.id);
    wordById.set(word.id, word);
  }
  return {
    byCategory,
    wordById,
    shoppable: vocabulary.filter((word) => word.shoppable).map((word) => word.id),
    shopArt: vocabulary.filter((word) => word.shoppable && SHOP_ART_SET.has(word.id)).map((word) => word.id),
  };
}

function poolForCategories(index, categories, minimum, offset) {
  const combined = unique(categories.flatMap((category) => index.byCategory.get(category) ?? []));
  const rotated = rotate(combined, offset);
  if (rotated.length < minimum) {
    throw new Error(`Vocabulary categories ${categories.join(', ')} provide ${rotated.length} words but ${minimum} are required`);
  }
  return rotated;
}

export function createMemoryLevelRecipe({ levelId, rank, title, categories, index, offset }) {
  const pairs = MEMORY_PAIRS_BY_RANK[rank];
  const pool = poolForCategories(index, categories, pairs, offset);
  return createMemoryLevel({
    id: levelId,
    difficulty: LEVEL_DIFFICULTY_BY_RANK[Math.min(rank, 5)],
    difficultyRank: rank,
    title,
    subtitle: `${pairs} זוגות`,
    pairs,
    icon: '🧩',
    wordPool: pool,
    locked: false,
  });
}

export function createShopLevelRecipe({ levelId, rank, title, categories, index, offset, vocabulary = VOCABULARY }) {
  const mode = SHOP_MODE_BY_RANK[Math.min(rank, 5)];
  const shelfSize = Math.min(8, 3 + rank);
  const customerCount = rank <= 5 ? Math.min(7, 3 + rank) : rank + 2;
  const shoppableSet = new Set(index.shopArt);
  const colorIds = vocabulary.filter((word) => word.category === 'colors').map((word) => word.id);
  let source;
  if (mode === 'color') {
    source = colorIds;
  } else if (mode === 'quantity') {
    source = SHOP_PLURAL_ITEM_IDS.filter((id) => shoppableSet.has(id));
  } else {
    const preferred = poolForCategories(index, categories, shelfSize, offset).filter((id) => shoppableSet.has(id));
    source = preferred.length >= shelfSize ? preferred : index.shopArt;
  }
  if (source.length < shelfSize) {
    throw new Error(`Shop level ${levelId} has only ${source.length} items for a shelf of ${shelfSize}`);
  }
  const itemPool = rotate(source, offset);
  if (itemPool.length < shelfSize) {
    throw new Error(`Shop level ${levelId} cannot fill a shelf of ${shelfSize}`);
  }
  return createShopLevel({
    id: levelId,
    difficultyRank: rank,
    title,
    subtitle: `${customerCount} קונים`,
    icon: '🛒',
    customerCount,
    shelfSize,
    mode,
    itemPool,
  });
}

export function createMagicHouseLevelRecipe({ levelId, rank, title, magicRequests = MAGIC_HOUSE_REQUESTS }) {
  // Every level draws from the whole recorded request pool; room layouts keep
  // placements compatible, while difficulty comes from requestCount and help.
  const requestIds = unique(magicRequests.map((request) => request.id));
  const requestCount = Math.min(6, 2 + rank, requestIds.length);
  const drawerSize = Math.min(8, Math.max(getLargestMagicHouseTargetCount(requestIds, requestCount), requestCount + 2));
  return createMagicHouseLevel({
    id: levelId,
    difficultyRank: rank,
    title,
    requestIds,
    requestCount,
    drawerSize,
    maxHelpLevel: rank >= 5 ? 0 : rank >= 4 ? 1 : rank >= 3 ? 2 : 3,
  });
}

function getLetterCount(str, isHebrew) {
  const regex = isHebrew ? /[\u05D0-\u05EA]/u : /[A-Za-z]/u;
  return [...str].filter((c) => regex.test(c)).length;
}

export function createPainterLevelRecipe({ levelId, rank, title }) {
  return freezeLevel({ id: levelId, title, difficultyRank: rank,
    wordCount: rank >= 6 ? rank - 2 : Math.ceil(rank / 2), wordPool: PAINTER_WORD_IDS });
}

export function createCompanionLevelRecipe({ levelId, rank, title, activity }) {
  return freezeLevel({
    id: levelId,
    title,
    difficultyRank: rank,
    activity,
    choiceCount: rank <= 2 ? 3 : rank <= 4 ? 4 : 5,
  });
}

export function createRevealLevelRecipe({ levelId, rank, title, categories, index, offset }) {
  const count = rank <= 5 ? Math.min(5, 2 + rank) : rank;
  const words = poolForCategories(index, categories, count + 4, offset);
  const wordScore = (id) => {
    const item = index.wordById.get(id);
    const en = getLetterCount(item.english, false);
    const he = getLetterCount(item.hebrew, true);
    return (en + he) * 10 + Math.max(en, he);
  };
  const sorted = [...words].sort((a, b) => wordScore(a) - wordScore(b));

  let candidates;
  const enLen = (id) => getLetterCount(index.wordById.get(id).english, false);
  const heLen = (id) => getLetterCount(index.wordById.get(id).hebrew, true);
  if (rank === 1) {
    candidates = sorted.filter((id) => Math.max(enLen(id), heLen(id)) <= 4);
  } else if (rank === 2) {
    candidates = sorted.filter((id) => Math.max(enLen(id), heLen(id)) <= 5 && Math.min(enLen(id), heLen(id)) >= 3);
  } else if (rank === 3) {
    candidates = sorted.filter((id) => (enLen(id) + heLen(id)) >= 8 && (enLen(id) + heLen(id)) <= 12);
  } else if (rank === 4) {
    candidates = sorted.filter((id) => (enLen(id) + heLen(id)) >= 11 && (enLen(id) + heLen(id)) <= 16);
  } else {
    candidates = sorted.filter((id) => Math.max(enLen(id), heLen(id)) >= 8);
  }

  if (candidates.length < count) {
    throw new Error(`Reveal level ${levelId} needs ${count} words at rank ${rank}, found ${candidates.length}`);
  }

  return Object.freeze({
    id: levelId,
    title,
    difficultyRank: rank,
    wordPool: Object.freeze(candidates),
    wordCount: count,
    picture: ((offset) % 8) + 2,
  });
}

// Rounds the anchor path into a smooth curve, then walks it by arc length so no
// two stops crowd a corner, and finally adds an organic side-to-side wander.
function buildRoutePoints(totalStages) {
  const anchors = CHAPTER_ANCHORS;
  const stepsPerSegment = 60;
  const path = [];
  for (let index = 0; index < anchors.length - 1; index += 1) {
    const p0 = anchors[Math.max(0, index - 1)];
    const p1 = anchors[index];
    const p2 = anchors[index + 1];
    const p3 = anchors[Math.min(anchors.length - 1, index + 2)];
    for (let step = 0; step < stepsPerSegment; step += 1) {
      const t = step / stepsPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      path.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  path.push(anchors.at(-1));

  const lengths = [0];
  for (let index = 1; index < path.length; index += 1) {
    lengths.push(lengths[index - 1] + Math.hypot(
      path[index].x - path[index - 1].x,
      path[index].y - path[index - 1].y,
    ));
  }

  function pointAt(distance) {
    let low = 0;
    let high = path.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (lengths[mid] < distance) low = mid + 1;
      else high = mid;
    }
    const index = Math.max(1, low);
    const segmentLength = lengths[index] - lengths[index - 1] || 1;
    const t = (distance - lengths[index - 1]) / segmentLength;
    return {
      x: path[index - 1].x + (path[index].x - path[index - 1].x) * t,
      y: path[index - 1].y + (path[index].y - path[index - 1].y) * t,
      angle: Math.atan2(path[index].y - path[index - 1].y, path[index].x - path[index - 1].x),
    };
  }

  const spacing = lengths.at(-1) / totalStages;
  let points = Array.from({ length: totalStages }, (_, index) => {
    const point = pointAt((index + 0.5) * spacing);
    const along = 36 * index / totalStages;
    const wander = Math.sin(along * 0.82) * 2.3
      + Math.sin(along * 0.27 + 2.1) * 1.1
      + Math.sin(along * 1.53 + 0.6) * 0.5;
    return {
      x: point.x + Math.cos(point.angle + Math.PI / 2) * wander,
      y: point.y + Math.sin(point.angle + Math.PI / 2) * wander,
    };
  });

  // Round off the wander's zigzags, or spacing the stops apart turns them into sharp corners.
  for (let pass = 0; pass < 2; pass += 1) {
    points = points.map((point, index) => {
      const before = points[index - 1];
      const after = points[index + 1];
      if (!before || !after) return point;
      return { x: (before.x + 2 * point.x + after.x) / 4, y: (before.y + 2 * point.y + after.y) / 4 };
    });
  }
  spaceStageMarkers(points);
  return points;
}

// Relax stops apart until each stays a separate touch target. Y is weighted because
// both maps are wider than they are tall.
export function spaceStageMarkers(points) {
  const yWeight = 0.67;
  const minDistance = 4.5;
  for (let pass = 0; pass < 120; pass += 1) {
    let moved = false;
    for (let index = 0; index < points.length - 1; index += 1) {
      const current = points[index];
      for (let j = index + 1; j < points.length; j++) {
        const next = points[j];
        const dx = next.x - current.x;
        const dy = (next.y - current.y) * yWeight;
        const distance = Math.hypot(dx, dy);
        if (distance >= minDistance || distance === 0) {
          continue;
        }
        const push = (minDistance - distance) / 2;
        const ux = dx / distance;
        const uy = dy / distance;
        current.x -= ux * push;
        current.y -= (uy * push) / yWeight;
        next.x += ux * push;
        next.y += (uy * push) / yWeight;
        moved = true;
      }
    }
    if (!moved) {
      break;
    }
  }
}

export function createBridgeLevelRecipe({ levelId, rank, title, chapterIndex }) {
  return freezeLevel({ id: levelId, difficultyRank: rank, title, crossings: BRIDGE_CHAPTERS[chapterIndex] });
}

export function generateTrail({ vocabulary = VOCABULARY } = {}) {
  const index = buildVocabularyIndex(vocabulary);
  const levels = { memory: [], shop: [], bubbles: [], hungry: [], reveal: [], painter: [], bridge: [] };
  const stages = [];
  const appearanceCount = { memory: 0, shop: 0, bubbles: 0, hungry: 0, reveal: 0, painter: 0, bridge: 0 };
  const totalStages = TRAIL_CHAPTERS.length * STAGES_PER_CHAPTER;
  const routePoints = buildRoutePoints(totalStages);

  for (let stageIndex = 0; stageIndex < totalStages; stageIndex += 1) {
    const stageId = stageIndex + 1;
    const chapterIndex = Math.floor(stageIndex / STAGES_PER_CHAPTER);
    const chapter = TRAIL_CHAPTERS[chapterIndex];
    const game = TRAIL_GAME_SEQUENCE[stageIndex];
    const rank = difficultyRankForStage(stageId);
    appearanceCount[game] += 1;
    const levelId = `${LEVEL_ID_PREFIX[game]}-${appearanceCount[game]}`;
    const title = `${chapter.title} · ${stageId}`;
    const recipe = { levelId, rank, title, offset: stageIndex - appearanceCount.bridge, categories: chapter.categories, index };
    let level;
    if (game === 'memory') {
      level = createMemoryLevelRecipe(recipe);
    } else if (game === 'shop') {
      level = createShopLevelRecipe({ ...recipe, vocabulary });
    } else if (game === 'bubbles') {
      level = createCompanionLevelRecipe({ ...recipe, activity: 'bubble-pop' });
    } else if (game === 'hungry') {
      level = createCompanionLevelRecipe({ ...recipe, activity: 'hungry-companion' });
    } else if (game === 'painter') {
      level = createPainterLevelRecipe(recipe);
    } else if (game === 'bridge') {
      level = createBridgeLevelRecipe({ ...recipe, chapterIndex });
    } else {
      level = createRevealLevelRecipe(recipe);
    }
    levels[game].push(level);

    const { x, y } = routePoints[stageIndex];
    stages.push(Object.freeze({
      id: stageId,
      chapter: chapter.id,
      chapterIndex,
      game,
      level: levelId,
      title,
      description: chapter.subtitle,
      rank,
      x,
      y,
    }));
  }

  if (stages.length !== totalStages) {
    throw new Error(`Expected ${totalStages} generated stages but produced ${stages.length}`);
  }
  return { chapters: TRAIL_CHAPTERS, levels, stages };
}

export const GENERATED_TRAIL = Object.freeze(generateTrail());
