// Keep the rendered and exported scene content in sync with the scene data.
// Usage: node docs/visual-explainer/forest-song/sync-storybook.mjs --write | --check
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const directory = path.dirname(fileURLToPath(import.meta.url));
const briefPath = path.resolve(directory, '../../STORYBOOK.md');
const mode = process.argv[2];
assert.ok(['--write', '--check'].includes(mode), 'Use --write or --check');
const book = JSON.parse(fs.readFileSync(path.join(directory, 'storybook-v2.json'), 'utf8'));
const { scenes } = book;
assert.deepEqual(scenes.map(scene => scene.milestone), [0, 5, 10, 15, 20, 25, 30, 35, 36]);
assert.equal(new Set(scenes.map(scene => scene.videoId)).size, 9);
assert.equal(scenes.reduce((sum, scene) => sum + scene.shots.length, 0), 21);
assert.equal(scenes.reduce((sum, scene) => sum + scene.duration, 0), 126);
for (const [index, scene] of scenes.entries()) {
  assert.equal(scene.videoId, `forest-video-${String(index + 1).padStart(2, '0')}`);
  assert.equal(scene.shots.reduce((sum, shot) => sum + shot.seconds, 0), scene.duration);
  for (const field of ['title', 'he', 'when', 'tone', 'learn', 'change', 'hook', 'budget']) {
    assert.ok(scene[field], `Missing ${field} in ${scene.videoId}`);
  }
  for (const shot of scene.shots) assert.ok(shot.see && shot.hear);
}

const htmlPath = path.join(directory, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const sceneStart = html.indexOf('const scenes=');
const sceneEnd = html.indexOf(';const $=', sceneStart);
assert.ok(sceneStart >= 0 && sceneEnd > sceneStart, 'Missing HTML scene boundaries');
const updatedHtml = html.slice(0, sceneStart) + 'const scenes=' + JSON.stringify(scenes) + html.slice(sceneEnd);
new vm.Script(updatedHtml.match(/<script>([\s\S]*?)<\/script>/)[1]);

for (const [file, expected] of [
  [htmlPath, updatedHtml],
  [path.join(directory, 'storybook-v2.html'), updatedHtml],
  [path.join(directory, 'script.json'), JSON.stringify(scenes, null, 2) + '\n'],
]) {
  if (mode === '--write') fs.writeFileSync(file, expected);
  else assert.equal(fs.readFileSync(file, 'utf8'), expected, `Stale storybook artifact: ${file}`);
}
for (const [, target] of fs.readFileSync(briefPath, 'utf8').matchAll(/\]\(([^)]+)\)/g)) {
  assert.ok(fs.existsSync(path.resolve(path.dirname(briefPath), target)), `Broken local brief link: ${target}`);
}
for (const [, target] of updatedHtml.slice(0, sceneStart).matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/g)) {
  const url = new URL(target, pathToFileURL(htmlPath));
  if (url.protocol !== 'file:') continue;
  assert.ok(fs.existsSync(fileURLToPath(url)), `Broken visual storybook link: ${target}`);
}
console.log(`${mode}: nine videos / 21 shots / 126 seconds; scene copies, local links and JavaScript syntax valid.`);
