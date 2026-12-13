import { createShopItemArt } from './shop-art';
import { ROUND_LENGTH } from '../prototype/shared/companion-games.mjs';
import './hungry-companion.css';

const portraits = {
  nevet: { width: 460, height: 558, mouthX: 253, mouthY: 316, tilt: 9 },
  adva: { width: 480, height: 457, mouthX: 283, mouthY: 198, tilt: 5 },
  zohar: { width: 357, height: 533, mouthX: 236, mouthY: 224, tilt: -11 },
};

export function createHungryCompanion(scene: HTMLElement, companion: string, nameOf: (id: string) => string) {
  const portrait = portraits[companion];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const picnic = document.createElement('div');
  picnic.className = 'hungry-picnic';
  picnic.innerHTML = `
    <div class="hungry-meadow" aria-hidden="true">
      <div class="hungry-friend">
        <div class="hungry-body">
          <img src="./prototype/assets/forest/companion-${companion}.webp" alt="" draggable="false">
          <div class="hungry-face">
            <div class="hungry-mouth"></div>
          </div>
          <span class="hungry-love">♥</span>
          <span class="hungry-love">♥</span>
        </div>
      </div>
    </div>
    <div class="hungry-table"></div>`;
  scene.replaceChildren(picnic);

  const friend = picnic.querySelector<HTMLElement>('.hungry-friend')!;
  const mouth = picnic.querySelector<HTMLElement>('.hungry-mouth')!;
  const table = picnic.querySelector<HTMLElement>('.hungry-table')!;
  friend.style.aspectRatio = `${portrait.width} / ${portrait.height}`;
  friend.style.setProperty('--mouth-x', `${100 * portrait.mouthX / portrait.width}%`);
  friend.style.setProperty('--mouth-y', `${100 * portrait.mouthY / portrait.height}%`);
  friend.style.setProperty('--tilt', `${portrait.tilt}deg`);

  function makePlate(id: string, choose: (id: string) => void) {
    const plate = document.createElement('button');
    plate.type = 'button';
    plate.className = 'hungry-plate';
    plate.dataset.itemId = id;
    plate.setAttribute('aria-label', nameOf(id));
    const food = createShopItemArt(id);
    plate.append(food);

    let dragged = false;
    let originX = 0;
    let originY = 0;
    plate.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      dragged = false;
      originX = event.clientX;
      originY = event.clientY;
      plate.setPointerCapture(event.pointerId);
    };
    plate.onpointermove = event => {
      if (!plate.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - originX;
      const dy = event.clientY - originY;
      if (!dragged && Math.hypot(dx, dy) < 16) return;
      dragged = true;
      picnic.classList.add('is-serving');
      food.style.translate = `${dx}px ${dy}px`;
    };
    plate.onpointerup = event => {
      if (!dragged || !plate.hasPointerCapture(event.pointerId)) return;
      const plateBox = plate.getBoundingClientRect();
      const onPlate = event.clientX >= plateBox.left && event.clientX <= plateBox.right &&
        event.clientY >= plateBox.top && event.clientY <= plateBox.bottom;
      const bite = food.getBoundingClientRect();
      const box = friend.getBoundingClientRect();
      const overlaps = bite.left <= box.right && bite.right >= box.left &&
        bite.top <= box.bottom && bite.bottom >= box.top;
      if (onPlate || overlaps) choose(id);
    };
    plate.onlostpointercapture = () => {
      picnic.classList.remove('is-serving');
      if (!plate.classList.contains('is-eaten')) food.style.removeProperty('translate');
    };
    plate.onclick = event => {
      if (!dragged || event.detail === 0) choose(id);
    };
    return plate;
  }

  function showChoices(ids: string[], choose: (id: string) => void) {
    const keepFocus = table.contains(document.activeElement);
    picnic.classList.remove('is-chewing', 'is-serving');
    table.replaceChildren(...ids.map(id => makePlate(id, choose)));
    if (keepFocus) table.querySelector('button')!.focus({ preventScroll: true });
  }

  function react(id: string, correct: boolean, wins: number) {
    const plate = table.querySelector<HTMLButtonElement>(`[data-item-id="${id}"]`)!;
    if (!correct) {
      plate.classList.add('is-miss');
      if (!reduced.matches) plate.animate([
        { rotate: '0deg' }, { rotate: '-8deg' }, { rotate: '6deg' }, { rotate: '0deg' },
      ], 350);
      return;
    }

    const food = plate.querySelector<HTMLElement>('.shop-item-art')!;
    const source = food.getBoundingClientRect();
    const target = mouth.getBoundingClientRect();
    const dx = target.left + target.width / 2 - source.left - source.width / 2;
    const dy = target.top + target.height / 2 - source.top - source.height / 2;
    if (!reduced.matches) food.animate([
      { transform: 'translate(0, 0)', opacity: 1 },
      { transform: `translate(${dx * .65}px, ${dy * .75 - 24}px) scale(.86) rotate(18deg)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(.08)`, opacity: 0 },
    ], { duration: 390, easing: 'ease-in-out' });

    plate.classList.add('is-eaten');
    friend.style.setProperty('--growth', String(.6 + .4 * wins / ROUND_LENGTH));
    picnic.classList.add('is-chewing');
    if (wins === ROUND_LENGTH) picnic.classList.add('is-stuffed');
  }

  return { showChoices, react };
}
