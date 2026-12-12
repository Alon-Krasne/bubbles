import { getActivitySavePrefix } from '../prototype/shared/destinations.mjs';
import { saveStorage } from '../prototype/shared/saves.mjs';
import { configureTranslationHintButton } from '../prototype/shared/translation-hint-control.mjs';
import { VOCAB_WORDS, type VocabWord } from './words';
import { createShopItemArt } from './shop-art';
import type { HostedActivitySession } from './hostedActivity';
import { calculateMasteryStars, formatStarRating } from '../prototype/shared/activity-scoring.mjs';
import { getDestinationGameLevels } from '../prototype/shared/trail-catalog.mjs';
import { drawVocabularyRound, vocabularyDeckKey } from '../prototype/shared/vocabulary-deck.mjs';
import { getVocabularyPool } from '../prototype/shared/vocabulary-progression.mjs';
import { applyEnglishLearningTranslationHint, removeHebrewTranslationHint } from '../prototype/shared/translation-hint.mjs';
import {
  clearShopSession,
  loadShopSession,
  saveShopSession,
  type ShopSessionSnapshot,
} from './shopSession';
import {
  hebrewUiAudio,
  hebrewWordAudio,
  playRecordedSequence,
  playRecordedSequenceWithCompletion,
  stopRecordedSpeech,
  vocabularyPluralAudio,
  vocabularyUiAudio,
  vocabularyWordAudio,
} from './recordedSpeech';

export interface ShopProfile {
  id: string;
  name: string;
  emoji: string;
  language?: 'en' | 'he';
}

export interface ShopDeps {
  showScreen: (screenId: 'shop-screen') => void;
  getActiveProfile: () => ShopProfile;
  returnToGameSelect: () => void;
  hostedSession: HostedActivitySession | null;
}

export type ShopItem = VocabWord;

export type ShopLevelId = string;
type ShopLevelMode = 'single' | 'quantity' | 'color' | 'double';

interface ShopLevel {
  id: ShopLevelId;
  title: string;
  subtitle: string;
  icon: string;
  customerCount: number;
  shelfSize: number;
  mode: ShopLevelMode;
  itemPool: string[];
  difficultyRank: number;
}

interface ShopOrderTarget {
  item: ShopItem;
  required: number;
  served: number;
}

interface ShopOrder {
  sentence: string;
  audioSources: string[];
  shelfItems: ShopItem[];
  targets: ShopOrderTarget[];
}

interface SpokenPhrase {
  text: string;
  audioSources: string[];
}

interface EnglishRequest {
  sentence: string;
  audioSources: string[];
}

const SHOP_LEVEL_PROGRESS_STORAGE_KEY = 'bubble_shop_levels';
const SHOP_COINS_STORAGE_KEY = 'bubble_shop_coins';
const SHOP_WORD_DECK_STORAGE_KEY = 'bubble_shop_word_decks_v1';
const SHOP_WIN_RETURN_DELAY_MS = 2400;
const COINS_PER_TIER = 3;
const MAX_COIN_TIERS = 7;
const SHOP_CUSTOMER_EMOJIS = ['🐰', '🐻', '🐱', '🦊', '🐸', '🐼', '🐵', '🐨'];
const SHOP_CUSTOMER_NAMES = ['נוני', 'מימי', 'קוקו', 'לילי', 'פופי', 'טופי', 'קיקי', 'בוני'];
const NUMBER_WORDS: Record<number, string> = {
  1: 'one',
  2: 'two',
  3: 'three',
};
const HEBREW_NUMBER_UI: Record<number, string> = {
  1: 'one',
  2: 'two',
  3: 'three',
};
const MASS_ITEMS = new Set([
  'bread',
  'cheese',
  'chocolate',
  'corn',
  'fries',
  'grapes',
  'glue',
  'honey',
  'ice-cream',
  'milk',
  'paper',
  'rice',
  'scissors',
  'soup',
  'spaghetti',
  'water',
]);
const PLURALS: Record<string, string> = {
  cherry: 'cherries',
  cherries: 'cherries',
  peach: 'peaches',
  potato: 'potatoes',
  strawberry: 'strawberries',
  tomato: 'tomatoes',
};
const SHOP_ITEMS: ShopItem[] = VOCAB_WORDS.filter((word) => word.shoppable);

