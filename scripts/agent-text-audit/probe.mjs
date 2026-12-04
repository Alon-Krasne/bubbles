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
  await browser('wait', '.memory-card');
}
const inspect = async (fn, ...args) => JSON.parse(await browser('eval', `(${fn})(${args.map(value => JSON.stringify(value)).join(',')})`));

async function observeBoard(language) {
  const cards = [...document.querySelectorAll('.memory-card')];
  const target = cards.find(card => card.dataset.kind === (language === 'he' ? 'hebrew' : 'english'));
  const others = cards.filter(card => card.dataset.kind !== target.dataset.kind);
  const counterpart = others.find(card => card.dataset.wordId === target.dataset.wordId);
  const text = (root, selector) => root.querySelector(selector)?.textContent?.trim() ?? '';
  target.click();
  const started = performance.now();
  while (document.querySelector('#recorded-speech')?.readyState < 2 && performance.now() - started < 2500) {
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
    otherCards: others.map(card => ({
      text: text(card, '.memory-card-front'),
      drawing: text(card, '.memory-card-drawing'),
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
  const celebration = document.querySelector('#memory-celebration');
  for (const pair of pairs.values()) {
    pair.find(card => card.dataset.kind === 'hebrew').click();
    await sleep(40);
    pair.find(card => card.dataset.kind === 'english').click();
  }
  const finishedAt = performance.now();
  if (restart) {
    await sleep(100);
    document.querySelector('#memory-new-garden-btn').click();
    await sleep(1700);
  } else {
    while (!celebration.classList.contains('is-visible') && performance.now() - finishedAt < 4000) await sleep(10);
  }
  return {
    celebration: celebration.classList.contains('is-visible'),
    elapsed: Math.round(performance.now() - finishedAt),
    allOpen: cards.every(card => card.classList.contains('is-face-up')),
    openNow: document.querySelectorAll('.memory-card.is-face-up').length,
    progress: document.querySelector('#memory-progress').textContent,
  };
}

try {
  const base = await new Promise((resolve, reject) => {
    stopped.then(([code]) => reject(new Error('Local save fixture exited: ' + code)), reject);
    lines.on('line', line => {
      if (line.startsWith('Local D1 browser acceptance: ')) resolve(line.split('acceptance: ')[1]);
    });
  });
  await open(base, 'he');
  const he = await inspect(observeBoard, 'he');
  const knownAudio = he.audioReady && he.audioPath.startsWith('/assets/') &&
    Buffer.from(await (await fetch(base + he.audioPath)).arrayBuffer()).equals(
      await readFile(resolve(root, 'src/assets/audio/vocabulary/he/words', he.wordId + '.mp3')),
    );
  await open(base, 'en');
  const en = await inspect(observeBoard, 'en');
  await browser('set', 'media', 'light', 'reduced-motion');
  await open(base, 'he');
  const finish = await inspect(observeFinish, false);
  await open(base, 'he');
  const restart = await inspect(observeFinish, true);
  const latin = /[a-z]/i;
  const hebrew = /[א-ת]/;
  const checks = {
    hebrewTarget: hebrew.test(he.target) && he.speaker === '🔊' && hebrew.test(he.targetLabel),
    hebrewMatch: he.otherCards.every(card => card.drawing && !latin.test(card.text)) && !latin.test(he.matchLabel),
    hebrewFeedback: he.matched && !!he.drawing && he.toast.includes(he.drawing) && !latin.test(he.toast + he.status),
    recordedPlayback: !!knownAudio,
    englishBoard: latin.test(en.target) && en.speaker === '🔊' && en.otherCards.every(card => card.drawing) &&
      en.matched && en.toast.includes(en.target) && hebrew.test(en.toast) && en.status.includes(en.target),
    englishHints: !en.hintHidden && en.hintOff && en.hintOn && hebrew.test(en.translation) && he.hintHidden && !he.translation,
    finish: finish.celebration && finish.allOpen && finish.elapsed >= 500,
    restart: !restart.celebration && restart.openNow === 0 && restart.progress.startsWith('0 מתוך '),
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
