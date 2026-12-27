const { cpSync, mkdirSync } = require('node:fs');
const { dirname, resolve } = require('node:path');

const root = resolve(__dirname, '..');
const copies = [
  ['prototype', 'dist/prototype'],
  ['src/assets/fonts', 'dist/src/assets/fonts'],
  ['src/assets/memory/memory-garden-map-bg-v2.png', 'dist/src/assets/memory/memory-garden-map-bg-v2.png'],
  ['src/assets/memory/moonlit-trail-map.webp', 'dist/src/assets/memory/moonlit-trail-map.webp'],
  ['src/assets/characters', 'dist/src/assets/characters'],
];

async function copyPrototype() {
  const { HOME_ITEMS } = await import('../prototype/shared/companion-home.mjs');
  for (const language of ['en', 'he']) {
    for (const id of Object.keys(HOME_ITEMS)) {
      const clip = `src/assets/audio/vocabulary/${language}/words/${id}.mp3`;
      copies.push([clip, `dist/${clip}`]);
    }
  }
  copies.forEach(([source, destination]) => {
    const target = resolve(root, destination);
    mkdirSync(dirname(target), { recursive: true });
    cpSync(resolve(root, source), target, { recursive: true });
  });
  console.log('Copied educational game prototypes into dist.');
}

void copyPrototype();
