import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { EXACT_PAUSE, EXAMPLE, SPEECH_RATE } from '../prototype/magic-bridge.js';
import { bridgeAudioClips } from './bridge-audio-clips.mjs';

const root = resolve(import.meta.dirname, '../prototype/assets/magic-bridge/audio/he');
const expected = bridgeAudioClips().map(({ relativePath }) => relativePath);
assert.deepEqual(readdirSync(root).filter(file => file.endsWith('.mp3')).sort(), expected.sort(), 'every sentence has one recording');

// The recordings are 64 kbit/s, so 8 bytes last one millisecond.
const spokenFor = clip => statSync(resolve(root, `${clip}.mp3`)).size / 8 / SPEECH_RATE;
for (const clip of expected) assert.ok(statSync(resolve(root, clip)).size > 8000, `${clip} is not empty`);
for (const { clip, duration } of Object.values(EXAMPLE.steps)) {
  assert.ok(spokenFor(clip) <= duration, `${clip} finishes before the next step of the example`);
}
assert.ok(spokenFor('exact') <= EXACT_PAUSE, 'the praise finishes before the friends set off');
console.log(`PASS: ${expected.length} Magic Bridge recordings, each finishing within its moment.`);
