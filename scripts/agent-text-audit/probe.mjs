import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

const root = resolve(process.argv[2]);
const server = spawn(process.execPath, [resolve(import.meta.dirname, '../serve-save-test.mjs'), '0'], {
  cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
});
const stopped = once(server, 'exit');
const lines = createInterface({ input: server.stdout });
const session = randomUUID();
const browser = async (...args) => (await promisify(execFile)('agent-browser', ['--session', session, ...args], {
  encoding: 'utf8', timeout: 30_000,
})).stdout;

async function open(base, language) {
  const query = new URLSearchParams({
    host: 'world-map', activity: 'memory-garden', level: 'trail-memory-1', stage: '1',
    profile: 'lotem', profileName: 'לוטם', profileEmoji: '🫧', destination: 'wonder',
    profileCharacter: 'dinosaur', profileLanguage: language,
  });
  await browser('open', `${base}/index.html?${query}`);
  const failureNotice = 'לא ניתן לטעון את השמירה.';
  await browser('wait', '--fn', `document.querySelector('.memory-card')?.getClientRects().length > 0 ||
    document.body.innerText.includes(${JSON.stringify(failureNotice)})`);
  const failure = await inspect(notice => document.body.innerText.split('\n').find(line => line.startsWith(notice)) ?? '', failureNotice);
  if (failure) throw new Error(failure);
}
const inspect = async (fn, ...args) => JSON.parse(await browser('eval', `(${fn})(${args.map(value => JSON.stringify(value)).join(',')})`));

