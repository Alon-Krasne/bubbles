// Run with npm run test:companion-home-browser, which builds the game and starts the local save server.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const part = process.argv[2];
const browser = (...args) => execFileSync('agent-browser', ['--session', `companion-home-${part}`, ...args], {
  encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
});
const run = (fn, ...args) => JSON.parse(browser('eval', '--json', `(${fn})(...${JSON.stringify(args)})`)).data.result;
const click = selector => browser('click', selector);
const settle = () => browser('wait', '350');
const stars = () => Number(run(() => document.querySelector('.home-balance > span').textContent));
const mapStars = () => Number(run(() => document.getElementById('star-total').textContent));
const savedHome = profile => run(id => JSON.parse(window.bubblesSaveClient.getItem(`home-${id}`)), profile);
const centerOf = id => run(item => {
  const rect = document.querySelector(`.home-item[data-id="${item}"]`).getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}, id);
const companionCenter = () => run(() => {
  const rect = document.querySelector('.home-companion').getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
});
const mouse = (action, { x, y } = {}) => browser('mouse', action, ...(action === 'move' ? [String(Math.round(x)), String(Math.round(y))] : []));
function dragTo(id, point) {
  mouse('move', centerOf(id));
  mouse('down');
  mouse('move', point);
  mouse('up');
  settle();
}
const openMap = profile => {
  browser('open', 'http://127.0.0.1:8788/prototype/world-map.html');
  browser('wait', '.gate-profile-choice');
  click(`.gate-profile-choice[data-profile="${profile}"]`);
};
const openHome = profile => {
  openMap(profile);
  click('#companion-home-button');
  browser('wait', '.home-item');
};
const itemsCanBeGrabbed = () => run(() => [...document.querySelectorAll('.home-item')].every(item => {
  const rect = item.getBoundingClientRect();
  let visible = 0;
  for (let column = 0; column < 10; column += 1) {
    for (let row = 0; row < 10; row += 1) {
      const hit = document.elementFromPoint(rect.left + (column + 0.5) * rect.width / 10, rect.top + (row + 0.5) * rect.height / 10);
      if (hit?.closest('.home-item') === item) visible += 1;
    }
  }
  return visible >= 20;
}));

