import { VOCAB_WORDS } from './words';
import { playRecordedSequence, stopRecordedSpeech, vocabularyWordAudio, hebrewWordAudio } from './recordedSpeech';
import { getRevealState, getInitialRevealedLetters, createRevealTileOrder, getRevealChoices } from '../prototype/shared/magic-reveal.mjs';
import { getGameLevel } from '../prototype/shared/trail-catalog.mjs';
import type { HostedActivitySession, HostedActivityContext } from './hostedActivity';
import './magic-reveal.css';
import { saveStorage } from '../prototype/shared/saves.mjs';
import { collectPicture, getCollectedPictures, getPictureOrder } from '../prototype/shared/gallery.mjs';
import { drawVocabularyRound, vocabularyDeckKey } from '../prototype/shared/vocabulary-deck.mjs';
import { getVocabularyPool } from '../prototype/shared/vocabulary-progression.mjs';


export function openMagicReveal(context: HostedActivityContext, session: HostedActivitySession) {
  const level = getGameLevel('reveal', context.levelId);
  const pool = getVocabularyPool({ pool: level.wordPool, rank: level.difficultyRank, language: context.profileLanguage, activity: 'reveal' });
  const deckKey = `reveal-deck-${context.profileId}-${context.destination}-${context.profileLanguage}-${vocabularyDeckKey(level.id, pool)}`;
  const savedDeck = localStorage.getItem(deckKey);
  const round = drawVocabularyRound({ pool, count: level.wordCount,
    state: savedDeck ? JSON.parse(savedDeck) : null });
  localStorage.setItem(deckKey, JSON.stringify(round.state));
  const wordIds = round.selection;
  const progress = { round: 0, guesses: [] as string[], mistakes: 0, hints: 0 };
  const alphabet = context.profileLanguage === 'en' ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : 'אבגדהוזחטיכךלמםנןסעפףצץקרשת';
  const pictures = getPictureOrder(getCollectedPictures(context.profileId, saveStorage));
  let tileOrder: number[];
  let choices: string[];
  let lastLetter = '';
  const root = document.getElementById('magic-reveal-screen')!;
  root.innerHTML = `<header class="reveal-header"><button id="reveal-back" type="button">← למפה</button><div><small>מגלים אותיות, מגלים קסם</small><h1>התמונה הקסומה</h1></div><button id="reveal-hint" class="magic-hint-button" type="button">💡 רמז</button></header><main class="reveal-stage"><div class="reveal-picture"><img id="reveal-image" alt="נוף קסום שמתגלה עם כל אות"><div class="reveal-curtain" aria-hidden="true">${Array.from({length:12},()=>'<span>✦</span>').join('')}</div></div><section class="reveal-puzzle"><p class="reveal-clue"><span id="reveal-clue-picture" aria-hidden="true"></span><button id="reveal-sound" type="button" aria-label="האזינו למילה">🔊 האזינו</button></p><div id="reveal-word" aria-label="אותיות המילה"></div><p id="reveal-message" role="status">בחרו אות וגלו מה מסתתר בתמונה.</p><div id="reveal-keyboard" aria-label="בחירת אות"></div><button id="reveal-next" type="button" hidden>עוד תמונה קסומה ←</button><small id="reveal-progress"></small></section></main>`;
  const $ = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
  if (context.freePlay) $('reveal-back').textContent = '← למשחקים';
  const currentWord = () => VOCAB_WORDS.find(w=>w.id===wordIds[progress.round])!;
  const target = () => context.profileLanguage === 'en' ? currentWord().english.toUpperCase() : currentWord().hebrew;
  const curtain = root.querySelector<HTMLElement>('.reveal-curtain')!;
  const trail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  trail.setAttribute('aria-hidden', 'true');
  trail.classList.add('reveal-trail');
  curtain.after(trail);

  function lightTiles(indices: number[]) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const width = curtain.clientWidth;
    const height = curtain.clientHeight;
    trail.setAttribute('viewBox', `0 0 ${width} ${height}`);
    let path = `M${width / 2} ${height}`;
    for (const index of indices) {
      const tile = curtain.children[index] as HTMLElement;
      const x = tile.offsetLeft + tile.offsetWidth / 2;
      const y = tile.offsetTop + tile.offsetHeight / 2;
      path += ` Q${x} ${y + tile.offsetHeight * .6} ${x} ${y}`;
    }
    trail.innerHTML = `<path d="${path}" pathLength="1"/>`;
  }

  const startRound = () => {
    trail.replaceChildren();
    progress.guesses = getInitialRevealedLetters(target());
    tileOrder = createRevealTileOrder();
    choices = getRevealChoices(target(), progress.guesses, alphabet);
    lastLetter = '';
    // New picture: rebuild the curtain so last round's open tiles cannot flash through.
    curtain.replaceChildren(...tileOrder.map(() => {
      const tile = document.createElement('span');
      tile.textContent = '✦';
      return tile;
    }));
  };
  startRound();
  const speak = () => playRecordedSequence([context.profileLanguage === 'en' ? vocabularyWordAudio(currentWord().id) : hebrewWordAudio(currentWord().id)]);
  function render() {
    const state = getRevealState(target(),progress.guesses);
    $('reveal-clue-picture').textContent = currentWord().drawing;
    $('reveal-word').dir = context.profileLanguage === 'en' ? 'ltr' : 'rtl';
    $('reveal-word').replaceChildren(...target().split(/\s+/).map(word=>{
      const group=document.createElement('div');group.className='reveal-word-group';
      group.replaceChildren(...[...word].filter(letter=>!/[\u0591-\u05C7]/u.test(letter)).map(letter=>{const span=document.createElement('span');const guessable=/[A-Zא-ת]/u.test(letter);span.textContent=!guessable||progress.guesses.includes(letter)?letter:'·';if(!guessable)span.className='separator';else {span.classList.toggle('filled',progress.guesses.includes(letter));span.classList.toggle('just-found',letter===lastLetter);}return span;}));
      return group;
    }));
    $('reveal-image').setAttribute('src',`./prototype/${pictures[progress.round].src}`);
    const openTiles = new Set(tileOrder.slice(0, state.tiles));
    root.querySelectorAll('.reveal-curtain span').forEach((tile,index)=>tile.classList.toggle('revealed',openTiles.has(index)));
    root.classList.toggle('round-complete',state.complete);
    $('reveal-keyboard').dir = context.profileLanguage === 'en' ? 'ltr' : 'rtl';
    $('reveal-keyboard').replaceChildren(...choices.map(letter=>{const button=document.createElement('button');button.type='button';button.textContent=letter;button.dataset.letter=letter;button.disabled=state.complete||progress.guesses.includes(letter);button.onclick=()=>guess(letter);return button;}));
    $<HTMLButtonElement>('reveal-hint').disabled=state.complete;
    $('reveal-next').hidden=!state.complete;
    const finishText = context.freePlay ? 'לעוד משחק ←' : 'כל הכבוד! ממשיכים במסע ←';
    $('reveal-next').textContent=progress.round === wordIds.length - 1 ? finishText : 'למילה הבאה ←';
    $('reveal-progress').textContent=`מילה ${progress.round + 1} מתוך ${wordIds.length}`;
    if(state.complete) $('reveal-message').textContent = context.freePlay
      ? 'כל הכבוד! גיליתם את התמונה ✨' : 'כל הכבוד! התמונה נוספה לגלריה שלכם ✨';
  }
  function guess(letter:string) {
    const state=getRevealState(target(),progress.guesses);
    if(state.complete||progress.guesses.includes(letter))return;
    const correct = state.letters.includes(letter);
    if(!correct) progress.mistakes++;
    progress.guesses.push(letter);
    const next = getRevealState(target(),progress.guesses);
    if(next.complete && !context.freePlay) collectPicture(context.profileId,pictures[progress.round].id,saveStorage);
    lastLetter = correct ? letter : '';
    if(correct) choices = getRevealChoices(target(),progress.guesses,alphabet);
    render();
    if (next.tiles > state.tiles) lightTiles(tileOrder.slice(state.tiles, next.tiles));
    if (next.complete) speak();
    else $('reveal-message').textContent=correct?'מצאתם אות! עוד קצת קסם מתגלה.':'האות הזאת לא במילה. נסו אות אחרת.';
  }
  $('reveal-back').onclick=()=>{stopRecordedSpeech();session.exit();};
  $('reveal-sound').onclick=speak;
  $('reveal-hint').onclick = () => {
    if (!choices.length) return;
    const answer = choices.find(letter => target().includes(letter))!;
    progress.hints++;
    guess(answer);
  };
  $('reveal-next').onclick=()=>{
    if(progress.round === wordIds.length - 1) {
      const help = progress.mistakes + progress.hints;
      stopRecordedSpeech();
      session.complete(help === 0 ? 3 : help <= wordIds.length ? 2 : 1);
      return;
    }
    progress.round++;
    startRound();
    $('reveal-message').textContent = 'מילה חדשה מחכה לכם. בחרו אות!';
    render();
    speak();
  };
  document.addEventListener('keydown',event=>{
    const letter=event.key.toLocaleUpperCase();
    if(event.ctrlKey||event.metaKey||event.altKey||event.target instanceof HTMLButtonElement && ['Enter',' '].includes(event.key))return;
    const button=[...root.querySelectorAll<HTMLButtonElement>('[data-letter]')].find(b=>b.dataset.letter===letter);
    if(button&&!button.disabled){event.preventDefault();guess(letter);}
  });
  render();
  speak();
  // A readable state hook for the browser acceptance loop; progress is changed only by UI actions.
  (window as any).render_game_to_text=()=>JSON.stringify({game:'magic-reveal',language:context.profileLanguage,wordLength:[...target()].length,guesses:progress.guesses,...getRevealState(target(),progress.guesses),round:progress.round,choices,tileOrder,mistakes:progress.mistakes,hints:progress.hints});
}