async function observeBoard(language) {
  const cards = [...document.querySelectorAll('.memory-card')];
  const text = (root, selector) => root.querySelector(selector)?.textContent?.trim() ?? '';
  const alphabet = language === 'he' ? /[א-ת]/ : /[a-z]/i;
  const targetSignals = card =>
    2 * Number(alphabet.test(text(card, '.memory-card-word'))) + Number(Boolean(card.querySelector('.memory-card-sound')));
  const pairs = [...Map.groupBy(cards, card => card.dataset.wordId).values()]
    .map(pair => pair.toSorted((left, right) => targetSignals(right) - targetSignals(left)));
  if (pairs.length === 0 || pairs.some(pair => pair.length !== 2)) throw new Error('Expected two cards per vocabulary item');
  const [[target, counterpart]] = pairs;
  target.click();
  const started = performance.now();
  while ((document.querySelector('#recorded-speech')?.readyState ?? 0) < 2 && performance.now() - started < 2500) {
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  const audio = document.querySelector('#recorded-speech');
  const hint = document.querySelector('#memory-translation-hint');
  const hintOff = hint.getAttribute('aria-pressed') === 'false' &&
    !document.documentElement.classList.contains('translation-help-enabled');
  if (!hint.hidden) hint.click();
  const hintOn = hint.getAttribute('aria-pressed') === 'true' &&
    document.documentElement.classList.contains('translation-help-enabled');
  counterpart.click();
  return {
    wordId: target.dataset.wordId,
    target: text(target, '.memory-card-word'),
    speaker: text(target, '.memory-card-sound'),
    targetLabel: target.getAttribute('aria-label'),
    otherCards: pairs.map(([, card]) => ({
      text: text(card, '.memory-card-front'),
      drawing: text(card, '.memory-card-drawing'),
      labels: [...card.querySelectorAll('[aria-label], [title]')]
        .flatMap(element => [element.getAttribute('aria-label'), element.getAttribute('title')]).filter(Boolean),
    })),
    drawing: text(counterpart, '.memory-card-drawing'),
    matchLabel: counterpart.getAttribute('aria-label'),
    matched: counterpart.classList.contains('is-matched'),
    status: text(document, '#memory-message'),
    toast: text(document, '#memory-toast-text'),
    hintHidden: hint.hidden, hintOff, hintOn,
    translation: target.dataset.hebrewTranslation ?? '',
    audioPath: audio?.currentSrc ? new URL(audio.currentSrc).pathname : '',
    audioReady: audio?.readyState >= 2 && !audio.error,
  };
}

async function observeFinish(restart) {
  const cards = [...document.querySelectorAll('.memory-card')];
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pairs = Map.groupBy(cards, card => card.dataset.wordId);
  if (!pairs.size || [...pairs.values()].some(pair => pair.length !== 2)) throw new Error('Expected two cards per vocabulary item');
  const celebration = document.querySelector('#memory-celebration');
  for (const [first, second] of pairs.values()) {
    first.click();
    await sleep(40);
    second.click();
  }
  const matchedAll = cards.every(card => card.classList.contains('is-matched'));
  const finishedAt = performance.now();
  if (restart) {
    await sleep(100);
    document.querySelector('#memory-new-garden-btn').click();
    await sleep(1700);
  } else {
    while (!celebration.classList.contains('is-visible') && performance.now() - finishedAt < 4000) await sleep(10);
  }
  return {
    matchedAll,
    celebration: celebration.classList.contains('is-visible'),
    elapsed: Math.round(performance.now() - finishedAt),
    allOpen: cards.every(card => card.classList.contains('is-face-up')),
    openNow: document.querySelectorAll('.memory-card.is-face-up').length,
    progress: document.querySelector('#memory-progress').textContent,
  };
}

async function observe(base, language, fn, arg) {
  try {
    await open(base, language);
    return await inspect(fn, arg);
  } catch (error) {
    const pageErrors = (await browser('errors')).trim();
    const detail = pageErrors || error.stderr || error.message;
    return { error: detail.replace(/127\.0\.0\.1:\d+/g, 'local server').split('\n')[0] };
  }
}

try {
  const base = await new Promise((resolve, reject) => {
    stopped.then(([code]) => reject(new Error('Local save fixture exited: ' + code)), reject);
    lines.on('line', line => {
      if (line.startsWith('Local D1 browser acceptance: ')) resolve(line.split('acceptance: ')[1]);
    });
  });
  const he = await observe(base, 'he', observeBoard, 'he');
  const knownAudio = he.audioReady && he.audioPath.startsWith('/assets/') &&
    Buffer.from(await (await fetch(base + he.audioPath)).arrayBuffer()).equals(
      await readFile(resolve(root, 'src/assets/audio/vocabulary/he/words', he.wordId + '.mp3')),
    );
  const en = await observe(base, 'en', observeBoard, 'en');
  await browser('set', 'media', 'light', 'reduced-motion');
  const finish = await observe(base, 'he', observeFinish, false);
  const restart = await observe(base, 'he', observeFinish, true);
  const latin = /[a-z]/i;
  const hebrew = /[א-ת]/;
  const checks = {
    hebrewTarget: !he.error && hebrew.test(he.target) && he.speaker === '🔊' && hebrew.test(he.targetLabel),
    hebrewMatch: !he.error && he.otherCards.every(card => card.drawing && !latin.test(card.text + card.labels.join(''))) && !latin.test(he.matchLabel),
    hebrewFeedback: !he.error && he.matched && !!he.drawing && he.toast.includes(he.drawing) && !latin.test(he.toast + he.status),
    recordedPlayback: !!knownAudio,
    englishBoard: !en.error && latin.test(en.target) && en.speaker === '🔊' && en.otherCards.every(card => card.drawing) &&
      en.matched && en.toast.includes(en.target) && hebrew.test(en.toast) && en.status.includes(en.target),
    englishHints: !en.error && !he.error && !en.hintHidden && en.hintOff && en.hintOn && hebrew.test(en.translation) && he.hintHidden && !he.translation,
    finish: !finish.error && finish.matchedAll && finish.celebration && finish.allOpen && finish.elapsed >= 500,
    restart: !restart.error && restart.matchedAll && !restart.celebration && restart.openNow === 0 && restart.progress.startsWith('0 מתוך '),
  };
  if (process.argv.includes('--assert') && !Object.values(checks).every(Boolean)) {
    process.exitCode = 1;
  }
  delete he.audioPath;
  delete en.audioPath;
  console.log(JSON.stringify({ checks, artifact: { he, en, finish, restart, matchesCommittedHebrewAudio: !!knownAudio } }, null, 2));
} finally {
  try {
    await browser('close');
  } finally {
    lines.close();
    server.kill('SIGINT');
    await stopped;
  }
}
