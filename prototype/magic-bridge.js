import { FREE_PLAY_BRIDGES } from './shared/bridge-levels.mjs';

const LANDSCAPES = {
  forest: ['forest/forest-video-03', 'forest/forest-video-02', 'forest/forest-video-05'],
  reef: ['reef/reef-video-05', 'reef/reef-video-06', 'reef/reef-video-07'],
};
const CHEERS = ['נבט בדרך לאדוה!', 'ממשיכים יחד!', 'בדרך לזוהר!'];
const speechAudio = clip => `./assets/magic-bridge/audio/he/${clip}.mp3`;
// The other games play their recordings at this speed too.
export const SPEECH_RATE = 1.5;

// 8 − 5 = 3, shown over a gap of 3. Each step lasts at least as long as its sentence.
export const EXAMPLE = {
  from: 8, cover: 5, width: 3, planks: [6, 4, 5, 7], scale: 6,
  steps: {
    plank: { clip: 'example-plank', text: 'הנה קרש באורך 8', duration: 2900 },
    cover: { clip: 'example-cover', text: 'מכסים אותו בקרש באורך 5', duration: 2900 },
    left: { clip: 'example-left', text: 'נשאר חלק באורך 3', duration: 2400 },
    fit: { clip: 'example-fit', text: 'והוא מתאים בדיוק לגשר!', duration: 2600 },
  },
};
export const EXACT_PAUSE = 1300;
const HAND_TAP = 1100;
const QUESTIONS = {
  1: ['add-one', 'איזה קרש ישלים את הגשר?'],
  2: ['add-two', 'אילו שני קרשים ישלימו את הגשר?'],
  3: ['add-three', 'אילו שלושה קרשים ישלימו את הגשר?'],
};
const hand = '<svg class="bridge-hand" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.84 15.87l-4.54-2.26a1.2 1.2 0 0 0-.54-.11H13v-6a1.5 1.5 0 0 0-3 0v10.74l-3.43-.72a1.1 1.1 0 0 0-1.03.3l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27a1.5 1.5 0 0 0-.89-1.58Z"/></svg>';
const star = '<svg class="star" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 20.5 10.8 30 12.3 23 19.3 25 29 16 24.6 7 29 9 19.3 2 12.3 11.5 10.8Z"/></svg>';

// Up to twelve, children can count single slots. Longer gaps are measured in tens.
function slots(width) {
  if (width <= 12) return '<i></i>'.repeat(width);
  const groups = [...Array(Math.floor(width / 10)).fill(10), width % 10].filter(Boolean);
  return groups.map(size => `<i class="bridge-group" style="flex-grow:${size}"></i>`).join('');
}

// Every plank in a round shares one scale, so its length always means the same number.
function layOut(crossings) {
  const unit = Math.min(6, 54 / Math.max(...crossings.map(({width}) => width)));
  const banks = crossings.map(({width}, i) => {
    const middle = i * 100 + 50;
    const left = middle - width * unit / 2;
    return { left, right: middle + width * unit / 2, start: left - 20 };
  });
  return { unit, banks };
}

const scenery = crossings => '<div class="bridge-bank"></div>'
  + crossings.map(() => '<div class="bridge-span"></div><div class="bridge-bank"></div>').join('');

