import { getDestinationGameLevels, REEF_JOURNEY_STAGES, TRAIL_STAGES } from '../prototype/shared/trail-catalog.mjs';
import { FOREST_CHARACTERS } from '../prototype/shared/destinations.mjs';

export const ACTIVITY_MESSAGE_VERSION = 1;

const gameByActivity = { 'memory-garden': 'memory', 'listening-shop': 'shop', 'magic-reveal': 'reveal', 'magic-painter': 'painter' } as const;
type CompanionActivity = 'bubble-pop' | 'hungry-companion';
export type HostedActivityId = keyof typeof gameByActivity | CompanionActivity;
export type ProfileLanguage = 'en' | 'he';
export type ProfileCharacter = 'princess' | 'dinosaur' | 'puppy' | 'unicorn';

const PROFILE_EMOJI_BY_CHARACTER: Record<ProfileCharacter, string> = {
  princess: '🌸',
  dinosaur: '🫧',
  puppy: '🐶',
  unicorn: '🦄',
};

const PROFILE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;

export interface HostedActivityContext {
  companionGame: { activity: CompanionActivity; companion: string; rank: number } | null;
  freePlay: boolean;
  activityId: HostedActivityId;
  levelId: string;
  profileId: string;
  profileName: string;
  profileEmoji: string;
  profileLanguage: ProfileLanguage;
  profileCharacter: ProfileCharacter;
  stageId: number;
  destination: 'wonder' | 'forest' | 'reef';
}

export interface HostedActivitySession {
  context: HostedActivityContext;
  complete: (stars: number) => void;
  exit: () => void;
}

export function readHostedActivityContext(): HostedActivityContext | null {
  const params = new URLSearchParams(window.location.search);
  const host = params.get('host');
  if (!host) {
    return null;
  }

  const activityId = params.get('activity');
  const levelId = params.get('level');
  const profileId = params.get('profile');
  const profileName = params.get('profileName');
  const profileEmoji = params.get('profileEmoji');
  const profileLanguage = params.get('profileLanguage');
  const profileCharacter = params.get('profileCharacter');
  const stageId = Number(params.get('stage'));
  const destination = params.get('destination');
  const freePlay = params.get('mode') === 'free';
  const supportedLanguages = new Set<ProfileLanguage>(['en', 'he']);
  const supportedCharacters = new Set<ProfileCharacter>(['princess', 'dinosaur', 'puppy', 'unicorn']);
  const destinationValid = destination === 'wonder' || destination === 'forest' || destination === 'reef';
  const levels = destinationValid ? getDestinationGameLevels(destination) : null;
  const route = destination === 'reef' ? REEF_JOURNEY_STAGES : TRAIL_STAGES;
  const slot = route.find(stage => stage.id === stageId);

  if (!destinationValid
    || host !== 'world-map'
    || !activityId
    || !levelId
    || !profileId
    || profileId.length > 64
    || !PROFILE_ID_PATTERN.test(profileId)
    || !profileName
    || profileName.length > 12
    || profileName !== profileName.trim()
    || !profileEmoji
    || !supportedLanguages.has(profileLanguage as ProfileLanguage)
    || !supportedCharacters.has(profileCharacter as ProfileCharacter)
    || !Number.isInteger(stageId)
    || !slot
    || PROFILE_EMOJI_BY_CHARACTER[profileCharacter as ProfileCharacter] !== profileEmoji) {
    throw new Error('Invalid hosted activity context');
  }

  let companionGame: HostedActivityContext['companionGame'] = null;
  if (activityId === 'bubble-pop' || activityId === 'hungry-companion') {
    const companion = params.get('companion');
    if (!companion || !Object.keys(FOREST_CHARACTERS).includes(companion)
      || levelId !== `${activityId}-${slot.difficultyRank}`
      || (!freePlay && (activityId !== 'bubble-pop' || (destination === 'reef' && slot.game !== 'house')))) {
      throw new Error('Invalid companion activity context');
    }
    companionGame = { activity: activityId, companion, rank: slot.difficultyRank };
  } else {
    const game = gameByActivity[activityId as keyof typeof gameByActivity];
    if (!Object.keys(gameByActivity).includes(activityId) || !levels[game].some(level => level.id === levelId)
      || (destination === 'reef' && (slot.level !== levelId || slot.activity !== activityId))) {
      throw new Error('Invalid hosted activity context');
    }
  }
  return {
    companionGame,
    freePlay,
    activityId: activityId as HostedActivityId,
    levelId,
    profileId,
    profileName,
    profileEmoji,
    profileLanguage: profileLanguage as ProfileLanguage,
    profileCharacter: profileCharacter as ProfileCharacter,
    stageId,
    destination,
  };
}

export function createHostedActivitySession(context: HostedActivityContext): HostedActivitySession {
  let resultSent = false;

  function postResult(type: 'bubbles.activity.complete' | 'bubbles.activity.exit', stars?: number) {
    if (resultSent) {
      return;
    }

    resultSent = true;
    window.parent.postMessage({
      type,
      version: ACTIVITY_MESSAGE_VERSION,
      stageId: context.stageId,
      activityId: context.activityId,
      levelId: context.levelId,
      profileId: context.profileId,
      ...(stars ? { stars } : {}),
    }, window.location.origin);
  }

  return {
    context,
    complete(stars) {
      if (!Number.isInteger(stars) || stars < 1 || stars > 3) {
        throw new Error(`Invalid hosted activity star result ${stars}`);
      }
      postResult('bubbles.activity.complete', stars);
    },
    exit() {
      postResult('bubbles.activity.exit');
    },
  };
}
