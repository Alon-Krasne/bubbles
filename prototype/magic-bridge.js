import { FREE_PLAY_BRIDGES } from './shared/bridge-levels.mjs';

const LANDSCAPES = {
  forest: ['forest/forest-video-03', 'forest/forest-video-02', 'forest/forest-video-05'],
  reef: ['reef/reef-video-05', 'reef/reef-video-06', 'reef/reef-video-07'],
};
const CHEERS = ['נבט בדרך לאדוה!', 'ממשיכים יחד!', 'בדרך לזוהר!'];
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

function scenery(crossings, banks) {
  let shore = -15;
  return crossings.map(({kind, width}, i) => {
    const {left, right} = banks[i];
    const island = `<div class="bridge-bank" style="left:${shore}cqw;width:${left - shore}cqw"></div>`;
    shore = right;
    return island + `<div class="bridge-span" style="left:${left}cqw;width:${right - left}cqw">
      <div class="bridge-slots">${slots(width)}</div>
      ${kind === 'subtraction' ? `<div class="bridge-need"><b>${width}</b></div>` : ''}
    </div>`;
  }).join('') + `<div class="bridge-bank" style="left:${shore}cqw;width:86cqw"></div>`;
}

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
        ${scenery(crossings, banks)}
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
      <p role="status"></p>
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
  const undo = find('.bridge-undo');
  const track = find('.bridge-track');
  const backgrounds = game.querySelectorAll('.bridge-bg');
  const spans = game.querySelectorAll('.bridge-span');
  const nevet = find('.nevet');
  const adva = find('.adva');
  const zohar = find('.zohar');
  const counter = find('.bridge-counter');
  const goal = find('.bridge-goal');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index;
  let placed;
  let completed = false;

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
    for (const plank of track.querySelectorAll('button')) plank.remove();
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
      enablePlacement(button, spans[index], () => place(length, button));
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
    }
    // The end of the plank sits right under the gap, so what is left lines up with it.
    layOnBench(from, { left: 50 + width * unit / 2 - from * unit });
    equation.textContent = `${from} − ? = ${width}`;
    message.textContent = `איזה קרש ישאיר בדיוק ${width}?`;
    offer(planks.map(length => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'bridge-plank bridge-choice';
      button.dataset.length = length;
      button.innerHTML = `<b>${length}</b>`;
      button.setAttribute('aria-label', `לכסות בקרש באורך ${length}`);
      button.setAttribute('aria-pressed', 'false');
      enablePlacement(button, bench, () => void cover(length, button));
      return button;
    }));
    focusTray();
  }

  async function playExample() {
    game.dataset.phase = 'example';
    tray.inert = true;
    tray.replaceChildren();
    const steps = [
      { text: 'הנה קרש באורך 8', sum: '8' },
      { text: 'מכסים 5 ממנו', sum: '8 − 5 = ?', covered: 5 },
      { text: 'ונשארו 3!', sum: '8 − 5 = 3', covered: 5, label: 3 },
    ];
    for (const { text, sum, covered, label } of steps) {
      layOnBench(8, { left: 26, scale: 6, covered, label });
      equation.textContent = sum;
      message.textContent = text;
      if (!await pause(1700)) return false;
    }
    return true;
  }

  function layOnBench(from, { left, scale = unit, covered = 0, label = '' }) {
    bench.style.setProperty('--unit', `${scale}cqw`);
    bench.style.left = `${left}cqw`;
    bench.style.width = `${from * scale}cqw`;
    bench.innerHTML = covered
      ? `<div class="bench-plank"></div>
        <div class="bench-cover" style="width:${covered * scale}cqw"><b>${covered}</b></div>
        <div class="bench-left" style="left:${covered * scale}cqw"><b>${label}</b></div>`
      : `<div class="bench-plank"><b>${from}</b></div>`;
  }

  async function cover(length, source) {
    const {from, width} = crossings[index];
    const left = from - length;
    const start = source.getBoundingClientRect();
    layOnBench(from, { left: parseFloat(bench.style.left), covered: length, label: left });
    slide(find('.bench-cover'), start);
    for (const button of tray.children) button.setAttribute('aria-pressed', String(button === source));
    equation.textContent = `${from} − ${length} = ${left}`;
    if (left !== width) {
      message.textContent = `נשארו ${left}. נסו לכסות בקרש ${left > width ? 'ארוך' : 'קצר'} יותר`;
      return;
    }
    game.dataset.phase = 'crossing';
    tray.inert = true;
    message.textContent = `נשארו בדיוק ${width}!`;
    if (!await pause(1300)) return;
    const piece = plankButton(width);
    piece.disabled = true;
    const cut = find('.bench-left').getBoundingClientRect();
    find('.bench-left').remove();
    find('.bench-plank').style.width = `${length * unit}cqw`;
    spans[index].append(piece);
    slide(piece, cut, 420);
    void cross();
  }

  function slide(element, from, duration = 240) {
    if (reduced.matches) return;
    const to = element.getBoundingClientRect();
    element.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
      { transform: 'translate(0,0)' },
    ], {duration, easing: 'ease-out'});
  }

  function plankButton(length) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bridge-plank';
    button.dataset.length = length;
    button.style.width = `${length * unit}cqw`;
    button.innerHTML = `<b>${length}</b>`;
    return button;
  }

  function enablePlacement(button, target, choose) {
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
      const span = target.getBoundingClientRect();
      if (plank.top < span.bottom && plank.bottom > span.top && plank.left < span.right && plank.right > span.left) {
        choose();
      }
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
      if (!swap) message.textContent = length > remaining ? 'הקרש ארוך מדי. נסו קרש קצר יותר' : 'הקרש קצר מדי. נסו קרש ארוך יותר';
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
    if (missing === 1) {
      message.textContent = swap ? 'נסו להחליף קרש אחד' : 'איזה קרש ישלים את הגשר?';
    } else {
      message.textContent = missing === 3 ? 'אילו שלושה קרשים ישלימו את הגשר?' : 'אילו שני קרשים ישלימו את הגשר?';
    }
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
    message.textContent = CHEERS[index];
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
      message.textContent = 'שלושה גשרים, שלושה כוכבים!';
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
  if (!journey) find('.bridge-replay').onclick = reset;
  game.onclose = () => {
    game.remove();
    onClose(completed);
  };
  reset();
  document.body.append(game);
  game.showModal();
}
