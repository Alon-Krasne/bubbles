import { createShopItemArt } from './shop-art';
import { VOCAB_WORDS } from './words';
import { ROUND_LENGTH } from '../prototype/shared/companion-games.mjs';
import './bubble-pop.css';

export function createBubblePop(scene: HTMLElement, companion: string) {
  const sky = document.createElement('div');
  sky.className = 'pop-sky';
  sky.innerHTML = `
    <div class="pop-friend" aria-hidden="true">
      <img alt="" draggable="false">
    </div>
    <div class="pop-choices"></div>`;
  const friend = sky.querySelector<HTMLElement>('.pop-friend')!;
  friend.querySelector('img')!.src = `/prototype/assets/forest/companion-${companion}.webp`;
  const choices = sky.querySelector<HTMLElement>('.pop-choices')!;
  scene.replaceChildren(sky);

  function showChoices(ids: string[], choose: (id: string) => void) {
    const keepFocus = choices.contains(document.activeElement);
    const buttons = ids.map(id => {
      const button = document.createElement('button');
      button.className = 'pop-choice';
      button.type = 'button';
      button.dataset.itemId = id;
      button.setAttribute('aria-label', VOCAB_WORDS.find(word => word.id === id)!.hebrew);
      const bubble = document.createElement('span');
      bubble.className = 'pop-bubble';
      bubble.append(createShopItemArt(id));
      button.append(bubble);
      button.addEventListener('click', () => choose(id));
      return button;
    });
    choices.dataset.count = String(ids.length);
    choices.replaceChildren(...buttons);
    if (keepFocus) buttons[0].focus({ preventScroll: true });
  }

  function react(id: string, correct: boolean, wins: number) {
    const button = choices.querySelector<HTMLButtonElement>(`[data-item-id="${id}"]`)!;
    if (!correct) {
      button.classList.remove('is-wobbling');
      void button.offsetWidth;
      button.classList.add('is-wobbling');
      return;
    }
    button.classList.add('is-popped');
    const balloon = document.createElement('span');
    balloon.className = 'pop-balloon';
    friend.append(balloon);
    friend.style.setProperty('--wins', String(wins));
    if (wins === ROUND_LENGTH) friend.classList.add('is-launched');
  }

  return { showChoices, react };
}