export function initShopGame(deps: ShopDeps) {
  const SHOP_LEVELS = getDestinationGameLevels(deps.hostedSession ? deps.hostedSession.context.destination : 'wonder').shop as readonly ShopLevel[];
  const hostedRoundRecords = new Map<string, string>();
  const state = {
    activeLevel: SHOP_LEVELS[0],
    currentOrder: null as ShopOrder | null,
    servedCustomers: 0,
    mistakes: 0,
    roundCoins: 0,
    locked: false,
    customerEmoji: SHOP_CUSTOMER_EMOJIS[0],
    customerName: SHOP_CUSTOMER_NAMES[0],
    timers: [] as number[],
  };
  if (deps.hostedSession) {
    (window as any).render_game_to_text = () => JSON.stringify({
      game: 'shop',
      servedCustomers: state.servedCustomers,
      targets: state.currentOrder?.targets.map(target => ({
        itemId: target.item.id,
        required: target.required,
        served: target.served,
      })),
    });
  }
  let orderPromptTimer: number | null = null;

  const levelMap = requireElement<HTMLElement>('shop-level-map');
  const gameArea = requireElement<HTMLElement>('shop-game-area');
  const shopScreen = requireElement<HTMLElement>('shop-screen');
  shopScreen.style.setProperty('--shop-scene-art', 'url("/prototype/assets/shop/moonlit-shop.webp")');
  shopScreen.style.setProperty('--shop-customer-art', 'url("/prototype/assets/shop/customers.webp")');
  const trail = requireElement<HTMLDivElement>('shop-level-trail');
  const shelves = requireElement<HTMLDivElement>('shop-shelves');
  const celebration = requireElement<HTMLDivElement>('shop-celebration');
  const coinTotal = document.createTextNode('0');
  const coinPile = document.createElement('span');
  coinPile.className = 'shop-coin-pile';
  coinPile.setAttribute('aria-hidden', 'true');
  requireElement<HTMLElement>('shop-round-coins').replaceChildren(coinTotal, coinPile);

  requireElement<HTMLButtonElement>('shop-back-btn').addEventListener('click', () => {
    leaveShop();
    if (deps.hostedSession) {
      deps.hostedSession.exit();
      return;
    }
    deps.returnToGameSelect();
  });
  requireElement<HTMLButtonElement>('shop-level-list-btn').addEventListener('click', returnFromShopGame);
  requireElement<HTMLButtonElement>('shop-order-replay-btn').addEventListener('click', replayOrder);
  requireElement<HTMLButtonElement>('shop-celebration-next-btn').addEventListener('click', finishShopCelebration);

  function openShop() {
    deps.showScreen('shop-screen');
    showLevelList();
  }

  function openLevel(levelId: ShopLevelId) {
    deps.showScreen('shop-screen');
    if (deps.hostedSession) {
      const returnLabel = deps.hostedSession.context.freePlay ? 'חזרה למשחקים' : 'חזרה למסלול';
      requireElement<HTMLButtonElement>('shop-level-list-btn').setAttribute('aria-label', returnLabel);
      const celebrationButton = requireElement<HTMLButtonElement>('shop-celebration-next-btn');
      celebrationButton.textContent = returnLabel;
      celebrationButton.setAttribute('aria-label', returnLabel);
      const backButton = requireElement<HTMLButtonElement>('shop-back-btn');
      backButton.querySelector<HTMLElement>('span:last-child')!.textContent = returnLabel;
      backButton.setAttribute('aria-label', returnLabel);
      backButton.title = returnLabel;
    }
    startLevel(levelId);
  }

  function leaveShop() {
    clearShopTimers();
    hideCelebration();
    stopRecordedSpeech();
    state.currentOrder = null;
    state.locked = false;
  }

  function showLevelList() {
    levelMap.classList.remove('hidden');
    gameArea.classList.add('hidden');
    renderLevelList();
  }

  function returnToLevelList() {
    clearShopTimers();
    hideCelebration();
    stopRecordedSpeech();
    showLevelList();
  }

  function returnFromShopGame() {
    if (deps.hostedSession) {
      leaveShop();
      deps.hostedSession.exit();
      return;
    }
    returnToLevelList();
  }

  function finishShopCelebration() {
    if (deps.hostedSession) {
      const stars = calculateMasteryStars({
        mistakes: state.mistakes,
        challengeSize: state.activeLevel.customerCount,
      });
      leaveShop();
      deps.hostedSession.complete(stars);
      return;
    }
    returnToLevelList();
  }

  function renderLevelList() {
    const profile = deps.getActiveProfile();
    requireElement<HTMLElement>('shop-profile-badge').textContent = `המסלול של ${profile.name}`;
    updateCoinBadges();

    trail.innerHTML = '';
    const currentLevelId = deriveCurrentLevelId();

    SHOP_LEVELS.forEach((level, index) => {
      const stars = getLevelStars(level.id);
      const isLocked = isLevelLocked(index);
      const isCurrent = !isLocked && level.id === currentLevelId && stars === 0;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'shop-level-node';
      button.classList.toggle('is-locked', isLocked);
      button.classList.toggle('is-complete', stars > 0);
      button.classList.toggle('is-current', isCurrent);
      button.disabled = isLocked;
      button.setAttribute('aria-label', isLocked ? `${level.title}, נעול` : `${level.title}, ${level.subtitle}`);
      button.addEventListener('click', () => startLevel(level.id));

      const icon = document.createElement('span');
      icon.className = 'shop-level-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = isLocked ? '🔒' : level.icon;

      const copy = document.createElement('span');
      copy.className = 'shop-level-copy';
      const title = document.createElement('strong');
      title.textContent = level.title;
      const subtitle = document.createElement('small');
      subtitle.textContent = level.subtitle;
      copy.append(title, subtitle);

      const starRow = document.createElement('span');
      starRow.className = 'shop-level-stars';
      starRow.setAttribute('aria-label', `${stars} מתוך 3 כוכבים`);
      for (let starIndex = 1; starIndex <= 3; starIndex++) {
        const star = document.createElement('span');
        star.className = 'shop-level-star';
        star.classList.toggle('is-filled', starIndex <= stars);
        star.textContent = '★';
        starRow.append(star);
      }

      button.append(icon, copy, starRow);
      trail.append(button);
    });
  }

  function startLevel(levelId: ShopLevelId) {
    const level = SHOP_LEVELS.find((candidate) => candidate.id === levelId);
    if (!level) {
      throw new Error(`Missing shop level ${levelId}`);
    }
    state.activeLevel = level;
    state.currentOrder = null;
    state.servedCustomers = 0;
    state.mistakes = 0;
    state.roundCoins = 0;
    coinPile.replaceChildren();
    state.locked = false;
    requireElement<HTMLElement>('shop-profile-badge').textContent = `המסלול של ${deps.getActiveProfile().name}`;
    clearShopTimers();
    hideCelebration();
    levelMap.classList.add('hidden');
    gameArea.classList.remove('hidden');
    gameArea.classList.remove('is-completing');
    const context = deps.hostedSession?.context;
    requireElement<HTMLElement>('shop-game-level-title').textContent = context?.freePlay
      ? 'החנות הקטנה'
      : context ? `שלב ${context.stageId}` : level.title;
    setFeedback('קונה חדש/ה בדרך לחנות');
    updateHud();
    const savedSession = loadShopSession(getShopStorage(), deps.getActiveProfile().id, level.id);
    const targetPool = getVocabularyPool({ pool: level.itemPool,
      rank: level.difficultyRank, language: getLearningLanguage(), activity: 'shop' });
    const shelfPool = getLevelTargetSource(level).map(item => item.id);
    if (savedSession
      && savedSession.currentOrder.shelfItemIds.length === level.shelfSize
      && savedSession.currentOrder.shelfItemIds.every(id => shelfPool.includes(id))
      && savedSession.currentOrder.targets.every(target => targetPool.includes(target.itemId))
      && savedSession.currentOrder.targets.length === (level.mode === 'double' ? 2 : 1)
      && savedSession.currentOrder.targets.every(target => target.required <= (level.mode === 'quantity' ? 3 : 1))) {
      restoreShopSession(savedSession);
      if (isOrderComplete(requireCurrentOrder())) {
        nextCustomer();
        return;
      }
      renderCustomer();
      renderShelves();
      renderBasket();
      setFeedback('הקשיבו להזמנה ובחרו מהמדף');
      updateHud();
      scheduleOrderPrompt();
      return;
    }
    nextCustomer();
  }

  function nextCustomer() {
    if (state.servedCustomers >= state.activeLevel.customerCount) {
      completeLevel();
      return;
    }

    state.locked = false;
    state.customerEmoji = randomFrom(SHOP_CUSTOMER_EMOJIS);
    state.customerName = randomFrom(SHOP_CUSTOMER_NAMES);
    state.currentOrder = createOrder();
    renderCustomer();
    renderShelves();
    renderBasket();
    setFeedback('הקשיבו להזמנה ובחרו מהמדף');
    updateHud();
    saveActiveShopSession();
    scheduleOrderPrompt();
  }

  // The spoken request is delayed so the new customer settles first. A child may
  // answer before it fires, so the prompt must never replace a queued
  // confirmation or the round would stay locked forever.
  function scheduleOrderPrompt() {
    orderPromptTimer = scheduleTimer(() => {
      orderPromptTimer = null;
      if (!state.locked) {
        speakOrder();
      }
    }, 600);
  }

  function cancelOrderPrompt() {
    if (orderPromptTimer !== null) {
      cancelTimer(orderPromptTimer);
      orderPromptTimer = null;
    }
  }

  function renderCustomer() {
    const language = getLearningLanguage();
    const order = requireCurrentOrder();
    configureTranslationHintButton(requireElement<HTMLButtonElement>('shop-translation-hint'), language, true);
    const isEnglishLearning = language === 'en';
    const orderPrompt = requireElement<HTMLElement>('shop-order-prompt');
    const customerIndex = SHOP_CUSTOMER_EMOJIS.indexOf(state.customerEmoji);
    const customer = requireElement<HTMLElement>('shop-customer-avatar');
    customer.style.backgroundPosition = `${customerIndex % 4 / 3 * 100}% ${Math.floor(customerIndex / 4) * 100}%`;
    requireElement<HTMLElement>('shop-customer-name').textContent = state.customerName;
    removeHebrewTranslationHint(orderPrompt);
    orderPrompt.replaceChildren(renderOrderSentence(order, language));
    orderPrompt.lang = language;
    orderPrompt.dir = isEnglishLearning ? 'ltr' : 'rtl';
    orderPrompt.tabIndex = isEnglishLearning ? 0 : -1;
    applyEnglishLearningTranslationHint(orderPrompt, language, createHebrewRequestSentence(order.targets));
    requireElement<HTMLButtonElement>('shop-order-replay-btn').hidden = false;
    requireElement<HTMLElement>('shop-customer-card').classList.remove('is-happy', 'is-leaving');
  }

  function renderShelves() {
    const order = requireCurrentOrder();
    const learningLanguage = getLearningLanguage();
    shelves.innerHTML = '';
    shelves.style.setProperty('--shop-shelf-columns', String(Math.min(4, order.shelfItems.length)));

    order.shelfItems.forEach((item) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'shop-item-tile has-item-label';
      tile.dataset.itemId = item.id;
      tile.setAttribute('aria-label', learningLanguage === 'he' ? item.hebrew : item.english);

      const illustration = document.createElement('span');
      illustration.className = 'shop-item-illustration';
      illustration.append(createShopItemArt(item.id));

      const label = document.createElement('span');
      label.className = 'shop-item-label';
      label.lang = learningLanguage === 'he' ? 'he' : 'en';
      label.dir = learningLanguage === 'he' ? 'rtl' : 'ltr';
      label.textContent = learningLanguage === 'he' ? item.hebrew : item.english;
      tile.append(illustration, label);

      applyEnglishLearningTranslationHint(tile, learningLanguage, item.hebrew);
      tile.addEventListener('click', () => selectItem(item, tile));
      shelves.append(tile);
    });
  }

  function selectItem(item: ShopItem, tile: HTMLButtonElement) {
    if (state.locked) {
      return;
    }

    // Any answer supersedes the pending request prompt; leaving it queued lets
    // it cancel the confirmation sequence that advances the customer.
    cancelOrderPrompt();

    const order = requireCurrentOrder();
    const language = getLearningLanguage();
    const target = order.targets.find((candidate) => candidate.item.id === item.id && candidate.served < candidate.required);
    if (!target) {
      state.mistakes += 1;
      tile.classList.remove('is-wrong');
      void tile.offsetWidth;
      tile.classList.add('is-wrong');
      setFeedback('כמעט. מקשיבים שוב');
      updateHud();
      saveActiveShopSession();
      scheduleTimer(() => replayOrder(), 180);
      return;
    }

    const completesOrder = willCompleteOrderAfterSelection(order, target);
    if (completesOrder) {
      state.locked = true;
      commitCorrectSelection(target, item, tile);
      state.servedCustomers += 1;
      saveActiveShopSession();
      updateHud();
      setFeedback(createSuccessFeedback(item, language));
      requireElement<HTMLElement>('shop-customer-card').classList.add('is-happy');
      const advanceToNextCustomer = () => nextCustomer();
      scheduleTimer(() => playRecordedSequenceWithCompletion(
        [pickAudio(item, language), language === 'en' ? vocabularyUiAudio('thank-you') : hebrewUiAudio('thank-you')],
        advanceToNextCustomer,
        advanceToNextCustomer,
      ), 120);
      return;
    }

    commitCorrectSelection(target, item, tile);
    setFeedback(`${createSuccessFeedback(item, language)} ממשיכים למלא את הסל`);
    saveActiveShopSession();
    playRecordedSequence([pickAudio(item, language)]);
  }

  function commitCorrectSelection(target: ShopOrderTarget, item: ShopItem, tile: HTMLButtonElement) {
    target.served += 1;
    state.roundCoins += 1;
    if (!deps.hostedSession) {
      saveCoins(getCoins() + 1);
    }
    animateCorrectTile(tile, item);
    renderBasket();
    updateHud();
  }

  function animateCorrectTile(tile: HTMLButtonElement, item: ShopItem) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    tile.classList.remove('is-correct');
    void tile.offsetWidth;
    tile.classList.add('is-correct');

    const basket = requireElement<HTMLElement>('shop-basket');
    const tileRect = tile.getBoundingClientRect();
    const basketRect = basket.getBoundingClientRect();
    const fly = document.createElement('span');
    fly.className = 'shop-fly-item';
    fly.append(createShopItemArt(item.id));
    fly.style.setProperty('--shop-fly-x', `${basketRect.left + basketRect.width / 2 - tileRect.left - tileRect.width / 2}px`);
    fly.style.setProperty('--shop-fly-y', `${basketRect.top + basketRect.height / 2 - tileRect.top - tileRect.height / 2}px`);
    tile.append(fly);
    fly.addEventListener('animationend', () => fly.remove(), { once: true });
  }

  function renderBasket() {
    const basket = requireElement<HTMLElement>('shop-basket');
    const order = state.currentOrder;
    if (!order) {
      basket.textContent = '🧺';
      return;
    }

    basket.innerHTML = '';
    const basketIcon = document.createElement('span');
    basketIcon.className = 'shop-basket-icon';
    basketIcon.append(createShopItemArt('shopping-bag'));
    basket.append(basketIcon);
  }

  function updateHud() {
    const level = state.activeLevel;
    requireElement<HTMLElement>('shop-served-progress').textContent = `🧺 ${state.servedCustomers}/${level.customerCount}`;
    coinTotal.data = String(getDisplayedCoins());
    const visibleCoins = Math.min(state.roundCoins, COINS_PER_TIER * MAX_COIN_TIERS);
    while (coinPile.childElementCount < visibleCoins) {
      const coin = createShopItemArt('star-coin');
      coin.style.setProperty('--tier', String(Math.floor(coinPile.childElementCount / COINS_PER_TIER)));
      coinPile.append(coin);
    }
    requireElement<HTMLButtonElement>('shop-order-replay-btn').disabled = state.locked;

    const order = state.currentOrder;
    if (!order) {
      requireElement<HTMLElement>('shop-basket-progress').textContent = 'סל ריק';
      return;
    }

    const served = order.targets.reduce((sum, target) => sum + target.served, 0);
    const required = order.targets.reduce((sum, target) => sum + target.required, 0);
    requireElement<HTMLElement>('shop-basket-progress').textContent = `בסל ${served}/${required}`;
    updateCoinBadges();
  }

  function updateCoinBadges() {
    requireElement<HTMLElement>('shop-coins-count').textContent = String(getDisplayedCoins());
  }

  function setFeedback(message: string) {
    requireElement<HTMLElement>('shop-feedback').textContent = message;
  }

  function requireCurrentOrder() {
    if (!state.currentOrder) {
      throw new Error('Missing active shop order');
    }
    return state.currentOrder;
  }

  function replayOrder() {
    if (!state.locked && state.currentOrder) {
      speakOrder();
    }
  }

  function speakOrder() {
    // Resolve the spoken request from the current order and learning language
    // rather than trusting a saved snapshot, so a restored round can never play
    // the other language's recording.
    const order = requireCurrentOrder();
    playRecordedSequence(getOrderAudio(order));
  }

  function getOrderAudio(order: ShopOrder) {
    return getLearningLanguage() === 'he' ? createHebrewRequestAudio(order.targets) : order.audioSources;
  }

  function getLearningLanguage(): 'en' | 'he' {
    return deps.getActiveProfile().language ?? 'en';
  }

  function createLocalizedOrder(
    englishRequest: EnglishRequest,
    shelfItems: ShopItem[],
    targets: ShopOrderTarget[],
  ): ShopOrder {
    const language = getLearningLanguage();
    const sentence = language === 'en' ? englishRequest.sentence : createHebrewRequestSentence(targets);
    const audioSources = language === 'en' ? englishRequest.audioSources : createHebrewRequestAudio(targets);
    return { sentence, audioSources, shelfItems, targets };
  }

  function willCompleteOrderAfterSelection(order: ShopOrder, selectedTarget: ShopOrderTarget) {
    return order.targets.every((target) => (
      target === selectedTarget
        ? target.served + 1 >= target.required
        : target.served >= target.required
    ));
  }

  function isOrderComplete(order: ShopOrder) {
    return order.targets.every((target) => target.served >= target.required);
  }

  function getShopStorage() {
    if (deps.hostedSession) {
      const { destination, profileLanguage, profileId } = deps.hostedSession.context;
      const deckKey = `shop-decks-${destination}-${profileLanguage}-${profileId}`;
      return {
        getItem: (key: string) => key === SHOP_WORD_DECK_STORAGE_KEY ? localStorage.getItem(deckKey) : hostedRoundRecords.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (key === SHOP_WORD_DECK_STORAGE_KEY) localStorage.setItem(deckKey, value);
          else hostedRoundRecords.set(key, value);
        },
      };
    }
    const prefix = getActivitySavePrefix(deps.getActiveProfile().id, 'wonder', getLearningLanguage());
    return {
      getItem: (key: string) => saveStorage.getItem(`${prefix}-${key}`),
      setItem: (key: string, value: string) => saveStorage.setItem(`${prefix}-${key}`, value),
    };
  }

  function saveActiveShopSession() {
    const order = requireCurrentOrder();
    saveShopSession(getShopStorage(), deps.getActiveProfile().id, state.activeLevel.id, {
      servedCustomers: state.servedCustomers,
      mistakes: state.mistakes,
      roundCoins: state.roundCoins,
      customerEmoji: state.customerEmoji,
      customerName: state.customerName,
      currentOrder: {
        sentence: order.sentence,
        audioSources: [...order.audioSources],
        shelfItemIds: order.shelfItems.map((item) => item.id),
        targets: order.targets.map((target) => ({
          itemId: target.item.id,
          required: target.required,
          served: target.served,
        })),
      },
    });
  }

  function restoreShopSession(snapshot: ShopSessionSnapshot) {
    state.servedCustomers = snapshot.servedCustomers;
    state.mistakes = snapshot.mistakes;
    state.roundCoins = snapshot.roundCoins;
    state.customerEmoji = snapshot.customerEmoji;
    state.customerName = snapshot.customerName;
    const targets = snapshot.currentOrder.targets.map((target) => ({
      item: getShopItem(target.itemId),
      required: target.required,
      served: target.served,
    }));
    const language = getLearningLanguage();
    state.currentOrder = {
      sentence: language === 'he' ? createHebrewRequestSentence(targets) : snapshot.currentOrder.sentence,
      audioSources: language === 'he' ? createHebrewRequestAudio(targets) : [...snapshot.currentOrder.audioSources],
      shelfItems: snapshot.currentOrder.shelfItemIds.map(getShopItem),
      targets,
    };
    state.locked = false;
  }

  function completeLevel() {
    clearShopTimers();
    clearShopSession(getShopStorage(), deps.getActiveProfile().id, state.activeLevel.id);
    state.locked = true;
    const stars = calculateMasteryStars({
      mistakes: state.mistakes,
      challengeSize: state.activeLevel.customerCount,
    });
    if (!deps.hostedSession) {
      saveLevelStars(state.activeLevel.id, stars);
      renderLevelList();
    }
    showCelebration(stars);
    scheduleTimer(() => {
      if (deps.hostedSession) {
        leaveShop();
        deps.hostedSession.complete(stars);
        return;
      }
      returnToLevelList();
    }, SHOP_WIN_RETURN_DELAY_MS);
  }

  function showCelebration(stars: number) {
    gameArea.classList.add('is-completing');
    requireElement<HTMLElement>('shop-celebration-stars').textContent = formatStarRating(stars);
    requireElement<HTMLElement>('shop-celebration-subtitle').textContent =
      `${deps.getActiveProfile().name}, צברת ${stars} כוכבים ו-${state.roundCoins} מטבעות`;
    celebration.classList.add('is-visible');
    celebration.setAttribute('aria-hidden', 'false');
  }

  function hideCelebration() {
    celebration.classList.remove('is-visible');
    celebration.setAttribute('aria-hidden', 'true');
    gameArea.classList.remove('is-completing');
  }

  function createOrder(): ShopOrder {
    const level = state.activeLevel;
    const source = getLevelTargetSource(level);

    if (level.mode === 'color') {
      const [target] = drawTargetItems(1);
      return createLocalizedOrder(
        createEnglishRequest(definitePhrase(target)),
        createShelf(source, [target], level.shelfSize),
        [{ item: target, required: 1, served: 0 }],
      );
    }

    if (level.mode === 'quantity') {
      const [target] = drawTargetItems(1);
      const quantity = 1 + Math.floor(Math.random() * 3);
      return createLocalizedOrder(
        createEnglishRequest(quantityPhrase(target, quantity)),
        createShelf(source, [target], level.shelfSize),
        [{ item: target, required: quantity, served: 0 }],
      );
    }

    if (level.mode === 'double') {
      const targets = drawTargetItems(2);
      return createLocalizedOrder(
        createEnglishRequest(joinPhrases(indefinitePhrase(targets[0]), indefinitePhrase(targets[1]))),
        createShelf(source, targets, level.shelfSize),
        targets.map((item) => ({ item, required: 1, served: 0 })),
      );
    }

    const [target] = drawTargetItems(1);
    return createLocalizedOrder(
      createEnglishRequest(indefinitePhrase(target)),
      createShelf(source, [target], level.shelfSize),
      [{ item: target, required: 1, served: 0 }],
    );
  }

  function drawTargetItems(count: number) {
    const decks = JSON.parse(getShopStorage().getItem(SHOP_WORD_DECK_STORAGE_KEY) || '{}');
    const profileId = deps.getActiveProfile().id;
    const profileDecks = decks[profileId] || {};
    const { id, itemPool, difficultyRank } = state.activeLevel;
    const pool = getVocabularyPool({ pool: itemPool, rank: difficultyRank, language: getLearningLanguage(), activity: 'shop' });
    const deckKey = vocabularyDeckKey(id, pool);
    const result = drawVocabularyRound({
      pool,
      count,
      state: profileDecks[deckKey] || null,
    });
    profileDecks[deckKey] = result.state;
    decks[profileId] = profileDecks;
    getShopStorage().setItem(SHOP_WORD_DECK_STORAGE_KEY, JSON.stringify(decks));
    return result.selection.map(getShopItem);
  }

  function getLevelTargetSource(level: ShopLevel) {
    return getShopItems(getVocabularyPool({ pool: level.itemPool, rank: level.difficultyRank,
      language: getLearningLanguage(), activity: 'shop-shelf' }));
  }

  function isLevelLocked(index: number) {
    return index > 0 && getLevelStars(SHOP_LEVELS[index - 1].id) === 0;
  }

  function deriveCurrentLevelId() {
    const firstPlayable = SHOP_LEVELS.find((level, index) => !isLevelLocked(index) && getLevelStars(level.id) === 0);
    return firstPlayable?.id || SHOP_LEVELS[SHOP_LEVELS.length - 1].id;
  }

  function readLevelProgress(): Record<string, Partial<Record<ShopLevelId, number>>> {
    return JSON.parse(getShopStorage().getItem(SHOP_LEVEL_PROGRESS_STORAGE_KEY) || '{}');
  }

  function getLevelStars(levelId: ShopLevelId) {
    const progress = readLevelProgress();
    return progress[deps.getActiveProfile().id]?.[levelId] || 0;
  }

  function saveLevelStars(levelId: ShopLevelId, stars: number) {
    const progress = readLevelProgress();
    const profileId = deps.getActiveProfile().id;
    const profileProgress = progress[profileId] || {};
    profileProgress[levelId] = Math.max(profileProgress[levelId] || 0, stars);
    progress[profileId] = profileProgress;
    getShopStorage().setItem(SHOP_LEVEL_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  }

  function getCoins() {
    const coins = JSON.parse(getShopStorage().getItem(SHOP_COINS_STORAGE_KEY) || '{}') as Record<string, number>;
    return coins[deps.getActiveProfile().id] || 0;
  }

  function getDisplayedCoins() {
    return deps.hostedSession ? state.roundCoins : getCoins();
  }

  function saveCoins(total: number) {
    const coins = JSON.parse(getShopStorage().getItem(SHOP_COINS_STORAGE_KEY) || '{}') as Record<string, number>;
    coins[deps.getActiveProfile().id] = total;
    getShopStorage().setItem(SHOP_COINS_STORAGE_KEY, JSON.stringify(coins));
  }

  function scheduleTimer(callback: () => void, delayMs: number) {
    const timerId = window.setTimeout(() => {
      state.timers = state.timers.filter((candidate) => candidate !== timerId);
      callback();
    }, delayMs);
    state.timers.push(timerId);
    return timerId;
  }

  function cancelTimer(timerId: number) {
    clearTimeout(timerId);
    state.timers = state.timers.filter((candidate) => candidate !== timerId);
  }

  function clearShopTimers() {
    state.timers.forEach((timerId) => clearTimeout(timerId));
    state.timers = [];
    orderPromptTimer = null;
  }

  return {
    openShop,
    openLevel,
    leaveShop,
  };
}

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing #${id}`);
  }
  return element as T;
}