export function openMagicBridge({ crossings = FREE_PLAY_BRIDGES, world = 'forest', journey = false, showExample = true, onClose = () => {} } = {}) {
  const { unit, banks } = layOut(crossings);
  const farBank = banks.at(-1).right;
  const stars = star.repeat(crossings.length);
  const game = document.createElement('dialog');
  game.id = 'magic-bridge';
  game.setAttribute('aria-label', 'גשר הקסם');
  game.dataset.world = world;
  game.classList.toggle('is-long', crossings.some(({width}) => width > 12));
  game.style.setProperty('--unit', `${unit}cqw`);
  game.innerHTML = `
    <div class="bridge-view" dir="ltr">
      ${LANDSCAPES[world].map(landscape => `<img class="bridge-bg" alt="" src="./assets/${landscape}.jpg">`).join('')}
      <div class="bridge-water"></div>
      <div class="bridge-track">
        ${scenery(crossings)}
        <img class="bridge-friend nevet" src="./assets/forest/companion-nevet.webp" alt="נבט">
        <img class="bridge-friend adva" src="./assets/forest/companion-adva.webp" alt="אדוה">
        <img class="bridge-friend zohar" src="./assets/forest/companion-zohar.webp" alt="זוהר">
        <div class="bridge-goal">${stars}</div>
      </div>
      <div class="bridge-counter" role="img">${stars}</div>
      <div class="bridge-equation" aria-live="polite"></div>
      <div class="bridge-reward"></div>
    </div>
    <button class="bridge-back" type="button" aria-label="${journey ? 'חזרה למפה' : 'חזרה למשחק חופשי'}">×</button>
    <div class="bridge-controls">
      <div class="bridge-message">
        <button type="button" class="bridge-say" aria-label="לשמוע שוב">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5ZM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>
        </button>
        <p role="status"></p>
        <button type="button" class="bridge-help" aria-label="לראות שוב את הדוגמה">?</button>
      </div>
      <button type="button" class="bridge-undo" aria-label="החזרת הקרש האחרון">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 10l6 6M3 10h10q8 0 8 9"/></svg>
      </button>
      <div class="bridge-bench" dir="ltr"></div>
      <div class="bridge-tray" dir="ltr"></div>
      <div class="bridge-actions">
        ${journey ? '' : '<button type="button" class="bridge-replay">נשחק שוב</button>'}
        <button type="button" class="${journey ? 'bridge-continue' : 'bridge-more'}">${journey ? 'ממשיכים במסע' : 'למשחקים נוספים'}</button>
      </div>
    </div>`;
  const find = selector => game.querySelector(selector);
  const tray = find('.bridge-tray');
  const bench = find('.bridge-bench');
  const equation = find('.bridge-equation');
  const message = find('p');
  const speech = new Audio();
  const undo = find('.bridge-undo');
  const track = find('.bridge-track');
  const backgrounds = game.querySelectorAll('.bridge-bg');
  const spans = game.querySelectorAll('.bridge-span');
  const islands = game.querySelectorAll('.bridge-bank');
  const nevet = find('.nevet');
  const adva = find('.adva');
  const zohar = find('.zohar');
  const counter = find('.bridge-counter');
  const goal = find('.bridge-goal');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index;
  let placed;
  let completed = false;

  islands[0].style.left = '-15cqw';
  islands[crossings.length].style.right = `${100 - (farBank + 86)}cqw`;

  function openGap(i, width, scale = unit) {
    const middle = i * 100 + 50;
    const left = middle - width * scale / 2;
    const right = middle + width * scale / 2;
    islands[i].style.right = `${100 - left}cqw`;
    islands[i + 1].style.left = `${right}cqw`;
    spans[i].style.left = `${left}cqw`;
    spans[i].style.width = `${right - left}cqw`;
    spans[i].innerHTML = `<div class="bridge-slots">${slots(width)}</div>
      ${crossings[i].kind === 'subtraction' ? `<div class="bridge-need"><b>${width}</b></div>` : ''}`;
  }

  function play() {
    speech.currentTime = 0;
    speech.play().catch(error => {
      if (error.name !== 'AbortError') console.error('Unable to play the bridge instruction', error);
    });
  }

  function say(clip, text) {
    message.textContent = text;
    speech.src = speechAudio(clip);
    speech.playbackRate = SPEECH_RATE;
    play();
  }

  function setStars(count) {
    counter.setAttribute('aria-label', `${count} מתוך 3 כוכבים`);
    for (const group of [counter, goal]) {
      Array.from(group.children).forEach((item, i) => item.classList.toggle('lit', i < count));
    }
  }

  function pan(position) {
    track.style.transform = `translateX(${-100 * position}%)`;
    backgrounds.forEach((bg, i) => {
      bg.style.opacity = i === 0 ? 1 : Math.min(1, Math.max(0, position - i + 1));
      bg.style.translate = `${(i - position) * 8}cqw 0`;
    });
    counter.style.opacity = Math.min(1, Math.max(0, 4 - position * 2));
  }

  function reset() {
    index = 0;
    crossings.forEach(({width}, i) => openGap(i, width));
    find('.bridge-reward').replaceChildren();
    nevet.style.left = `${banks[0].start}cqw`;
    adva.style.left = `${banks[0].right + 12}cqw`;
    zohar.style.left = `${farBank + 5}cqw`;
    goal.style.left = `${farBank - 1}cqw`;
    pan(0);
    setStars(0);
    begin();
  }

  function begin() {
    const {kind} = crossings[index];
    game.dataset.kind = kind;
    if (kind === 'subtraction') void beginSubtraction();
    else beginAddition();
  }

  function beginAddition() {
    const {planks, initial} = crossings[index];
    placed = [...initial];
    offer(planks.map(length => {
      const button = plankButton(length);
      button.setAttribute('aria-label', `קרש באורך ${length}`);
      enablePlacement(button, [spans[index]], () => place(length, button));
      return button;
    }));
    render();
  }

  function offer(buttons) {
    game.dataset.phase = 'building';
    tray.inert = false;
    tray.replaceChildren(...buttons);
  }

  async function beginSubtraction() {
    const {from, width, planks} = crossings[index];
    if (showExample) {
      showExample = false;
      if (!await playExample()) return;
      openGap(index, width);
    }
    // The end of the plank sits right under the gap, so what is left lines up with it.
    layOnBench(from, { left: 50 + width * unit / 2 - from * unit });
    equation.textContent = `${from} − ? = ${width}`;
    say('subtract', `באיזה קרש נכסה כדי שיישארו ${width}?`);
    offer(planks.map(length => {
      const button = coverButton(length);
      button.setAttribute('aria-pressed', 'false');
      // Addition teaches children to put planks in the gap, so a cover dropped there also lands on the bench.
      enablePlacement(button, [bench, spans[index]], () => void cover(length, button));
      return button;
    }));
    focusTray();
  }

  function coverButton(length) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bridge-choice';
    button.dataset.length = length;
    button.innerHTML = `<b>${length}</b>`;
    button.setAttribute('aria-label', `לכסות בקרש באורך ${length}`);
    return button;
  }

  async function playExample() {
    const {from, cover: covered, width, planks, scale, steps} = EXAMPLE;
    const left = 50 + width * scale / 2 - from * scale;
    const buttons = planks.map(coverButton);
    const picked = buttons[planks.indexOf(covered)];
    const show = ({clip, text}, sum) => {
      say(clip, text);
      equation.textContent = sum;
    };
    game.dataset.phase = 'example';
    tray.inert = true;
    tray.replaceChildren(...buttons);
    openGap(index, width, scale);
    layOnBench(from, { left, scale });
    show(steps.plank, `${from} − ? = ${width}`);
    if (!await pause(steps.plank.duration)) return false;

    show(steps.cover, `${from} − ? = ${width}`);
    picked.insertAdjacentHTML('beforeend', hand);
    if (!await pause(HAND_TAP)) return false;
    picked.setAttribute('aria-pressed', 'true');
    layOnBench(from, { left, scale, covered });
    slide(find('.bench-cover'), picked.getBoundingClientRect(), 600);
    if (!await pause(steps.cover.duration - HAND_TAP)) return false;

    show(steps.left, `${from} − ${covered} = ${width}`);
    layOnBench(from, { left, scale, covered, label: width, fits: true });
    if (!await pause(steps.left.duration)) return false;

    show(steps.fit, `${from} − ${covered} = ${width}`);
    lift(width, covered, scale);
    return pause(steps.fit.duration);
  }

  function layOnBench(from, { left, scale = unit, covered = 0, label = '', fits = false }) {
    bench.classList.toggle('is-tens', from > 20);
    bench.style.setProperty('--unit', `${scale}cqw`);
    bench.style.left = `${left}cqw`;
    bench.style.width = `${from * scale}cqw`;
    bench.innerHTML = covered
      ? `<div class="bench-plank"></div>
        <div class="bench-cover" style="width:${covered * scale}cqw"><b>${covered}</b></div>
        <div class="bench-left${fits ? ' is-fit' : ''}" style="left:${covered * scale}cqw"><b>${label}</b></div>`
      : `<div class="bench-plank"><b>${from}</b></div>`;
  }

  async function cover(length, source) {
    const {from, width} = crossings[index];
    const left = from - length;
    const start = source.getBoundingClientRect();
    layOnBench(from, { left: parseFloat(bench.style.left), covered: length, label: left, fits: left === width });
    slide(find('.bench-cover'), start);
    for (const button of tray.children) button.setAttribute('aria-pressed', String(button === source));
    equation.textContent = `${from} − ${length} = ${left}`;
    spans[index].querySelector('.bridge-outline')?.remove();
    if (left !== width) {
      // Straight above the leftover, its outline shows how far it misses the gap.
      spans[index].querySelector('.bridge-need')
        .insertAdjacentHTML('beforebegin', `<div class="bridge-outline" style="width:${left * unit}cqw"></div>`);
      if (left > width) say('left-too-long', `נשארו ${left}, יותר מדי. נסו מספר גדול יותר`);
      else say('left-too-short', `נשארו ${left}, פחות מדי. נסו מספר קטן יותר`);
      return;
    }
    game.dataset.phase = 'crossing';
    tray.inert = true;
    say('exact', `נשארו בדיוק ${width}!`);
    if (!await pause(EXACT_PAUSE)) return;
    lift(width, length, unit);
    void cross();
  }

  // The part left on the bench moves up and becomes the bridge.
  function lift(width, covered, scale) {
    const piece = plankButton(width, scale);
    piece.disabled = true;
    const cut = find('.bench-left').getBoundingClientRect();
    find('.bench-left').remove();
    find('.bench-plank').style.width = `${covered * scale}cqw`;
    spans[index].append(piece);
    slide(piece, cut, 420);
  }

  function slide(element, from, duration = 240) {
    if (reduced.matches) return;
    const to = element.getBoundingClientRect();
    element.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
      { transform: 'translate(0,0)' },
    ], {duration, easing: 'ease-out'});
  }

  function plankButton(length, scale = unit) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bridge-plank';
    button.dataset.length = length;
    button.style.setProperty('--length', length);
    button.style.setProperty('--wood', `${length * scale}cqw`);
    button.innerHTML = `<span><b>${length}</b></span>`;
    return button;
  }

  function enablePlacement(button, targets, choose) {
    let drag;
    button.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, y: event.clientY, moved: false };
    };
    button.onpointermove = event => {
      if (!button.hasPointerCapture(event.pointerId)) return;
      const x = event.clientX - drag.x;
      const y = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(x, y) < 14) return;
      drag.moved = true;
      button.style.translate = `${x}px ${y}px`;
      button.style.zIndex = 2;
    };
    button.onpointerup = event => {
      if (!button.hasPointerCapture(event.pointerId) || !drag.moved) return;
      const plank = button.getBoundingClientRect();
      const reached = targets.some(target => {
        const place = target.getBoundingClientRect();
        return plank.top < place.bottom && plank.bottom > place.top && plank.left < place.right && plank.right > place.left;
      });
      if (reached) choose();
    };
    button.onlostpointercapture = () => {
      button.style.translate = '';
      button.style.zIndex = '';
    };
    button.onclick = event => {
      if (!event.detail || !drag?.moved) choose();
    };
  }

  function puzzle() {
    const {width, pieces, planks} = crossings[index];
    const remaining = width - placed.reduce((a, b) => a + b, 0);
    const missing = pieces - placed.length;
    const swap = missing === 1 && (!planks.includes(remaining) || placed.includes(remaining));
    return { remaining, missing, swap };
  }

  function place(length, source) {
    const {remaining, missing, swap} = puzzle();
    if (length > remaining || (missing === 1 && length < remaining)) {
      if (swap) play();
      else if (length > remaining) say('too-long', 'הקרש ארוך מדי. נסו קרש קצר יותר');
      else say('too-short', 'הקרש קצר מדי. נסו קרש ארוך יותר');
      const preview = plankButton(length);
      preview.classList.add('bridge-miss');
      preview.inert = true;
      spans[index].querySelector('.bridge-miss')?.remove();
      spans[index].append(preview);
      preview.onanimationend = () => preview.remove();
      return;
    }
    const from = source.getBoundingClientRect();
    placed.push(length);
    render();
    slide(spans[index].lastElementChild, from);
  }

  function render() {
    const {planks, width} = crossings[index];
    const {missing, swap} = puzzle();
    game.classList.toggle('needs-swap', swap);
    equation.textContent = `${[...placed, ...Array(missing).fill('?')].join(' + ')} = ${width}`;
    undo.disabled = !placed.length || !missing;
    spans[index].querySelectorAll('button').forEach(button => button.remove());
    for (const length of placed) {
      const button = plankButton(length);
      button.setAttribute('aria-label', `החזרת קרש באורך ${length}`);
      button.disabled = !missing;
      button.onclick = () => {
        placed.splice(placed.indexOf(length), 1);
        render();
      };
      spans[index].append(button);
    }
    Array.from(tray.children).forEach((button, i) => {
      button.disabled = placed.includes(planks[i]);
    });
    if (!missing) {
      void cross();
      return;
    }
    const [clip, text] = swap ? ['swap', 'נסו להחליף קרש אחד'] : QUESTIONS[missing];
    if (message.textContent !== text) say(clip, text);
    focusTray();
  }

  function focusTray() {
    if (game.open && !game.querySelector('button:enabled:focus')) {
      tray.querySelector('button:enabled').focus({preventScroll: true});
    }
  }

  function pause(duration) {
    return new Promise(resolve => setTimeout(() => resolve(game.open), duration));
  }

  function move(duration, draw) {
    return new Promise(resolve => {
      const start = performance.now();
      function frame(now) {
        if (!game.open) return resolve(false);
        const t = reduced.matches ? 1 : Math.max(0, Math.min(1, (now - start) / duration));
        draw((1 - Math.cos(t * Math.PI)) / 2, t);
        if (t === 1) resolve(true);
        else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  function walk(friend, start, end, progress, time) {
    friend.style.left = `${start + (end - start) * progress}cqw`;
    friend.style.translate = `0 ${-1.4 * Math.abs(Math.sin(time * 8 * Math.PI))}cqw`;
    friend.style.rotate = `${3 * Math.sin(time * 8 * Math.PI)}deg`;
  }

  async function cross() {
    game.dataset.phase = 'crossing';
    tray.inert = true;
    const {start} = banks[index];
    say(`cheer-${index + 1}`, CHEERS[index]);
    const last = index === crossings.length - 1;
    const finish = banks[index].right + (last ? 3 : 0);
    if (!await pause(600)) return;
    if (!await move(last ? 2000 : 1500, (p, t) => {
      walk(nevet, start, finish, p, t);
      if (index > 0) walk(adva, start + 10, finish + 12, p, t);
      if (last) {
        pan(index + .5 * p);
        walk(zohar, farBank + 5, farBank + 27, p, t);
        goal.style.left = `${farBank - 1 + p * 12}cqw`;
      }
    })) return;
    setStars(index + 1);
    if (!await move(380, (_, t) => {
      const hop = `0 ${-2 * Math.sin(t * Math.PI)}cqw`;
      nevet.style.translate = adva.style.translate = hop;
      if (last) zohar.style.translate = hop;
    })) return;
    if (last) {
      game.dataset.phase = 'complete';
      find('.bridge-reward').innerHTML = stars;
      say('done', 'שלושה גשרים, שלושה כוכבים!');
      completed = true;
      find('.bridge-actions button').focus();
      return;
    }
    const next = banks[index + 1].start;
    if (!await move(1500, (p, t) => {
      pan(index + p);
      walk(nevet, finish, next, p, t);
      walk(adva, finish + 12, next + 10, p, t);
    })) return;
    index++;
    begin();
  }

  find('.bridge-back').onclick = find('.bridge-actions button:last-child').onclick = () => game.close();
  undo.onclick = () => {
    placed.pop();
    render();
  };
  find('.bridge-say').onclick = play;
  find('.bridge-help').onclick = () => {
    showExample = true;
    begin();
  };
  if (!journey) find('.bridge-replay').onclick = reset;
  game.onclose = () => {
    speech.pause();
    game.remove();
    onClose(completed);
  };
  reset();
  document.body.append(game);
  game.showModal();
}
