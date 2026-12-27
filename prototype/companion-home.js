import { FOREST_CHARACTERS } from './shared/destinations.mjs';
import { VOCABULARY } from './shared/vocabulary-catalog.mjs';
import {
  CHALLENGE_STARS, COMPANION_SPOT, HOME_ITEMS, HOME_WORLDS, SCENE_ASPECT,
  buyItem, clampToScene, getHome, getShopItems, moveItem, openHomeSave, unlockItem, writeHomeSave,
} from './shared/companion-home.mjs';
import { playShow, showerStars } from './companion-home-shows.js';

const WORDS = new Map(VOCABULARY.map(word => [word.id, word]));
const DRAG_THRESHOLD = { touch: 14, pen: 8, mouse: 5 };
const ARROW_STEPS = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -3.2], ArrowDown: [0, 3.2] };
const WIN_NOTES = [523, 659, 784, 1047];
const GREETING_NOTES = [659, 880];

const SYMBOLS = `<svg class="home-symbols" aria-hidden="true"><defs>
  <linearGradient id="home-gold" x2=".3" y2="1"><stop stop-color="#fff883"/><stop offset=".5" stop-color="#ffcf21"/><stop offset="1" stop-color="#ff9413"/></linearGradient>
  <symbol id="home-star" viewBox="0 0 32 32"><path d="M14 3Q16 -1 18 3L21.5 10L29 11Q33 12 30 15L24.5 20.5L25.7 28Q26 32 22.5 30L16 26.5L9.2 30Q6 31.5 6.4 28L7.4 20.5L2 15Q-1 11.6 3.3 11L10.5 10Z" fill="url(#home-gold)" stroke="#c86d10" stroke-width="1.65"/><path d="M4.5 13L12 12L15.7 4" fill="none" stroke="#fffec8" stroke-width="2.25"/></symbol>
  <symbol id="home-forest" viewBox="0 0 32 32"><path d="M8 24C-1 12 14 4 29 3C29 18 23 31 8 24Z" fill="#a9db47" stroke="#356728" stroke-width="1.5"/><path d="M8 24Q19 17 29 3Q30 32 8 24" fill="#5fa638" stroke="none"/><path d="M3 29Q10 18 23 10M11 20L12 13M14 18L21 18" fill="none" stroke="#fff7bd" stroke-width="2.3"/></symbol>
  <symbol id="home-reef" viewBox="0 0 32 32"><path d="M10 26C3 21 -2 14 4 11Q3 6 9 6Q11 1 16 4Q21 1 23 6Q29 6 28 11C34 14 29 21 22 26L23 29H9Z" fill="#ffa68d" stroke="#974350" stroke-width="1.6"/><path d="M5 12L13 23L10 7M16 5V23M27 12L19 23L22 7M10 26H22" fill="none" stroke="#ffe5bc" stroke-width="2"/></symbol>
  <symbol id="home-down" viewBox="0 0 24 24"><path d="m4 9 8 8 8-8"/></symbol>
  <symbol id="home-add" viewBox="0 0 24 24"><path d="M12 3V21M3 12H21"/></symbol>
  <symbol id="home-close" viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5"/></symbol>
  <symbol id="home-tick" viewBox="0 0 24 24"><path d="M4 13L10 19L21 6"/></symbol>
  <symbol id="home-speaker" viewBox="0 0 24 24"><path fill="currentColor" stroke="none" d="M2 8H6L12 3V21L6 16H2Z"/><path d="M15 8Q19 12 15 16M18.5 5Q25 12 18.5 19" stroke-width="2.2"/></symbol>
  <symbol id="home-lock" viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="3" fill="currentColor" stroke="none"/><path d="M7 10V7A5 5 0 0 1 17 7V10"/></symbol>
  <symbol id="home-undo" viewBox="0 0 24 24"><path d="M3 5V11H9M3 11A9 9 0 1 1 5 18"/></symbol>
  <symbol id="home-shop" viewBox="0 0 36 32"><rect x="5" y="10" width="26" height="20" rx="2" stroke="#894320" stroke-width="1.5" fill="#ffe6a2"/><path d="M10 30V19H18V30M21 19H28V25H21Z" fill="#9f5933" stroke="none"/><path d="M2 11L6 3H30L34 11V13Q30 19 26 13Q22 19 18 13Q14 19 10 13Q6 19 2 13Z" stroke="#993d1b" stroke-width="1.5" fill="#ff7541"/><path d="M10 11L12 3H17L16 13Q13 18 10 13ZM20 13L19 3H24L26 11V13Q23 18 20 13Z" fill="#fff1c4" stroke="none"/></symbol>
</defs></svg>`;