function createShelf(source: ShopItem[], targets: ShopItem[], shelfSize: number) {
  const targetIds = new Set(targets.map((item) => item.id));
  const fillers = shuffle(source.filter((item) => !targetIds.has(item.id))).slice(0, shelfSize - targets.length);
  return shuffle([...targets, ...fillers]);
}

function createEnglishRequest(phrase: SpokenPhrase): EnglishRequest {
  return randomFrom([
    {
      sentence: `Can I have ${phrase.text}, please?`,
      audioSources: [vocabularyUiAudio('can-i-have'), ...phrase.audioSources, vocabularyUiAudio('please')],
    },
    {
      sentence: `I want ${phrase.text}, please!`,
      audioSources: [vocabularyUiAudio('i-want'), ...phrase.audioSources, vocabularyUiAudio('please')],
    },
    {
      sentence: `I would like ${phrase.text}, please.`,
      audioSources: [vocabularyUiAudio('i-would-like'), ...phrase.audioSources, vocabularyUiAudio('please')],
    },
    {
      sentence: `Do you have ${phrase.text}?`,
      audioSources: [vocabularyUiAudio('do-you-have'), ...phrase.audioSources],
    },
  ]);
}

function renderOrderSentence({ sentence, targets }: ShopOrder, language: 'en' | 'he') {
  const prompt = document.createElement('span');
  let offset = 0;

  for (const { item, required } of targets) {
    const word = language === 'he' ? item.hebrew : englishOrderItemName(item, required);
    const start = sentence.indexOf(word, offset);
    if (start === -1) continue;

    const highlight = document.createElement('span');
    highlight.className = 'shop-order-item';
    highlight.textContent = word;
    if (item.category === 'colors') highlight.dataset.itemColor = item.id.split('-')[0];
    prompt.append(sentence.slice(offset, start), highlight);
    offset = start + word.length;
  }

  prompt.append(sentence.slice(offset));
  return prompt;
}

