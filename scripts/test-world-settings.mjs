// Run against the built app served by scripts/serve-save-test.mjs.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const browser = (...args) => execFileSync('agent-browser', ['--session', 'world-settings', ...args], { encoding: 'utf8', timeout: 35_000 });
const evaluate = code => JSON.parse(browser('eval', code));
const visible = selector => browser('wait', selector + ':not([hidden])');
const legacy = '#destination-gate, #destinations-nav-button, #world-settings, #forest-friend-button';

try {
  // Enter via the actual link, with an old preference still stored.
  browser('open', 'http://127.0.0.1:8788/');
  browser('wait', '.gate-profile-choice');
  evaluate("localStorage.setItem('bubble_active_destination_v1', 'wonder'); true;");
  browser('reload');
  browser('wait', '.gate-profile-choice');
  assert.equal(evaluate('document.querySelectorAll(' + JSON.stringify(legacy) + ').length'), 0);
  browser('click', '#add-profile-button');
  const name = 'QA' + String(Date.now()).slice(-6);
  browser('fill', '#profile-name-input', name);
  browser('click', '.save-profile-button');
  const id = evaluate("JSON.parse(bubblesSaveClient.getItem('bubble_world_map_profiles_v1')).find(p => p.name === " + JSON.stringify(name) + ').id');
  const profile = '.gate-profile-choice[data-profile="' + id + '"]';
  browser('click', profile);
  visible('#forest-character-picker');
  assert.equal(evaluate("document.querySelector('#world').inert"), true);
  browser('press', 'Escape');
  visible('#profile-gate');
  assert.equal(evaluate('document.activeElement.dataset.profile'), id, 'Cancel returns keyboard focus to the same child');
  browser('click', profile);
  browser('click', '[data-character="nevet"]');
  visible('#forest-milestone-dialog');
  browser('click', '#forest-milestone-play-btn');
  assert.equal(evaluate("document.querySelector('#world').dataset.mapWorld"), 'forest');
  assert.equal(evaluate("document.querySelector('#traveller').dataset.stage"), '1');
  browser('click', '#profile-button');
  browser('click', '#edit-profile-button');
  assert.equal(evaluate("document.querySelector('#editor-title').textContent"), 'הגדרות');
  const settings = '#profile-editor';
  for (const selector of ['#profile-name-input', '[name=character]', '[name=learningLanguage]',
    '[data-time-toggle=day]', '[name=forestCompanion]', '#track-stage-select']) {
    assert.equal(evaluate('document.querySelector(' + JSON.stringify(settings + ' ' + selector) + ') !== null'), true, selector);
  }
  assert.deepEqual(evaluate("Array.from(document.querySelector('#track-world-select').options, option => option.value)"), ['forest', 'reef']);
  const forestEn = 'forest-route-' + id + '-en';
  const forestHe = 'forest-route-' + id + '-he';
  const readRoute = key => evaluate('JSON.parse(bubblesSaveClient.getItem(' + JSON.stringify(key) + '))');
  const englishBefore = readRoute(forestEn);
  const hebrewBefore = { ...englishBefore, character: 'zohar' };
  evaluate('bubblesSaveClient.setItem(' + JSON.stringify(forestHe) + ',' + JSON.stringify(JSON.stringify(hebrewBefore)) + '); true;');
  browser('click', 'label:has(input[name="forestCompanion"][value="adva"])');
  browser('select', '#track-stage-select', '3');
  browser('click', '#track-reset-button');
  visible('#track-reset-confirm');
  browser('click', 'label:has(input[name="learningLanguage"][value="he"])');
  assert.equal(evaluate('document.querySelector("#track-reset-section").disabled'), true);
  assert.equal(evaluate('document.querySelector("#track-reset-confirm").hidden'), true);
  assert.match(evaluate('document.querySelector("#track-reset-status").textContent'), /שמרו/);
  assert.equal(evaluate('document.querySelector("[name=forestCompanion]:checked").value'), 'zohar');
  assert.deepEqual(readRoute(forestEn), englishBefore);
  assert.deepEqual(readRoute(forestHe), hebrewBefore);
  browser('click', 'label:has(input[name="learningLanguage"][value="en"])');
  assert.equal(evaluate('document.querySelector("#track-reset-section").disabled'), false);
  assert.equal(evaluate('document.querySelector("[name=forestCompanion]:checked").value'), 'adva');
  browser('click', '[data-time-toggle=day]');
  browser('click', 'label:has(input[name="forestCompanion"][value="adva"])');
  browser('click', '.save-profile-button');
  assert.equal(evaluate("document.querySelector('#traveller').dataset.friend"), 'adva');
  assert.equal(evaluate("document.documentElement.dataset.timeOfDay"), 'day');
  assert.equal(evaluate("document.querySelector('#world').inert"), false);
  evaluate('(async () => { await bubblesSaveClient.flush(); return true; })()');
  browser('reload');
  browser('wait', profile);
  browser('click', profile);
  assert.equal(evaluate("document.querySelector('#forest-character-picker').hidden"), true);
  assert.equal(evaluate("document.querySelector('#forest-milestone-dialog').hidden"), true);
  assert.equal(evaluate("document.querySelector('#traveller').dataset.friend"), 'adva');
  assert.equal(evaluate("document.documentElement.dataset.timeOfDay"), 'day');
  assert.equal(browser('errors').trim(), '');
  console.log('PASS: Forest direct entry, cancellable first onboarding, shared settings, and persisted appearance and companion.');
} finally {
  browser('close');
}
