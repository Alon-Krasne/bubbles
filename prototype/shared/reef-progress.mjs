import { FOREST_MILESTONES, getRouteKey } from './destinations.mjs';
import { createJourneyOrder } from './journey-order.mjs';
import { REEF_STAGES, REEF_STORIES, getReefStage } from './reef-map.mjs';
import { REEF_CONTENT_VERSION, createTrackProgress } from './track-progress.mjs';
import { REEF_JOURNEY_STAGES, TRAIL_STAGES } from './trail-catalog.mjs';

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

function createReefOrder(profile, storage) {
  const forest = JSON.parse(storage.getItem(getRouteKey(profile.id, 'forest', profile.learningLanguage)));
  const lastId = forest?.stageOrder?.at(-1);
  const lastGame = TRAIL_STAGES.find(stage => stage.id === lastId)?.game;
  return createJourneyOrder(REEF_JOURNEY_STAGES, Math.random, lastGame);
}

function createReefProgress(stageId, stageOrder) {
  return {
    ...createTrackProgress(stageId, REEF_STAGES.length),
    stageOrder,
    unlocked: true,
    unlockedVideos: REEF_STORIES.filter(story => story.after === null || story.after < stageId).map(story => story.id),
    seenVideos: [],
    contentVersion: REEF_CONTENT_VERSION,
  };
}

export function openReefRoute(profile, storage) {
  if (!isReefUnlocked(profile, storage)) throw new Error('Reef world is locked until the final Forest stage is completed');
  const saved = readReefRoute(profile, storage);
  if (saved?.stageOrder) return saved;
  const stageOrder = createReefOrder(profile, storage);
  const route = saved ? { ...saved, stageOrder } : createReefProgress(1, stageOrder);
  storage.setItem(getRouteKey(profile.id, 'reef', profile.learningLanguage), JSON.stringify(route));
  return route;
}

export function setReefNextStage(profile, progress, storage) {
  if (!isReefUnlocked(profile, storage)) throw new Error('Reef world is locked until the final Forest stage is completed');
  const saved = readReefRoute(profile, storage);
  const stageOrder = progress.stageOrder
    ?? (progress.currentStage === 1 ? null : saved?.stageOrder)
    ?? createReefOrder(profile, storage);
  const route = { ...createReefProgress(progress.currentStage, stageOrder), ...progress };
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