function createHebrewRequestSentence(targets: ShopOrderTarget[]) {
  if (targets.length === 2) {
    return `אפשר בבקשה ${targets[0].item.hebrew} וגם ${targets[1].item.hebrew}?`;
  }

  const target = targets[0];
  return target.required === 1
    ? `אפשר בבקשה ${target.item.hebrew}?`
    : `אפשר בבקשה ${target.item.hebrew}, בכמות ${target.required}?`;
}

// Spoken Hebrew orders are assembled from committed word and UI clips so a
// child who cannot read still hears exactly what the customer asks for.
function createHebrewRequestAudio(targets: ShopOrderTarget[]): string[] {
  const opening = [hebrewUiAudio('can-i-have')];
  if (targets.length === 2) {
    return [
      ...opening,
      hebrewWordAudio(targets[0].item.id),
      hebrewUiAudio('and'),
      hebrewWordAudio(targets[1].item.id),
    ];
  }

  const target = targets[0];
  if (target.required === 1) {
    return [...opening, hebrewWordAudio(target.item.id)];
  }

  const numberClip = HEBREW_NUMBER_UI[target.required];
  if (!numberClip) {
    throw new Error(`Missing Hebrew number audio for quantity ${target.required}`);
  }
  return [...opening, hebrewWordAudio(target.item.id), hebrewUiAudio('quantity'), hebrewUiAudio(numberClip)];
}

