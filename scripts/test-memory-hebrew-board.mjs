// Regression: the Hebrew Memory Garden board is reading-first.
// Target cards show Hebrew silently on flip (with an on-demand speaker button);
// matching cards are pictures only, so no English words appear on a Hebrew board.
// Also checks the calculator artwork in the reported Reef stage.
// Run with an isolated local save service (scripts/run-memory-hebrew-board.mjs).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const browser = (...args) => execFileSync('agent-browser', ['--session', 'memory-hebrew-test', ...args], {
  encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
});
const runId = `${process.pid}-${Date.now()}`;
const route = `http://127.0.0.1:8788/index.html?${new URLSearchParams({
  host: 'world-map', activity: 'memory-garden', level: 'trail-memory-1', stage: '1',
  profile: `memory-${runId}`, profileName: 'לוטם', profileEmoji: '🫧',
  destination: 'wonder', profileCharacter: 'dinosaur', profileLanguage: 'he',
})}`;

try {
  browser('open', route);
  browser('wait', '.memory-card');
  const result = JSON.parse(browser('eval', `(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const cards = () => [...document.querySelectorAll('.memory-card')];
    const hebrew = cards().filter((card) => card.dataset.kind === 'hebrew');
    const english = cards().filter((card) => card.dataset.kind === 'english');
    const latin = /[A-Za-z]/;
    const firstHebrew = hebrew[0];
    if (firstHebrew) firstHebrew.click();
    await sleep(150);
    const silentOnFlip = !document.getElementById('recorded-speech')?.src;
    firstHebrew?.querySelector('.memory-card-sound')?.click();
    const deadline = performance.now() + 5000;
    while ((document.getElementById('recorded-speech')?.readyState ?? 0) < 2 && performance.now() < deadline) {
      await sleep(25);
    }
    const audio = document.getElementById('recorded-speech');
    const audioUrl = audio?.currentSrc;
    const audioSrc = audio?.src?.split('/').pop() ?? null;
    const audioError = audio?.error?.code ?? null;
    const targetLabel = firstHebrew?.getAttribute('aria-label');
    const match = english.find(card => card.dataset.wordId === firstHebrew?.dataset.wordId);
    match?.click();
    const matchLabels = [match?.getAttribute('aria-label'), ...english.flatMap(card =>
      [...card.querySelectorAll('[aria-label], [title]')].flatMap(node => [node.getAttribute('aria-label'), node.getAttribute('title')]))];
    return {
      hebrewCount: hebrew.length,
      englishCount: english.length,
      hebrewWithSpeaker: hebrew.filter((card) => card.querySelector('.memory-card-sound')).length,
      hebrewWordsAreHebrew: hebrew.every((card) => !latin.test(card.querySelector('.memory-card-word')?.textContent ?? '')),
      englishHaveNoWord: english.every((card) => !card.querySelector('.memory-card-word')),
      englishHaveDrawing: english.every((card) => !!card.querySelector('.memory-card-drawing')?.textContent),
      anyLatinOnBoard: cards().some((card) => latin.test(card.querySelector('.memory-card-front')?.textContent ?? '')),
      silentOnFlip,
      audioSrc, audioError, audioUrl, audioReady: audio?.readyState >= 2,
      wordId: firstHebrew?.dataset.wordId,
      targetLabel,
      latinMatchLabel: matchLabels.some(label => label && latin.test(label)),
      matched: match?.classList.contains('is-matched'),
      drawing: match?.querySelector('.memory-card-drawing')?.textContent,
      status: document.getElementById('memory-message').textContent,
      toast: document.getElementById('memory-toast-text').textContent,
      hintHidden: document.getElementById('memory-translation-hint').hidden,
      hasTranslation: match?.hasAttribute('data-hebrew-translation') || !!match?.querySelector('.hebrew-translation-hint'),
    };
  })()`));

  assert.ok(result.hebrewCount > 0, `Hebrew board must include spoken target cards: ${JSON.stringify(result)}`);
  assert.equal(result.hebrewWithSpeaker, result.hebrewCount, `every Hebrew card needs a speaker: ${JSON.stringify(result)}`);
  assert.equal(result.hebrewWordsAreHebrew, true, `Hebrew target cards must show Hebrew: ${JSON.stringify(result)}`);
  assert.equal(result.englishHaveNoWord, true, `Hebrew matching cards must be pictures only: ${JSON.stringify(result)}`);
  assert.equal(result.englishHaveDrawing, true, `Hebrew matching cards need a picture: ${JSON.stringify(result)}`);
  assert.equal(result.anyLatinOnBoard, false, `a Hebrew board must show no English words: ${JSON.stringify(result)}`);
  assert.equal(result.silentOnFlip, true, `flipping a Hebrew card must stay silent so the child reads first: ${JSON.stringify(result)}`);
  assert.ok(result.audioSrc && result.audioSrc.endsWith('.mp3'), `tapping the speaker on a Hebrew card must play a committed clip: ${JSON.stringify(result)}`);
  assert.equal(result.audioError, null, `Hebrew playback must have no error: ${JSON.stringify(result)}`);
  assert.equal(result.audioReady, true, `the Hebrew recording must be ready to play: ${JSON.stringify(result)}`);
  assert.match(result.targetLabel, /[א-ת]/, 'the revealed target needs a Hebrew accessible name');
  assert.equal(result.latinMatchLabel, false, 'picture cards must have no English accessible labels');
  assert.ok(result.matched && result.drawing && result.toast.includes(result.drawing), 'Hebrew match feedback must show the paired picture');
  assert.doesNotMatch(result.toast + result.status, /[a-z]/i, 'Hebrew match feedback must contain no English');
  assert.ok(result.hintHidden && !result.hasTranslation, 'Hebrew mode must hide translation hints on matching cards');
  const audio = await fetch(result.audioUrl);
  assert.ok(audio.ok, 'the Hebrew target recording must load');
  const recorded = new URL(`../src/assets/audio/vocabulary/he/words/${result.wordId}.mp3`, import.meta.url);
  assert.deepEqual(Buffer.from(await audio.arrayBuffer()), readFileSync(recorded), 'the target must play its committed Hebrew recording');

  // Even with reduced motion (no flip transition) the finished board must stay
  // on screen for a beat before the celebration covers it.
  browser('set', 'media', 'light', 'reduced-motion');
  browser('reload');
  browser('wait', '.memory-card');
  const win = JSON.parse(browser('eval', `(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const cards = () => [...document.querySelectorAll('.memory-card')];
    const byWord = {};
    cards().forEach((card) => { (byWord[card.dataset.wordId] ||= []).push(card); });
    const pairs = Object.values(byWord);
    for (let index = 0; index < pairs.length - 1; index += 1) {
      pairs[index].find((card) => card.dataset.kind === 'hebrew').click();
      await sleep(40);
      pairs[index].find((card) => card.dataset.kind === 'english').click();
      await sleep(120);
    }
    const lastPair = pairs[pairs.length - 1];
    lastPair.find((card) => card.dataset.kind === 'hebrew').click();
    await sleep(40);
    lastPair.find((card) => card.dataset.kind === 'english').click();
    const started = performance.now();
    let celebrationAt = null;
    while (performance.now() - started < 4000) {
      if (document.querySelector('#memory-celebration')?.classList.contains('is-visible')) {
        celebrationAt = Math.round(performance.now() - started);
        break;
      }
      await sleep(3);
    }
    return {
      celebrationAt,
      total: cards().length,
      faceUp: cards().filter((card) => card.classList.contains('is-face-up')).length,
    };
  })()`));

  assert.ok(win.celebrationAt !== null, `the reduced-motion round must still win: ${JSON.stringify(win)}`);
  assert.ok(win.celebrationAt >= 500, `the finished board must hold before celebrating: ${JSON.stringify(win)}`);
  assert.equal(win.faceUp, win.total, `every card must be open before the hold ends: ${JSON.stringify(win)}`);

  // Shuffling during the completion hold must cancel the pending win: it must
  // not celebrate (or return to the map for) the fresh, unfinished board.
  browser('reload');
  browser('wait', '.memory-card');
  const shuffle = JSON.parse(browser('eval', `(async () => {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const cards = () => [...document.querySelectorAll('.memory-card')];
    const byWord = {};
    cards().forEach((card) => { (byWord[card.dataset.wordId] ||= []).push(card); });
    const pairs = Object.values(byWord);
    for (let index = 0; index < pairs.length - 1; index += 1) {
      pairs[index].find((card) => card.dataset.kind === 'hebrew').click();
      await sleep(40);
      pairs[index].find((card) => card.dataset.kind === 'english').click();
      await sleep(120);
    }
    const lastPair = pairs[pairs.length - 1];
    lastPair.find((card) => card.dataset.kind === 'hebrew').click();
    await sleep(40);
    lastPair.find((card) => card.dataset.kind === 'english').click();
    const matchedAll = cards().every(card => card.classList.contains('is-matched'));
    await sleep(100);
    document.getElementById('memory-new-garden-btn').click();
    await sleep(1500);
    return {
      matchedAll, celebrationVisible: !!document.querySelector('#memory-celebration')?.classList.contains('is-visible'),
      faceUp: cards().filter((card) => card.classList.contains('is-face-up')).length,
      progress: document.getElementById('memory-progress')?.textContent ?? null,
      cardCount: cards().length,
    };
  })()`));

  assert.equal(shuffle.celebrationVisible, false, `shuffling during the hold must cancel the pending celebration: ${JSON.stringify(shuffle)}`);
  assert.equal(shuffle.faceUp, 0, `the fresh board must start face-down: ${JSON.stringify(shuffle)}`);
  assert.equal(shuffle.cardCount, win.total, `the fresh board must be rendered: ${JSON.stringify(shuffle)}`);
  assert.match(shuffle.progress, /^0 מתוך /, `the fresh board must report no matched pairs: ${JSON.stringify(shuffle)}`);
  assert.equal(shuffle.matchedAll, true, 'the reset must interrupt a completed round');

  const englishRoute = new URL(route);
  englishRoute.searchParams.set('profileLanguage', 'en');
  browser('open', englishRoute.href);
  browser('wait', '.memory-card');
  const english = JSON.parse(browser('eval', `(() => {
    const target = document.querySelector('.memory-card[data-kind=english]');
    target.click();
    const counterparts = [...document.querySelectorAll('.memory-card[data-kind=hebrew]')];
    const match = counterparts.find(card => card.dataset.wordId === target.dataset.wordId);
    const hint = document.getElementById('memory-translation-hint');
    const hintOff = hint.getAttribute('aria-pressed') === 'false' &&
      !document.documentElement.classList.contains('translation-help-enabled');
    hint.click();
    const hintOn = hint.getAttribute('aria-pressed') === 'true' &&
      document.documentElement.classList.contains('translation-help-enabled');
    match.click();
    return {
      word: target.querySelector('.memory-card-word').textContent,
      speaker: target.querySelector('.memory-card-sound')?.textContent,
      allHaveDrawings: counterparts.every(card => {
        const drawing = card.querySelector('.memory-card-drawing');
        return drawing?.textContent.trim() || drawing?.querySelector('img');
      }),
      matched: match.classList.contains('is-matched'),
      status: document.getElementById('memory-message').textContent,
      toast: document.querySelector('.memory-toast-pair').textContent,
      hintVisible: !hint.hidden, hintOff, hintOn, translation: target.dataset.hebrewTranslation,
    };
  })()`));
  assert.match(english.word, /[a-z]/i, 'English mode must render an English target');
  assert.equal(english.speaker, '🔊', 'English targets must retain the speaker');
  assert.ok(english.allHaveDrawings && english.matched, 'English mode must display every picture and recognize the pair');
  assert.ok(english.toast.includes(english.word) && english.status.includes(english.word), 'English feedback must show the English word');
  assert.match(english.toast, /[א-ת]/, 'English match feedback must retain Hebrew');
  assert.ok(english.hintVisible && english.hintOff && english.hintOn, 'English translation hints must remain opt-in');
  assert.match(english.translation, /[א-ת]/, 'the English target must expose its Hebrew translation');
  console.log('PASS: bilingual Memory cards, recorded Hebrew audio, feedback, opt-in translation, completion hold, and reset.');

  const calculatorRoute = new URL(route);
  for (const [key, value] of Object.entries({
    level: 'reef-memory-6', stage: '70', profile: `calculator-${runId}`,
    destination: 'reef', profileLanguage: 'en',
  })) calculatorRoute.searchParams.set(key, value);
  browser('open', calculatorRoute.href);
  browser('wait', '.memory-card');
  const calculator = JSON.parse(browser('eval', `(async () => {
    const findCard = () => document.querySelector('.memory-card[data-word-id="calculator"][data-kind="hebrew"]');
    // The vocabulary deck rotates through its pool; advance until it deals the calculator.
    for (let i = 0; i < 30 && !findCard(); i++) document.getElementById('memory-new-garden-btn').click();
    const card = findCard();
    if (!card) return null;
    card.click();
    const icon = card.querySelector('.memory-card-drawing img');
    if (icon) await icon.decode();
    return {
      label: card.querySelector('.memory-card-word')?.textContent,
      pairs: document.getElementById('memory-board').dataset.pairs,
      faceUp: card.classList.contains('is-face-up'),
      iconWidth: icon?.naturalWidth ?? 0,
    };
  })()`));
  assert.ok(calculator, 'Reef stage 69 must deal a calculator card');
  assert.equal(calculator.label, 'מחשבון');
  assert.equal(calculator.pairs, '12');
  assert.equal(calculator.faceUp, true);
  assert.ok(calculator.iconWidth > 0, 'the calculator card must load real artwork, not a font glyph');
  console.log(`PASS: Reef stage 69 shows the calculator artwork: ${JSON.stringify(calculator)}`);
} finally {
  browser('close');
}
