import { createJourneyOrder } from './journey-order.mjs';
import { REEF_CONTENT_VERSION, TRAIL_CONTENT_VERSION, normalizeTrackProgress } from './track-progress.mjs';
import { LEGACY_TRAIL_STAGES, REEF_JOURNEY_STAGES, TRAIL_STAGES } from './trail-catalog.mjs';

const SIX_GAME_CHAPTER = 6;
const SIX_GAME_ROUTE_LENGTH = 36;

const ROUTES = {
  wonder: { stages: TRAIL_STAGES, version: TRAIL_CONTENT_VERSION, firstOldId: 1 },
  forest: { stages: TRAIL_STAGES, version: TRAIL_CONTENT_VERSION, firstOldId: 1 },
  reef: { stages: REEF_JOURNEY_STAGES, version: REEF_CONTENT_VERSION, firstOldId: SIX_GAME_ROUTE_LENGTH + 1 },
};

// Each bridge follows its chapter's six games, except in the last chapter. There it
// sits one stop earlier, because finishing the last stop is what completes the world.
function upgradedSlot(slot) {
  return slot === SIX_GAME_ROUTE_LENGTH
    ? TRAIL_STAGES.length
    : slot + Math.floor((slot - 1) / SIX_GAME_CHAPTER);
}

function insertBridges({ stages, firstOldId }, savedOrder) {
  const carried = stages.filter(stage => stage.game !== 'bridge');
  const bridges = stages.filter(stage => stage.game === 'bridge').map(stage => stage.id);
  const order = savedOrder?.map(oldId => carried[oldId - firstOldId].id) ?? createJourneyOrder(carried);
  const upgraded = Array(stages.length).fill(null);
  order.forEach((id, index) => { upgraded[upgradedSlot(index + 1) - 1] = id; });
  return upgraded.map(id => id ?? bridges.shift());
}

export function upgradeRoute(world, saved) {
  const target = ROUTES[world];
  if (saved.contentVersion === target.version) return saved;
  const route = world === 'wonder'
    ? normalizeTrackProgress(saved, { stageCount: SIX_GAME_ROUTE_LENGTH, legacyStageCount: LEGACY_TRAIL_STAGES.length })
    : saved;
  return {
    ...route,
    currentStage: upgradedSlot(route.currentStage),
    progress: Object.fromEntries(Object.entries(route.progress).map(([slot, stars]) => [upgradedSlot(Number(slot)), stars])),
    stageOrder: insertBridges(target, route.stageOrder),
    contentVersion: target.version,
  };
}

export function upgradeSavedRoutes(storage) {
  for (const key of storage.keys()) {
    const world = /^(?:(forest|reef)-)?route-/.exec(key);
    if (!world) continue;
    const saved = JSON.parse(storage.getItem(key));
    const upgraded = upgradeRoute(world[1] ?? 'wonder', saved);
    if (upgraded !== saved) storage.setItem(key, JSON.stringify(upgraded));
  }
}