const parts = {
  seed() {
    browser('open', 'http://127.0.0.1:8788/prototype/world-map.html');
    browser('wait', '.gate-profile-choice');
    run(async () => {
      const saves = window.bubblesSaveClient;
      for (const [id, language] of [['lotem', 'en'], ['tom', 'he']]) {
        const key = `forest-route-${id}-${language}`;
        const route = { ...JSON.parse(saves.getItem(key)), character: 'nevet', currentStage: 5, progress: { 1: 3, 2: 3, 3: 3, 4: 1 }, seenVideos: ['forest-video-01'] };
        saves.setItem(key, JSON.stringify(route));
        saves.removeItem(`home-${id}`);
      }
      await saves.flush();
    });
  },
  play() {
    openHome('lotem');
    assert.equal(mapStars(), 10);
    assert.equal(stars(), 10, 'The home shows the same stars as the map');

    click('.home-tile[data-id="volcano"]');
    assert.equal(run(() => document.querySelector('.home-card h2 span').textContent), 'Find the volcano');
    click('.home-option:nth-child(1 of :not([data-id="volcano"]))');
    assert.equal(run(() => document.querySelector('.home-card').dataset.card), 'unlock', 'A wrong answer keeps the challenge open');
    const showerFrames = run(async () => {
      const draw = CanvasRenderingContext2D.prototype.clearRect;
      let frames = 0;
      CanvasRenderingContext2D.prototype.clearRect = function count(...area) {
        frames += 1;
        return draw.apply(this, area);
      };
      document.querySelector('.home-option[data-id="volcano"]').click();
      await new Promise(resolve => { setTimeout(resolve, 200); });
      const playing = frames;
      document.querySelector('.home-close').click();
      document.querySelector('.home-leave').click();
      const atExit = frames;
      await new Promise(resolve => { setTimeout(resolve, 300); });
      CanvasRenderingContext2D.prototype.clearRect = draw;
      return { playing, afterExit: frames - atExit };
    });
    assert.ok(showerFrames.playing > 0, 'A correct answer sets off a star shower');
    assert.equal(showerFrames.afterExit, 0, 'Leaving the home stops the star shower');
    click('#companion-home-button');
    click('.home-tile[data-id="volcano"]');
    assert.equal(run(() => document.querySelector('.home-card').dataset.card), 'buy', 'An unlocked item stays unlocked');
    assert.equal(stars(), 10, 'A correct answer does not spend stars');
    click('.home-buy');
    assert.equal(stars(), 6);
    browser('wait', '1500');
    assert.equal(run(() => performance.getEntriesByType('resource').some(entry => entry.name.endsWith('/en/words/volcano.mp3') && entry.responseStatus === 200)), true, 'The item name recording loads');

    dragTo('cactus', companionCenter());
    const topmost = run(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const face = box('.home-companion');
      return document.elementFromPoint(face.left + face.width / 2, face.top + face.height / 2).className;
    });
    assert.equal(topmost, 'home-companion-body', 'An item dropped on the companion moves beside it');
    assert.equal(stars(), 6, 'Dragging does not spend stars');
    dragTo('volcano', centerOf('rocket'));
    dragTo('cactus', centerOf('shark'));
    assert.ok(itemsCanBeGrabbed(), 'Every item stays visible enough to grab');

    const beforeUndo = savedHome('lotem').homes['forest-nevet'].items.cactus;
    click('.home-undo');
    assert.notDeepEqual(savedHome('lotem').homes['forest-nevet'].items.cactus, beforeUndo, 'Undo restores the earlier spot');

    const floor = run(() => {
      const rect = document.querySelector('.home-scene').getBoundingClientRect();
      return { left: rect.left, width: rect.width, y: rect.bottom - 10 };
    });
    mouse('move', centerOf('cactus'));
    mouse('down');
    let previous = null;
    for (let share = 0.05; share < 0.95; share += 0.05) {
      mouse('move', { x: floor.left + floor.width * share, y: floor.y });
      const { y } = centerOf('cactus');
      if (previous !== null) assert.ok(Math.abs(y - previous) < 2, 'An item slides along the floor past the shop without jumping');
      previous = y;
    }
    mouse('up');
    settle();

    dragTo('rocket', { x: centerOf('rocket').x, y: 0 });
    const restY = centerOf('rocket').y;
    click('.home-item[data-id="rocket"]');
    const highest = run(async () => {
      let top = Infinity;
      for (let sample = 0; sample < 24; sample += 1) {
        const rect = document.querySelector('.home-item[data-id="rocket"] .home-art').getBoundingClientRect();
        top = Math.min(top, rect.bottom);
        await new Promise(resolve => { setTimeout(resolve, 80); });
      }
      return top;
    });
    assert.ok(highest < 0, `The rocket leaves the scene from the top row (${Math.round(restY)} to ${Math.round(highest)})`);

    click('.home-companion-body');
    assert.equal(run(() => document.querySelector('.home-companion').classList.contains('is-acting')), true, 'The companion reacts to a tap');

    click('.home-tile[data-id="octopus"]');
    click('.home-option[data-id="octopus"]');
    click('.home-buy');
    assert.equal(stars(), 1);
    click('.home-tile[data-id="moon"]');
    click('.home-option[data-id="moon"]');
    assert.equal(run(() => document.querySelector('.home-buy').dataset.act), 'leave', 'A short balance sends the child to the course');
    click('.home-buy');
    assert.equal(mapStars(), 1, 'Buying takes stars from the number on the map');

    click('#play-button');
    browser('wait', '#activity-overlay.is-visible');
    run(() => {
      const frame = document.getElementById('activity-frame');
      const launch = new URL(frame.src).searchParams;
      frame.contentWindow.eval(`parent.postMessage(${JSON.stringify({
        type: 'bubbles.activity.complete', version: 1, stars: 3, stageId: Number(launch.get('stage')),
        activityId: launch.get('activity'), levelId: launch.get('level'), profileId: launch.get('profile'),
      })}, location.origin)`);
    });
    browser('wait', '#forest-milestone-dialog:not([hidden])');
    assert.equal(mapStars(), 4, 'Finishing a course stage adds its stars');
    click('#forest-milestone-play-btn');
    click('#companion-home-button');
    assert.equal(stars(), 4);
    click('.home-tile[data-id="moon"]');
    click('.home-buy');
    assert.equal(stars(), 1);
    assert.ok(itemsCanBeGrabbed(), 'All six items fit');

    click('.home-worlds [data-id="reef"]');
    assert.equal(run(() => document.querySelectorAll('.home-item').length), 3, 'The Reef home has its own items');
    assert.equal(stars(), 1, 'Both homes share the same stars');
    browser('press', 'Escape');
    assert.equal(run(() => document.querySelector('.companion-home') === null && !document.getElementById('world').inert), true, 'Escape returns to the map');
    assert.equal(mapStars(), 1, 'The map and the home always show one balance');
    run(() => window.bubblesSaveClient.flush());

    const saved = savedHome('lotem');
    openHome('lotem');
    assert.equal(stars(), 1, 'The balance survives a reload');
    assert.deepEqual(savedHome('lotem').homes['forest-nevet'], saved.homes['forest-nevet'], 'The arrangement survives a reload');
    assert.equal(run(() => document.querySelectorAll('.home-item').length), 6);

    browser('press', 'Escape');
    click('#profile-button');
    click('#edit-profile-button');
    const settingsStars = () => Number(run(() => document.getElementById('settings-star-total').textContent));
    assert.equal(settingsStars(), 1, 'The settings show the same stars as the map');
    click('#add-stars-button');
    click('#add-stars-button');
    assert.equal(settingsStars(), 21, 'Each tap in the settings gives ten stars');
    click('#editor-close');
    assert.equal(mapStars(), 21, 'Stars from the settings reach the map');
    click('#companion-home-button');
    assert.equal(stars(), 21, 'Stars from the settings can be spent in the home');
  },
  handoff() {
    openHome('tom');
    browser('tab', 'new', 'http://127.0.0.1:8788/prototype/world-map.html');
    browser('wait', '.gate-profile-choice');
    browser('tab', '0');
    browser('wait', '--fn', "document.body.innerText.includes('ללשונית החדשה')");
    browser('press', 'Escape');
    assert.deepEqual(run(() => ({
      homeIsOpen: Boolean(document.querySelector('.companion-home')), mapIsBlocked: document.getElementById('world').inert,
    })), { homeIsOpen: true, mapIsBlocked: true }, 'Escape cannot reopen the map after another tab takes over');
  },
  conflict() {
    const openSettings = {
      map() {
        openMap('tom');
        click('#profile-button');
        click('#edit-profile-button');
      },
      gate() {
        browser('open', 'http://127.0.0.1:8788/prototype/world-map.html');
        browser('wait', '.gate-profile-choice');
        click('.gate-profile-card:has([data-profile="tom"]) .gate-profile-edit');
      },
    };
    for (const [entry, open] of Object.entries(openSettings)) {
      open();
      const status = run(async () => {
        await window.bubblesSaveClient.flush();
        const { revision, value } = JSON.parse(localStorage.getItem('bubbles-cloud-saves-v1'))['home-tom'];
        const save = JSON.parse(value);
        const response = await fetch('/api/saves/home-tom', {
          method: 'PUT', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revision, value: JSON.stringify({ ...save, stars: save.stars + 1 }) }),
        });
        return response.status;
      });
      assert.equal(status, 200, 'Another device saves this child first');
      click('#add-stars-button');
      browser('wait', '--fn', "document.body.innerText.includes('ההתקדמות השתנתה במכשיר אחר')");
      browser('press', 'Escape');
      assert.deepEqual(run(() => ['profile-editor', 'world', 'profile-gate'].map(id => document.getElementById(id).inert)), [true, true, true],
        `Escape cannot leave settings opened from the ${entry} during a save conflict`);
      assert.equal(run(() => document.getElementById('profile-editor').hidden), false);
      click('.save-status-panel button');
      browser('wait', '.gate-profile-choice');
    }
  },
  layouts() {
    openHome('tom');
    assert.equal(stars(), 10, 'Another child has separate stars');
    click('.home-tile[data-id="volcano"]');
    assert.deepEqual(run(() => {
      const heading = document.querySelector('.home-card h2');
      const [listen, question] = [...heading.children].map(child => child.getBoundingClientRect().left);
      return [heading.textContent.trim(), getComputedStyle(heading).direction, listen > question];
    }), ['איפה הר הגעש?', 'rtl', true], 'The Hebrew question is grammatical and reads right to left');
    browser('press', 'Escape');
    assert.equal(run(() => Boolean(document.querySelector('.companion-home'))), true, 'Escape closes the card first');

    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1440, 900]]) {
      browser('set', 'viewport', String(width), String(height));
      settle();
      const problems = run(() => [null, '.home-who', '.home-tile[data-id="moon"]'].flatMap(opener => {
        if (opener) document.querySelector(opener).click();
        const layer = document.querySelector('.home-card') ?? document.querySelector('.companion-home');
        const found = [...layer.querySelectorAll('button')].filter(button => button.getClientRects().length).flatMap(button => {
          const rect = button.getBoundingClientRect();
          const name = `${opener ?? 'room'} ${button.dataset.act}:${button.dataset.id ?? ''}`;
          return [
            ...(rect.width < 43.5 || rect.height < 43.5 ? [`${name} is ${Math.round(rect.width)}×${Math.round(rect.height)}`] : []),
            ...(rect.left < -1 || rect.top < -1 || rect.right > innerWidth + 1 || rect.bottom > innerHeight + 1 ? [`${name} is off screen`] : []),
          ];
        });
        if (opener) document.querySelector('.home-close').click();
        return found;
      }));
      assert.deepEqual(problems, [], `${width}×${height}`);
      console.log(`${width}×${height}: every control is touch-sized and on screen.`);
    }
  },
};

try {
  browser('set', 'viewport', '1280', '800');
  parts[part]();
  assert.equal(browser('errors').trim(), '', 'No page errors');
  console.log(`PASS: companion home ${part}.`);
} finally {
  browser('close');
}
