import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';

import { CHARACTERS } from '../prototype/shared/characters.mjs';
import { buildCatalogEntries, renderCatalogModule } from './generate-vocabulary-catalog.mjs';

const root = resolve(import.meta.dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');

assert.equal(read('prototype/shared/vocabulary-catalog.mjs'), renderCatalogModule(buildCatalogEntries()),
  'Regenerate the vocabulary catalog with node --experimental-strip-types scripts/generate-vocabulary-catalog.mjs');

for (const file of ['index.html', 'prototype/world-map.html', 'prototype/magic-house.html']) {
  const html = read(file).match(/<html\b[^>]*>/i)?.[0] ?? '';
  assert.match(html, /\blang=["']he["']/i, `${file} must set the document language to Hebrew`);
  assert.match(html, /\bdir=["']rtl["']/i, `${file} must use right-to-left document direction`);
}

const characterPoses = ['celebrate_1', 'celebrate_2', 'idle_1', 'idle_2', 'walk_1', 'walk_2', 'walk_3'];
const characterFiles = readdirSync(resolve(root, 'src/assets/characters'), { recursive: true })
  .filter(file => file.endsWith('.webp')).sort();
assert.deepEqual(characterFiles,
  Object.keys(CHARACTERS).flatMap(id => characterPoses.map(pose => `${id}/${id}_${pose}.webp`)).sort(),
  'Every selectable character needs all seven poses, and every character folder must be selectable');
const lobby = read('index.html');
for (const id of Object.keys(CHARACTERS)) {
  assert.equal(lobby.split(`data-figure="${id}"`).length - 1, 2, `Both bubble players must be able to choose ${id}`);
}

const browserSpeechNames = new Set(['SpeechSynthesisUtterance', 'speechSynthesis']);
for (const directory of ['src', 'prototype']) {
  const files = readdirSync(resolve(root, directory), { recursive: true });
  for (const file of files.filter(file => /\.(?:m?js|ts)$/.test(file))) {
    const path = `${directory}/${file}`;
    const source = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest);
    const visit = node => {
      if (ts.isIdentifier(node) || ts.isStringLiteral(node)) {
        assert.ok(!browserSpeechNames.has(node.text),
          `${path} uses browser speech synthesis. Learning prompts use committed recordings.`);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
}
console.log('Generated vocabulary, character art, Hebrew document direction, and recorded-speech policy passed.');
