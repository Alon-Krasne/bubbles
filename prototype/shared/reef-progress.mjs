import { FOREST_MILESTONES, getRouteKey } from './destinations.mjs';
import { createJourneyOrder } from './journey-order.mjs';
import { REEF_STAGES, REEF_STORIES, getReefStage } from './reef-map.mjs';
import { createTrackProgress } from './track-progress.mjs';
import { REEF_JOURNEY_STAGES } from './trail-catalog.mjs';

export function readReefRoute(profile, storage) {
  return JSON.parse(storage.getItem(getRouteKey(profile.id, 'reef', profile.learningLanguage)));
}

export function isReefUnlocked(profile, storage) {
  const forest = JSON.parse(storage.getItem(getRouteKey(profile.id, 'forest', profile.learningLanguage)));
  const finale = FOREST_MILESTONES.at(-1);
  return readReefRoute(profile, storage)?.unlocked === true
    || forest?.progress[finale.triggerStage] > 0
    || forest?.unlockedVideos.includes(finale.videoId) === true;
}

function createReefProgress(stageId) {
  return {
    ...createTrackProgress(stageId, REEF_STAGES.length),
    stageOrder: createJourneyOrder(REEF_JOURNEY_STAGES),
    unlocked: true,
    unlockedVideos: REEF_STORIES.filter(story => story.after === null || story.after < stageId).map(story => story.id),
    seenVideos: [],
    contentVersion: 1,
  };
}

export function openReefRoute(profile, storage) {
  if (!isReefUnlocked(profile, storage)) throw new Error('Reef world is locked until Forest stage 36 is completed');
  const saved = readReefRoute(profile, storage);
  if (saved) {
    if (saved.stageOrder) return saved;
    const updated = { ...saved, stageOrder: createJourneyOrder(REEF_JOURNEY_STAGES) };
    storage.setItem(getRouteKey(profile.id, 'reef', profile.learningLanguage), JSON.stringify(updated));
    return updated;
  }
  const route = createReefProgress(1);
  storage.setItem(getRouteKey(profile.id, 'reef', profile.learningLanguage), JSON.stringify(route));
  return route;
}

export function setReefNextStage(profile, progress, storage) {
  if (!isReefUnlocked(profile, storage)) throw new Error('Reef world is locked until Forest stage 36 is completed');
  const saved = readReefRoute(profile, storage);
  const stageOrder = progress.stageOrder
    ?? (progress.currentStage === 1 ? createJourneyOrder(REEF_JOURNEY_STAGES) : saved?.stageOrder ?? createJourneyOrder(REEF_JOURNEY_STAGES));
  const route = { ...createReefProgress(progress.currentStage), ...progress, stageOrder };
  if (saved) route.unlockedVideos = [...new Set([...route.unlockedVideos, ...saved.unlockedVideos])];
  route.seenVideos = [...route.unlockedVideos];
  storage.setItem(getRouteKey(profile.id, 'reef', profile.learningLanguage), JSON.stringify(route));
}

export function completeReefStage(profile, stageId, stars, storage) {
  getReefStage(stageId);
  if (!Number.isInteger(stars) || stars < 1 || stars > 3) throw new Error('Invalid Reef stars');
  const route = openReefRoute(profile, storage);
  if (stageId > route.currentStage) throw new Error(`Reef stage ${stageId} is locked`);
  const previousStars = route.progress[stageId] || 0;
  route.progress[stageId] = Math.max(previousStars, stars);
  if (stageId === route.currentStage && stageId < REEF_STAGES.length) route.currentStage++;
  if (previousStars === 0) {
    const story = REEF_STORIES.find(item => item.after === stageId);
    if (story && !route.unlockedVideos.includes(story.id)) route.unlockedVideos.push(story.id);
  }
  storage.setItem(getRouteKey(profile.id, 'reef', profile.learningLanguage), JSON.stringify(route));
  return route;
}

export function pendingReefStory(route) {
  return REEF_STORIES.find(story => route.unlockedVideos.includes(story.id) && !route.seenVideos.includes(story.id));
}

export function markReefStorySeen(profile, storyId, storage) {
  const route = openReefRoute(profile, storage);
  if (!route.unlockedVideos.includes(storyId)) throw new Error(`Reef story ${storyId} is locked`);
  if (route.seenVideos.includes(storyId)) return route;
  route.seenVideos.push(storyId);
  storage.setItem(getRouteKey(profile.id, 'reef', profile.learningLanguage), JSON.stringify(route));
  return route;
}
