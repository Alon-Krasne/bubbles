// Verify that the companion setting changes only the active journey's companion.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createForestProgress } from '../prototype/shared/destinations.mjs';
const browser = (...args) => execFileSync('agent-browser', ['--session', 'forest-friend-switch', ...args], { encoding: 'utf8' });
const evaluate = code => JSON.parse(browser('eval', code));
const route = { ...createForestProgress('adva'), currentStage: 4, progress: { 1: 3, 2: 2, 3: 1 }, seenVideos: ['forest-video-01'] };
const otherLanguage = createForestProgress('zohar');
const read = (key) => evaluate('JSON.parse(bubblesSaveClient.getItem(' + JSON.stringify(key) + '))');
const openSettings = () => {
  browser('click', '#profile-button');
  browser('click', '#edit-profile-button');
};
try {
  browser('open', 'http://127.0.0.1:8788/prototype/world-map.html');
  browser('wait', '.gate-profile-choice');
  evaluate('(async () => { const s = bubblesSaveClient; s.setItem("forest-route-lotem-en", '
    + JSON.stringify(JSON.stringify(route)) + '); s.setItem("forest-route-lotem-he", '
    + JSON.stringify(JSON.stringify(otherLanguage)) + '); await s.flush(); return true; })()');
  browser('reload');
  browser('click', '.gate-profile-choice[data-profile="lotem"]');
  openSettings();
  assert.equal(evaluate('document.querySelector("[name=forestCompanion]:checked").value'), 'adva');
  browser('click', 'label:has(input[name="forestCompanion"][value="nevet"])');
  browser('click', '#editor-close');
  assert.deepEqual(read('forest-route-lotem-en'), route, 'Closing Settings does not change the companion');
  openSettings();
  browser('click', 'label:has(input[name="forestCompanion"][value="nevet"])');
  browser('click', '.save-profile-button');
  assert.deepEqual(read('forest-route-lotem-en'), { ...route, character: 'nevet' });
  assert.deepEqual(read('forest-route-lotem-he'), otherLanguage);
  assert.equal(evaluate('document.querySelector("#traveller").dataset.stage'), '4');
  assert.equal(evaluate('document.querySelector("#traveller").dataset.friend'), 'nevet');
  assert.equal(evaluate('document.querySelector("#forest-milestone-dialog").hidden'), true);
  console.log('PASS: Settings changes or cancels the companion without affecting stages, stories, or another language.');
} finally {
  browser('close');
}
