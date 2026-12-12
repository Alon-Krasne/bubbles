import { companionRound, ROUND_LENGTH } from '../prototype/shared/companion-games.mjs';
import { calculateMasteryStars, formatStarRating } from '../prototype/shared/activity-scoring.mjs';
import { createBubblePop } from './bubblePop';
import { createHungryCompanion } from './hungryCompanion';
import type { HostedActivityContext, HostedActivitySession } from './hostedActivity';
import { vocabularyWordAudio, hebrewWordAudio, playRecordedSequence, stopRecordedSpeech } from './recordedSpeech';
import { VOCAB_WORDS } from './words';
import { configureTranslationHintButton } from '../prototype/shared/translation-hint-control.mjs';
import './companion-game.css';

export function openCompanionGame(game: NonNullable<HostedActivityContext['companionGame']>, session: HostedActivitySession) {
  const { profileLanguage: language, freePlay, profileId, destination, levelId } = session.context;
  const popping = game.activity === 'bubble-pop';
  const deckKey = `companion-deck-${profileId}-${destination}-${language}-${levelId}`;
  const saved = localStorage.getItem(deckKey);
  const { round, state } = companionRound(game.activity, game.rank, language, saved ? JSON.parse(saved) : null);
  localStorage.setItem(deckKey, JSON.stringify(state));
  const nameOf = (id: string) => {
    const word = VOCAB_WORDS.find(item => item.id === id)!;
    return language === 'he' ? word.hebrew : word.english;
  };
  const root = document.getElementById('companion-screen')!;
  root.innerHTML = `
    <header class="friend-bar">
      <div class="friend-tools">
        <button type="button" class="friend-back" aria-label="${freePlay ? 'חזרה למשחק חופשי' : 'חזרה למפה'}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3 21 11V21H15V14H9V21H3Z"/></svg>
        </button>
        <button type="button" class="friend-hint" dir="rtl"></button>
      </div>
      <button type="button" class="friend-listen">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9H7L13 4V20L7 15H3Z M16 9Q19 12 16 15 M19 5Q25 12 19 19"/></svg>
        <span><strong lang="${language}" dir="auto" aria-live="polite"></strong>
          <small class="friend-translation" lang="he" dir="rtl"></small></span>
      </button>
      <div class="friend-counter">
        <span class="friend-progress"></span>
        <span class="friend-pips" aria-hidden="true">${'<i></i>'.repeat(ROUND_LENGTH)}</span>
      </div>
    </header>
    <div class="friend-scene"></div>
    <dialog class="friend-finish" aria-labelledby="friend-result">
      <div class="friend-vignette">
        <img alt="" src="./prototype/assets/forest/companion-${game.companion}.webp">
      </div>
      <div class="friend-prize">
        <h2 id="friend-result">${popping ? 'הצלחתם להמריא!' : 'טעים בטירוף!'}</h2>
        <svg width="0" height="0" aria-hidden="true" style="position:absolute">
          <defs>
            <linearGradient id="friend-gold" x2="0" y2="1">
              <stop stop-color="#fffbc4"/><stop offset=".4" stop-color="#ffe658"/>
              <stop offset=".41" stop-color="#ffce32"/><stop offset="1" stop-color="#ff9d18"/>
            </linearGradient>
            <path id="friend-star" d="M29 6 Q32 0 35 6 L42 20 L57 22 Q64 23 59 28 L48 39 L51 54 Q52 61 46 58 L32 51 L18 58 Q12 61 13 54 L16 39 L5 28 Q0 23 7 22 L22 20 Z"/>
          </defs>
        </svg>
        <div class="friend-stars"></div>
        <button type="button">${freePlay ? 'לעוד משחק' : 'ממשיכים במסע'} ←</button>
      </div>
    </dialog>`;

  const scene = root.querySelector<HTMLElement>('.friend-scene')!;
  const view = (popping ? createBubblePop : createHungryCompanion)(scene, game.companion, nameOf);
  const hint = root.querySelector<HTMLButtonElement>('.friend-hint')!;
  const listen = root.querySelector<HTMLButtonElement>('.friend-listen')!;
  const progress = root.querySelector<HTMLElement>('.friend-progress')!;
  const pips = root.querySelectorAll('.friend-pips i');
  const finish = root.querySelector('dialog')!;
  let wins = 0;
  let mistakes = 0;
  let transition: number | undefined;
  let audio: AudioContext | undefined;

  function reward() {
    audio ??= new AudioContext();
    const notes = wins === ROUND_LENGTH ? [523, 659, 784, 1047] : [popping ? 520 : 390];
    for (const [i, frequency] of notes.entries()) {
      const start = audio.currentTime + i * .11 + (popping ? 0 : .32);
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.setValueAtTime(frequency, start);
      if (notes.length === 1) tone.frequency.exponentialRampToValueAtTime(popping ? 990 : 230, start + .1);
      gain.gain.setValueAtTime(.12, start);
      gain.gain.exponentialRampToValueAtTime(.001, start + .22);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .23);
    }
  }

  function speak() {
    const word = round[wins].target;
    stopRecordedSpeech();
    playRecordedSequence([language === 'he' ? hebrewWordAudio(word) : vocabularyWordAudio(word)]);
  }

  function present() {
    transition = undefined;
    configureTranslationHintButton(hint, language);
    hint.title = 'הצגת המילה בעברית';
    const { target, ids } = round[wins];
    listen.querySelector('strong')!.textContent = nameOf(target);
    listen.setAttribute('aria-label', language === 'he' ? `האזינו למילה ${nameOf(target)}` : `האזינו שוב, ${nameOf(target)}`);
    listen.querySelector('small')!.textContent = VOCAB_WORDS.find(item => item.id === target)!.hebrew;
    listen.disabled = false;
    scene.style.removeProperty('pointer-events');
    view.showChoices(ids, choose);
    if (language === 'en') speak();
  }

  function choose(id: string) {
    if (transition !== undefined) return;
    if (id !== round[wins].target) {
      mistakes++;
      view.react(id, false, wins);
      if (language === 'en') speak();
      return;
    }
    listen.disabled = true;
    scene.style.pointerEvents = 'none';
    stopRecordedSpeech();
    if (language === 'he') speak();
    wins++;
    view.react(id, true, wins);
    progress.textContent = `${wins} / ${ROUND_LENGTH}`;
    pips[wins - 1].classList.add('is-lit');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    transition = wins === ROUND_LENGTH
      ? window.setTimeout(celebrate, reduced ? 850 : 2100)
      : window.setTimeout(present, reduced ? 650 : 1100);
    reward();
  }

  const earnedStars = () => calculateMasteryStars({ mistakes, challengeSize: ROUND_LENGTH });

  function leave() {
    clearTimeout(transition);
    stopRecordedSpeech();
    void audio?.close();
    if (wins === ROUND_LENGTH) session.complete(earnedStars());
    else session.exit();
  }

  function celebrate() {
    const stars = formatStarRating(earnedStars());
    finish.querySelector('.friend-stars')!.innerHTML = Array.from(stars, symbol =>
      `<span class="${symbol === '★' ? 'is-earned' : ''}">${symbol}<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#friend-star"/></svg></span>`
    ).join('');
    finish.querySelector('button')!.onclick = leave;
    finish.oncancel = event => { event.preventDefault(); leave(); };
    finish.showModal();
  }

  root.querySelector<HTMLButtonElement>('.friend-back')!.onclick = leave;
  listen.onclick = speak;
  progress.textContent = `0 / ${ROUND_LENGTH}`;
  present();
}
