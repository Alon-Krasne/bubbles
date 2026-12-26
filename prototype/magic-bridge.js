const crossings = [
  { width: 6, pieces: 2, planks: [2, 4, 3, 5], landscape: '03', start: 15, message: 'נבט בדרך לאדוה!' },
  { width: 8, pieces: 2, planks: [2, 5, 3, 6], landscape: '02', start: 103, message: 'ממשיכים יחד!' },
  { width: 10, pieces: 3, planks: [2, 4, 3, 5], landscape: '05', start: 200, message: 'בדרך לזוהר!' },
];
const star = '<svg class="star" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 20.5 10.8 30 12.3 23 19.3 25 29 16 24.6 7 29 9 19.3 2 12.3 11.5 10.8Z"/></svg>';
const stars = star.repeat(crossings.length);
const unit = 6;
const banks = crossings.map(({width}, i) => ({
  left: i * 100 + 50 - width * unit / 2,
  right: i * 100 + 50 + width * unit / 2,
}));

function scenery() {
  let shore = -15;
  return crossings.map(({width}, i) => {
    const {left, right} = banks[i];
    const island = `<div class="bridge-bank" style="left:${shore}cqw;width:${left - shore}cqw"></div>`;
    shore = right;
    return island + `<div class="bridge-span" style="left:${left}cqw;width:${right - left}cqw">
      <div class="bridge-slots">${'<i></i>'.repeat(width)}</div>
    </div>`;
  }).join('') + `<div class="bridge-bank" style="left:${shore}cqw;width:86cqw"></div>`;
}

export function openMagicBridge() {
  const game = document.createElement('dialog');
  game.id = 'magic-bridge';
  game.setAttribute('aria-label', 'גשר הקסם');
  game.innerHTML = `
    <div class="bridge-view" dir="ltr">
      ${crossings.map(({landscape}) => `<img class="bridge-bg" alt="" src="./assets/forest/forest-video-${landscape}.jpg">`).join('')}
      <div class="bridge-water"></div>
      <div class="bridge-track">
        ${scenery()}
        <img class="bridge-friend nevet" src="./assets/forest/companion-nevet.webp" alt="נבט">
        <img class="bridge-friend adva" src="./assets/forest/companion-adva.webp" alt="אדוה">
        <img class="bridge-friend zohar" src="./assets/forest/companion-zohar.webp" alt="זוהר">
        <div class="bridge-goal">${stars}</div>
      </div>
      <div class="bridge-counter" role="img">${stars}</div>
      <div class="bridge-equation" aria-live="polite"></div>
      <div class="bridge-reward"></div>
    </div>
    <button class="bridge-back" type="button" aria-label="חזרה למשחק חופשי">×</button>
    <div class="bridge-controls">
      <p role="status"></p>
      <button type="button" class="bridge-undo" aria-label="החזרת הקרש האחרון">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 10l6 6M3 10h10q8 0 8 9"/></svg>
      </button>
      <div class="bridge-tray" dir="ltr"></div>
      <div class="bridge-actions">
        <button type="button" class="bridge-replay">נשחק שוב</button>
        <button type="button" class="bridge-more">למשחקים נוספים</button>
      </div>
    </div>`;
  const find = selector => game.querySelector(selector);
  const tray = find('.bridge-tray');
  const message = find('p');
  const undo = find('.bridge-undo');
  const replay = find('.bridge-replay');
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
    placed = [2];
    for (const plank of track.querySelectorAll('button')) plank.remove();
    find('.bridge-reward').replaceChildren();
    nevet.style.left = crossings[0].start + 'cqw';
    adva.style.left = '81cqw';
    zohar.style.left = '285cqw';
    goal.style.left = '279cqw';
    pan(0);
    setStars(0);
    begin();
  }

  function begin() {
    game.dataset.phase = 'building';
    tray.inert = false;
    tray.replaceChildren(...crossings[index].planks.map(length => {
      const button = plankButton(length);
      button.setAttribute('aria-label', `קרש באורך ${length}`);
      enablePlacement(button, length);
      return button;
    }));
    render();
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

  function enablePlacement(button, length) {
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
      const span = spans[index].getBoundingClientRect();
      if (plank.top < span.bottom && plank.bottom > span.top && plank.left < span.right && plank.right > span.left) {
        place(length, button);
      }
    };
    button.onlostpointercapture = () => {
      button.style.translate = '';
      button.style.zIndex = '';
    };
    button.onclick = event => {
      if (!event.detail || !drag?.moved) place(length, button);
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
    if (!reduced.matches) {
      const plank = spans[index].lastElementChild;
      const to = plank.getBoundingClientRect();
      plank.animate([
        { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` },
        { transform: 'translate(0,0)' },
      ], {duration: 240, easing: 'ease-out'});
    }
  }

  function render() {
    const {planks, width} = crossings[index];
    const {missing, swap} = puzzle();
    game.classList.toggle('needs-swap', swap);
    const equation = [...placed, ...Array(missing).fill('?')].join(' + ');
    find('.bridge-equation').textContent = `${equation} = ${width}`;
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
      message.textContent = missing === 3 ? 'בחרו שלושה קרשים ונגיע לזוהר!' : 'אילו שני קרשים ישלימו את הגשר?';
    }
    if (game.open && !game.querySelector('button:enabled:focus')) {
      tray.querySelector('button:enabled').focus({preventScroll: true});
    }
  }

  function move(duration, draw, delay = 0) {
    return new Promise(resolve => {
      const start = performance.now() + delay;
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
    const {start, message: cheer} = crossings[index];
    message.textContent = cheer;
    const last = index === crossings.length - 1;
    const finish = banks[index].right + (last ? 3 : 0);
    if (!await move(last ? 2000 : 1500, (p, t) => {
      walk(nevet, start, finish, p, t);
      if (index > 0) walk(adva, start + 10, finish + 12, p, t);
      if (last) {
        pan(index + .5 * p);
        walk(zohar, 285, 307, p, t);
        goal.style.left = (279 + p * 12) + 'cqw';
      }
    }, 600)) return;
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
      replay.focus();
      return;
    }
    const next = crossings[index + 1].start;
    if (!await move(1500, (p, t) => {
      pan(index + p);
      walk(nevet, finish, next, p, t);
      walk(adva, index === 0 ? 81 : finish + 12, next + 10, p, t);
    })) return;
    index++;
    placed = [];
    begin();
    tray.querySelector('button').focus({preventScroll: true});
  }

  find('.bridge-back').onclick = find('.bridge-more').onclick = () => game.close();
  undo.onclick = () => {
    placed.pop();
    render();
  };
  replay.onclick = reset;
  game.onclose = () => game.remove();
  reset();
  document.body.append(game);
  game.showModal();
}