const icon = id => `<svg class="home-icon home-icon-${id}" aria-hidden="true"><use href="#home-${id}"/></svg>`;
const itemArt = id => `<i class="home-art" data-art="${id}" aria-hidden="true"></i>`;
const wordAudio = (language, id) => `../src/assets/audio/vocabulary/${language}/words/${id}.mp3`;

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function pickOptions(answer) {
  const others = Object.keys(HOME_ITEMS).filter(id => id !== answer);
  const first = pickRandom(others);
  const options = [first, pickRandom(others.filter(id => id !== first))];
  options.splice(Math.floor(Math.random() * 3), 0, answer);
  return options;
}

export function openCompanionHome({ profile, companion: ownCompanion, world: startWorld, storage, onClose }) {
  const save = openHomeSave(profile.id, storage);
  const language = profile.learningLanguage;
  const audio = new Audio();
  const undoStacks = new Map();
  let world = startWorld;
  let companion = ownCompanion;
  // One of: room, friends, unlock { target, options }, earn { target, options, forItem }, buy { target }.
  let view = { type: 'room' };
  let spokenItem = null;
  let lastEarnWord = null;
  let grab = null;
  let ignoreClickOn = null;
  let stopShow = () => {};
  let sound = null;

  const root = document.createElement('section');
  root.className = 'companion-home';
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.innerHTML = `${SYMBOLS}<div class="home-frame"><div class="home-scene"></div><header class="home-hud"></header><div class="home-shop"></div></div><div class="home-card-layer" data-act="closeCard" hidden></div>`;
  const [scene, hud, shop, cardLayer] = ['.home-scene', '.home-hud', '.home-shop', '.home-card-layer'].map(selector => root.querySelector(selector));

  const home = () => getHome(save, world, companion);
  const undoStack = () => {
    const key = `${world}-${companion}`;
    if (!undoStacks.has(key)) undoStacks.set(key, []);
    return undoStacks.get(key);
  };
  const word = id => WORDS.get(id)[language === 'he' ? 'hebrew' : 'english'];
  const wordMarkup = id => `<bdi class="home-word" lang="${language}">${word(id)}</bdi>`;
  const persist = () => writeHomeSave(profile.id, save, storage);

  function speak(id) {
    audio.src = wordAudio(language, id);
    audio.play().catch(error => {
      if (error.name !== 'AbortError') console.error('Unable to play the item name', error);
    });
  }

  function chime(notes) {
    sound ??= new AudioContext();
    notes.forEach((frequency, index) => {
      const startsAt = sound.currentTime + index * 0.09;
      const oscillator = sound.createOscillator();
      const volume = sound.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.16, startsAt);
      volume.gain.exponentialRampToValueAtTime(0.001, startsAt + 0.32);
      oscillator.connect(volume).connect(sound.destination);
      oscillator.start(startsAt);
      oscillator.stop(startsAt + 0.34);
    });
  }

  const depthAt = (id, y) => Math.round((y + HOME_ITEMS[id][world].size / 2 * SCENE_ASPECT) * 10);

  function drawItemAt(element, { x, y }) {
    element.style.left = `${x}%`;
    element.style.top = `${y}%`;
    element.style.zIndex = depthAt(element.dataset.id, y);
  }

  function renderScene() {
    const items = Object.keys(home().items).map((id, index) => (
      `<button type="button" class="home-item${!save.hasMovedItem && index === 0 ? ' is-nudging' : ''}" data-act="touch" data-id="${id}" style="--size:${HOME_ITEMS[id][world].size}%" aria-label="${word(id)}">${itemArt(id)}</button>`
    )).join('');
    scene.innerHTML = `<div class="home-night"></div>${items}
      <div class="home-companion" data-friend="${companion}"><button type="button" class="home-companion-body" data-act="greet" aria-label="${FOREST_CHARACTERS[companion].name}"></button></div>
      <button type="button" class="home-say" data-act="repeat" ${spokenItem ? '' : 'hidden'}><span class="home-listen">${icon('speaker')}</span><span class="home-say-word">${spokenItem ? wordMarkup(spokenItem) : ''}</span></button>
      <p class="home-tip" ${save.hasMovedItem ? 'hidden' : ''}>גוררים כדי להזיז, נוגעים להפתעה!</p>
      <button type="button" class="home-undo" data-act="undo" ${undoStack().length ? '' : 'hidden'}>${icon('undo')}<span>ביטול הזזה</span></button>`;
    for (const element of scene.querySelectorAll('.home-item')) drawItemAt(element, home().items[element.dataset.id]);
  }

  function renderHud() {
    hud.innerHTML = `<button type="button" class="home-pill home-who" data-act="friends"><span class="home-avatar" data-friend="${companion}"></span>${FOREST_CHARACTERS[companion].name}${icon('down')}</button>
      <div class="home-worlds" role="group" aria-label="איזה בית?">${Object.entries(HOME_WORLDS).map(([id, { title }]) => `<button type="button" data-act="world" data-id="${id}" aria-pressed="${id === world}">${icon(id)}${title}</button>`).join('')}</div>
      <button type="button" class="home-pill home-balance" data-act="earn" aria-label="${save.stars} כוכבים. צוברים עוד">${icon('star')}<span>${save.stars}</span><span class="home-plus">${icon('add')}</span></button>
      <button type="button" class="home-leave" data-act="leave" aria-label="חזרה למפה">${icon('close')}</button>`;
  }

  function renderShop() {
    const { items, unlocked } = home();
    shop.innerHTML = `<div class="home-shop-name">${icon('shop')}חנות</div>${getShopItems(world).map(id => {
      const owned = Boolean(items[id]);
      const status = owned ? 'כבר בבית' : `${HOME_ITEMS[id].cost} כוכבים`;
      const badge = owned
        ? `<span class="home-owned">${icon('tick')}</span>`
        : `<span class="home-price">${icon('star')}${HOME_ITEMS[id].cost}</span>${unlocked.includes(id) ? '' : `<span class="home-lock">${icon('lock')}</span>`}`;
      return `<button type="button" class="home-tile" data-act="shop" data-id="${id}" aria-label="${word(id)}, ${status}">${itemArt(id)}${badge}</button>`;
    }).join('')}`;
  }

  function questionMarkup(id) {
    const question = language === 'he' ? `איפה ${HOME_ITEMS[id].hebrewWithThe}?` : `Find the ${word(id)}`;
    return `<h2 dir="${language === 'he' ? 'rtl' : 'ltr'}"><button type="button" class="home-listen" data-act="hear" aria-label="שומעים שוב">${icon('speaker')}</button><span lang="${language}">${question}</span></h2>`;
  }

  function challengeCard(instruction) {
    return `${questionMarkup(view.target)}<div class="home-options">${view.options.map(id => `<button type="button" class="home-option" data-act="answer" data-id="${id}" aria-label="${word(id)}">${itemArt(id)}</button>`).join('')}</div><p class="home-hint" role="status">${instruction}</p>`;
  }

  const cards = {
    friends: () => `<h2>הבית של מי?</h2><div class="home-options">${Object.values(FOREST_CHARACTERS).map(({ id, name }) => `<button type="button" class="home-option" data-act="visit" data-id="${id}"><span class="home-portrait" data-friend="${id}"></span>${name}</button>`).join('')}</div>`,
    unlock: () => challengeCard('מוצאים את התמונה ופותחים את הפריט בחנות'),
    earn: () => challengeCard(`מוצאים את התמונה ומקבלים ${CHALLENGE_STARS} כוכבים`),
    buy: () => {
      const { target } = view;
      const { cost } = HOME_ITEMS[target];
      const canBuy = save.stars >= cost;
      return `<h2>${wordMarkup(target)}</h2><div class="home-hero">${itemArt(target)}</div>
        <div class="home-wallet" dir="ltr">${icon('star')}${save.stars}<span>${canBuy ? '→' : '/'}</span>${icon('star')}${canBuy ? save.stars - cost : cost}</div>
        ${canBuy
    ? `<button type="button" class="home-buy" data-act="buy">קונים ${icon('star')}${cost}</button>`
    : `<button type="button" class="home-buy" data-act="earn">צוברים כוכבים ${icon('star')}</button>`}`;
    },
  };

  function renderCard() {
    const isOpen = view.type !== 'room';
    scene.inert = hud.inert = shop.inert = isOpen;
    cardLayer.hidden = !isOpen;
    cardLayer.innerHTML = isOpen
      ? `<div class="home-card" data-card="${view.type}">${cards[view.type]()}<button type="button" class="home-close" data-act="closeCard" aria-label="סגירה">${icon('close')}</button></div>`
      : '';
  }

  function render() {
    cancelGrab();
    stopShow();
    const { act, id } = document.activeElement.dataset;
    root.dataset.world = world;
    root.setAttribute('aria-label', `הבית של ${FOREST_CHARACTERS[companion].name}`);
    renderScene();
    renderHud();
    renderShop();
    renderCard();
    const area = view.type === 'room' ? root : cardLayer;
    const previous = act && area.querySelector(`[data-act="${act}"]${id ? `[data-id="${id}"]` : ''}`);
    (previous || area.querySelector('.home-card button') || root).focus({ preventScroll: true });
  }

  function show(next) {
    view = next;
    render();
  }

  function touchItem(id) {
    stopShow();
    spokenItem = id;
    speak(id);
    scene.querySelector('.home-say').hidden = false;
    scene.querySelector('.home-say-word').innerHTML = wordMarkup(id);
    stopShow = playShow(scene, id, world, home().items[id]);
  }

  function challenge(type, target, extra = {}) {
    show({ type, target, options: pickOptions(target), ...extra });
    speak(target);
  }

  function answer(id, button) {
    if (id !== view.target) {
      cardLayer.querySelector('.home-hint').textContent = 'כמעט! מנסים שוב';
      button.animate([{ translate: '-5% 0' }, { translate: '5% 0' }, { translate: '0 0' }], { duration: 190, iterations: 2 });
      speak(view.target);
      return;
    }
    audio.pause();
    chime(WIN_NOTES);
    showerStars(root);
    if (view.type === 'unlock') {
      unlockItem(home(), id);
      persist();
      show({ type: 'buy', target: id });
      return;
    }
    save.stars += CHALLENGE_STARS;
    persist();
    show(view.forItem ? { type: 'buy', target: view.forItem } : { type: 'room' });
    root.querySelector('.home-balance').classList.add('is-growing');
  }

  function place(id, from, wanted) {
    undoStack().push({ id, from });
    const spot = moveItem(home(), world, id, wanted);
    save.hasMovedItem = true;
    persist();
    const element = scene.querySelector(`.home-item[data-id="${id}"]`);
    drawItemAt(element, spot);
    scene.querySelector('.home-undo').hidden = false;
    scene.querySelector('.home-tip').hidden = true;
    scene.querySelector('.is-nudging')?.classList.remove('is-nudging');
  }

  function leave() {
    cancelGrab();
    stopShow();
    audio.pause();
    void sound?.close();
    document.removeEventListener('keydown', onKeydown);
    window.removeEventListener('blur', cancelGrab);
    root.remove();
    onClose();
  }

  const actions = {
    touch: touchItem,
    repeat: () => touchItem(spokenItem),
    greet() {
      stopShow();
      chime(GREETING_NOTES);
      stopShow = playShow(scene, 'companion', world, COMPANION_SPOT);
    },
    undo() {
      const { id, from } = undoStack().pop();
      moveItem(home(), world, id, from);
      persist();
      render();
    },
    friends: () => show({ type: 'friends' }),
    visit(id) {
      companion = id;
      spokenItem = null;
      show({ type: 'room' });
    },
    world(id) {
      world = id;
      spokenItem = null;
      audio.pause();
      render();
    },
    shop(id) {
      if (home().items[id]) touchItem(id);
      else if (home().unlocked.includes(id)) show({ type: 'buy', target: id });
      else challenge('unlock', id);
    },
    earn() {
      const target = pickRandom(Object.keys(HOME_ITEMS).filter(id => id !== lastEarnWord));
      lastEarnWord = target;
      challenge('earn', target, { forItem: view.type === 'buy' ? view.target : null });
    },
    hear: () => speak(view.target),
    answer,
    buy() {
      const { target } = view;
      buyItem(save, home(), world, target);
      persist();
      show({ type: 'room' });
      touchItem(target);
    },
    closeCard() {
      audio.pause();
      show({ type: 'room' });
    },
    leave,
  };

  function onKeydown(event) {
    if (event.key === 'Escape') {
      actions[view.type === 'room' ? 'leave' : 'closeCard']();
      return;
    }
    if (event.key === 'Tab') {
      const controls = [...root.querySelectorAll('button')].filter(control => control.getClientRects().length && !control.closest('[inert]'));
      const edge = event.shiftKey ? controls[0] : controls.at(-1);
      if (document.activeElement === edge || document.activeElement === root) {
        event.preventDefault();
        (event.shiftKey ? controls.at(-1) : controls[0]).focus();
      }
      return;
    }
    const step = ARROW_STEPS[event.key];
    const element = event.target.closest?.('.home-item');
    if (!step || !element || grab) return;
    event.preventDefault();
    stopShow();
    const { id } = element.dataset;
    const from = home().items[id];
    place(id, from, { x: from.x + step[0], y: from.y + step[1] });
  }

  function drag(event) {
    if (!grab || event.pointerId !== grab.pointerId) return;
    const moveX = event.clientX - grab.startX;
    const moveY = event.clientY - grab.startY;
    if (!grab.wanted) {
      if (Math.hypot(moveX, moveY) < DRAG_THRESHOLD[event.pointerType]) return;
      stopShow();
      grab.element.classList.add('is-held');
      ignoreClickOn = grab.element;
    }
    grab.wanted = clampToScene(world, grab.id, {
      x: grab.from.x + moveX / grab.bounds.width * 100,
      y: grab.from.y + moveY / grab.bounds.height * 100,
    });
    drawItemAt(grab.element, grab.wanted);
  }

  function cancelGrab() {
    if (!grab) return;
    const { element, from } = grab;
    grab = null;
    element.classList.remove('is-held');
    drawItemAt(element, from);
  }

  scene.addEventListener('pointerdown', event => {
    const element = event.target.closest('.home-item');
    ignoreClickOn = null;
    if (!element || event.button !== 0 || grab) return;
    const { id } = element.dataset;
    grab = {
      element, id, from: home().items[id], wanted: null,
      pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, bounds: scene.getBoundingClientRect(),
    };
    element.setPointerCapture(event.pointerId);
  });
  scene.addEventListener('pointermove', drag);
  scene.addEventListener('pointerup', event => {
    if (grab?.pointerId !== event.pointerId) return;
    drag(event);
    const { element, id, from, wanted } = grab;
    grab = null;
    element.classList.remove('is-held');
    if (wanted) place(id, from, wanted);
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    scene.addEventListener(type, event => { if (grab?.pointerId === event.pointerId) cancelGrab(); });
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button && button === ignoreClickOn) {
      ignoreClickOn = null;
      return;
    }
    if (button) actions[button.dataset.act](button.dataset.id, button);
    else if (event.target === cardLayer) actions.closeCard();
  });
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('blur', cancelGrab);

  document.body.append(root);
  render();
}