function pickAudio(item: ShopItem, language: 'en' | 'he') {
  return language === 'en' ? vocabularyWordAudio(item.id) : hebrewWordAudio(item.id);
}

function createSuccessFeedback(item: ShopItem, language: 'en' | 'he') {
  return language === 'en'
    ? `✨ ${item.english} ${item.drawing}`
    : `✨ ${item.hebrew} ${item.drawing}`;
}

function indefinitePhrase(item: ShopItem) {
  if (MASS_ITEMS.has(item.id)) {
    return { text: item.english, audioSources: [vocabularyWordAudio(item.id)] };
  }

  const article = /^[aeiou]/i.test(item.english) ? 'an' : 'a';
  return {
    text: `${article} ${item.english}`,
    audioSources: [vocabularyUiAudio(article), vocabularyWordAudio(item.id)],
  };
}

function definitePhrase(item: ShopItem) {
  return {
    text: `the ${item.english}`,
    audioSources: [vocabularyUiAudio('the'), vocabularyWordAudio(item.id)],
  };
}

function quantityPhrase(item: ShopItem, quantity: number) {
  return {
    text: `${NUMBER_WORDS[quantity]} ${englishOrderItemName(item, quantity)}`,
    audioSources: [
      vocabularyUiAudio(NUMBER_WORDS[quantity]),
      quantity === 1 ? vocabularyWordAudio(item.id) : vocabularyPluralAudio(item.id),
    ],
  };
}

function englishOrderItemName(item: ShopItem, quantity: number) {
  return quantity === 1 ? item.english : pluralize(item.english);
}

function joinPhrases(first: SpokenPhrase, second: SpokenPhrase): SpokenPhrase {
  return {
    text: `${first.text} and ${second.text}`,
    audioSources: [...first.audioSources, vocabularyUiAudio('and'), ...second.audioSources],
  };
}

function pluralize(english: string) {
  const compact = english.replace(/\s+/g, '-');
  if (PLURALS[compact]) {
    return PLURALS[compact];
  }
  if (/[^aeiou]y$/i.test(english)) {
    return `${english.slice(0, -1)}ies`;
  }
  if (/(s|x|z|ch|sh)$/i.test(english)) {
    return `${english}es`;
  }
  return `${english}s`;
}

function getShopItem(id: string) {
  const item = SHOP_ITEMS.find((candidate) => candidate.id === id);
  if (!item) {
    throw new Error(`Missing shop item ${id}`);
  }
  return item;
}

function getShopItems(ids: string[]) {
  return ids.map(getShopItem);
}

function randomFrom<T>(items: T[]) {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}
